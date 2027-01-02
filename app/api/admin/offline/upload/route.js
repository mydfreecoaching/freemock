import ExcelJS from 'exceljs';
import { sql } from '@/lib/db';
import { guard } from '@/lib/adminGuard';
import { scoreLimits, checkCounts } from '@/lib/offline';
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
export const maxDuration = 60;

export async function POST(req) {
  const g = await guard(); if (g) return g;
  // The admin page reads the Excel in the browser and sends the rows as JSON, 200 at a time: { test_id, rows: [{ n, reg, c, w }] }
  if ((req.headers.get('content-type') || '').includes('application/json')) {
    const j = await req.json().catch(() => null);
    const tid = Number(j?.test_id);
    if (!tid || !Array.isArray(j.rows) || j.rows.length > 500) return Response.json({ error: 'தவறான கோரிக்கை.' }, { status: 400 });
    const [t] = await sql`SELECT * FROM tests WHERE id=${tid}`;
    if (!t) return Response.json({ error: 'தேர்வு இல்லை.' }, { status: 404 });
    const rows = j.rows.map((r) => ({ n: Number(r.n) || 0, reg: String(r.reg || '').toUpperCase().replace(/\s+/g, ''), c: String(r.c ?? '').trim(), w: String(r.w ?? '').trim() }));
    const res = await saveRows(t, rows, new Set((j.seen || []).map(Number)));
    clearLbCache();
    return Response.json({ result: res });
  }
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

  const { added, updated, errs } = await saveRows(t, rows, new Set());
  clearLbCache();
  const head = `✅ ${added} புதியவை சேர்க்கப்பட்டன${updated ? `, ${updated} புதுப்பிக்கப்பட்டன` : ''} – தரவரிசையில் இணைக்கப்பட்டது.`;
  if (!errs.length) return Response.json({ message: head, reload: true });
  // keep the page so the problem rows can be read
  return Response.json({ message: `${head}\n⚠️ ${errs.length} வரிகள் சேர்க்கப்படவில்லை:\n${errs.slice(0, 60).join('\n')}${errs.length > 60 ? `\n… மேலும் ${errs.length - 60}` : ''}` });
}

/**
 * Save paper results: rows [{ n (sheet line), reg, c (correct), w (wrong or '') }]. Students and online attempts are read once
 * (not per row), so a whole centre's sheet finishes well within the time limit. seen = student ids already taken in earlier parts.
 */
async function saveRows(t, rows, seen) {
  const lim = await scoreLimits(t);
  const all = await sql`SELECT id, name, reg_no, old_reg_no, mobile, upper(regexp_replace(COALESCE(g4_app_no, ''), '\s', '', 'g')) app FROM students`;
  const idx = new Map();
  const add = (k, s) => { if (!k) return; const l = idx.get(k) || []; if (!l.includes(s)) l.push(s); idx.set(k, l); };
  for (const s of all) { add(s.reg_no, s); add(s.old_reg_no, s); add(s.mobile, s); add(s.app, s); }
  const find = (k) => idx.get(k) || [];
  const ok = [];
  const online = new Set((await sql`SELECT student_id FROM attempts WHERE test_id=${t.id} AND NOT offline`).map((x) => x.student_id));
  const errs = []; let added = 0, updated = 0, skipped = 0;
  for (const r of rows) {
    const bad = (m) => errs.push(`வரி ${r.n} (${r.reg || '—'}): ${m}`);
    if (!r.reg) { bad('பதிவு எண் இல்லை'); continue; }
    // a student is found by registration no., mobile, or TNPSC Group 4 application no.
    const matches = find(r.reg);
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
    if (online.has(s.id)) { skipped++; bad(`${s.name} இணையவழியில் ஏற்கனவே எழுதியுள்ளார் – தவிர்க்கப்பட்டது`); continue; }
    ok.push({ sid: s.id, ...k });
  }
  // two statements for the whole part (one round trip each) – per-row queries to a distant database took over a minute
  if (ok.length) {
    const col = (f) => ok.map((x) => x[f]);
    const saved = await sql`INSERT INTO offline_scores (test_id, student_id, score, correct, wrong, minutes, status, by_admin, verified_at)
      SELECT ${t.id}, u.sid, u.score, u.correct, u.wrong, u.minutes, 'verified', true, now()
      FROM unnest(${col('sid')}::int[], ${col('score')}::numeric[], ${col('correct')}::int[], ${col('wrong')}::int[], ${col('minutes')}::int[]) AS u(sid, score, correct, wrong, minutes)
      ON CONFLICT (test_id, student_id) DO UPDATE SET score=EXCLUDED.score, correct=EXCLUDED.correct, wrong=EXCLUDED.wrong, minutes=EXCLUDED.minutes,
        status='verified', by_admin=true, note=NULL, verified_at=now(), updated_at=now()
      RETURNING student_id, score, correct, wrong, created_at, (xmax <> 0) AS existed`;
    // same as applyVerified, for all rows at once: the paper attempt counts as the full allotted time ending at entry
    await sql`INSERT INTO attempts (test_id, student_id, started_at, deadline, submitted_at, answers, score, correct, wrong, e_count, unanswered, section_scores, end_reason, offline)
      SELECT ${t.id}, u.sid, u.at - make_interval(mins => ${lim.dur}), u.at, u.at, '{}', u.score, u.correct, u.wrong, 0, ${lim.n} - u.correct - u.wrong, NULL, 'offline', true
      FROM unnest(${saved.map((o) => o.student_id)}::int[], ${saved.map((o) => o.score)}::numeric[], ${saved.map((o) => Number(o.correct) || 0)}::int[],
        ${saved.map((o) => Number(o.wrong) || 0)}::int[], ${saved.map((o) => new Date(o.created_at).toISOString())}::timestamptz[]) AS u(sid, score, correct, wrong, at)
      ON CONFLICT (test_id, student_id) DO UPDATE SET score=EXCLUDED.score, correct=EXCLUDED.correct, wrong=EXCLUDED.wrong, e_count=0,
        unanswered=EXCLUDED.unanswered, started_at=EXCLUDED.started_at WHERE attempts.offline`;
    for (const o of saved) if (o.existed) updated++; else added++;
  }
  return { added, updated, skipped, errs, seen: [...seen] };
}
