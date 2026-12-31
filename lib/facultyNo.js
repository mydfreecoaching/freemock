import { sql } from './db';

/**
 * Faculty registration numbers: district code + FAC + 3-digit running number per district, no year – e.g. MYDFAC001, TVRFAC012.
 * District = the faculty member's own district (MYD / TVR / NGP / OTH); admin-added faculty without one fall back to the
 * first teaching district, else MYD. Once given, a number never changes.
 */
export const FAC_RE = /^[A-Z]{3}FAC\d{3,}$/;
export async function assignFacNo(id) {
  for (let t = 0; t < 5; t++) {
    const [f] = await sql`SELECT fac_no, district, teach_districts FROM faculty WHERE id=${id}`;
    if (!f || f.fac_no) return f?.fac_no || null;
    const d = /^[A-Z]{3}$/.test(f.district || '') ? f.district : (f.teach_districts || [])[0] || 'MYD';
    const p = `${d}FAC`;
    const [{ n }] = await sql`SELECT COALESCE(MAX(substring(fac_no from 7)::int), 0) + 1 AS n FROM faculty WHERE fac_no LIKE ${p + '%'} AND fac_no ~ '^[A-Z]{3}FAC[0-9]+$'`;
    const no = `${p}${String(n).padStart(3, '0')}`;
    try {
      const [r] = await sql`UPDATE faculty SET fac_no=${no} WHERE id=${id} AND fac_no IS NULL RETURNING fac_no`;
      if (r) return r.fac_no;
    } catch (e) { if (e.code !== '23505') throw e; } // another registration took this number at the same moment → try the next
  }
  return null;
}
/** Existing faculty without a number get one, in the order they registered. */
export async function backfillFacNos() {
  const rows = await sql`SELECT id FROM faculty WHERE fac_no IS NULL ORDER BY created_at NULLS LAST, id`;
  for (const r of rows) await assignFacNo(r.id);
}
