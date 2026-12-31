import Form from '@/components/Form';
import { redirect } from 'next/navigation';
import { isAdmin } from '@/lib/auth';
import { safeNext } from '@/lib/next';
import { REG_DISTRICTS } from '@/lib/util';
import { dobRange } from '@/lib/dob';
import StudentFields from '@/components/StudentFields';
import PhotoChoice from '@/components/PhotoChoice';
import DobInput from '@/components/DobInput';
import TypewritingFields from '@/components/TypewritingFields';
import DistrictVenue from '@/components/DistrictVenue';
import G4Fields from '@/components/G4Fields';
import { g4HallAsking } from '@/lib/profile';
import G2Fields from '@/components/G2Fields';
import StudyFields from '@/components/StudyFields';
import { g4Showing } from '@/lib/venues';

export const dynamic = 'force-dynamic';
export default async function Register({ searchParams }) {
  if (await isAdmin()) redirect('/admin');
  const next = safeNext((await searchParams)?.next);
  const [min, max] = dobRange();
  return (
    <div className="card" style={{ maxWidth: 560, margin: '0 auto' }}>
      <h1>தேர்வர் பதிவு / Registration</h1>
      {next?.startsWith('/test/') && <div className="okmsg">பதிவு செய்ததும் பகிரப்பட்ட தேர்வுக்கு நேரடியாகச் செல்வீர்கள். ஏற்கனவே பதிவு செய்தவரா? <a href={`/login?next=${encodeURIComponent(next)}`}>உள்நுழையவும்</a></div>}
      {next?.startsWith('/contact') && <div className="okmsg">✉️ பதிவு செய்ததும் கோரிக்கை அனுப்பும் பக்கத்துக்கு நேரடியாகச் செல்வீர்கள். ஏற்கனவே பதிவு செய்தவரா? <a href="/login?next=/contact">உள்நுழையவும்</a></div>}
      <Form action="/api/register" submit="பதிவு செய்">
        {next && <input type="hidden" name="next" value={next} />}
        <label>பெயர் / Name (as in certificates) <span className="req">*</span></label>
        <input name="name" required minLength={2} maxLength={80} autoComplete="name" />
        <label>கைபேசி எண் / Mobile (10 digits) <span className="req">*</span></label>
        <input name="mobile" type="tel" required inputMode="numeric" pattern="[6-9][0-9]{9}" minLength={10} maxLength={10} autoComplete="tel-national" placeholder="9XXXXXXXXX" title="6, 7, 8 அல்லது 9-இல் தொடங்கும் 10 இலக்க எண் / 10 digits starting with 6-9" />
        <label>பிறந்த தேதி / Date of Birth – DD/MM/YYYY <span className="req">*</span></label>
        <DobInput min={min} max={max} />
        <DistrictVenue districts={REG_DISTRICTS} cx />
        <StudentFields />
        <TypewritingFields />
        <PhotoChoice />
        <G2Fields />
        <StudyFields />
        {g4Showing() && <G4Fields optional hallTicket={g4HallAsking() ? '' : null} />}
        <p className="small muted"><span className="req">*</span> குறியிட்டவை கட்டாயம் / Mandatory. பிறந்த தேதியே உங்கள் கடவுச்சொல். பதிவு எண் அல்லது கைபேசி எண்ணுடன் அதைப் பயன்படுத்தி உள்நுழையலாம்.</p>
      </Form>
    </div>
  );
}
