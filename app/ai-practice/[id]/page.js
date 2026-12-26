import { redirect, notFound } from 'next/navigation';
import { sql, ensureSchema } from '@/lib/db';
import { studentId } from '@/lib/auth';
import AiQuiz from '@/components/AiQuiz';
export const dynamic = 'force-dynamic';

export default async function AiSet({ params }) {
  await ensureSchema();
  const sid = await studentId();
  const { id } = await params;
  if (!sid) redirect(`/login?next=/ai-practice/${id}`);
  const [s] = await sql`SELECT id, topic, n, questions, hidden FROM ai_sets WHERE id=${Number(id) || 0}`;
  if (!s || s.hidden) notFound();
  // answers / explanations are sent only after submitting
  const qs = s.questions.map((q) => ({ q_ta: q.q_ta, q_en: q.q_en, options: q.options }));
  return (
    <div className="card" style={{ maxWidth: 820, margin: '0 auto' }}>
      <div className="row" style={{ justifyContent: 'space-between' }}><h1 style={{ margin: 0, fontSize: '1.3em' }}>🤖 {s.topic}</h1><a className="btn alt" href="/ai-practice">← AI பயிற்சி</a></div>
      <p className="small muted">{s.n} வினாக்கள் · நேர வரம்பு இல்லை · AI உருவாக்கியது – பிழை இருக்கலாம் · தரவரிசையில் சேராது</p>
      <AiQuiz setId={s.id} qs={qs} />
    </div>
  );
}
