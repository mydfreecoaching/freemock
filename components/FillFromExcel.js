'use client';
import { useState } from 'react';
import { FIELDS, FILL_LABEL } from '@/lib/studentFillCols';

const pad = (n) => String(n).padStart(2, '0');
const cellStr = (v) => {
  if (v == null) return '';
  if (v instanceof Date) return `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`;
  if (typeof v === 'object') return String(v.result ?? v.text ?? (v.richText ? v.richText.map((x) => x.text).join('') : v.hyperlink ?? '')).trim();
  return String(v).trim();
};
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
const PART = 500;

/**
 * Admin: fill students' missing details from the downloaded Excel / CSV. The file is read here in the browser (a full Excel
 * with photos is tens of MB – too large to upload); only the needed columns go to the server, 500 rows at a time.
 */
export default function FillFromExcel() {
  const [msg, setMsg] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function go(e) {
    e.preventDefault();
    const file = e.target.file.files[0];
    if (!file) return;
    setBusy(true); setErr(''); setMsg('கோப்பைப் படிக்கிறது…');
    try {
      let table = [];
      const buf = await file.arrayBuffer();
      const head = new Uint8Array(buf.slice(0, 2));
      if (/\.csv$/i.test(file.name) || !(head[0] === 0x50 && head[1] === 0x4b)) table = parseCsv(new TextDecoder('utf-8').decode(buf));
      else {
        const ExcelJS = (await import('exceljs')).default;
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(buf);
        const ws = wb.worksheets[0];
        ws.eachRow({ includeEmpty: true }, (row, n) => { const a = []; for (let i = 1; i <= ws.columnCount; i++) a.push(cellStr(row.getCell(i).value)); table[n - 1] = a; });
      }
      const hi = table.findIndex((r) => r && r.some((c) => FIELDS.reg.test(String(c))));
      if (hi < 0) throw new Error('"Reg No" தலைப்பு உள்ள நெடுவரிசை கிடைக்கவில்லை. மாணவர் பக்கத்தில் பதிவிறக்கிய Excel / CSV கோப்பையே பதிவேற்றவும்.');
      const H = table[hi].map((c) => String(c || '').trim());
      const keep = []; // only the columns the server uses
      for (const re of Object.values(FIELDS)) { const i = H.findIndex((h) => re.test(h)); if (i >= 0 && !keep.includes(i)) keep.push(i); }
      const header = keep.map((i) => H[i]);
      const rows = table.slice(hi + 1).map((r) => keep.map((i) => (r ? r[i] ?? '' : '')));
      if (!rows.some((r) => r.some((c) => c !== ''))) throw new Error('கோப்பில் மாணவர் வரிகள் இல்லை.');
      const all = { stat: { rows: 0, students: 0, fields: 0 }, per: {}, bad: [], differ: [], notFound: [] };
      for (let p = 0; p < rows.length; p += PART) {
        setMsg(`சேர்க்கிறது… ${Math.min(p + PART, rows.length)} / ${rows.length} வரிகள்`);
        const r = await fetch('/api/admin/students/fill', { method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ header, rows: rows.slice(p, p + PART), first: hi + 2 + p }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.result) {
          if (j.error === 'கோப்பில் மாணவர் வரிகள் இல்லை.') continue; // an all-blank part
          throw new Error(j.error || `சேவையகப் பிழை (${r.status}) – ${p} வரிகள் வரை சேர்க்கப்பட்டன; மீண்டும் பதிவேற்றினால் மீதி சேரும்.`);
        }
        const x = j.result;
        for (const k of ['rows', 'students', 'fields']) all.stat[k] += x.stat[k] || 0;
        for (const [k, n] of Object.entries(x.per)) all.per[k] = (all.per[k] || 0) + n;
        for (const k of ['bad', 'differ', 'notFound']) all[k].push(...x[k]);
      }
      const lines = [`✅ ${all.stat.students} மாணவர்களுக்கு ${all.stat.fields} விடுபட்ட விவரங்கள் சேர்க்கப்பட்டன (கோப்பில் ${all.stat.rows} வரிகள்).`];
      const pk = Object.entries(all.per).map(([k, n]) => `${FILL_LABEL[k]} ${n}`).join(' · ');
      if (pk) lines.push(`   ${pk}`);
      const sec = (t, a) => { if (a.length) lines.push('', `${t} (${a.length}):`, ...a.slice(0, 100), ...(a.length > 100 ? [`… மேலும் ${a.length - 100}`] : [])); };
      sec('⚠️ தவறான வடிவம் – சேர்க்கப்படவில்லை', all.bad);
      sec('ℹ️ ஏற்கனவே வேறு விவரம் உள்ளது – மாற்றப்படவில்லை (தேவையெனில் மாணவர் விவரத்தில் திருத்தவும்)', all.differ);
      sec('❓ பதிவு எண் / கைபேசி பொருந்தவில்லை', all.notFound);
      setMsg(lines.join('\n'));
    } catch (x) { setMsg(''); setErr(x.message || 'பிழை ஏற்பட்டது. மீண்டும் முயற்சிக்கவும்.'); }
    setBusy(false);
  }
  return (
    <form onSubmit={go}>
      <input type="file" name="file" accept=".xlsx,.csv" required />
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}
      <button disabled={busy} style={{ marginTop: 8 }}>{busy ? 'செயல்படுகிறது…' : 'பதிவேற்று / Upload'}</button>
    </form>
  );
}
