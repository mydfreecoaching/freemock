import { sql } from './db';
import { venueOptions, VENUE_LABEL } from './venues';
import { G4M_CENTRES, G4M_GROUP_NAME, G4M_EXAMS, g4mGroup, g4mNext } from './g4Offline';

/** Admin district tabs – the exam centres are only in these two districts. */
export const G4M_TABS = [['TVR', 'திருவாரூர்'], ['MYD', 'மயிலாடுதுறை']];

/**
 * In-person Group 4 mock tests, one district (d = 'TVR' | 'MYD') at a time.
 * matrix: rows = coaching venues (left), columns = that district's exam centres (top), with row / column totals.
 * list: students – f.a 'yes' (chose a centre in d) | 'nocentre' | 'no' | 'none' (home district d), plus f.c centre, f.v venue, f.g Group 4 applied.
 */
export async function g4OffList(f = {}) {
  const d = f.d === 'MYD' ? 'MYD' : 'TVR';
  const rows = await sql`SELECT id, reg_no, name, mobile, district, district_other, coaching_venue, g4_applied, g4_app_no, g4_offline, g4_off_centre,
      to_char(g4_offline_at AT TIME ZONE 'Asia/Kolkata','DD.MM.YYYY HH24:MI') answered_at, to_char(g4_offline_at AT TIME ZONE 'Asia/Kolkata','YYYY-MM-DD') ans_day
    FROM students ORDER BY district, reg_no`;
  // which test (f.e = date): answers come from g4m_regs for that test only
  const exam = G4M_EXAMS.find((x) => x.date === f.e) || g4mNext() || G4M_EXAMS[G4M_EXAMS.length - 1];
  const regs = new Map((await sql`SELECT student_id, attend, centre, to_char(at AT TIME ZONE 'Asia/Kolkata','DD.MM.YYYY HH24:MI') answered_at,
      to_char(at AT TIME ZONE 'Asia/Kolkata','YYYY-MM-DD') ans_day FROM g4m_regs WHERE exam_date=${exam.date}`).map((r) => [r.student_id, r]));
  for (const s of rows) {
    s.grp = g4mGroup(s.district, s.district_other);
    const r = regs.get(s.id);
    s.g4_offline = r ? r.attend : null; s.g4_off_centre = r?.attend ? r.centre : null; s.answered_at = r?.answered_at || ''; s.ans_day = r?.ans_day || null;
  }
  // f.from / f.to (YYYY-MM-DD): only answers given in that period (by the date the student answered / last changed it)
  const inRange = (s) => (!f.from || (s.ans_day && s.ans_day >= f.from)) && (!f.to || (s.ans_day && s.ans_day <= f.to));
  const elig = rows.filter((s) => s.grp && ((!f.from && !f.to) || s.g4_offline == null || inRange(s)));
  const cols = G4M_CENTRES.filter((o) => o.d === d);
  const chose = elig.filter((s) => s.g4_offline === true && cols.some((o) => o.code === s.g4_off_centre));

  // ---- matrix
  const ownVenues = venueOptions(d);
  const own = new Set(ownVenues.map((o) => o.code));
  const rowOf = (key, title, inRow, registered = null) => {
    const at = chose.filter(inRow);
    return { key, title, registered, cells: cols.map((o) => at.filter((s) => s.g4_off_centre === o.code).length), total: at.length };
  };
  const matrix = ownVenues.map((o) => rowOf(o.code, o.title, (s) => s.coaching_venue === o.code, elig.filter((s) => s.coaching_venue === o.code).length));
  // students of the other district's venues who chose a centre here
  const otherVenueCodes = [...new Set(chose.filter((s) => s.coaching_venue && !own.has(s.coaching_venue)).map((s) => s.coaching_venue))];
  for (const v of otherVenueCodes) matrix.push(rowOf(v, `${G4M_GROUP_NAME[v.split('_')[0]] || (/^TVC/.test(v) ? 'திருவாரூர்' : 'பிற')} மாவட்டம் – ${VENUE_LABEL(v).replace(/ \(.*\)$/, '')}`, (s) => s.coaching_venue === v));
  // no coaching venue – one row per home district
  for (const [g, name] of Object.entries(G4M_GROUP_NAME)) {
    const r = rowOf(`NONE_${g}`, `${name} மாவட்டம் – பயிற்சி இடம் இல்லை`, (s) => !s.coaching_venue && s.grp === g);
    if (r.total) matrix.push(r);
  }
  const colTotals = cols.map((_, j) => matrix.reduce((t, r) => t + r.cells[j], 0));
  const grand = colTotals.reduce((a, b) => a + b, 0);
  const regTotal = matrix.reduce((t, r) => t + (r.registered || 0), 0);
  const noCentre = elig.filter((s) => s.grp === d && s.g4_offline === true && !s.g4_off_centre).length;

  // ---- list
  const venueMatch = (s) => !f.v || (f.v.startsWith('NONE_') ? !s.coaching_venue && s.grp === f.v.slice(5) : s.coaching_venue === f.v);
  const base = f.a === 'yes' || !f.a ? chose
    : elig.filter((s) => s.grp === d && (f.a === 'no' ? s.g4_offline === false : f.a === 'nocentre' ? s.g4_offline === true && !s.g4_off_centre : s.g4_offline == null));
  const list = base.filter((s) => (!f.c || s.g4_off_centre === f.c) && venueMatch(s) && (!f.g || (f.g === 'yes' ? s.g4_applied === true : s.g4_applied !== true)));
  const counts = { no: elig.filter((s) => s.grp === d && s.g4_offline === false).length, none: elig.filter((s) => s.grp === d && s.g4_offline == null).length };
  // ---- date-wise: how many chose each centre on each day
  const days = [...new Set(chose.map((s) => s.ans_day).filter(Boolean))].sort().reverse();
  const byDay = days.map((day) => { const at = chose.filter((s) => s.ans_day === day); return { day, cells: cols.map((o) => at.filter((s) => s.g4_off_centre === o.code).length), total: at.length }; });
  return { d, exam, cols, matrix, colTotals, grand, regTotal, noCentre, list, counts, byDay };
}
export const offText = (v) => (v === true ? 'Yes' : v === false ? 'No' : 'Not answered');

/**
 * All three in-person mock tests together, test date-wise: who registered to attend on which date and at which centre.
 * f.d: '' | 'TVR' | 'MYD' (centres of that district), f.e: '' | exam date (list only those registered for it), f.c: centre code.
 * summary: rows = test dates, columns = centres (+ total); list: one row per student with the centre chosen for each test.
 */
export async function g4mCombined(f = {}) {
  const d = ['TVR', 'MYD'].includes(f.d) ? f.d : '';
  const cols = G4M_CENTRES.filter((o) => !d || o.d === d);
  const codes = new Set(cols.map((o) => o.code));
  const regs = (await sql`SELECT r.student_id, to_char(r.exam_date,'YYYY-MM-DD') e, r.centre, to_char(r.at AT TIME ZONE 'Asia/Kolkata','DD.MM.YYYY HH24:MI') at,
      s.reg_no, s.name, s.mobile, s.district, s.district_other, s.coaching_venue, s.g4_applied, s.g4_app_no, s.g4_hall_ticket
    FROM g4m_regs r JOIN students s ON s.id=r.student_id WHERE r.attend AND r.centre IS NOT NULL ORDER BY s.reg_no`).filter((r) => codes.has(r.centre));
  const summary = G4M_EXAMS.map((x) => { const at = regs.filter((r) => r.e === x.date); return { ...x, cells: cols.map((o) => at.filter((r) => r.centre === o.code).length), total: at.length }; });
  const colTotals = cols.map((_, j) => summary.reduce((t, r) => t + r.cells[j], 0));
  const by = new Map();
  for (const r of regs) {
    const s = by.get(r.student_id) || { ...r, id: r.student_id, tests: {} };
    s.tests[r.e] = r.centre; by.set(r.student_id, s);
  }
  const all = [...by.values()].map((s) => ({ ...s, n: Object.keys(s.tests).length }));
  const nCount = [1, 2, 3].map((k) => all.filter((s) => s.n === k).length);
  const list = all.filter((s) => (!f.e || s.tests[f.e]) && (!f.c || (f.e ? s.tests[f.e] === f.c : Object.values(s.tests).includes(f.c))));
  return { d, cols, summary, colTotals, grand: regs.length, students: all.length, nCount, list };
}
export const G4M_SHORT = (c) => G4M_CENTRES.find((o) => o.code === c)?.place || '';
