import { g4mUpcoming, G4M_CENTRES, G4M_DATES, G4M_TIME, G4M_REPORT, G4M_BRING } from '@/lib/g4Offline';

/** Dashboard: the student's in-person Group 4 mock test centre, what to bring and when to report. */
export default function G4MockCard({ centre }) {
  const c = G4M_CENTRES.find((o) => o.code === centre);
  if (!c) return null;
  return (
    <div className="card g4m-card">
      <h2 style={{ margin: '0 0 6px' }}>📝 TNPSC குரூப் 4 – நேரடி மாதிரித் தேர்வு</h2>
      <div>நீங்கள் பதிவு செய்துள்ள மையம்: <b>{c.place}</b></div>
      <div className="small">🗓️ {`${g4mUpcoming().join(', ')} (சனிக்கிழமை${g4mUpcoming().length > 1 ? 'கள்' : ''})`} · ⏰ தேர்வு நேரம்: {G4M_TIME}</div>
      <div className="g4m-bring">
        <b>📌 தேர்வுக்கு வரும்போது கட்டாயம் எடுத்து வர வேண்டியவை:</b>
        <ol>{G4M_BRING.map((x) => <li key={x}>{x}</li>)}</ol>
      </div>
      <div className="g4m-where">
        <b>📍 தேர்வு நடைபெறும் இடம்:</b><br />
        {c.name.includes(c.place) ? c.name : `${c.name}, ${c.place}`}
      </div>
      <div className="g4m-report">⏰ தேர்வு நாளன்று <b>{G4M_REPORT}</b> உங்கள் தேர்வு மையத்துக்கு வந்துவிடவும்.</div>
      <div className="small muted" style={{ marginTop: 6 }}>அடுத்த தேர்வுகளும் இதே மையத்தில் · புதிய மையங்கள்: வலங்கைமான், முத்துப்பேட்டை · <a href="/profile">மையத்தை மாற்ற</a></div>
    </div>
  );
}
