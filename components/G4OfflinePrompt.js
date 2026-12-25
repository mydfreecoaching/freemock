'use client';
import { useState } from 'react';
import Form from './Form';
import G4OfflineField from './G4OfflineField';

/** After login (Mayiladuthurai / Thiruvarur): choose the in-person Group 4 mock test centre (or "will not attend"). */
const ORD = { 1: 'முதல்', 2: 'இரண்டாவது', 3: 'மூன்றாவது' };
export default function G4OfflinePrompt({ district, code, exam, prev = '' }) {
  const [show, setShow] = useState(true);
  if (!show) return null;
  return (
    <div className="modal g4modal">
      <div className="card" role="dialog" aria-modal="true" aria-labelledby="g4o-h" style={{ maxHeight: '90vh', overflow: 'auto' }}>
        <h2 id="g4o-h" style={{ marginTop: 0 }}>📝 TNPSC குரூப் 4 – {ORD[exam.no]} நேரடி மாதிரித் தேர்வு ({exam.label}, சனிக்கிழமை)</h2>
        <p><b>{exam.label}</b> அன்று நடைபெறும் {ORD[exam.no]} மாதிரித் தேர்வில் கலந்துகொள்வீர்களா? கலந்துகொள்வதெனில் மையத்தைத் தேர்வு செய்யவும். திருவாரூர் மாவட்டத்தில் 7 மையங்கள் (வலங்கைமான், முத்துப்பேட்டை புதியவை), மயிலாடுதுறையில் 1 மையம்.</p>
        {prev && <p className="small rj-reason" style={{ background: 'rgba(224,180,74,.15)', borderColor: '#e0b44a' }}>முந்தைய தேர்வுக்கு நீங்கள் தேர்வு செய்த மையம் கீழே தேர்வாகியுள்ளது – அதே மையம் என்றால் "சேமி" அழுத்தவும்; மாற்ற விரும்பினால் வேறு மையத்தைத் தேர்வு செய்யவும்.</p>}
        <p className="small muted">ஒவ்வொரு மாதிரித் தேர்வுக்கும் தனித்தனியாகக் கேட்கப்படும்.</p>
        <Form action="/api/g4-offline" submit="சேமி / Save" onDone={() => setShow(false)}>
          <G4OfflineField value={prev ? true : null} centre={prev} district={code} exam={exam} />
        </Form>
      </div>
    </div>
  );
}
