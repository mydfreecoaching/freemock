import { sql } from '@/lib/db';
import { PREFIX } from '@/lib/util';

/** Group 4 hall-ticket list for admin. f.s: 'yes' (entered) | 'no' (applied, not entered); f.d: '' | 'MYD' | 'TVR' | 'NGP' | 'OTH' (others). */
export const G4HT_DIST = [['', 'அனைத்தும்'], ['MYD', 'மயிலாடுதுறை'], ['TVR', 'திருவாரூர்'], ['NGP', 'நாகப்பட்டினம்'], ['OTH', 'இதர மாவட்டங்கள்']];
export function g4htFilters(get) {
  const s = get('s') === 'no' ? 'no' : 'yes';
  const d = ['MYD', 'TVR', 'NGP', 'OTH'].includes(get('d')) ? get('d') : '';
  const q = String(get('q') || '').trim().slice(0, 40);
  return { s, d, q };
}
const distOf = (r) => { const p = PREFIX[r.district]; return ['MYD', 'TVR', 'NGP'].includes(p) ? p : 'OTH'; };
export async function g4HallList(f) {
  const rows = await sql`SELECT id, reg_no, name, mobile, dob, district, district_other, coaching_venue, g4_app_no, g4_hall_ticket, g4_ht_at, g4_ht_deferred_at
    FROM students WHERE g4_applied IS TRUE ORDER BY g4_ht_at DESC NULLS LAST, reg_no`;
  const counts = {};
  for (const [k] of G4HT_DIST) counts[k] = { yes: 0, no: 0 };
  for (const r of rows) {
    r.dc = distOf(r);
    const k = r.g4_hall_ticket ? 'yes' : 'no';
    counts[''][k]++; counts[r.dc][k]++;
  }
  const q = f.q.toUpperCase();
  const list = rows.filter((r) => (f.s === 'yes' ? !!r.g4_hall_ticket : !r.g4_hall_ticket) && (!f.d || r.dc === f.d)
    && (!q || [r.reg_no, r.name, r.mobile, r.g4_app_no, r.g4_hall_ticket].some((x) => String(x || '').toUpperCase().includes(q))));
  return { list, counts };
}
