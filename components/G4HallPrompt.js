'use client';
import { useState } from 'react';

/**
 * After login (30.12.2026 – 10.01.2027): TNPSC Group 4 hall ticket number.
 * mode 'applied' (never answered "did you apply?"), 'ask' (applied, no number yet), 'must' (said "not yet" earlier → mandatory).
 */
export default function G4HallPrompt({ mode = 'ask', appNo = '' }) {
  const [show, setShow] = useState(true);
  const [step, setStep] = useState(mode === 'must' ? 'enter' : mode); // applied | ask | enter | later
  const [app, setApp] = useState(appNo);
  const [no, setNo] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const needApp = mode === 'applied';
  async function post(body) {
    setBusy(true); setErr('');
    const r = await fetch('/api/g4-hall', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setErr(j.error || 'பிழை'); return false; }
    return true;
  }
  if (!show) return null;
  return (
    <div className="modal g4modal">
      <div className="card" role="dialog" aria-modal="true" aria-labelledby="g4h-h">
        <h2 id="g4h-h" style={{ marginTop: 0 }}>🎫 TNPSC குரூப் 4 – தேர்வுக்கூட நுழைவுச் சீட்டு</h2>
        <p className="small" style={{ marginTop: 0 }}>10.01.2027 அன்று நடைபெறும் குரூப் 4 தேர்வுக்கான நுழைவுச் சீட்டு TNPSC இணையதளத்தில் (<a href="https://www.tnpsc.gov.in" target="_blank" rel="noopener">tnpsc.gov.in</a>) வெளியிடப்பட்டுள்ளது.</p>
        {step === 'applied' && <>
          <p>TNPSC குரூப் 4 தேர்வுக்கு விண்ணப்பித்துள்ளீர்களா?</p>
          <div className="row" style={{ gap: 8 }}>
            <button onClick={() => setStep('enter')}>ஆம் / Yes</button>
            <button className="alt" disabled={busy} onClick={async () => { if (await post({ not_applied: true })) setShow(false); }}>இல்லை / No</button>
          </div>
        </>}
        {step === 'ask' && <>
          {appNo && <p className="small">உங்கள் விண்ணப்ப எண்: <b>{appNo}</b></p>}
          <p>நுழைவுச் சீட்டைப் பதிவிறக்கம் செய்துவிட்டீர்களா?</p>
          <div className="row" style={{ gap: 8 }}>
            <button onClick={() => setStep('enter')}>ஆம் – எண்ணைப் பதிவிடுகிறேன்</button>
            <button className="alt" disabled={busy} onClick={async () => { if (await post({ defer: true })) setStep('later'); }}>இன்னும் இல்லை</button>
          </div>
        </>}
        {step === 'later' && <>
          <p>tnpsc.gov.in-இல் நுழைவுச் சீட்டைப் பதிவிறக்கம் செய்துகொள்ளவும். <b>அடுத்த முறை உள்நுழையும்போது நுழைவுச் சீட்டு எண்ணைப் பதிவிடுவது கட்டாயம்.</b></p>
          <button onClick={() => setShow(false)}>சரி / OK</button>
        </>}
        {step === 'enter' && <form onSubmit={async (e) => { e.preventDefault(); if (await post({ hall_ticket: no, ...(needApp || !appNo ? { app_no: app } : {}) })) setShow(false); }}>
          {mode === 'must' && <p className="small" style={{ marginTop: 0 }}>நுழைவுச் சீட்டு எண்ணைப் பதிவிடுவது இம்முறை <b>கட்டாயம்</b>.</p>}
          {(needApp || !appNo) && <>
            <label>குரூப் 4 விண்ணப்ப எண் / Application number <span className="req">*</span></label>
            <input value={app} onChange={(e) => setApp(e.target.value)} required maxLength={25} pattern="[A-Za-z0-9/\-\s]{5,30}" placeholder="விண்ணப்ப எண்" />
          </>}
          <label>நுழைவுச் சீட்டு எண் / Hall ticket (Register) number <span className="req">*</span></label>
          <input value={no} onChange={(e) => setNo(e.target.value)} required maxLength={30} pattern="[A-Za-z0-9/\-\s]{4,30}" autoFocus placeholder="Hall Ticket / Register No." />
          <div className="row" style={{ marginTop: 10, gap: 8 }}>
            <button disabled={busy}>{busy ? 'சேமிக்கிறது…' : 'சேமி / Save'}</button>
            {mode !== 'must' && !needApp && <button type="button" className="alt" onClick={() => setStep('ask')}>திரும்பு</button>}
            {needApp && <button type="button" className="alt" disabled={busy || !app} onClick={async () => { if (await post({ app_no: app, defer: true })) setStep('later'); }}>நுழைவுச் சீட்டு இன்னும் இல்லை</button>}
          </div>
        </form>}
        {err && <div className="err">{err}</div>}
        <p className="small muted" style={{ marginBottom: 0 }}>விவரங்களை <a href="/profile">என் விவரங்கள்</a> பக்கத்திலும் திருத்தலாம்.</p>
      </div>
    </div>
  );
}
