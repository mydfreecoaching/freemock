import { g4mUpcoming, G4M_DATES, G4M_TIME, g4mCentresFor } from '@/lib/g4Offline';

/** In-person Group 4 mock tests: pick a centre (or "cannot attend") – registration / profile / after-login prompt. */
export default function G4OfflineField({ value = null, centre = '', district = '' }) {
  const cur = centre || (value === false ? 'no' : '');
  return (
    <div className="g4q">
      <label>📝 TNPSC குரூப் 4 – நேரடி மாதிரித் தேர்வு: நீங்கள் கலந்துகொள்ளும் மையம் <span className="req">*</span></label>
      <div className="small muted" style={{ marginBottom: 4 }}>
        🗓️ {`${g4mUpcoming().join(', ')} (சனிக்கிழமை${g4mUpcoming().length > 1 ? 'கள்' : ''})`} · ⏰ {G4M_TIME}<br />
        எல்லாத் தேர்வுகளையும் நீங்கள் தேர்வு செய்யும் மையத்தில் எழுத வேண்டும் (தேவையெனில் அடுத்த தேர்வுக்கு முன் மையத்தை மாற்றிக்கொள்ளலாம்) / Choose the centre where you will write the in-person Group 4 mock tests.
      </div>
      <select name="g4_off_centre" required defaultValue={cur}>
        <option value="" disabled>மையத்தைத் தேர்வு செய்யவும் / Select centre</option>
        {g4mCentresFor(district).map((o) => <option key={o.code} value={o.code}>{o.place} – {o.name}</option>)}
        <option value="no">❌ கலந்துகொள்ள இயலாது / Will not attend</option>
      </select>
    </div>
  );
}
