import ExcelJS from 'exceljs';
import { sql, ensureSchema } from '@/lib/db';
import { guard } from '@/lib/adminGuard';
import { activeCourses, daysText, slotLabel, dmy, isoDay } from '@/lib/coaching';
import { courseDistrict, facultyInDistrict } from '@/lib/facultyProfile';
import { getSubjects } from '@/lib/subjects';

const head = (ws) => { const r = ws.getRow(1); r.font = { bold: true }; r.alignment = { wrapText: true, vertical: 'middle' }; r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EEF8' } }; };

/** Excel template for bulk faculty class records (sheet 1 = rows to fill; other sheets = course IDs, faculty mobiles, subjects). ?d=MYD|TVR */
export async function GET(req) {
  const g = await guard(); if (g) return g;
  await ensureSchema();
  const d = new URL(req.url).searchParams.get('d');
  const dist = ['MYD', 'TVR'].includes(d) ? d : '';
  const courses = (await activeCourses()).filter((c) => !dist || courseDistrict(c) === dist);
  const fac = (await sql`SELECT id, name, mobile, district, teach_districts FROM faculty WHERE status='approved' AND active ORDER BY name`).filter((x) => facultyInDistrict(x, dist));
  const subjects = (await getSubjects()).map((x) => x.name);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('வருகை', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = [
    { header: 'தேதி / Date (DD.MM.YYYY)', width: 16 }, { header: 'வகுப்பு எண் / Course ID', width: 12 }, { header: 'பயிற்றுநர் கைபேசி / Faculty mobile', width: 16 },
    { header: 'பாடம் / Subject', width: 24 }, { header: 'பாடப்பகுதி / Topic', width: 40 }, { header: 'தொடக்கம் / From (HH:MM)', width: 13 },
    { header: 'முடிவு / To (HH:MM)', width: 13 }, { header: 'நடத்திய மணி / Hours', width: 11 },
  ];
  head(ws);
  ws.getColumn(1).numFmt = '@'; ws.getColumn(3).numFmt = '@'; ws.getColumn(6).numFmt = '@'; ws.getColumn(7).numFmt = '@';
  const cIds = courses.map((c) => c.id).join(',');
  for (let r = 2; r <= 500; r++) {
    if (cIds && cIds.length < 250) ws.getCell(r, 2).dataValidation = { type: 'list', allowBlank: true, formulae: [`"${cIds}"`] };
    if (subjects.length) ws.getCell(r, 4).dataValidation = { type: 'list', allowBlank: true, formulae: [`'பாடங்கள்'!$A$2:$A$${subjects.length + 1}`] };
  }
  const c = wb.addWorksheet('வகுப்புகள் (Course ID)');
  c.columns = [{ header: 'Course ID', width: 10 }, { header: 'வகுப்பு', width: 40 }, { header: 'இடம்', width: 40 }, { header: 'நாட்கள்', width: 30 }, { header: 'நேரம்', width: 40 }, { header: 'காலம்', width: 24 }];
  courses.forEach((x) => c.addRow([x.id, x.name, x.place, daysText(x.days), x.slots.map(slotLabel).join(' · '), `${dmy(isoDay(x.start_date))}${x.end_date ? ' – ' + dmy(isoDay(x.end_date)) : ' முதல்'}`]));
  head(c);
  const f = wb.addWorksheet('பயிற்றுநர்கள்');
  f.columns = [{ header: 'பயிற்றுநர்', width: 30 }, { header: 'கைபேசி / Mobile', width: 14 }];
  fac.forEach((x) => f.addRow([x.name, x.mobile]));
  head(f);
  const s = wb.addWorksheet('பாடங்கள்');
  s.columns = [{ header: 'பாடம் / Subject', width: 30 }];
  subjects.forEach((x) => s.addRow([x]));
  head(s);
  const h = wb.addWorksheet('வழிமுறை');
  h.columns = [{ header: 'எப்படி நிரப்புவது', width: 110 }];
  ['1. "வருகை" தாளில் ஒவ்வொரு வகுப்புக்கும் ஒரு வரி நிரப்பவும்.', '2. தேதி: 28.12.2026 போல (DD.MM.YYYY).',
    '3. வகுப்பு எண்: "வகுப்புகள் (Course ID)" தாளில் உள்ள எண்.', '4. பயிற்றுநர் கைபேசி: "பயிற்றுநர்கள்" தாளில் உள்ள 10 இலக்க எண் (ஒப்புதல் பெற்றவர்கள் மட்டும்).',
    '5. நேரம்: 10:00, 14:30 அல்லது 2:30 PM போல. நடத்திய மணி: 6, 5.5 போல (காலியாக விட்டால் தொடக்கம் – முடிவு இடைவெளி).',
    '6. பாடப்பகுதி குறைந்தது 3 எழுத்துகள். ஒரே நேரத்தில் ஏற்கனவே பதிவு இருந்தால் அந்த வரி தவிர்க்கப்படும் – மீண்டும் பதிவேற்றினாலும் இரட்டிப்பு ஆகாது.']
    .forEach((t) => h.addRow([t]));
  head(h);
  return new Response(await wb.xlsx.writeBuffer(), { headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'content-disposition': `attachment; filename="faculty_classes_template${dist ? '_' + dist : ''}.xlsx"` } });
}
