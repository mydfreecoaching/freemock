import { sql, ensureSchema } from '@/lib/db';
import { facultyId, logoutFaculty } from '@/lib/auth';
import { facultyWithProfile, saveFacultyProfile } from '@/lib/facultyProfile';
import { parseFacultyReg } from '@/lib/facultyReg';

/** A rejected faculty member corrects their details and sends the registration to the admin again (status → pending). */
export async function POST(req) {
  await ensureSchema();
  const id = await facultyId();
  const f = id ? await facultyWithProfile(id) : null;
  if (!f) return Response.json({ error: 'மீண்டும் உள்நுழையவும்.' }, { status: 401 });
  if (f.status !== 'rejected') return Response.json({ error: 'உங்கள் பதிவு ஏற்கனவே Admin ஒப்புதலுக்காக அனுப்பப்பட்டுள்ளது.' }, { status: 409 });
  const b = await req.json().catch(() => ({}));
  const r = await parseFacultyReg(b, { hasPhoto: f.has_photo });
  if (r.error) return Response.json({ error: r.error }, { status: 400 });
  const v = r.values;
  await sql`UPDATE faculty SET name=${v.name}, designation=${v.designation}, office=${v.office}, district=${v.district}, email=${v.email}, subjects=${v.subjects},
    teach_districts=${r.td.teach_districts}, course_ids=${r.td.course_ids}, status='pending', prev_reject_note=reject_note, reject_note=null, decided_at=null, resubmitted_at=now()
    WHERE id=${id}`;
  await saveFacultyProfile(id, r.prof);
  await logoutFaculty();
  return Response.json({ message: '✅ திருத்திய விவரங்கள் Admin-க்கு மீண்டும் அனுப்பப்பட்டன. ஒப்புதல் கிடைத்த பின் இதே கைபேசி எண், கடவுச்சொல்லுடன் உள்நுழையலாம்.', redirect: '/faculty?sent=1' });
}
