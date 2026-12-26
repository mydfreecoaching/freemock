import { sql, ensureSchema } from '@/lib/db';
import { studentId } from '@/lib/auth';
import { twFields, saveTw } from '@/lib/typewriting';

export async function POST(req) {
  await ensureSchema();
  const sid = await studentId();
  if (!sid) return Response.json({ error: 'உள்நுழையவும்.' }, { status: 401 });
  const f = twFields(await req.json().catch(() => ({})));
  if (f.error) return Response.json({ error: f.error }, { status: 400 });
  await saveTw(sql, sid, f.values);
  return Response.json({ ok: true });
}
