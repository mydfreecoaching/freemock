import { sql } from '@/lib/db';
import { guard } from '@/lib/adminGuard';
import { courseFields, recordSession } from '@/lib/coaching';

/** Admin: course create / update / toggle / delete; delete a faculty class entry; mark clashes seen. */
export async function POST(req) {
  const g = await guard(); if (g) return g;
  const b = await req.json().catch(() => ({}));
  const id = Number(b.id) || 0;
  if (b.action === 'save') {
    const f = courseFields(b);
    if (f.error) return Response.json({ error: f.error }, { status: 400 });
    const v = f.values;
    if (id) await sql`UPDATE coaching_courses SET name=${v.name}, exam=${v.exam}, venue_code=${v.venue_code}, place=${v.place}, district=${v.district}, days=${v.days}, slots=${sql.json(v.slots)}, start_date=${v.start_date}, end_date=${v.end_date}, note=${v.note} WHERE id=${id}`;
    else await sql`INSERT INTO coaching_courses (name, exam, venue_code, place, district, days, slots, start_date, end_date, note) VALUES (${v.name}, ${v.exam}, ${v.venue_code}, ${v.place}, ${v.district}, ${v.days}, ${sql.json(v.slots)}, ${v.start_date}, ${v.end_date}, ${v.note})`;
    return Response.json({ message: id ? 'மாற்றங்கள் சேமிக்கப்பட்டன.' : 'பயிற்சி வகுப்பு சேர்க்கப்பட்டது.', reload: true });
  }
  if (b.action === 'toggle') { await sql`UPDATE coaching_courses SET active = NOT active WHERE id=${id}`; return Response.json({ reload: true }); }
  if (b.action === 'delete') {
    const [{ n }] = await sql`SELECT count(*)::int n FROM faculty_sessions WHERE course_id=${id}`;
    if (n) return Response.json({ error: `இந்த வகுப்பில் ${n} வருகைப் பதிவுகள் உள்ளன – நீக்குவதற்குப் பதில் "நிறுத்து" அழுத்தவும்.` }, { status: 400 });
    await sql`DELETE FROM coaching_courses WHERE id=${id}`;
    return Response.json({ reload: true });
  }
  if (b.action === 'record') {
    // admin records a class on behalf of a faculty member (faculty can still record their own)
    const [fac] = await sql`SELECT id, name FROM faculty WHERE id=${Number(b.faculty_id)} AND status='approved'`;
    if (!fac) return Response.json({ error: 'பயிற்றுநரைத் தேர்வு செய்யவும்.' }, { status: 400 });
    const r = await recordSession(fac.id, b, { byAdmin: true });
    if (r.error) return Response.json({ error: r.error }, { status: r.clash ? 409 : 400 });
    return Response.json({ message: `✅ ${fac.name} – வருகை பதிவு செய்யப்பட்டது.`, reload: true });
  }
  if (b.action === 'edit_session') {
    const [cur] = await sql`SELECT id FROM faculty_sessions WHERE id=${id}`;
    if (!cur) return Response.json({ error: 'பதிவு இல்லை.' }, { status: 404 });
    const [fac] = await sql`SELECT id, name FROM faculty WHERE id=${Number(b.faculty_id)}`;
    if (!fac) return Response.json({ error: 'பயிற்றுநரைத் தேர்வு செய்யவும்.' }, { status: 400 });
    const r = await recordSession(fac.id, b, { byAdmin: true, editId: id });
    if (r.error) return Response.json({ error: r.error }, { status: r.clash ? 409 : 400 });
    return Response.json({ message: `✅ ${fac.name} – வருகைப் பதிவு திருத்தப்பட்டது.`, reload: true });
  }
  if (b.action === 'del_session') { await sql`DELETE FROM faculty_sessions WHERE id=${id}`; return Response.json({ message: 'நீக்கப்பட்டது.', reload: true }); }
  if (b.action === 'clash_seen') { await sql`UPDATE faculty_session_clashes SET seen=true WHERE NOT seen`; return Response.json({ reload: true }); }
  return Response.json({ error: 'தவறான கோரிக்கை.' }, { status: 400 });
}
