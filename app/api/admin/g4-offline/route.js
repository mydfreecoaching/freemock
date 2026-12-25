import ExcelJS from 'exceljs';
import { guard } from '@/lib/adminGuard';
import { VENUE_LABEL } from '@/lib/venues';
import { g4OffList, offText, G4M_TABS } from '@/lib/g4OfflineList';
import { G4M_LABEL, G4M_EXAMS } from '@/lib/g4Offline';

const head = (ws) => { const r = ws.getRow(1); r.font = { bold: true }; r.alignment = { wrapText: true, vertical: 'middle' }; r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EEF8' } }; };
/** Excel: in-person Group 4 mock tests for one district – venue × centre table + the student list (filtered as on the page). */
export async function GET(req) {
  const g = await guard(); if (g) return g;
  const q = new URL(req.url).searchParams;
  const f = { d: q.get('d') === 'MYD' ? 'MYD' : 'TVR', a: ['yes', 'no', 'none', 'nocentre'].includes(q.get('a')) ? q.get('a') : 'yes', g: ['yes', 'no'].includes(q.get('g')) ? q.get('g') : '',
    c: /^(TVR|MYD)\d$/.test(q.get('c') || '') ? q.get('c') : '', v: /^[A-Z0-9_]{2,20}$/.test(q.get('v') || '') ? q.get('v') : '',
    e: G4M_EXAMS.some((x) => x.date === q.get('e')) ? q.get('e') : '',
    from: /^\d{4}-\d{2}-\d{2}$/.test(q.get('from') || '') ? q.get('from') : '', to: /^\d{4}-\d{2}-\d{2}$/.test(q.get('to') || '') ? q.get('to') : '' };
  const { exam, cols, matrix, colTotals, grand, regTotal, list, byDay } = await g4OffList(f);
  const dName = G4M_TABS.find(([k]) => k === f.d)[1];
  const wb = new ExcelJS.Workbook();
  const mx = wb.addWorksheet('Venue x Centre', { views: [{ state: 'frozen', ySplit: 1, xSplit: 2 }] });
  mx.columns = [{ header: 'S.No', width: 6 }, { header: `Coaching venue ↓ / Exam centre → (${dName})`, width: 55 }, { header: 'Registered at venue', width: 12 },
    ...cols.map((o) => ({ header: `${o.place} – ${o.name}`, width: 18 })), { header: 'Total', width: 9 }, { header: '%', width: 6 }];
  matrix.forEach((r, i) => mx.addRow([i + 1, r.title, r.registered ?? '', ...r.cells, r.total, r.registered ? Math.round((r.total * 100) / r.registered) : '']));
  mx.addRow(['', 'Total', regTotal, ...colTotals, grand, '']).font = { bold: true };
  mx.addRow([]); mx.addRow(['', `Mock test ${exam.no}: ${exam.label}`]);
  head(mx); mx.getRow(1).height = 48;
  if (f.from || f.to) mx.addRow(['', `Answered between: ${f.from || 'start'} and ${f.to || 'today'}`]);
  const dw = wb.addWorksheet('Date-wise', { views: [{ state: 'frozen', ySplit: 1 }] });
  dw.columns = [{ header: 'Date', width: 12 }, ...cols.map((o) => ({ header: o.place, width: 14 })), { header: 'Total', width: 9 }];
  byDay.forEach((r) => dw.addRow([r.day.split('-').reverse().join('.'), ...r.cells, r.total]));
  dw.addRow(['Total', ...cols.map((_, j) => byDay.reduce((t, r) => t + r.cells[j], 0)), byDay.reduce((t, r) => t + r.total, 0)]).font = { bold: true };
  head(dw);
  const ws = wb.addWorksheet('Students', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = [{ header: 'S.No', width: 6 }, { header: 'Reg No', width: 16 }, { header: 'Name', width: 26 }, { header: 'Mobile', width: 13 }, { header: 'District', width: 14 },
    { header: 'Coaching venue', width: 45 }, { header: 'In-person G4 mock tests', width: 14 }, { header: 'Mock test centre', width: 50 }, { header: 'Group 4 applied', width: 10 }, { header: 'Group 4 application no.', width: 20 }, { header: 'Answered at', width: 17 }];
  list.forEach((s, i) => ws.addRow([i + 1, s.reg_no, s.name, s.mobile, s.district_other || s.district, VENUE_LABEL(s.coaching_venue), offText(s.g4_offline), G4M_LABEL(s.g4_off_centre), s.g4_applied ? 'Yes' : 'No', s.g4_app_no || '', s.answered_at || '']));
  head(ws);
  return new Response(await wb.xlsx.writeBuffer(), { headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'content-disposition': `attachment; filename="g4_mock${exam.no}_${exam.date}_${f.d}${f.v ? `_${f.v}` : ''}${f.c ? `_${f.c}` : ''}${f.from || f.to ? `_${f.from || 'start'}_to_${f.to || 'today'}` : ''}_${f.a}.xlsx"` } });
}
