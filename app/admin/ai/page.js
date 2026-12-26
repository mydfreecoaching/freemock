import { redirect } from 'next/navigation';
import { sql, ensureSchema } from '@/lib/db';
import { isAdmin } from '@/lib/auth';
import { AI_ON, AI_MODEL, AI_PER_DAY, AI_DAILY_CAP } from '@/lib/aiPractice';
import Form from '@/components/Form';
export const dynamic = 'force-dynamic';

const L = ['A', 'B', 'C', 'D'];
/** Admin: AI practice – generated sets, usage and students' error reports. */
export default async function AdminAi({ searchParams }) {
  await ensureSchema();
  if (!(await isAdmin())) redirect('/admin');
  const sp = await searchParams;
  const sets = await sql`SELECT s.id, s.topic, s.n, s.hidden, s.uses, s.model, to_char(s.created_at AT TIME ZONE 'Asia/Kolkata','DD.MM.YYYY HH24:MI') at,
      (SELECT count(*)::int FROM ai_attempts a WHERE a.set_id=s.id) tries, (SELECT round(avg(a.score * 100.0 / s.n))::int FROM ai_attempts a WHERE a.set_id=s.id) avg,
      (SELECT count(*)::int FROM ai_reports r WHERE r.set_id=s.id AND NOT r.resolved) open
    FROM ai_sets s ORDER BY (SELECT count(*) FROM ai_reports r WHERE r.set_id=s.id AND NOT r.resolved) DESC, s.id DESC LIMIT 300`;
  const [{ today }] = await sql`SELECT count(*)::int today FROM ai_sets WHERE created_at > now() - interval '1 day'`;
  const view = Number(sp?.set) || 0;
  const [vs] = view ? await sql`SELECT * FROM ai_sets WHERE id=${view}` : [];
  const reps = vs ? await sql`SELECT q, note, resolved, to_char(created_at AT TIME ZONE 'Asia/Kolkata','DD.MM HH24:MI') at FROM ai_reports WHERE set_id=${view} ORDER BY q, id` : [];
  return (
    <>
      <div className="card">
        <h1 style={{ marginTop: 0 }}>🤖 AI பயிற்சி / AI practice</h1>
        <p className="small">{AI_ON() ? <>✅ இயக்கத்தில் · மாதிரி <b>{AI_MODEL}</b></> : <span className="err">❌ ANTHROPIC_API_KEY இன்னும் Vercel-இல் சேர்க்கப்படவில்லை – மாணவர்களால் புதிய தலைப்புகளை உருவாக்க இயலாது.</span>}
          {' '}· கடந்த 24 மணியில் உருவாக்கியவை: <b>{today}</b> / {AI_DAILY_CAP} · ஒரு மாணவருக்கு நாளுக்கு {AI_PER_DAY}</p>
      </div>
      {vs && <div className="card" id="set">
        <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>{vs.topic} · {vs.n} வினாக்கள்</h2><a href="?">✕ மூடு</a></div>
        <Form action="/api/admin/ai" submit={vs.hidden ? '👁 மீண்டும் காட்டு' : '🚫 மாணவர்களிடமிருந்து மறை'} className="inline-form"><input type="hidden" name="action" value={vs.hidden ? 'show' : 'hide'} /><input type="hidden" name="id" value={vs.id} /></Form>
        {vs.questions.map((q, i) => {
          const rs = reps.filter((r) => r.q === i);
          return (
            <div key={i} className={`aiq-q card ${rs.some((r) => !r.resolved) ? 'rj-reason' : ''}`}>
              <div><b>{i + 1}.</b> {q.q_ta}<div className="muted small">{q.q_en}</div></div>
              <ol type="A" className="small" style={{ margin: '4px 0' }}>{q.options.map((o, j) => <li key={j} style={j === q.answer ? { fontWeight: 700, color: '#1e8e3e' } : {}}>{o.ta} <span className="muted">/ {o.en}</span>{j === q.answer && ' ✔'}</li>)}</ol>
              <div className="small">💡 {q.explain_ta}</div>
              {rs.length > 0 && <div className="small" style={{ marginTop: 6 }}>⚠️ மாணவர் புகார்கள்: {rs.map((r, k) => <span key={k}>{r.at}{r.note ? ` – "${r.note}"` : ''}{r.resolved ? ' (முடிந்தது)' : ''}; </span>)}
                {rs.some((r) => !r.resolved) && <Form action="/api/admin/ai" submit="✔ சரிபார்த்தேன்" className="inline-form"><input type="hidden" name="action" value="resolve" /><input type="hidden" name="id" value={vs.id} /><input type="hidden" name="q" value={i} /></Form>}</div>}
            </div>
          );
        })}
      </div>}
      <div className="card"><div className="tablewrap"><table className="small">
        <thead><tr><th>#</th><th>தலைப்பு</th><th className="num">வினா</th><th>உருவாக்கியது</th><th className="num">பயன்பாடு</th><th className="num">எழுதியவர்</th><th className="num">சராசரி %</th><th className="num">⚠️ புகார்</th><th></th></tr></thead>
        <tbody>{sets.map((s, i) => <tr key={s.id} className={s.id === view ? 'hl' : ''}><td>{i + 1}</td><td>{s.topic}{s.hidden && <span className="muted"> (மறைக்கப்பட்டது)</span>}</td><td className="num">{s.n}</td><td>{s.at}</td><td className="num">{s.uses}</td><td className="num">{s.tries}</td><td className="num">{s.avg ?? ''}</td><td className="num">{s.open ? <b style={{ color: 'var(--bad)' }}>{s.open}</b> : ''}</td><td><a href={`?set=${s.id}#set`}>பார்</a></td></tr>)}</tbody>
      </table></div>{sets.length === 0 && <p className="muted">இன்னும் AI வினாத்தொகுப்புகள் இல்லை.</p>}</div>
    </>
  );
}
