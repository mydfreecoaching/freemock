import { G4M_DATES, G4M_TIME, g4mCentresFor } from '@/lib/g4Offline';

/** In-person Group 4 mock tests: pick a centre (or "cannot attend") – registration / profile / after-login prompt. */
export default function G4OfflineField({ value = null, centre = '', district = '' }) {
  const cur = centre || (value === false ? 'no' : '');
  return (
    <div className="g4q">
      <label>📝 TNPSC குரூப் 4 – நேரடி மாதிரித் தேர்வு: நீங்கள் கலந்துகொள்ளும் மையம் <span className="req">*</span></label>
      <div className="small muted" style={{ marginBottom: 4 }}>
        🗓️ {G4M_DATES.join(', ')} (சனிக்கிழமைகள்) · ⏰ {G4M_TIME}<br />
        மூன்று நாட்களும் நீங்கள் தேர்வு செய்யும் மையத்தில் எழுத வேண்டும் / Choose the centre where you will write the in-person Group 4 mock tests.
      </div>
      <select name="g4_off_centre" required defaultValue={cur}>
        <option value="" disabled>மையத்தைத் தேர்வு செய்யவும் / Select centre</option>
        {g4mCentresFor(district).map((o) => <option key={o.code} value={o.code}>{o.place} – {o.name}</option>)}
        <option value="no">❌ கலந்துகொள்ள இயலாது / Will not attend</option>
      </select>
    </div>
  );
}
