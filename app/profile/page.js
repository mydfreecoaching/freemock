import { redirect } from 'next/navigation';
import { sql, ensureSchema } from '@/lib/db';
import { studentId } from '@/lib/auth';
import { fmtDate } from '@/lib/util';
import { missingFields } from '@/lib/profile';
import Form from '@/components/Form';
import StudentFields from '@/components/StudentFields';
import PhotoChoice from '@/components/PhotoChoice';
import DistrictVenue from '@/components/DistrictVenue';
import G4Fields from '@/components/G4Fields';
import { g4HallAsking } from '@/lib/profile';
import G2Fields from '@/components/G2Fields';
import StudyFields from '@/components/StudyFields';
import CentralExamFields from '@/components/CentralExamFields';
import TypewritingFields from '@/components/TypewritingFields';
import { cxAsked } from '@/lib/centralExams';
import { g4Asking, g4AppNoAsking, g4Must } from '@/lib/venues';
import { PREFIX, REG_DISTRICTS } from '@/lib/util';
import { dobRange } from '@/lib/dob';
import { g4mMine } from '@/lib/g4Offline';
import DobInput from '@/components/DobInput';
import { studentWithPhoto, photoUrl } from '@/lib/photo';
export const dynamic = 'force-dynamic';

export default async function Profile({ searchParams }) {
  await ensureSchema();
  const sid = await studentId();
  if (!sid) redirect('/');
  const me = await studentWithPhoto(sid);
  if (!me) redirect('/api/logout');
  const sp = await searchParams;
  const missing = missingFields(me);
  const [dmin, dmax] = dobRange();
  const g4mR = await g4mMine(sql, sid); // answer for the next in-person G4 mock test
  const [{ d: dobIso } = {}] = await sql`SELECT to_char(dob, 'YYYY-MM-DD') d FROM students WHERE id=${sid}`;
  const next = typeof sp?.next === 'string' && sp.next.startsWith('/') && !sp.next.startsWith('//') ? sp.next : '/dashboard';
  return (
    <div className="card" style={{ maxWidth: 560, margin: '0 auto' }}>
      <h1>என் விவரங்கள் / My Profile</h1>
      {missing.length > 0 && <div className="err"><b>⚠️ தேர்வு எழுதும் முன் விடுபட்ட விவரங்களை நிறைவு செய்யவும் (ஒரு முறை மட்டும்):</b><br />{missing.join(' · ')}<div className="small">Please complete the missing details before writing a test.</div></div>}
      <p className="small muted">பதிவு எண் <b>{me.reg_no}</b> (பதிவு எண் மாறாது)</p>
      <Form action="/api/profile" submit="சேமி / Save">
        <input type="hidden" name="next" value={next} />
        <fieldset className="basic-edit">
          <legend>அடிப்படை விவரங்கள் / Basic details</legend>
          <label>பெயர் / Name <span className="req">*</span></label>
          <input name="name" required minLength={2} maxLength={80} defaultValue={me.name} />
          <label>கைபேசி எண் / Mobile <span className="req">*</span></label>
          <input name="mobile" required inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} defaultValue={me.mobile} />
          <label>பிறந்த தேதி / Date of Birth – DD/MM/YYYY <span className="req">*</span></label>
          <DobInput min={dmin} max={dmax} defaultValue={dobIso || ''} />
          <p className="small muted" style={{ margin: '4px 0 0' }}>⚠️ கைபேசி எண் அல்லது பிறந்த தேதியை மாற்றினால், அடுத்த முறை <b>புதிய கைபேசி எண் / பிறந்த தேதியுடன்</b> உள்நுழைய வேண்டும்.</p>
        </fieldset>
        <DistrictVenue districts={REG_DISTRICTS} fixed={{ code: PREFIX[me.district], other: me.district_other || '' }} venue={me.coaching_venue || ''} guidance={me.guidance || []} source={me.class_source || []} sourceOther={me.class_source_other || ''} g4off={g4mR ? g4mR.attend : null} g4centre={g4mR?.attend ? g4mR.centre || '' : ''} />
        <StudentFields s={me} />
        <PhotoChoice current={me.has_photo ? photoUrl(me.id, me.photo_v) : null} allowLater={!me.photo_skipped_at} waived={me.photo_waived} />
        <G2Fields applied={me.g2_applied} appNo={me.g2_app_no || ''} hallTicket={me.g2_hall_ticket || ''} />
        <StudyFields note={me.study_note || ''} exams={me.study_exams || []} examOther={me.study_exam_other || ''} />
        <TypewritingFields done={me.typing_done ?? null} quals={me.typing_quals || []} />
        {cxAsked(PREFIX[me.district]) && <CentralExamFields v={me} district={PREFIX[me.district] || ""} />}
        {(g4Asking() || g4AppNoAsking() || me.g4_applied != null) && <G4Fields applied={me.g4_applied} appNo={me.g4_app_no || ''} optional={!g4Asking() && !g4Must(me)} hallTicket={g4HallAsking() ? me.g4_hall_ticket || '' : null} />}
      </Form>
    </div>
  );
}
