import { PREFIX } from '@/lib/util';
import PushOptIn from '@/components/PushOptIn';
import { redirect } from 'next/navigation';
import { sql, ensureSchema } from '@/lib/db';
import { studentId } from '@/lib/auth';
import { missingFields } from '@/lib/profile';
import { studentWithPhoto, photoUrl } from '@/lib/photo';
import AttendanceCard from '@/components/AttendanceCard';
import RateClassCard from '@/components/RateClassCard';
import DashLeaderboard from '@/components/DashLeaderboard';
import { combinedRanking } from '@/lib/combined';
import { memo } from '@/lib/memo';
import { sessionsToRate } from '@/lib/coaching';
import ClassInfoPrompt from '@/components/ClassInfoPrompt';
import { hasClassOn, istToday, venueTitle, fmtDay, dayName, attVenues } from '@/lib/attendance';
import G4Prompt from '@/components/G4Prompt';
import G2HallPrompt from '@/components/G2HallPrompt';
import StudyPrompt from '@/components/StudyPrompt';
import CentralExamPrompt from '@/components/CentralExamPrompt';
import TypewritingPrompt from '@/components/TypewritingPrompt';
import CentralWa from '@/components/CentralWa';
import { cxAsked } from '@/lib/centralExams';
import ClassSourcePrompt from '@/components/ClassSourcePrompt';
import G4OfflinePrompt from '@/components/G4OfflinePrompt';
import G4MockCard from '@/components/G4MockCard';
import { g4OffDistrict, g4mGroup, g4mNext, g4mMine } from '@/lib/g4Offline';
import { attendsClass } from '@/lib/classSource';
import { hallPrompt, g4HallPrompt } from '@/lib/profile';
import G4HallPrompt from '@/components/G4HallPrompt';
import OtherDistrictPrompt from '@/components/OtherDistrictPrompt';
import { G4, g4ApplyOpen, g4AppNoAsking, g4Pending, g4SkipsLeft } from '@/lib/venues';
import { openEnded, fmt, fmtDate, testStatus } from '@/lib/util';
import { getExams, examMap } from '@/lib/exams';
import { studentTests } from '@/lib/student';
import TestCard from '@/components/TestCard';
import GuidanceWa from '@/components/GuidanceWa';
import ExamNotices from '@/components/ExamNotices';
export const dynamic = 'force-dynamic';

const TABS = [
  ['open', 'நடப்புத் தேர்வுகள்', 'Ongoing'],
  ['upcoming', 'வரவிருப்பவை', 'Upcoming'],
  ['done', 'நான் எழுதியவை', 'Completed'],
  ['closed', 'நிறைவடைந்தவை', 'Finished'],
];

export default async function Dashboard({ searchParams }) {
  await ensureSchema();
  const sid = await studentId();
  if (!sid) redirect('/');
  const me = await studentWithPhoto(sid);
  if (!me) redirect('/api/logout');
  const sp = await searchParams;
  const exams = await getExams(); const EX = examMap(exams);
  const { tests, byTest } = await studentTests(sid);
  const mine = tests.filter((t) => EX[t.kind] && t.nq > 0);
  const replies = await sql`SELECT f.test_id, f.reply, f.replied_at, f.reply_seen, t.title FROM feedback f JOIN tests t ON t.id=f.test_id
    WHERE f.student_id=${sid} AND f.reply IS NOT NULL ORDER BY f.replied_at DESC LIMIT 5`;
  const noFb = await sql`SELECT a.test_id FROM attempts a WHERE a.student_id=${sid} AND a.submitted_at IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM feedback f WHERE f.test_id=a.test_id AND f.student_id=${sid})`;

  const lists = {
    open: mine.filter((t) => testStatus(t) === 'open').sort((a, b) => new Date(a.end_at) - new Date(b.end_at)),
    upcoming: mine.filter((t) => testStatus(t) === 'upcoming').sort((a, b) => new Date(a.start_at) - new Date(b.start_at)),
    done: mine.filter((t) => byTest[t.id]?.submitted_at).sort((a, b) => new Date(byTest[b.id].submitted_at) - new Date(byTest[a.id].submitted_at)),
    closed: mine.filter((t) => testStatus(t) === 'closed').slice(0, 40),
  };
  const tab = lists[sp?.s] ? sp.s : lists.open.length ? 'open' : lists.done.length ? 'done' : 'upcoming';

  // overall leaderboard of each exam the student has written a test in (cached 1 min – same list for everyone)
  const doneKinds = [...new Set(lists.done.map((t) => t.kind))];
  const boards = (await Promise.all(doneKinds.map(async (k) => ({ code: k, name: EX[k]?.name || k, ...(await memo(`comb:${k}`, 180000, () => combinedRanking(k))) }))))
    .filter((b) => b.rows.length);

  // the test to write now: earliest-closing open test not yet submitted, else the next upcoming one
  const todo = lists.open.filter((t) => !byTest[t.id]?.submitted_at);
  const next = todo[0] || null;
  const soon = !next ? lists.upcoming[0] : null;
  const lastT = lists.done[0];
  const lastA = lastT ? byTest[lastT.id] : null;
  const lastMax = lastT ? lastT.nq * Number(lastT.marks_per_q) : 0;
  const unseen = replies.filter((r) => !r.reply_seen).length;
  const today = istToday();
  const attToday = me.coaching_venue && hasClassOn(me.coaching_venue, today) ? today : null;
  const attMark = attToday ? (await sql`SELECT in_at, out_at FROM class_attendance WHERE student_id=${sid} AND day=${today}`)[0] || null : null;
  // one pop-up at a time (the notification gate is shown above all of them)
  const dc = PREFIX[me.district];
  const needClass = (dc === 'TVR' || dc === 'MYD') && !me.class_info_at && (!me.coaching_venue || me.coaching_venue === 'TVC0' || me.coaching_venue === 'MYD_MOCK');
  const hall = hallPrompt(me);
  const g4ht = g4HallPrompt(me);
  // in-person G4 mock tests: asked separately for each test (after one is over, the next one is asked)
  const g4mE = g4mNext();
  const g4mR = g4mE && g4OffDistrict(me.district, me.district_other) ? await g4mMine(sql, me.id) : null;
  const prompt = dc === 'OTH' && !me.district_other ? 'district' : g4ht && !sp?.new ? 'g4ht' : hall ? 'hall'
    : g4mE && g4OffDistrict(me.district, me.district_other) && !g4mR && !sp?.new ? 'g4off'
    : !me.study_exams?.length ? 'study'
    : !me.cx_at && cxAsked(dc) ? 'cx'
    : !me.typing_at ? 'tw'
    : (dc === 'TVR' || dc === 'MYD') && attendsClass(me.coaching_venue) && !me.class_source?.length ? 'source'
    : needClass && !sp?.new ? 'class'
    : g4AppNoAsking() && g4Pending(me) && !sp?.new ? 'g4' : null;
  const [{ enqNew }] = await sql`SELECT count(*)::int "enqNew" FROM enquiries WHERE student_id=${sid} AND reply IS NOT NULL AND NOT reply_seen`;
  const [{ cfNew }] = await sql`SELECT count(*)::int "cfNew" FROM class_feedback WHERE student_id=${sid} AND reply IS NOT NULL AND NOT reply_seen`;
  const notices = [
    g4ApplyOpen() && me.g4_applied !== true && <>📢 <b>TNPSC குரூப் 4 – விண்ணப்பிக்கக் கடைசி நாள் {G4.lastDate} வரை நீட்டிப்பு.</b> இன்னும் விண்ணப்பிக்கவில்லையெனில் உடனே <a href={G4.link} target="_blank" rel="noopener"><b>tnpsc.gov.in</b></a>-இல் விண்ணப்பியுங்கள்.</>,
    cfNew > 0 && <>🗣️ உங்கள் வகுப்புக் கருத்துக்கு Admin பதில் அளித்துள்ளார் <span className="pop-new">{cfNew} புதியது</span> – <a href="/contact#myfb"><b>பார்க்க</b></a></>,
    enqNew > 0 && <>📨 உங்கள் கோரிக்கைக்கு Admin பதில் அளித்துள்ளார் <span className="pop-new">{enqNew} புதியது</span> – <a href="/contact#mine"><b>பார்க்க</b></a></>,
    me.photo_waived && <>📷 அடுத்த முறை உள்நுழையும்போது <b>பாஸ்போர்ட் புகைப்படம் கட்டாயம்</b> – <a href="/profile">இப்போதே பதிவேற்ற</a></>,
    missingFields(me).length > 0 && <>⚠️ விடுபட்ட விவரங்கள்: <b>{missingFields(me).join(' · ')}</b> – <a href="/profile"><b>நிறைவு செய்ய</b></a></>,
    noFb.length > 0 && <>💬 {noFb.length} தேர்வுக்குக் கருத்து அளிக்கவில்லை – ⭐ ஒரு தட்டலில் அளித்து விடைகளைப் பார்க்க: <a href={`/result/${noFb[0].test_id}#feedback`}><b>இப்போது</b></a></>,
    replies.length > 0 && <>💬 உங்கள் கருத்துக்கு Admin பதில் {unseen ? <span className="pop-new">{unseen} புதியது</span> : null} – <a href={`/result/${replies[0].test_id}#feedback`}><b>பார்க்க</b></a></>,
  ].filter(Boolean);

  return (
    <>
      {/* right after registering with a venue that has a WhatsApp group, show that first – no pop-up on top of it */}
      {prompt === 'district' && <OtherDistrictPrompt />}
      {prompt === 'hall' && <G2HallPrompt appNo={me.g2_app_no || ''} mandatory={hall === 'must'} />}
      {prompt === 'study' && <StudyPrompt />}
      {prompt === 'g4ht' && <G4HallPrompt mode={g4ht} appNo={me.g4_app_no || ''} />}
      {prompt === 'tw' && <TypewritingPrompt />}
      {prompt === 'cx' && <CentralExamPrompt v={{ cx_interest: me.cx_interest, cx_exams: me.cx_exams, cx_apps: me.cx_apps, cx_none: me.cx_none }} district={dc} />}
      {prompt === 'source' && <ClassSourcePrompt venue={venueTitle(me.coaching_venue)} />}
      {prompt === 'class' && <ClassInfoPrompt district={me.district} venues={attVenues(PREFIX[me.district])} />}
      {prompt === 'g4off' && <G4OfflinePrompt district={me.district} code={g4mGroup(me.district, me.district_other)} exam={g4mE} prev={me.g4_offline ? me.g4_off_centre || '' : ''} />}
      {prompt === 'g4' && <G4Prompt force={!!sp?.login} examDate={G4.examDate} applied={me.g4_applied} skipsLeft={g4SkipsLeft(me)} />}
      {sp?.new && <div className="okmsg">பதிவு வெற்றி! உங்கள் பதிவு எண்: <b>{sp.new}</b> — இதைக் குறித்து வைத்துக்கொள்ளவும்.</div>}
      {g4mR?.attend && g4mR.centre && <G4MockCard centre={g4mR.centre} exam={g4mE} />}
      <RateClassCard sessions={me.coaching_venue ? await sessionsToRate(me.id) : []} />
      {attToday && <AttendanceCard venue={venueTitle(me.coaching_venue)} day={`${fmtDay(attToday)} (${dayName(attToday)})`} inAt={attMark?.in_at || null} outAt={attMark?.out_at || null} />}
      <GuidanceWa guidance={me.guidance} venue={me.coaching_venue} fresh={!!sp?.new} />
      <CentralWa me={me} fresh={!!sp?.new} />
      <ExamNotices />

      <div className="hello row">
        {me.has_photo ? <img className="avatar sm" src={photoUrl(me.id, me.photo_v)} alt="" /> : <a className="avatar sm" href="/profile" style={{ display: 'grid', placeItems: 'center', fontSize: 11, textAlign: 'center' }}>📷</a>}
        <div style={{ minWidth: 0 }}><b>வணக்கம், {me.name}</b><div className="small muted">{me.reg_no} · {me.district_other || me.district} · <a href="/profile">என் விவரங்கள்</a></div></div>
      </div>

      {next ? (
        <a className="card todo" href={`/test/${next.id}`}>
          <span className="todo-k">{byTest[next.id] ? '⏳ தொடர வேண்டிய தேர்வு' : '📝 இப்போது எழுதலாம்'}{todo.length > 1 ? ` · மேலும் ${todo.length - 1}` : ''}</span>
          <b className="todo-t">{next.title}</b>
          <span className="small">{EX[next.kind]?.name} · {next.nq} வினாக்கள் · {next.duration_min} நிமிடம் · {openEnded(next) ? 'எப்போது வேண்டுமானாலும்' : `${fmt(next.end_at)} வரை`}</span>
          <span className="btn todo-b">{byTest[next.id] ? 'தொடர்ந்து எழுது →' : 'எழுது →'}</span>
        </a>
      ) : (
        <div className="card todo none">
          <span className="todo-k">✅ இப்போது எழுத வேண்டிய தேர்வு இல்லை</span>
          {soon ? <span>அடுத்த தேர்வு: <b>{soon.title}</b> – {fmt(soon.start_at)}</span> : <span className="small">புதிய தேர்வு வந்ததும் இங்கே காட்டப்படும்.</span>}
          <a className="btn alt" href="/tests" style={{ alignSelf: 'flex-start' }}>எல்லாத் தேர்வுகளும் →</a>
        </div>
      )}

      {lastT && <div className="card lastline row">
        <span>கடைசித் தேர்வு: <b>{lastT.title}</b> — <b>{Number(lastA.score)} / {lastMax}</b></span>
        <span className="row" style={{ gap: 8 }}><a className="btn alt" href={`/result/${lastT.id}`}>விடைகள்</a><a className="btn tonal" href="/rankings?v=me">📊 என் செயல்திறன்</a></span>
      </div>}

      <DashLeaderboard boards={boards} me={me.id} />

      {notices.length > 0 && <ul className="card notices">{notices.map((n, i) => <li key={i}>{n}</li>)}</ul>}
      <PushOptIn gate />

      <nav className="stabs" aria-label="தேர்வுகள்">
        {TABS.map(([k, ta, en]) => (
          <a key={k} href={`/dashboard?s=${k}`} className={`stab ${k === tab ? 'on' : ''} ${k === 'open' && lists.open.length ? 'live' : ''}`}>
            <b>{lists[k].length}</b><span>{ta}</span><span className="small">{en}</span>
          </a>
        ))}
      </nav>
      {lists[tab].length === 0 && <div className="card muted">{tab === 'open' ? 'இப்போது நடப்புத் தேர்வுகள் இல்லை.' : tab === 'upcoming' ? 'வரவிருக்கும் தேர்வுகள் இல்லை.' : tab === 'done' ? 'நீங்கள் இன்னும் தேர்வு எழுதவில்லை.' : 'நிறைவடைந்த தேர்வுகள் இல்லை.'}</div>}
      {lists[tab].map((t) => <TestCard key={t.id} t={t} a={byTest[t.id]} label={EX[t.kind]?.name} />)}
    </>
  );
}
