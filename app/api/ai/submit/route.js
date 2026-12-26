import { sql, ensureSchema } from '@/lib/db';
import { studentId } from '@/lib/auth';

/** Answers for an AI set → score, correct answers and explanations (not counted in rankings). */
export async function POST(req) {
  await ensureSchema();
  const sid = await studentId();
  if (!sid) return Response.json({ error: 'உள்நுழையவும்.' }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const [s] = await sql`SELECT id, questions FROM ai_sets WHERE id=${Number(b.set_id)}`;
  if (!s) return Response.json({ error: 'வினாத்தொகுப்பு இல்லை.' }, { status: 404 });
  const ans = s.questions.map((_, i) => { const v = Number(b.answers?.[i]); return Number.isInteger(v) && v >= 0 && v <= 3 ? v : null; });
  const score = s.questions.reduce((t, q, i) => t + (ans[i] === q.answer ? 1 : 0), 0);
  await sql`INSERT INTO ai_attempts (set_id, student_id, answers, score) VALUES (${s.id}, ${sid}, ${sql.json(ans)}, ${score})`;
  return Response.json({ score, total: s.questions.length, key: s.questions.map((q) => ({ answer: q.answer, explain_ta: q.explain_ta, explain_en: q.explain_en })) });
}
