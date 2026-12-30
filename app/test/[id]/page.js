import { PREFIX } from '@/lib/util';
import { redirect } from 'next/navigation';
import { loginUrl } from '@/lib/next';
import { sql, ensureSchema } from '@/lib/db';
import { studentId } from '@/lib/auth';
import { fmt, testStatus } from '@/lib/util';
import { finalize, isStale, ABANDON_MIN } from '@/lib/scoring';
import { profileComplete } from '@/lib/profile';
import { studentWithPhoto } from '@/lib/photo';
import Exam from './Exam';
import G4Prompt from '@/components/G4Prompt';
import G2HallPrompt from '@/components/G2HallPrompt';
import { hallPrompt, g4HallPrompt } from '@/lib/profile';
import G4HallPrompt from '@/components/G4HallPrompt';
import PushOptIn from '@/components/PushOptIn';
import OtherDistrictPrompt from '@/components/OtherDistrictPrompt';
import { G4, g4AppNoAsking, g4Pending, g4SkipsLeft } from '@/lib/venues';
import StartButton from './StartButton';
import ClassOnly from '@/components/ClassOnly';
import GuidanceWa from '@/components/GuidanceWa';
import { forDistrict } from '@/lib/access';
import OfflineChoice from '@/components/OfflineChoice';
import { offlineEligible, scoreLimits } from '@/lib/offline';
export const dynamic = 'force-dynamic';

export default async function TestPage({ params, searchParams }) {
  await ensureSchema();
  const sid = await studentId();
  if (!sid) redirect(loginUrl(`/test/${Number((await params).id)}`));
  const id = Number((await params).id);
  const [t] = await sql`SELECT * FROM tests WHERE id=${id} AND published`;
  if (!t) redirect('/dashboard');
  let [a] = await sql`SELECT * FROM attempts WHERE test_id=${id} AND student_id=${sid}`;
  if (isStale(a)) a = await finalize(a.id);
  if (a?.submitted_at) redirect(`/result/${id}`);
  const st = testStatus(t);
  // class tests written on paper at the office (Mayiladuthurai / Thiruvarur): offer the paper-mark entry
  const meOff = !a ? (await sql`SELECT district FROM students WHERE id=${sid}`)[0] : null;
  const offOk = !a && offlineEligible(t, meOff?.district);
  const [offRow] = offOk ? await sql`SELECT score::float score, correct, wrong, minutes, status, note FROM offline_scores WHERE test_id=${id} AND student_id=${sid}` : [];
  const lim = offOk ? await scoreLimits(t) : null;
  if (st !== 'open' && !a && offOk) {
    return <div className="card" style={{ maxWidth: 720, margin: '0 auto' }}>{t.unit ? <div className="small muted">பொதுத்தமிழ் · அலகு {t.unit}</div> : null}<h1>{t.title}</h1><OfflineChoice testId={id} lim={lim} existing={offRow || null} onlineOpen={false} /></div>;
  }
  if (st !== 'open' && !a) {
    return <div className="card"><h1>{t.title}</h1><p>{st === 'upcoming' ? `இத்தேர்வு ${fmt(t.start_at)} அன்று தொடங்கும்.` : 'இத்தேர்வு நிறைவடைந்தது.'}</p><a className="btn alt" href="/dashboard">திரும்பு</a></div>;
  }
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM questions WHERE test_id=${id}`;
  if (!a) {
    const me = await studentWithPhoto(sid);
    if (t.ttype === 'class' && !forDistrict(t, me.district)) return <ClassOnly title={t.title} districts={t.districts} />;
    if (!profileComplete(me)) redirect(`/profile?next=/test/${id}`);
    const mins = Math.min(t.duration_min, Math.floor((new Date(t.end_at) - Date.now()) / 60000));
    const onlineRules = (
      <>
        <ul>
          <li>மொத்தம் {n} வினாக்கள்; ஒவ்வொரு சரியான விடைக்கும் {Number(t.marks_per_q)} மதிப்பெண். {Number(t.negative_mark) > 0 ? <b>ஒவ்வொரு தவறான விடைக்கும் {Number(t.negative_mark)} மதிப்பெண் குறைக்கப்படும் (Negative marking).</b> : 'தவறான விடைக்குக் குறைப்பு இல்லை.'}</li>
          <li>நேரம்: <b>{mins} நிமிடம்</b>. "தொடங்கு" அழுத்தியவுடன் நேரம் ஓடத் தொடங்கும்; இடையில் நிறுத்த இயலாது.</li>
          {t.allow_e && <li>விடை தெரியாவிடில் <b>E – விடை தெரியவில்லை</b> என்பதைத் தேர்வு செய்யவும்.</li>}
          {Number(t.unanswered_penalty) > 0 && <li>எதையும் தேர்வு செய்யாத வினா இருந்தால் {Number(t.unanswered_penalty)} மதிப்பெண் {Number(t.penalty_mode) === 2 ? 'ஒவ்வொரு வினாவுக்கும்' : ''} குறைக்கப்படும்.</li>}
          <li>ஒவ்வொரு விடையும் தானாகச் சேமிக்கப்படும். இணைப்பு துண்டிக்கப்பட்டால் மீண்டும் உள்நுழைந்து தொடரலாம் (நேரம் ஓடிக்கொண்டே இருக்கும்).</li>
          <li><b>தேர்வைத் தொடங்கிய பின் பாதியில் விட்டுச் சென்று {ABANDON_MIN} நிமிடங்களுக்குள் திரும்பாவிட்டால், அதுவரை அளித்த விடைகளுடன் விடைத்தாள் தானாகச் சமர்ப்பிக்கப்படும்.</b></li>
          <li>நேரம் முடிந்ததும் விடைத்தாள் தானாகச் சமர்ப்பிக்கப்படும்.</li>
          <li>✈️ <b>இடையூறு இல்லாமல் எழுத:</b> தேர்வைத் தொடங்கி வினாக்கள் வந்த பிறகு கைபேசியை <b>Flight mode</b>-இல் வைத்து எழுதவும். சமர்ப்பித்த பின் Flight mode-ஐ நிறுத்தினால் விடைத்தாள் தானாக அனுப்பப்படும்.</li>
          <li><b>இணைய இணைப்பு துண்டிக்கப்பட்டாலும் தொடர்ந்து எழுதலாம்</b> – விடைகள் கைபேசியில் சேமிக்கப்பட்டு, இணைப்பு வந்தவுடன் தானாக அனுப்பப்படும் / சமர்ப்பிக்கப்படும்.</li>
          <li><b>வேறு tab / app / திரைக்கு மாறக்கூடாது.</b> முதல் முறையே எச்சரிக்கை காட்டப்படும்; <b>3 முறைக்கு மேல்</b> மாறினால் தானாக வெளியேற்றப்படுவீர்கள் (logout); <b>5 முறைக்கு மேல்</b> மாறினால் விடைத்தாள் தானாகச் சமர்ப்பிக்கப்படும். கைபேசித் திரையை அணைப்பதும் (screen lock) மாறியதாகவே கணக்கிடப்படும்.</li>
        </ul>
        {t.syllabus && <>
          <h2 style={{ marginBottom: 6 }}>பாடத்திட்டம் / Syllabus</h2>
          <div className="syllabus">{t.syllabus}</div>
        </>}
        <StartButton testId={id} needAck={!!t.syllabus} />
      </>
    );
    return (
      <div className="card" style={{ maxWidth: 720, margin: '0 auto' }}>
        {PREFIX[me.district] === 'OTH' && !me.district_other ? <OtherDistrictPrompt /> : null}
        {!(PREFIX[me.district] === 'OTH' && !me.district_other) && g4HallPrompt(me) ? <G4HallPrompt mode={g4HallPrompt(me)} appNo={me.g4_app_no || ''} /> : null}
        {!(PREFIX[me.district] === 'OTH' && !me.district_other) && !g4HallPrompt(me) && hallPrompt(me) ? <G2HallPrompt appNo={me.g2_app_no || ''} mandatory={hallPrompt(me) === 'must'} /> : null}
        {g4AppNoAsking() && g4Pending(me) && !hallPrompt(me) && !g4HallPrompt(me) && !(PREFIX[me.district] === 'OTH' && !me.district_other) && <G4Prompt examDate={G4.examDate} applied={me.g4_applied} skipsLeft={g4SkipsLeft(me)} />}
        <PushOptIn gate hideOn />
        <GuidanceWa guidance={me.guidance} venue={me.coaching_venue} fresh={!!(await searchParams)?.new} />
        {(await searchParams)?.new && <div className="okmsg">பதிவு வெற்றி! உங்கள் பதிவு எண்: <b>{(await searchParams).new}</b> — இதைக் குறித்து வைத்துக்கொள்ளவும்.</div>}
        {t.unit ? <div className="small muted">பொதுத்தமிழ் · அலகு {t.unit}</div> : null}
        <h1>{t.title}</h1>
        {offOk ? <OfflineChoice testId={id} lim={lim} existing={offRow || null} onlineOpen>
          {onlineRules}
        </OfflineChoice> : onlineRules}
      </div>
    );
  }
  const qs = await sql`SELECT qno, section, en_q, en_opts, ta_q, ta_opts, nopts, imgs FROM questions WHERE test_id=${id} ORDER BY qno`;
  return <Exam test={{ id, title: t.title, allowE: !!t.allow_e, penalty: Number(t.unanswered_penalty) > 0 }} questions={qs} saved={a.answers || {}} tabs={a.tab_switches}
    deadline={new Date(a.deadline).getTime()} serverNow={Date.now()} />;
}
