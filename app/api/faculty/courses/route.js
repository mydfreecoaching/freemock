import { sql } from '@/lib/db';
import { currentFaculty } from '@/lib/facultyGuard';
import { activeCourses } from '@/lib/coaching';
import { parseTeachDistricts } from '@/lib/facultyProfile';

/** Faculty chooses the districts and coaching classes they teach in. */
export async function POST(req) {
  const f = await currentFaculty();
  if (!f) return Response.json({ error: 'மீண்டும் உள்நுழையவும்.' }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const td = parseTeachDistricts(b, await activeCourses());
  if (td.error) return Response.json({ error: td.error }, { status: 400 });
  await sql`UPDATE faculty SET teach_districts=${td.values.teach_districts}, course_ids=${td.values.course_ids} WHERE id=${f.id}`;
  return Response.json({ message: 'சேமிக்கப்பட்டது.', reload: true });
}
