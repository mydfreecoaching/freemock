import ExcelJS from 'exceljs';
import { sql, ensureSchema } from '@/lib/db';
import { guard } from '@/lib/adminGuard';
import { DISTRICTS, PREFIX } from '@/lib/util';
import { venueOptions, VENUE_LABEL, validVenue, G4_APP_RE } from '@/lib/venues';
import { HALL_RE } from '@/lib/profile';
import { FIELDS, FILL_LABEL } from '@/lib/studentFillCols';

const pad = (n) => String(n).padStart(2, '0');
const txt = (v) => {
  if (v == null) return '';
  if (v instanceof Date) return v;
  if (typeof v === 'object') return String(v.result ?? v.text ?? (v.richText ? v.richText.map((x) => x.text).join('') : '')).trim();
  return String(v).trim();
};
/** Simple CSV reader (quotes, commas, newlines in quotes, BOM). */
function parseCsv(s) {
  s = s.replace(/^\uFEFF/, '');
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
/** Excel date / 05.05.2000 / 05/05/2000 / 2000-05-05 → 'YYYY-MM-DD' */
function parseDob(v) {
  if (v instanceof Date) return `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`;
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/); if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  return null;
}
const norm = (s) => String(s || '').replace(/\s+/g, '').toUpperCase();
const empty = (v) => v == null || String(v).trim() === '';


/**
 * Admin: upload the students Excel/CSV again after filling missing details. Matched by Reg No (else mobile).
 * Only EMPTY details of the student are filled – anything already saved is never changed; differences are reported.
 */
export async function POST(req) {
  const g = await guard(); if (g) return g;
  await ensureSchema();
  // The admin page reads the file in the browser (a full Excel with photos is far larger than the server's upload limit)
  // and sends only the needed columns as JSON, in parts: { header, rows, first } → structured result for that part.
  if ((req.headers.get('content-type') || '').includes('application/json')) {
    const j = await req.json().catch(() => null);
    if (!j || !Array.isArray(j.header) || !Array.isArray(j.rows) || j.rows.length > 2000) return Response.json({ error: 'தவறான கோரிக்கை.' }, { status: 400 });
    return fillTable([j.header, ...j.rows], Number(j.first) || 2, true);
  }
  const fd = await req.formData();
  const file = fd.get('file');
  if (!file || typeof file === 'string' || !file.size) return Response.json({ error: 'Excel / CSV கோப்பைத் தேர்வு செய்யவும்.' }, { status: 400 });
  if (file.size > 30 * 1024 * 1024) return Response.json({ error: 'கோப்பு 30 MB-க்குள் இருக்க வேண்டும். புகைப்படங்கள் இல்லாத CSV / Excel பகுதியைப் பதிவேற்றவும்.' }, { status: 400 });
  const buf = Buffer.from(await file.arrayBuffer());
  let table;
  if (/\.csv$/i.test(file.name || '') || buf.slice(0, 2).toString() !== 'PK') table = parseCsv(buf.toString('utf8'));
  else {
    const wb = new ExcelJS.Workbook();
    try { await wb.xlsx.load(buf); } catch { return Response.json({ error: 'கோப்பைப் படிக்க இயலவில்லை – .xlsx அல்லது .csv கோப்பைப் பதிவேற்றவும்.' }, { status: 400 }); }
    const ws = wb.worksheets[0]; table = [];
    ws.eachRow({ includeEmpty: true }, (row, n) => { const a = []; for (let i = 1; i <= ws.columnCount; i++) a.push(txt(row.getCell(i).value)); table[n - 1] = a; });
  }
  return fillTable(table, 0, false);
}

/** table = rows incl. the header row; first = sheet line number of the row after the header (0 → header's own position + 1). */
async function fillTable(table, first, structured) {
  const hi = table.findIndex((r) => r && r.some((c) => FIELDS.reg.test(String(c))));
  if (hi < 0) return Response.json({ error: '"Reg No" தலைப்பு உள்ள நெடுவரிசை கிடைக்கவில்லை. மாணவர் பக்கத்தில் பதிவிறக்கிய Excel / CSV கோப்பையே பதிவேற்றவும்.' }, { status: 400 });
  const H = table[hi].map((c) => String(c || '').trim());
  const col = {};
  for (const [k, re] of Object.entries(FIELDS)) { const i = H.findIndex((h) => re.test(h)); if (i >= 0) col[k] = i; }
  const body = table.slice(hi + 1).map((r, i) => ({ r, line: (first || hi + 2) + i })).filter(({ r }) => r && r.some((c) => !empty(c instanceof Date ? 'x' : c)));
  if (!body.length) return Response.json({ error: 'கோப்பில் மாணவர் வரிகள் இல்லை.' }, { status: 400 });

  const students = await sql`SELECT id, reg_no, old_reg_no, mobile, name, email, to_char(dob,'YYYY-MM-DD') dob, district, district_other, coaching_venue,
    g4_applied, g4_app_no, g4_hall_ticket, g2_applied, g2_app_no, g2_hall_ticket FROM students`;
  const byReg = new Map(), byMob = new Map();
  for (const s of students) { byReg.set(norm(s.reg_no), s); if (s.old_reg_no) byReg.set(norm(s.old_reg_no), s); byMob.set(s.mobile, s); }

  const stat = { rows: body.length, students: 0, fields: 0, same: 0 };
  const per = {}; const notFound = [], bad = [], differ = [];
  const count = (k) => { per[k] = (per[k] || 0) + 1; stat.fields++; };

  for (let ri = 0; ri < body.length; ri++) {
    const { r, line } = body[ri];
    const get = (k) => (col[k] == null ? '' : r[col[k]] instanceof Date ? r[col[k]] : String(r[col[k]] ?? '').trim());
    const reg = get('reg'), mob = String(get('mobile')).replace(/\D/g, '').slice(-10);
    const s = (reg && byReg.get(norm(reg))) || (mob.length === 10 && byMob.get(mob));
    if (!s) { notFound.push(`வரி ${line}: ${reg || mob || '—'}`); continue; }
    const set = {}; const who = `வரி ${line} (${s.reg_no})`;
    const fill = (k, current, value, apply, eq = (a, b) => norm(a) === norm(b)) => {
      if (empty(value)) return;
      if (!empty(current)) { if (!eq(current, value)) differ.push(`${who} ${FILL_LABEL[k]}: பதிவில் "${k === 'venue' ? VENUE_LABEL(current) : current}", Excel-இல் "${value instanceof Date ? parseDob(value) : value}" – மாற்றவில்லை`); else stat.same++; return; }
      const err = apply(value);
      if (err) bad.push(`${who} ${FILL_LABEL[k]} "${value instanceof Date ? parseDob(value) : value}": ${err}`); else count(k);
    };
    fill('name', s.name, get('name'), (v) => { if (String(v).length < 2) return 'குறைந்தது 2 எழுத்துகள்'; set.name = String(v).slice(0, 100); });
    fill('email', s.email, get('email'), (v) => { const e = String(v).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return 'சரியான மின்னஞ்சல் இல்லை'; set.email = e.slice(0, 120); });
    fill('dob', s.dob, get('dob'), (v) => { const d = parseDob(v); if (!d || d < '1950-01-01' || d > '2015-12-31') return '05.05.2000 போல உள்ளிடவும்'; set.dob = d; }, (a, b) => a === parseDob(b));
    const dcell = get('district');
    fill('district', s.district, dcell, (v) => {
      const [ta, rest] = String(v).split(/\s+[–-]\s+/);
      const d = DISTRICTS.find((x) => x === ta.trim()) || DISTRICTS.find((x) => norm(x) === norm(v));
      if (!d) return 'மாவட்டப் பெயர் பட்டியலில் இல்லை';
      set.district = d; if (PREFIX[d] === 'OTH' && rest && !s.district_other) set.district_other = rest.trim().slice(0, 60);
    }, (a, b) => norm(a) === norm(String(b).split(/\s+[–-]\s+/)[0]));
    const dcode = PREFIX[set.district || s.district];
    const venueCode = (v) => { const t = String(v).trim(); return t === s.coaching_venue || t === VENUE_LABEL(s.coaching_venue) ? s.coaching_venue : venueOptions(dcode).find((o) => o.code === t || VENUE_LABEL(o.code) === t || o.title === t)?.code; };
    fill('venue', s.coaching_venue, get('venue'), (v) => {
      const code = venueCode(v);
      if (!code || !validVenue(dcode, code)) return 'மாணவரின் மாவட்டத்துக்கான பயிற்சி இடம் இல்லை';
      set.coaching_venue = code;
    }, (a, b) => venueCode(b) === a);
    const appNo = (v) => String(v).replace(/\s+/g, '').toUpperCase();
    fill('g4app', s.g4_app_no, get('g4app'), (v) => { if (!G4_APP_RE.test(appNo(v))) return '5–25 எழுத்து / எண்கள்'; set.g4_app_no = appNo(v); set.g4_applied = true; });
    fill('g4ht', s.g4_hall_ticket, get('g4ht'), (v) => { if (!HALL_RE.test(appNo(v))) return '4–25 எழுத்து / எண்கள்'; set.g4_hall_ticket = appNo(v); set.g4_applied = true; });
    fill('g2app', s.g2_app_no, get('g2app'), (v) => { if (!G4_APP_RE.test(appNo(v))) return '5–25 எழுத்து / எண்கள்'; set.g2_app_no = appNo(v); set.g2_applied = true; });
    fill('g2ht', s.g2_hall_ticket, get('g2ht'), (v) => { if (!HALL_RE.test(appNo(v))) return '4–25 எழுத்து / எண்கள்'; set.g2_hall_ticket = appNo(v); set.g2_applied = true; });
    if (!Object.keys(set).length) continue;
    if (set.g4_hall_ticket) set.g4_ht_at = new Date();
    if (set.g4_app_no && !s.g4_applied) set.g4_at = new Date();
    await sql`UPDATE students SET ${sql(set)} WHERE id=${s.id}`;
    stat.students++;
  }
  if (structured) return Response.json({ result: { stat, per, bad, differ, notFound } });
  const lines = [`✅ ${stat.students} மாணவர்களுக்கு ${stat.fields} விடுபட்ட விவரங்கள் சேர்க்கப்பட்டன (கோப்பில் ${stat.rows} வரிகள்).`];
  const pk = Object.entries(per).map(([k, n]) => `${FILL_LABEL[k]} ${n}`).join(' · ');
  if (pk) lines.push(`   ${pk}`);
  const sec = (t, a) => { if (a.length) lines.push('', `${t} (${a.length}):`, ...a.slice(0, 60), ...(a.length > 60 ? [`… மேலும் ${a.length - 60}`] : [])); };
  sec('⚠️ தவறான வடிவம் – சேர்க்கப்படவில்லை', bad);
  sec('ℹ️ ஏற்கனவே வேறு விவரம் உள்ளது – மாற்றப்படவில்லை (தேவையெனில் மாணவர் விவரத்தில் திருத்தவும்)', differ);
  sec('❓ பதிவு எண் / கைபேசி பொருந்தவில்லை', notFound);
  return Response.json({ message: lines.join('\n') });
}
