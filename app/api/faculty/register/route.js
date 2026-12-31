import { sql, ensureSchema } from '@/lib/db';
import { hashPassword } from '@/lib/auth';
import { saveFacultyProfile } from '@/lib/facultyProfile';
import { parseFacultyReg } from '@/lib/facultyReg';
import { assignFacNo } from '@/lib/facultyNo';

const clean = (v, n) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);
/** Faculty self-registration → status 'pending' until the admin approves (then they can log in). */
export async function POST(req) {
  await ensureSchema();
  const b = await req.json().catch(() => ({}));
  const mobile = clean(b.mobile, 10);
  if (!/^[6-9]\d{9}$/.test(mobile)) return Response.json({ error: '10 இலக்கக் கைபேசி எண்ணைச் சரியாக உள்ளிடவும்.' }, { status: 400 });
  const r = await parseFacultyReg(b);
  if (r.error) return Response.json({ error: r.error }, { status: 400 });
  const { name, designation, office, district, email, subjects: subj } = r.values, prof = r.prof, courseIds = r.td.course_ids;
  const pw = String(b.password || '');
  if (pw.length < 6) return Response.json({ error: 'கடவுச்சொல் குறைந்தது 6 எழுத்துகள்.' }, { status: 400 });
  if (pw !== String(b.password2 || '')) return Response.json({ error: 'இரண்டு கடவுச்சொற்களும் ஒன்றாக இல்லை.' }, { status: 400 });
  const [ex] = await sql`SELECT status FROM faculty WHERE mobile=${mobile}`;
  if (ex && ex.status !== 'rejected') return Response.json({ error: ex.status === 'pending' ? 'இந்தக் கைபேசி எண்ணில் ஏற்கனவே பதிவு செய்யப்பட்டு ஒப்புதலுக்காகக் காத்திருக்கிறது.' : 'இந்தக் கைபேசி எண்ணுக்கு ஏற்கனவே கணக்கு உள்ளது – உள்நுழையவும்.' }, { status: 409 });
  let id;
  if (ex) [{ id }] = await sql`UPDATE faculty SET name=${name}, pass_hash=${hashPassword(pw)}, designation=${designation}, office=${office}, district=${district}, subjects=${subj}, email=${email}, course_ids=${courseIds}, status='pending', self_reg=true, reject_note=null, decided_at=null, created_at=now() WHERE mobile=${mobile} RETURNING id`;
  else [{ id }] = await sql`INSERT INTO faculty (name, mobile, pass_hash, designation, office, district, subjects, email, course_ids, status, self_reg) VALUES (${name}, ${mobile}, ${hashPassword(pw)}, ${designation}, ${office}, ${district}, ${subj}, ${email}, ${courseIds}, 'pending', true) RETURNING id`;
  await saveFacultyProfile(id, prof);
  await sql`UPDATE faculty SET teach_districts=${r.td.teach_districts} WHERE id=${id}`;
  const no = await assignFacNo(id);
  return Response.json({ message: `✅ பதிவு பெறப்பட்டது${no ? ` – உங்கள் பயிற்றுநர் பதிவு எண்: ${no}` : ''}. Admin ஒப்புதல் அளித்த பின் இதே கைபேசி எண், கடவுச்சொல்லுடன் உள்நுழையலாம்.`, reset: true });
}
