'use client';
import { useState } from 'react';

/**
 * Admin: one Excel of every student in the current filter, with passport photos – built in the browser from the
 * server's 400-row parts (a single server file of thousands of photos would be too large to download).
 */
export default function AllPhotosExcel({ qs = '', total = 0, name = 'students_with_photos' }) {
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true); setMsg('தயாராகிறது…');
    try {
      const ExcelJS = (await import('exceljs')).default;
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet('Students', { views: [{ state: 'frozen', ySplit: 1 }] });
      let pages = 1, done = 0;
      for (let p = 1; p <= pages; p++) {
        const r = await fetch(`/api/admin/students?${qs}${qs ? '&' : ''}fmt=json&p=${p}`);
        if (!r.ok) throw new Error('பதிவிறக்கம் தோல்வி – மீண்டும் முயற்சிக்கவும்.');
        const j = await r.json();
        if (p === 1) { pages = j.pages; ws.columns = j.cols; ws.getRow(1).font = { bold: true }; ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3E3D3' } }; }
        j.rows.forEach((cells, i) => {
          const row = ws.addRow(cells);
          row.height = 78; row.alignment = { vertical: 'middle', wrapText: true };
          if (j.photos[i]) {
            const img = wb.addImage({ base64: j.photos[i], extension: 'jpeg' });
            ws.addImage(img, { tl: { col: 1.1, row: row.number - 1 + 0.06 }, ext: { width: 72, height: 93 }, editAs: 'oneCell' });
          }
        });
        done += j.rows.length;
        setMsg(`${done} / ${j.total} தேர்வர்கள்…`);
      }
      setMsg('Excel கோப்பு உருவாகிறது…');
      const buf = await wb.xlsx.writeBuffer();
      const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      const a = document.createElement('a'); a.href = url; a.download = `${name}.xlsx`; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setMsg(`✅ ${done} தேர்வர்கள் – பதிவிறக்கம் முடிந்தது.`);
    } catch (e) { setMsg(`⚠️ ${e.message || 'பிழை'}`); }
    setBusy(false);
  }
  return (
    <span className="row" style={{ gap: 8, display: 'inline-flex', alignItems: 'center' }}>
      <button type="button" className="btn" disabled={busy || !total} onClick={go}>📊 முழுப் பட்டியல் – ஒரே Excel (புகைப்படங்களுடன்{total ? `, ${total} பேர்` : ''})</button>
      {msg && <span className="small">{msg}</span>}
    </span>
  );
}
