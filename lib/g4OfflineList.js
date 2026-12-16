import { sql } from './db';
import { PREFIX } from './util';
import { G4M_CENTRES } from './g4Offline';

/** Mayiladuthurai / Thiruvarur students with their offline Group 4 mock test answer. f = { d, a ('yes'|'no'|'none'|'nocentre'), g ('yes'|'no'), c (centre code) } */
export async function g4OffList(f = {}) {
  const rows = await sql`SELECT id, reg_no, name, mobile, district, coaching_venue, g4_applied, g4_app_no, g4_offline, g4_off_centre,
      to_char(g4_offline_at AT TIME ZONE 'Asia/Kolkata','DD.MM.YYYY HH24:MI') answered_at
    FROM students ORDER BY district, reg_no`;
  const all = rows.filter((s) => ['MYD', 'TVR'].includes(PREFIX[s.district]) && (!f.d || PREFIX[s.district] === f.d));
  const list = all.filter((s) => (!f.a || (f.a === 'yes' ? s.g4_offline === true : f.a === 'no' ? s.g4_offline === false : f.a === 'nocentre' ? s.g4_offline === true && !s.g4_off_centre : s.g4_offline == null))
    && (!f.c || s.g4_off_centre === f.c)
    && (!f.g || (f.g === 'yes' ? s.g4_applied === true : s.g4_applied !== true)));
  const cnt = (p) => all.filter(p).length;
  const summary = ['MYD', 'TVR'].filter((d) => !f.d || f.d === d).map((d) => {
    const inD = (s) => PREFIX[s.district] === d;
    return { d, total: cnt(inD), yes: cnt((s) => inD(s) && s.g4_offline === true), no: cnt((s) => inD(s) && s.g4_offline === false), none: cnt((s) => inD(s) && s.g4_offline == null),
      yesApplied: cnt((s) => inD(s) && s.g4_offline === true && s.g4_applied === true), yesNotApplied: cnt((s) => inD(s) && s.g4_offline === true && s.g4_applied !== true) };
  });
  // centre-wise counts (both districts – a student may pick a centre outside his district)
  const both = rows.filter((s) => ['MYD', 'TVR'].includes(PREFIX[s.district]));
  const centres = G4M_CENTRES.map((o) => {
    const at = both.filter((s) => s.g4_offline === true && s.g4_off_centre === o.code);
    return { ...o, total: at.length, tvr: at.filter((s) => PREFIX[s.district] === 'TVR').length, myd: at.filter((s) => PREFIX[s.district] === 'MYD').length, applied: at.filter((s) => s.g4_applied === true).length };
  });
  const noCentre = both.filter((s) => s.g4_offline === true && !s.g4_off_centre).length;
  return { list, summary, centres, noCentre };
}
export const offText = (v) => (v === true ? 'Yes' : v === false ? 'No' : 'Not answered');
