import { G4M_TIME, g4mCentresFor, g4mNext, G4M_ORD } from '@/lib/g4Offline';

/** In-person Group 4 mock tests: pick a centre (or "cannot attend") – registration / profile / after-login prompt. */
export default function G4OfflineField({ value = null, centre = '', district = '', exam = null }) {
  const cur = centre || (value === false ? 'no' : '');
  const e = exam || g4mNext();
  if (!e) return null;
  return (
    <div className="g4q">
      <label>📝 TNPSC குரூப் 4 – {G4M_ORD[e.no]} நேரடி மாதிரித் தேர்வு ({e.label}): நீங்கள் கலந்துகொள்ளும் மையம் <span className="req">*</span></label>
      <div className="small muted" style={{ marginBottom: 4 }}>
        🗓️ {e.label} (சனிக்கிழமை) · ⏰ {G4M_TIME}<br />
        ஒவ்வொரு மாதிரித் தேர்வுக்கும் தனித்தனியாகக் கேட்கப்படும் / Asked separately for each mock test.
      </div>
      <select name="g4_off_centre" required defaultValue={cur}>
        <option value="" disabled>மையத்தைத் தேர்வு செய்யவும் / Select centre</option>
        {g4mCentresFor(district).map((o) => <option key={o.code} value={o.code}>{o.place} – {o.name}</option>)}
        <option value="no">❌ கலந்துகொள்ள இயலாது / Will not attend</option>
      </select>
    </div>
  );
}
