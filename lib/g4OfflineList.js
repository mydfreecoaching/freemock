import { sql } from './db';
import { G4M_CENTRES, G4M_GROUPS, g4mGroup, g4mInFilter } from './g4Offline';

/** Students of the mock-test districts (Mayiladuthurai, Thiruvarur, Nagapattinam, Thanjavur, Cuddalore, Ariyalur) with their offline Group 4 mock test answer. f = { d, a ('yes'|'no'|'none'|'nocentre'), g ('yes'|'no'), c (centre code) } */
export async function g4OffList(f = {}) {
  const rows = await sql`SELECT id, reg_no, name, mobile, district, district_other, coaching_venue, g4_applied, g4_app_no, g4_offline, g4_off_centre,
      to_char(g4_offline_at AT TIME ZONE 'Asia/Kolkata','DD.MM.YYYY HH24:MI') answered_at
    FROM students ORDER BY district, reg_no`;
  for (const s of rows) s.grp = g4mGroup(s.district, s.district_other);
  const both = rows.filter((s) => s.grp);
  const all = both.filter((s) => g4mInFilter(s.grp, f.d));
  const list = all.filter((s) => (!f.a || (f.a === 'yes' ? s.g4_offline === true : f.a === 'no' ? s.g4_offline === false : f.a === 'nocentre' ? s.g4_offline === true && !s.g4_off_centre : s.g4_offline == null))
    && (!f.c || s.g4_off_centre === f.c)
    && (!f.g || (f.g === 'yes' ? s.g4_applied === true : s.g4_applied !== true)));
  const cnt = (p) => all.filter(p).length;
  const summary = G4M_GROUPS.map(([d]) => d).filter((d) => g4mInFilter(d, f.d)).map((d) => {
    const inD = (s) => s.grp === d;
    return { d, total: cnt(inD), yes: cnt((s) => inD(s) && s.g4_offline === true), no: cnt((s) => inD(s) && s.g4_offline === false), none: cnt((s) => inD(s) && s.g4_offline == null),
      yesApplied: cnt((s) => inD(s) && s.g4_offline === true && s.g4_applied === true), yesNotApplied: cnt((s) => inD(s) && s.g4_offline === true && s.g4_applied !== true) };
  });
  // centre-wise counts for the chosen district filter (a student may pick any centre)
  const centres = G4M_CENTRES.map((o) => {
    const at = all.filter((s) => s.g4_offline === true && s.g4_off_centre === o.code);
    return { ...o, total: at.length, tvr: at.filter((s) => s.grp === 'TVR').length, myd: at.filter((s) => s.grp === 'MYD').length, oth: at.filter((s) => s.grp !== 'TVR' && s.grp !== 'MYD').length, applied: at.filter((s) => s.g4_applied === true).length };
  });
  const noCentre = all.filter((s) => s.g4_offline === true && !s.g4_off_centre).length;
  return { list, summary, centres, noCentre };
}
export const offText = (v) => (v === true ? 'Yes' : v === false ? 'No' : 'Not answered');
