import { ensureSchema } from '@/lib/db';
import { facultyId } from '@/lib/auth';
import { sql } from '@/lib/db';
import { activeCourses } from '@/lib/coaching';
import { facultyWithProfile, parseFacultyProfile, saveFacultyProfile, parseTeachDistricts } from '@/lib/facultyProfile';

/** Logged-in faculty: save passport photo + experience (years, places taught / trained). */
export async function POST(req) {
  await ensureSchema();
  const id = await facultyId();
  const f = id ? await facultyWithProfile(id) : null;
  if (!f || f.status !== 'approved' || !f.active) return Response.json({ error: 'மீண்டும் உள்நுழையவும்.' }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const p = parseFacultyProfile(b, { hasPhoto: f.has_photo });
  if (p.error) return Response.json({ error: p.error }, { status: 400 });
  const td = parseTeachDistricts(b, await activeCourses());
  if (td.error) return Response.json({ error: td.error }, { status: 400 });
  await saveFacultyProfile(id, p);
  await sql`UPDATE faculty SET teach_districts=${td.values.teach_districts}, course_ids=${td.values.course_ids} WHERE id=${id}`;
  return Response.json({ message: 'விவரங்கள் சேமிக்கப்பட்டன. நன்றி!', reload: true });
}
