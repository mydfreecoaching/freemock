'use client';
import { useState } from 'react';
import Form from './Form';
import G4OfflineField from './G4OfflineField';

/** After login (Mayiladuthurai / Thiruvarur): choose the in-person Group 4 mock test centre (or "will not attend"). */
export default function G4OfflinePrompt({ district, code, value = null, centre = '' }) {
  const [show, setShow] = useState(true);
  if (!show) return null;
  return (
    <div className="modal g4modal">
      <div className="card" role="dialog" aria-modal="true" aria-labelledby="g4o-h" style={{ maxHeight: '90vh', overflow: 'auto' }}>
        <h2 id="g4o-h" style={{ marginTop: 0 }}>📝 TNPSC குரூப் 4 – நேரடி மாதிரித் தேர்வுகள்</h2>
        <p>திருவாரூர் மாவட்டத்தில் 5 மையங்களிலும் மயிலாடுதுறை மாவட்டத்தில் 1 மையத்திலும் TNPSC குரூப் 4 நேரடி மாதிரித் தேர்வுகள் நடைபெற உள்ளன. மயிலாடுதுறை, திருவாரூர், நாகப்பட்டினம், தஞ்சாவூர், கடலூர், அரியலூர் மாவட்ட மாணவர்கள் கலந்துகொள்ளலாம். உங்களுக்கு வசதியான மையத்தைத் தேர்வு செய்யவும்.</p>
        <p className="small muted">குரூப் 4-க்கு விண்ணப்பித்திருந்தாலும் இல்லாவிட்டாலும் பதில் அளிக்கவும். பின்னர் "என் விவரங்கள்" பக்கத்தில் மாற்றிக்கொள்ளலாம்.</p>
        <Form action="/api/g4-offline" submit="சேமி / Save" onDone={() => setShow(false)}>
          <G4OfflineField value={value} centre={centre} district={code} />
        </Form>
      </div>
    </div>
  );
}
