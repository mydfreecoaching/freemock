import { ensureSchema } from '@/lib/db';
import { studentId } from '@/lib/auth';
import { getOrCreateSet } from '@/lib/aiPractice';
export const maxDuration = 120; // the AI may take up to a minute for 20 bilingual questions

/** Student types a topic → a cached or newly generated AI question set. */
export async function POST(req) {
  await ensureSchema();
  const sid = await studentId();
  if (!sid) return Response.json({ error: 'உள்நுழையவும்.' }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const r = await getOrCreateSet(sid, b.topic, b.n);
  if (r.error) return Response.json({ error: r.error }, { status: 400 });
  return Response.json({ redirect: `/ai-practice/${r.id}` });
}
