import { redirect } from 'next/navigation';
import { sql, ensureSchema } from '@/lib/db';
import { studentId } from '@/lib/auth';
import { AI_ON, AI_PER_DAY, AI_SIZES } from '@/lib/aiPractice';
import AiStartForm from '@/components/AiStartForm';
export const dynamic = 'force-dynamic';

/** Students type any topic → Claude makes a practice test (questions, options, answers, explanations). */
export default async function AiPractice() {
  await ensureSchema();
  const sid = await studentId();
  if (!sid) redirect('/login?next=/ai-practice');
  const popular = await sql`SELECT topic, n, max(id) id, sum(uses)::int uses FROM ai_sets WHERE NOT hidden GROUP BY topic_key, topic, n ORDER BY sum(uses) DESC, max(id) DESC LIMIT 24`;
  const mine = await sql`SELECT a.id, a.score, s.n, s.topic, s.id set_id, to_char(a.created_at AT TIME ZONE 'Asia/Kolkata','DD.MM.YYYY') d
    FROM ai_attempts a JOIN ai_sets s ON s.id=a.set_id WHERE a.student_id=${sid} ORDER BY a.id DESC LIMIT 15`;
  return (
    <>
      <div className="card">
        <h1 style={{ marginTop: 0 }}>🤖 AI பயிற்சி / AI practice</h1>
        <p>எந்தத் தலைப்பில் பயிற்சி வேண்டுமோ அதைத் தட்டச்சு செய்யவும். AI (Claude) அந்தத் தலைப்பில் வினாக்கள், விடைகள், விளக்கங்களுடன் பயிற்சித் தேர்வை உருவாக்கும்.</p>
        <div className="small rj-reason" style={{ background: 'rgba(224,180,74,.12)', borderColor: '#e0b44a' }}>⚠️ AI உருவாக்கிய வினாக்களில் சில நேரம் பிழை இருக்கலாம் – பாடநூலுடன் சரிபார்க்கவும்; பிழை கண்டால் "⚠️ தவறு" பொத்தானை அழுத்தவும். இந்த மதிப்பெண்கள் தரவரிசையில் சேராது.</div>
        {AI_ON() ? <AiStartForm sizes={AI_SIZES} perDay={AI_PER_DAY} /> : <p className="err">AI வசதி விரைவில் இயக்கப்படும். அதுவரை கீழே உள்ள தலைப்புகளில் பயிற்சி செய்யலாம்.</p>}
      </div>
      {popular.length > 0 && <div className="card">
        <h2 style={{ marginTop: 0 }}>🔥 மற்றவர்கள் பயிற்சி செய்த தலைப்புகள்</h2>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{popular.map((p) => <a key={p.id} className="chip" href={`/ai-practice/${p.id}`}>{p.topic} · {p.n}</a>)}</div>
      </div>}
      {mine.length > 0 && <div className="card">
        <h2 style={{ marginTop: 0 }}>📋 என் AI பயிற்சிகள்</h2>
        <div className="tablewrap"><table className="small"><thead><tr><th>நாள்</th><th>தலைப்பு</th><th className="num">மதிப்பெண்</th></tr></thead>
          <tbody>{mine.map((m) => <tr key={m.id}><td>{m.d}</td><td><a href={`/ai-practice/${m.set_id}`}>{m.topic}</a></td><td className="num">{m.score}/{m.n}</td></tr>)}</tbody></table></div>
      </div>}
    </>
  );
}
