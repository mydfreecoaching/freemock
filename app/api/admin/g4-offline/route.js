import ExcelJS from 'exceljs';
import { guard } from '@/lib/adminGuard';
import { VENUE_LABEL } from '@/lib/venues';
import { g4OffList, offText } from '@/lib/g4OfflineList';
import { G4M_CENTRES, G4M_LABEL, G4M_DATES, G4M_GROUPS, G4M_DFILTERS } from '@/lib/g4Offline';

const head = (ws) => { const r = ws.getRow(1); r.font = { bold: true }; r.alignment = { wrapText: true, vertical: 'middle' }; r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EEF8' } }; };
/** Excel: offline Group 4 mock test answers – Students (filtered as on the page) + Summary. */
export async function GET(req) {
  const g = await guard(); if (g) return g;
  const q = new URL(req.url).searchParams;
  const f = { d: G4M_DFILTERS.some(([k]) => k && k === q.get('d')) ? q.get('d') : '', a: ['yes', 'no', 'none', 'nocentre'].includes(q.get('a')) ? q.get('a') : '', g: ['yes', 'no'].includes(q.get('g')) ? q.get('g') : '', c: G4M_CENTRES.some((o) => o.code === q.get('c')) ? q.get('c') : '' };
  const { list, summary, centres, noCentre } = await g4OffList(f);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Students', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = [{ header: 'S.No', width: 6 }, { header: 'Reg No', width: 16 }, { header: 'Name', width: 26 }, { header: 'Mobile', width: 13 }, { header: 'District', width: 14 },
    { header: 'Coaching venue', width: 45 }, { header: 'Offline G4 mock tests', width: 14 }, { header: 'Mock test centre', width: 50 }, { header: 'Group 4 applied', width: 10 }, { header: 'Group 4 application no.', width: 20 }, { header: 'Answered at', width: 17 }];
  list.forEach((s, i) => ws.addRow([i + 1, s.reg_no, s.name, s.mobile, s.district_other || s.district, VENUE_LABEL(s.coaching_venue), offText(s.g4_offline), G4M_LABEL(s.g4_off_centre), s.g4_applied ? 'Yes' : 'No', s.g4_app_no || '', s.answered_at || '']));
  head(ws);
  const sm = wb.addWorksheet('Summary');
  sm.columns = [{ header: 'District', width: 16 }, { header: 'Students', width: 10 }, { header: 'Yes', width: 8 }, { header: 'Yes – G4 applied', width: 14 }, { header: 'Yes – not applied', width: 14 }, { header: 'No', width: 8 }, { header: 'Not answered', width: 12 }];
  summary.forEach((s) => sm.addRow([G4M_GROUPS.find(([k]) => k === s.d)?.[2] || s.d, s.total, s.yes, s.yesApplied, s.yesNotApplied, s.no, s.none]));
  head(sm);
  const cs = wb.addWorksheet('Centre-wise', { views: [{ state: 'frozen', ySplit: 1 }] });
  cs.columns = [{ header: 'S.No', width: 6 }, { header: 'Centre', width: 60 }, { header: 'Students chose', width: 14 }, { header: 'Thiruvarur students', width: 14 }, { header: 'Mayiladuthurai students', width: 14 }, { header: 'Other district students', width: 14 }, { header: 'Group 4 applied', width: 12 }];
  centres.forEach((o, i) => cs.addRow([i + 1, `${o.place} – ${o.name}`, o.total, o.tvr, o.myd, o.oth, o.applied]));
  cs.addRow(['', 'Total', ...['total', 'tvr', 'myd', 'oth', 'applied'].map((k) => centres.reduce((t, o) => t + o[k], 0))]).font = { bold: true };
  cs.addRow([]); cs.addRow(['', `Dates: ${G4M_DATES.join(', ')} (same centre all three days)`]);
  if (noCentre) cs.addRow(['', `Said yes earlier but no centre chosen yet: ${noCentre}`]);
  head(cs);
  return new Response(await wb.xlsx.writeBuffer(), { headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'content-disposition': `attachment; filename="g4_offline_mock_${f.c || f.d || 'MYD_TVR'}_${f.a || 'all'}.xlsx"` } });
}
