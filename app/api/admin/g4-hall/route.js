import ExcelJS from 'exceljs';
import { guard } from '@/lib/adminGuard';
import { ensureSchema } from '@/lib/db';
import { VENUE_LABEL } from '@/lib/venues';
import { DISTRICT_EN } from '@/lib/util';
import { g4HallList, g4htFilters } from '@/lib/g4HallList';

const fmt = (t) => t ? new Date(t).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

/** Excel: Group 4 hall-ticket numbers entered by students (s=yes) or applicants still to enter (s=no). */
export async function GET(req) {
  const g = await guard(); if (g) return g;
  await ensureSchema();
  const u = new URL(req.url).searchParams;
  const f = g4htFilters((k) => u.get(k) || '');
  const { list } = await g4HallList(f);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(f.s === 'yes' ? 'Hall ticket entered' : 'Not entered', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = [
    { header: 'S.No', width: 6 }, { header: 'Reg No', width: 16 }, { header: 'Name', width: 26 }, { header: 'Mobile', width: 13 }, { header: 'DOB', width: 11 },
    { header: 'District', width: 22 }, { header: 'Coaching venue', width: 34 }, { header: 'Group 4 application no.', width: 20 },
    { header: 'Group 4 hall ticket no.', width: 20 }, { header: f.s === 'yes' ? 'Entered at' : 'Said "not yet" at', width: 18 },
  ];
  ws.getRow(1).font = { bold: true };
  list.forEach((r, i) => ws.addRow([i + 1, r.reg_no, r.name, r.mobile, r.dob ? String(r.dob instanceof Date ? r.dob.toISOString().slice(0, 10) : r.dob).split('-').reverse().join('/') : '',
    r.district_other ? `${r.district} – ${r.district_other}` : `${r.district} – ${DISTRICT_EN[r.district] || ''}`, VENUE_LABEL(r.coaching_venue), r.g4_app_no || '',
    r.g4_hall_ticket || '', fmt(f.s === 'yes' ? r.g4_ht_at : r.g4_ht_deferred_at)]));
  const buf = await wb.xlsx.writeBuffer();
  const name = `g4_hall_tickets_${f.s === 'yes' ? 'entered' : 'pending'}${f.d ? '_' + f.d : ''}.xlsx`;
  return new Response(buf, { headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'content-disposition': `attachment; filename="${name}"` } });
}
