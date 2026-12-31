import { twText } from '@/lib/typewriting';
import { examsText } from '@/lib/study';
import { sourceText } from '@/lib/classSource';
import ExcelJS from 'exceljs';
import { sql } from '@/lib/db';
import { guard } from '@/lib/adminGuard';
import { DISTRICT_EN, GENDER_LABEL, PRIORITY_LABEL } from '@/lib/util';
import { studentList, XLSX_PAGE, listFilters } from '@/lib/studentList';
import { VENUE_LABEL } from '@/lib/venues';

const COLS = [
    { header: 'S.No', width: 6 }, { header: 'Photo', width: 12 }, { header: 'Reg No', width: 16 }, { header: 'Name', width: 26 },
    { header: 'Mobile', width: 13 }, { header: 'Email', width: 28 }, { header: 'DOB', width: 11 }, { header: 'Gender', width: 9 },
    { header: 'Community', width: 11 }, { header: 'District', width: 18 }, { header: 'Qualification', width: 18 }, { header: 'Priority', width: 22 }, { header: 'Coaching venue', width: 34 }, { header: 'Typewriting / shorthand', width: 26 }, { header: 'Group 2/2A applied', width: 10 }, { header: 'Group 2/2A application no.', width: 20 }, { header: 'Group 2/2A hall ticket no.', width: 20 }, { header: 'Group 4 applied', width: 10 }, { header: 'Group 4 application no.', width: 20 }, { header: 'Group 4 hall ticket no.', width: 20 }, { header: 'Heard about classes via', width: 30 }, { header: 'Exams preparing for', width: 30 }, { header: 'Study place', width: 24 }, { header: 'How preparing / experience', width: 50 }, { header: 'Registered on', width: 13 },
  ];

/** One student's cells, in COLS order. */
const cellsOf = (r, i, page) => {
  return [(page - 1) * XLSX_PAGE + i + 1, r.has_photo ? '' : 'No photo', r.reg_no, r.name, r.mobile, r.email || '', r.dob,
      GENDER_LABEL[r.gender] || '', r.community || '', r.district_other ? `${r.district} – ${r.district_other}` : `${r.district} – ${DISTRICT_EN[r.district] || ''}`, r.qualification || '',
      (r.priority || []).map((p) => (p === 'OTHER' ? `Other: ${r.priority_other || ''}` : PRIORITY_LABEL[p] || p)).join('; '), VENUE_LABEL(r.coaching_venue), twText(r), r.g2_applied ? 'Yes' : r.g2_applied === false ? 'No' : '', r.g2_app_no || '', r.g2_hall_ticket || '', r.g4_applied ? 'Yes' : r.g4_applied === false ? 'No' : '', r.g4_app_no || '', r.g4_hall_ticket || '', sourceText(r), examsText(r), r.study_place || '', r.study_note || '', r.reg_at];
};

/** Excel of registered students with their passport photos embedded (400 per file: ?p=1,2,…). */
export async function GET(req) {
  const g = await guard(); if (g) return g;
  const u = new URL(req.url).searchParams;
  const f = listFilters((k) => u.get(k) || '');
  const page = Math.max(1, Number(u.get('p')) || 1);
  const all = await studentList(f);
  const rows = all.slice((page - 1) * XLSX_PAGE, page * XLSX_PAGE);
  const ids = rows.filter((r) => r.has_photo).map((r) => r.id);
  const photos = ids.length ? await sql`SELECT student_id, thumb FROM student_photos WHERE student_id = ANY(${ids})` : [];
  const thumb = Object.fromEntries(photos.map((p) => [p.student_id, p.thumb]));

  if (u.get('fmt') === 'json') {
    // for the browser-built "all students with photos" Excel: this part's rows + photos as base64 (no file-size limit on the download)
    return Response.json({ total: all.length, pages: Math.max(1, Math.ceil(all.length / XLSX_PAGE)), cols: COLS,
      rows: rows.map((r, i) => cellsOf(r, i, page)), photos: rows.map((r) => (thumb[r.id] ? Buffer.from(thumb[r.id]).toString('base64') : null)) });
  }
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Students', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = COLS;
  ws.getRow(1).font = { bold: true }; ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3E3D3' } };
  rows.forEach((r, i) => {
    const row = ws.addRow(cellsOf(r, i, page));
    row.height = 78; row.alignment = { vertical: 'middle', wrapText: true };
    if (thumb[r.id]) {
      const img = wb.addImage({ buffer: thumb[r.id], extension: 'jpeg' });
      ws.addImage(img, { tl: { col: 1.1, row: row.number - 1 + 0.06 }, ext: { width: 72, height: 93 }, editAs: 'oneCell' });
    }
  });
  const buf = await wb.xlsx.writeBuffer();
  const name = `students${f.d ? '_' + DISTRICT_EN[f.d].replace(/\W+/g, '') : ''}${f.y ? '_' + f.y : ''}${all.length > XLSX_PAGE ? '_part' + page : ''}.xlsx`;
  return new Response(buf, { headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'content-disposition': `attachment; filename="${name}"` } });
}
