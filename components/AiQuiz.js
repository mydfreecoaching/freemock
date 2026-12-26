'use client';
import { useState } from 'react';

const L = ['A', 'B', 'C', 'D'];
/** AI practice: answer, submit, then see correct answers + explanations and report wrong questions. */
export default function AiQuiz({ setId, qs }) {
  const [ans, setAns] = useState(qs.map(() => null));
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [rep, setRep] = useState({});
  const [en, setEn] = useState(false);
  const done = ans.filter((x) => x != null).length;
  const submit = async () => {
    if (done < qs.length && !confirm(`${qs.length - done} வினாக்களுக்குப் பதில் அளிக்கவில்லை. சமர்ப்பிக்கவா?`)) return;
    setBusy(true); setErr('');
    const r = await fetch('/api/ai/submit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ set_id: setId, answers: ans }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(j.error || 'பிழை');
    setRes(j); window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const report = async (i) => {
    const note = prompt('என்ன தவறு? (விருப்பம்)') ?? null;
    if (note === null) return;
    const r = await fetch('/api/ai/report', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ set_id: setId, q: i, note }) });
    if (r.ok) setRep((x) => ({ ...x, [i]: true }));
  };
  return (
    <div className="aiq">
      <div style={{ textAlign: 'right' }}><label className="small choice"><input type="checkbox" checked={en} onChange={(e) => setEn(e.target.checked)} /> English-உம் காட்டு</label></div>
      {res && <div className="okmsg" style={{ fontSize: '1.15em' }}>மதிப்பெண்: <b>{res.score} / {res.total}</b> ({Math.round((res.score * 100) / res.total)}%) – கீழே சரியான விடைகளும் விளக்கங்களும்.</div>}
      {qs.map((q, i) => {
        const k = res?.key?.[i];
        return (
          <div key={i} className="aiq-q card">
            <div><b>{i + 1}.</b> {q.q_ta}{en && q.q_en && <div className="muted small">{q.q_en}</div>}</div>
            <div className="aiq-opts">{q.options.map((o, j) => {
              const cls = k ? (j === k.answer ? 'ok' : ans[i] === j ? 'bad' : '') : ans[i] === j ? 'sel' : '';
              return (
                <label key={j} className={`aiq-opt ${cls}`}>
                  <input type="radio" name={`q${i}`} disabled={!!res} checked={ans[i] === j} onChange={() => setAns((a) => a.map((x, y) => (y === i ? j : x)))} />
                  <span><b>{L[j]}.</b> {o.ta}{en && o.en && <span className="muted small"> / {o.en}</span>}</span>
                </label>
              );
            })}</div>
            {k && <div className="aiq-exp small">
              {ans[i] === k.answer ? '✅ சரி' : ans[i] == null ? `➖ பதில் இல்லை · சரியான விடை: ${L[k.answer]}` : `❌ தவறு · சரியான விடை: ${L[k.answer]}`}
              <div>💡 {k.explain_ta}</div>{en && k.explain_en && <div className="muted">{k.explain_en}</div>}
              <button type="button" className="linkbtn" disabled={rep[i]} onClick={() => report(i)}>{rep[i] ? '✔ தெரிவிக்கப்பட்டது' : '⚠️ இந்த வினாவில் தவறு உள்ளது'}</button>
            </div>}
          </div>
        );
      })}
      {err && <div className="err">{err}</div>}
      {!res ? <button className="btn" disabled={busy} onClick={submit}>{busy ? 'காத்திருக்கவும்…' : `சமர்ப்பி (${done}/${qs.length})`}</button>
        : <a className="btn" href="/ai-practice">🤖 இன்னொரு தலைப்பு</a>}
    </div>
  );
}
