import { PREFIX, REG_DISTRICTS } from '@/lib/util';
import { cxFields, saveCx } from '@/lib/centralExams';
import { twFields, saveTw } from '@/lib/typewriting';
import { g4OffField, saveG4m } from '@/lib/g4Offline';
import { classSourceFields } from '@/lib/classSource';
import { studyFields } from '@/lib/study';
import { sql, ensureSchema } from '@/lib/db';
import { studentId, setPhotoSkip, photoSkipActive } from '@/lib/auth';
import { profileFields, venueFields, g4Fields, g2Fields, validMobile, validDob } from '@/lib/profile';
import { parsePhoto, savePhoto } from '@/lib/photo';

export async function POST(req) {
  await ensureSchema();
  const sid = await studentId();
  if (!sid) return Response.json({ error: 'மீண்டும் உள்நுழையவும்.' }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const pf = profileFields(b);
  if (pf.error) return Response.json({ error: pf.error }, { status: 400 });
  const v = pf.values;
  // basic details (name, mobile, DOB, district) – editable by the student; the registration number stays the same
  let st;
  {
    const [cur] = await sql`SELECT name, mobile, to_char(dob, 'YYYY-MM-DD') dob, district, district_other FROM students WHERE id=${sid}`;
    const name = b.name === undefined ? cur.name : String(b.name || '').trim().replace(/\s+/g, ' ');
    const mobile = b.mobile === undefined ? cur.mobile : String(b.mobile || '').trim();
    const dob = b.dob === undefined ? cur.dob : String(b.dob || '');
    const district = b.district === undefined ? cur.district : String(b.district || '');
    if (name.length < 2 || name.length > 80 || !/\p{L}/u.test(name)) return Response.json({ error: 'பெயரைச் சரியாக உள்ளிடவும் / Enter your name.' }, { status: 400 });
    if (!validMobile(mobile)) return Response.json({ error: '10 இலக்க கைபேசி எண்ணைச் சரியாக உள்ளிடவும் / Enter a valid 10-digit mobile number.' }, { status: 400 });
    if (!validDob(dob)) return Response.json({ error: 'பிறந்த தேதியைச் சரியாக உள்ளிடவும் (DD/MM/YYYY) / Enter a valid date of birth.' }, { status: 400 });
    if (!REG_DISTRICTS.some((d) => d[0] === district) && district !== cur.district) return Response.json({ error: 'மாவட்டத்தைத் தேர்வு செய்யவும் / Select your district.' }, { status: 400 });
    const other = PREFIX[district] === 'OTH' ? String(b.district_other ?? cur.district_other ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) : null;
    if (PREFIX[district] === 'OTH' && other.length < 2) return Response.json({ error: 'உங்கள் மாவட்டத்தின் பெயரை உள்ளிடவும் / Type your district.' }, { status: 400 });
    if (mobile !== cur.mobile) {
      const [dup] = await sql`SELECT 1 FROM students WHERE mobile=${mobile} AND id<>${sid}`;
      if (dup) return Response.json({ error: 'இந்தக் கைபேசி எண்ணில் வேறொரு மாணவர் ஏற்கனவே பதிவு செய்துள்ளார் / This mobile number is already registered.' }, { status: 409 });
    }
    st = { name, mobile, dob, district, district_other: other };
  }
  const vf = venueFields(b, st?.district);
  if (vf.error) return Response.json({ error: vf.error }, { status: 400 });
  const gf = b.g4 ? g4Fields(b, true) : g4Fields(b);
  if (gf.error) return Response.json({ error: gf.error }, { status: 400 });
  const g2 = g2Fields(b);
  if (g2.error) return Response.json({ error: g2.error }, { status: 400 });
  const cs = classSourceFields(b, vf.values.coaching_venue);
  if (cs.error) return Response.json({ error: cs.error }, { status: 400 });
  const go = g4OffField(b, st?.district, st?.district_other);
  if (go.error) return Response.json({ error: go.error }, { status: 400 });
  const cx = cxFields(b, PREFIX[st?.district]);
  const tw = b.tw_done !== undefined ? twFields(b) : { values: null };
  if (tw.error) return Response.json({ error: tw.error }, { status: 400 });
  if (cx.error) return Response.json({ error: cx.error }, { status: 400 });
  const sf = studyFields(b);
  if (sf.error) return Response.json({ error: sf.error }, { status: 400 });
  let ph = null;
  if (b.photo || b.photo_thumb) { ph = parsePhoto(b); if (ph.error) return Response.json({ error: ph.error }, { status: 400 }); }
  else {
    const [p] = await sql`SELECT 1 FROM student_photos WHERE student_id=${sid}`;
    const [k] = await sql`SELECT photo_skipped_at FROM students WHERE id=${sid}`;
    // first time without a photo: allowed for this login only; afterwards the photo is required
    if (!p && b.photo_now === 'no' && !k?.photo_skipped_at) { await sql`UPDATE students SET photo_skipped_at=now() WHERE id=${sid}`; await setPhotoSkip(); }
    else if (!p && !(b.photo_now === 'no' && (await photoSkipActive()))) return Response.json({ error: parsePhoto({}).error }, { status: 400 });
  }
  await sql`UPDATE students SET name=${st.name}, mobile=${st.mobile}, dob=${st.dob}, district=${st.district}, district_other=${st.district_other} WHERE id=${sid}`;
  await sql`UPDATE students SET gender=${v.gender}, community=${v.community}, email=${v.email}, priority=${sql.json(v.priority)},
    priority_other=${v.priority_other}, qualification=${v.qualification} WHERE id=${sid}`;
  if (ph) await savePhoto(sid, ph);
  await sql`UPDATE students SET coaching_venue=${vf.values.coaching_venue}, guidance=${sql.json(vf.values.guidance)}, guidance_at=COALESCE(${vf.values.answered ? new Date() : null}, guidance_at),
    g2_applied=${g2.values.g2_applied}, g2_app_no=${g2.values.g2_app_no}, g2_hall_ticket=${g2.values.g2_hall_ticket},
    g2_ht_deferred_at=${g2.deferHall ? new Date() : null}, study_place=COALESCE(${sf.values.study_place}, study_place), study_note=${sf.values.study_note}, study_exams=${sf.values.study_exams}, study_exam_other=${sf.values.study_exam_other} WHERE id=${sid}`;
  if (cx.values) await saveCx(sql, sid, cx.values);
  if (tw.values) await saveTw(sql, sid, tw.values);
  await saveG4m(sql, sid, go);
  if (cs.values) await sql`UPDATE students SET class_source=${cs.values.class_source}, class_source_other=${cs.values.class_source_other} WHERE id=${sid}`;
  if (gf.values) await sql`UPDATE students SET g4_applied=${gf.values.g4_applied}, g4_app_no=${gf.values.g4_app_no}, g4_at=now() WHERE id=${sid}`;
  if (gf.values && 'g4_hall_ticket' in gf.values) {
    if (gf.values.g4_hall_ticket) await sql`UPDATE students SET g4_hall_ticket=${gf.values.g4_hall_ticket}, g4_ht_at=COALESCE(CASE WHEN g4_hall_ticket=${gf.values.g4_hall_ticket} THEN g4_ht_at END, now()) WHERE id=${sid}`;
    else await sql`UPDATE students SET g4_hall_ticket=NULL, g4_ht_deferred_at=CASE WHEN ${gf.values.g4_applied} THEN COALESCE(g4_ht_deferred_at, now()) END WHERE id=${sid}`;
  }
  const next = typeof b.next === 'string' && b.next.startsWith('/') && !b.next.startsWith('//') ? b.next : '/dashboard';
  return Response.json({ redirect: next });
}
