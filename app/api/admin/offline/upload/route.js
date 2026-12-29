import ExcelJS from 'exceljs';
import { sql } from '@/lib/db';
import { guard } from '@/lib/adminGuard';
import { scoreLimits, checkCounts, applyVerified } from '@/lib/offline';
import { clearLbCache } from '@/lib/lb';

const cellText = (v) => {
  if (v == null) return '';
  if (typeof v === 'object') return String(v.result ?? v.text ?? (v.richText ? v.richText.map((x) => x.text).join('') : '')).trim();
  return String(v).trim();
};

/**
 * Admin: upload paper-test results of one test from Excel (Reg No, mobile or TNPSC Group 4 application no. | Correct; optional Wrong column –
 * when there is none, all other questions count as wrong, as on the paper score sheet).
 * Every valid row is saved as an office entry and joins the rankings at once; rows with problems are listed and skipped.
 */
export async function POST(req) {
  const g = await guard(); if (g) return g;
  const fd = await req.formData();
  const id = Number(fd.get('test_id'));
  const file = fd.get('file');
  if (!id || !file || typeof file === 'string' || !file.size) return Response.json({ error: 'Excel கோப்பைத் தேர்வு செய்யவும்.' }, { status: 400 });
  if (file.size > 4 * 1024 * 1024) return Response.json({ error: 'கோப்பு 4 MB-க்குள் இருக்க வேண்டும்.' }, { status: 400 });
  const [t] = await sql`SELECT * FROM tests WHERE id=${id}`;
  if (!t) return Response.json({ error: 'தேர்வு இல்லை.' }, { status: 404 });
  const lim = await scoreLimits(t);
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(Buffer.from(await file.arrayBuffer())); } catch { return Response.json({ error: 'கோப்பைப் படிக்க இயலவில்லை – .xlsx (Excel) கோப்பைப் பதிவேற்றவும்.' }, { status: 400 }); }
  const ws = wb.worksheets[0];
  // find columns from the header: registration no, correct, (optional) wrong; falls back to the template layout
  const hdr = {};
  ws.getRow(1).eachCell((c, i) => { hdr[i] = cellText(c.value).toLowerCase(); });
  const col = (re, def) => Number(Object.keys(hdr).find((i) => re.test(hdr[i]))) || def;
  const cReg = col(/பதிவு|reg|mobile|கைபேசி|விண்ணப்ப|appl/, 2), cOk = col(/சரி|correct/, 3), cBad = col(/தவறான|wrong/, 0);
  const rows = [];
  ws.eachRow((row, n) => {
    if (n === 1) return; // header
    const reg = cellText(row.getCell(cReg).value).toUpperCase().replace(/\s+/g, '');
    const c = cellText(row.getCell(cOk).value), w = cBad ? cellText(row.getCell(cBad).value) : '';
    if (!reg && !c) return; // empty / serial number only
    rows.push({ n, reg, c, w });
  });
  if (!rows.length) return Response.json({ error: 'கோப்பில் விவரங்கள் இல்லை.' }, { status: 400 });
  if (rows.length > 2000) return Response.json({ error: 'ஒரு முறை 2000 வரிகள் வரை மட்டும்.' }, { status: 400 });

  const errs = []; let added = 0, updated = 0, skipped = 0;
  const seen = new Set();
  for (const r of rows) {
    const bad = (m) => errs.push(`வரி ${r.n} (${r.reg || '—'}): ${m}`);
    if (!r.reg) { bad('பதிவு எண் இல்லை'); continue; }
    // a student is found by registration no., mobile, or TNPSC Group 4 application no.
    const matches = await sql`SELECT id, name FROM students WHERE ${r.reg} IN (reg_no, old_reg_no) OR mobile=${r.reg}
      OR upper(regexp_replace(COALESCE(g4_app_no, ''), '\s', '', 'g'))=${r.reg} LIMIT 2`;
    if (matches.length > 1) { bad('இந்த எண் ஒன்றுக்கு மேற்பட்ட மாணவர்களுக்கு உள்ளது – பதிவு எண்ணைப் பயன்படுத்தவும்'); continue; }
    const [s] = matches;
    if (!s) { bad('இந்தப் பதிவு எண் / கைபேசி எண் / குரூப் 4 விண்ணப்ப எண்ணில் மாணவர் இல்லை'); continue; }
    if (seen.has(s.id)) { bad('இதே மாணவர் கோப்பில் மீண்டும் வருகிறார் – முதல் வரி மட்டும் எடுக்கப்பட்டது'); continue; }
    seen.add(s.id);
    // the score sheet records only correct answers – every other question counts as wrong
    const cn = Number(r.c);
    if (r.w === '' && !(Number.isInteger(cn) && cn >= 0 && cn <= lim.n)) { bad(`சரியான விடைகள் 0 முதல் ${lim.n} வரை முழு எண்ணாக இருக்க வேண்டும் (கொடுத்தது: ${r.c || 'காலி'})`); continue; }
    const k = checkCounts({ correct: r.c, wrong: r.w !== '' ? r.w : Number.isInteger(cn) && cn >= 0 && cn <= lim.n ? lim.n - cn : '' }, lim);
    if (k.error) { bad(k.error); continue; }
    const [a] = await sql`SELECT offline FROM attempts WHERE test_id=${id} AND student_id=${s.id}`;
    if (a && !a.offline) { skipped++; bad(`${s.name} இணையவழியில் ஏற்கனவே எழுதியுள்ளார் – தவிர்க்கப்பட்டது`); continue; }
    const [o] = await sql`INSERT INTO offline_scores (test_id, student_id, score, correct, wrong, minutes, status, by_admin, verified_at)
      VALUES (${id}, ${s.id}, ${k.score}, ${k.correct}, ${k.wrong}, ${k.minutes}, 'verified', true, now())
      ON CONFLICT (test_id, student_id) DO UPDATE SET score=EXCLUDED.score, correct=EXCLUDED.correct, wrong=EXCLUDED.wrong, minutes=EXCLUDED.minutes,
        status='verified', by_admin=true, note=NULL, verified_at=now(), updated_at=now()
      RETURNING *, (xmax <> 0) AS existed`;
    await applyVerified(o, t);
    if (o.existed) updated++; else added++;
  }
  clearLbCache();
  const head = `✅ ${added} புதியவை சேர்க்கப்பட்டன${updated ? `, ${updated} புதுப்பிக்கப்பட்டன` : ''} – தரவரிசையில் இணைக்கப்பட்டது.`;
  if (!errs.length) return Response.json({ message: head, reload: true });
  // keep the page so the problem rows can be read
  return Response.json({ message: `${head}\n⚠️ ${errs.length} வரிகள் சேர்க்கப்படவில்லை:\n${errs.slice(0, 60).join('\n')}${errs.length > 60 ? `\n… மேலும் ${errs.length - 60}` : ''}` });
}
