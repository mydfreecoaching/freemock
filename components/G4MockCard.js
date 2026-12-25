import { G4M_ORD, G4M_CENTRES, G4M_DATES, G4M_TIME, G4M_REPORT, G4M_BRING } from '@/lib/g4Offline';

/** Dashboard: the student's in-person Group 4 mock test centre, what to bring and when to report. */
export default function G4MockCard({ centre, exam }) {
  const c = G4M_CENTRES.find((o) => o.code === centre);
  if (!c) return null;
  return (
    <div className="card g4m-card">
      <h2 style={{ margin: '0 0 6px' }}>📝 TNPSC குரூப் 4 – {G4M_ORD[exam.no]} நேரடி மாதிரித் தேர்வு</h2>
      <div>நீங்கள் பதிவு செய்துள்ள மையம்: <b>{c.place}</b></div>
      <div className="small">🗓️ <b>{exam.label} (சனிக்கிழமை)</b> · ⏰ தேர்வு நேரம்: {G4M_TIME}</div>
      <div className="g4m-bring">
        <b>📌 தேர்வுக்கு வரும்போது கட்டாயம் எடுத்து வர வேண்டியவை:</b>
        <ol>{G4M_BRING.map((x) => <li key={x}>{x}</li>)}</ol>
      </div>
      <div className="g4m-where">
        <b>📍 தேர்வு நடைபெறும் இடம்:</b><br />
        {c.name.includes(c.place) ? c.name : `${c.name}, ${c.place}`}
      </div>
      <div className="g4m-report">⏰ தேர்வு நாளன்று <b>{G4M_REPORT}</b> உங்கள் தேர்வு மையத்துக்கு வந்துவிடவும்.</div>
      <div className="small muted" style={{ marginTop: 6 }}>அடுத்த மாதிரித் தேர்வுக்கு, இந்தத் தேர்வு முடிந்த பின் மீண்டும் கேட்கப்படும் · <a href="/profile">மையத்தை மாற்ற</a></div>
    </div>
  );
}
