import ExcelJS from 'exceljs';
import { sql, ensureSchema } from '@/lib/db';
import { guard } from '@/lib/adminGuard';
import { recordSession } from '@/lib/coaching';

const pad = (n) => String(n).padStart(2, '0');
const cellText = (v) => {
  if (v == null) return '';
  if (v instanceof Date) return v;
  if (typeof v === 'object') return String(v.result ?? v.text ?? (v.richText ? v.richText.map((x) => x.text).join('') : '')).trim();
  return typeof v === 'number' ? v : String(v).trim();
};
/** Excel date cell / 28.12.2026 / 28-12-2026 / 28/12/26 / 2026-12-28 → 'YYYY-MM-DD' */
function parseDay(v) {
  if (v instanceof Date) return `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`;
  if (typeof v === 'number') { const d = new Date(Math.round((v - 25569) * 864e5)); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})$/); if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${pad(m[2])}-${pad(m[1])}`;
  return '';
}
/** Excel time / 0.4166 / '10:00' / '10.00' / '2:30 PM' / '2 PM' → 'HH:MM' */
function parseTime(v) {
  if (v instanceof Date) return `${pad(v.getUTCHours())}:${pad(v.getUTCMinutes())}`;
  if (typeof v === 'number' && v < 1) { const t = Math.round(v * 1440); return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`; }
  const m = String(v).trim().toUpperCase().match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(AM|PM|A\.M\.|P\.M\.)?$/);
  if (!m) return '';
  let h = Number(m[1]); const mi = Number(m[2] || 0), ap = m[3]?.[0];
  if (ap === 'P' && h < 12) h += 12; if (ap === 'A' && h === 12) h = 0;
  return h < 24 && mi < 60 ? `${pad(h)}:${pad(mi)}` : '';
}

/**
 * Admin: many faculty class records at once from Excel (template: Date | Course ID | Faculty mobile | Subject | Topic | From | To | Hours).
 * Every row goes through the same checks as the single "record a class" form; rows with problems are listed and skipped.
 */
export async function POST(req) {
  const g = await guard(); if (g) return g;
  await ensureSchema();
  const fd = await req.formData();
  const file = fd.get('file');
  if (!file || typeof file === 'string' || !file.size) return Response.json({ error: 'Excel கோப்பைத் தேர்வு செய்யவும்.' }, { status: 400 });
  if (file.size > 4 * 1024 * 1024) return Response.json({ error: 'கோப்பு 4 MB-க்குள் இருக்க வேண்டும்.' }, { status: 400 });
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(Buffer.from(await file.arrayBuffer())); } catch { return Response.json({ error: 'கோப்பைப் படிக்க இயலவில்லை – .xlsx (Excel) கோப்பைப் பதிவேற்றவும்.' }, { status: 400 }); }
  const ws = wb.worksheets[0];
  const hdr = {};
  ws.getRow(1).eachCell((c, i) => { hdr[i] = String(cellText(c.value)).toLowerCase(); });
  const col = (re, def) => Number(Object.keys(hdr).find((i) => re.test(hdr[i]))) || def;
  const C = { day: col(/தேதி|date/, 1), course: col(/வகுப்பு|course/, 2), fac: col(/பயிற்றுநர்|faculty|mobile/, 3), subject: col(/^பாடம்|subject/, 4),
    topic: col(/பாடப்பகுதி|topic/, 5), from: col(/தொடக்கம்|from/, 6), to: col(/முடிவு|\bto\b/, 7), hrs: col(/மணி|hours/, 8) };
  const rows = [];
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const get = (k) => cellText(row.getCell(C[k]).value);
    const r = { n, day: get('day'), course: get('course'), fac: get('fac'), subject: get('subject'), topic: get('topic'), from: get('from'), to: get('to'), hrs: get('hrs') };
    if (![r.day, r.course, r.fac, r.subject, r.topic].some((x) => x !== '')) return; // empty row
    rows.push(r);
  });
  if (!rows.length) return Response.json({ error: 'கோப்பில் விவரங்கள் இல்லை.' }, { status: 400 });
  if (rows.length > 1000) return Response.json({ error: 'ஒரு முறை 1000 வரிகள் வரை மட்டும்.' }, { status: 400 });

  const fac = await sql`SELECT id, name, mobile FROM faculty WHERE status='approved'`;
  const courses = await sql`SELECT id, name FROM coaching_courses WHERE active`;
  const errs = []; let added = 0;
  for (const r of rows) {
    const day = parseDay(r.day);
    const bad = (m) => errs.push(`வரி ${r.n}${day ? ` (${day.split('-').reverse().join('.')})` : ''}: ${m}`);
    if (!day) { bad(`தேதி தவறு (${r.day instanceof Date ? '' : r.day || 'காலி'}) – 28.12.2026 போல உள்ளிடவும்`); continue; }
    const cs = String(r.course).trim();
    const c = courses.find((x) => String(x.id) === cs.replace(/\.0+$/, '')) || courses.find((x) => x.name.trim() === cs);
    if (!c) { bad(`வகுப்பு எண் "${cs || 'காலி'}" செயலிலுள்ள வகுப்புகளில் இல்லை`); continue; }
    const mob = String(r.fac).replace(/\D/g, '').slice(-10);
    const f = (mob.length === 10 && fac.find((x) => x.mobile === mob)) || fac.find((x) => x.name.trim().toLowerCase() === String(r.fac).trim().toLowerCase());
    if (!f) { bad(`பயிற்றுநர் "${r.fac || 'காலி'}" – ஒப்புதல் பெற்ற பயிற்றுநர் கைபேசி எண் இல்லை`); continue; }
    const from = parseTime(r.from), to = parseTime(r.to);
    if (!from || !to) { bad(`நேரம் தவறு (${r.from instanceof Date ? '' : r.from || 'காலி'} – ${r.to instanceof Date ? '' : r.to || 'காலி'}) – 10:00 / 2:30 PM போல`); continue; }
    const res = await recordSession(f.id, { course: c.id, day, t_from: from, t_to: to, hrs: r.hrs === '' ? '' : String(r.hrs), subject: String(r.subject), topic: String(r.topic) }, { byAdmin: true });
    if (res.error) { bad(`${f.name}: ${res.error}`); continue; }
    added++;
  }
  const head = `✅ ${added} வகுப்புப் பதிவுகள் சேர்க்கப்பட்டன (மொத்த வரிகள் ${rows.length}).`;
  if (!errs.length) return Response.json({ message: head, reload: true });
  return Response.json({ message: `${head}\n⚠️ ${errs.length} வரிகள் சேர்க்கப்படவில்லை – திருத்தி அந்த வரிகளை மட்டும் மீண்டும் பதிவேற்றவும்:\n${errs.slice(0, 80).join('\n')}${errs.length > 80 ? `\n… மேலும் ${errs.length - 80}` : ''}` });
}
