import { sql, ensureSchema } from '@/lib/db';
import { studentId } from '@/lib/auth';
import { HALL_RE } from '@/lib/profile';
import { G4_APP_RE } from '@/lib/venues';

/** Student: TNPSC Group 4 (10.01.2027) – applied? application no., hall ticket no., or "not received yet". */
export async function POST(req) {
  await ensureSchema();
  const sid = await studentId();
  if (!sid) return Response.json({ error: 'மீண்டும் உள்நுழையவும்.' }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  if (b.not_applied) { await sql`UPDATE students SET g4_applied=false, g4_app_no=null, g4_hall_ticket=null WHERE id=${sid}`; return Response.json({ ok: true }); }
  const app = String(b.app_no || '').replace(/\s+/g, '').toUpperCase();
  if (app) {
    if (!G4_APP_RE.test(app)) return Response.json({ error: 'குரூப் 4 விண்ணப்ப எண்ணைச் சரியாக உள்ளிடவும் (5–25 எழுத்து / எண்கள்).' }, { status: 400 });
    await sql`UPDATE students SET g4_applied=true, g4_app_no=${app} WHERE id=${sid}`;
  }
  if (b.defer) { await sql`UPDATE students SET g4_ht_deferred_at=now() WHERE id=${sid} AND g4_applied AND g4_hall_ticket IS NULL`; return Response.json({ ok: true }); }
  const no = String(b.hall_ticket || '').replace(/\s+/g, '').toUpperCase();
  if (!HALL_RE.test(no)) return Response.json({ error: 'நுழைவுச் சீட்டு எண்ணைச் சரியாக உள்ளிடவும் (4–25 எழுத்து / எண்கள்).' }, { status: 400 });
  const r = await sql`UPDATE students SET g4_hall_ticket=${no}, g4_ht_at=now() WHERE id=${sid} AND g4_applied RETURNING id`;
  if (!r.length) return Response.json({ error: 'முதலில் குரூப் 4 விண்ணப்ப எண்ணை உள்ளிடவும்.' }, { status: 400 });
  return Response.json({ ok: true });
}
