import { sql, ensureSchema } from '@/lib/db';
import { hashPassword } from '@/lib/auth';

/**
 * Faculty 'forgot password': save the new password as a request; it takes effect only after the admin confirms it
 * (Admin → பயிற்றுநர் கணக்குகள்). The answer is the same whether or not the mobile is registered.
 */
export async function POST(req) {
  await ensureSchema();
  const b = await req.json().catch(() => ({}));
  const mobile = String(b.mobile || '').replace(/\D/g, '');
  const pw = String(b.password || '');
  if (!/^[6-9]\d{9}$/.test(mobile)) return Response.json({ error: 'சரியான 10 இலக்கக் கைபேசி எண்ணை உள்ளிடவும்.' }, { status: 400 });
  if (pw.length < 6) return Response.json({ error: 'கடவுச்சொல் குறைந்தது 6 எழுத்துகள்.' }, { status: 400 });
  if (pw !== String(b.password2 || '')) return Response.json({ error: 'இரண்டு கடவுச்சொற்களும் ஒன்றாக இல்லை.' }, { status: 400 });
  const [f] = await sql`SELECT id FROM faculty WHERE mobile=${mobile} AND status <> 'rejected'`;
  const name = String(b.name || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (f) await sql`INSERT INTO faculty_pw_requests (faculty_id, pass_hash, typed_name) VALUES (${f.id}, ${hashPassword(pw)}, ${name})
    ON CONFLICT (faculty_id) DO UPDATE SET pass_hash=EXCLUDED.pass_hash, typed_name=EXCLUDED.typed_name, created_at=now()`;
  return Response.json({ message: '✅ கோரிக்கை அனுப்பப்பட்டது. அலுவலகம் உங்களைத் தொடர்புகொண்டு உறுதிசெய்ததும் புதிய கடவுச்சொல்லுடன் உள்நுழையலாம்.' });
}
