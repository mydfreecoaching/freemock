'use client';
import { useState } from 'react';

const cellText = (v) => {
  if (v == null) return '';
  if (typeof v === 'object' && !(v instanceof Date)) return String(v.result ?? v.text ?? (v.richText ? v.richText.map((x) => x.text).join('') : '')).trim();
  return String(v).trim();
};
const PART = 200;

/**
 * Admin: paper-test marks from Excel. The sheet is read here in the browser and sent 100 rows at a time, so a large
 * all-centres sheet never runs into the server's upload size or time limit.
 */
export default function OfflineUpload({ testId }) {
  const [msg, setMsg] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function go(e) {
    e.preventDefault();
    const file = e.target.file.files[0];
    if (!file) return;
    setBusy(true); setErr(''); setMsg('கோப்பைப் படிக்கிறது…');
    let done = 0;
    try {
      const ExcelJS = (await import('exceljs')).default;
      const wb = new ExcelJS.Workbook();
      try { await wb.xlsx.load(await file.arrayBuffer()); } catch { throw new Error('கோப்பைப் படிக்க இயலவில்லை – .xlsx (Excel) கோப்பைப் பதிவேற்றவும்.'); }
      const ws = wb.worksheets[0];
      const hdr = {};
      ws.getRow(1).eachCell((c, i) => { hdr[i] = cellText(c.value).toLowerCase(); });
      const col = (re, def) => Number(Object.keys(hdr).find((i) => re.test(hdr[i]))) || def;
      const cReg = col(/பதிவு|reg|mobile|கைபேசி|விண்ணப்ப|appl/, 2), cOk = col(/சரி|correct/, 3), cBad = col(/தவறான|wrong/, 0);
      const rows = [];
      ws.eachRow((row, n) => {
        if (n === 1) return;
        const reg = cellText(row.getCell(cReg).value).toUpperCase().replace(/\s+/g, '');
        const c = cellText(row.getCell(cOk).value), w = cBad ? cellText(row.getCell(cBad).value) : '';
        if (!reg && !c) return;
        rows.push({ n, reg, c, w });
      });
      if (!rows.length) throw new Error('கோப்பில் விவரங்கள் இல்லை.');
      if (rows.length > 5000) throw new Error('ஒரு முறை 5000 வரிகள் வரை மட்டும்.');
      let added = 0, updated = 0, seen = []; const errs = [];
      for (let p = 0; p < rows.length; p += PART) {
        setMsg(`சேர்க்கிறது… ${Math.min(p + PART, rows.length)} / ${rows.length} வரிகள்`);
        const r = await fetch('/api/admin/offline/upload', { method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ test_id: testId, rows: rows.slice(p, p + PART), seen }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.result) throw new Error(`${j.error || `சேவையகப் பிழை (${r.status})`}`);
        added += j.result.added; updated += j.result.updated; errs.push(...j.result.errs); seen = j.result.seen;
        done = p + PART;
      }
      const head = `✅ ${added} புதியவை சேர்க்கப்பட்டன${updated ? `, ${updated} புதுப்பிக்கப்பட்டன` : ''} – தரவரிசையில் இணைக்கப்பட்டது (கோப்பில் ${rows.length} வரிகள்).`;
      if (!errs.length) { setMsg(`${head}\nபக்கம் புதுப்பிக்கப்படுகிறது…`); setTimeout(() => window.location.reload(), 1200); }
      else setMsg(`${head}\n⚠️ ${errs.length} வரிகள் சேர்க்கப்படவில்லை:\n${errs.slice(0, 100).join('\n')}${errs.length > 100 ? `\n… மேலும் ${errs.length - 100}` : ''}`);
    } catch (x) {
      setMsg('');
      setErr(`${x.message || 'பிழை ஏற்பட்டது.'}${done ? `\n(முதல் ${done} வரிகள் சேமிக்கப்பட்டன; அதே கோப்பை மீண்டும் பதிவேற்றினால் இரட்டிப்பாகாமல் மீதி சேரும்.)` : ''}`);
    }
    setBusy(false);
  }
  return (
    <form onSubmit={go}>
      <input type="file" name="file" accept=".xlsx" required />
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}
      <button disabled={busy} style={{ marginTop: 8 }}>{busy ? 'செயல்படுகிறது…' : 'பதிவேற்று / Upload'}</button>
    </form>
  );
}
