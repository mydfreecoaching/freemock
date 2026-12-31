import { cxFields, saveCx } from '@/lib/centralExams';
import { twFields, saveTw } from '@/lib/typewriting';
import { g4OffField, saveG4m } from '@/lib/g4Offline';
import { classSourceFields } from '@/lib/classSource';
import { studyFields } from '@/lib/study';
import { sql, ensureSchema } from '@/lib/db';
import { setStudent, setPhotoSkip } from '@/lib/auth';
import { REG_DISTRICTS, PREFIX, istYear, regNo } from '@/lib/util';
import { safeNext } from '@/lib/next';
import { profileFields, validMobile, validDob, venueFields, g4Fields, g2Fields } from '@/lib/profile';
import { parsePhoto, savePhoto } from '@/lib/photo';

export async function POST(req) {
  await ensureSchema();
  const b = await req.json().catch(() => ({}));
  const name = String(b.name || '').trim().replace(/\s+/g, ' ');
  const mobile = String(b.mobile || '').trim();
  const dob = String(b.dob || '');
  const district = String(b.district || '');
  if (name.length < 2 || name.length > 80 || !/\p{L}/u.test(name)) return Response.json({ error: 'பெயரைச் சரியாக உள்ளிடவும் / Enter your name.' }, { status: 400 });
  if (!validMobile(mobile)) return Response.json({ error: '10 இலக்க கைபேசி எண்ணைச் சரியாக உள்ளிடவும் (6/7/8/9-இல் தொடங்க வேண்டும்) / Enter a valid 10-digit mobile number.' }, { status: 400 });
  if (!validDob(dob)) return Response.json({ error: 'பிறந்த தேதியைச் சரியாகத் தேர்வு செய்யவும் / Select a valid date of birth.' }, { status: 400 });
  if (!REG_DISTRICTS.some((d) => d[0] === district)) return Response.json({ error: 'மாவட்டத்தைத் தேர்வு செய்யவும் / Select your district.' }, { status: 400 });
  // "இதர" (Others): the student types their own district; Reg. No. stays OTH…
  const districtOther = PREFIX[district] === 'OTH' ? String(b.district_other || '').replace(/\s+/g, ' ').trim().slice(0, 60) : null;
  if (PREFIX[district] === 'OTH' && districtOther.length < 2) return Response.json({ error: 'உங்கள் மாவட்டத்தின் பெயரை உள்ளிடவும் / Type your district.' }, { status: 400 });
  const pf = profileFields(b);
  if (pf.error) return Response.json({ error: pf.error }, { status: 400 });
  const { gender, community, email, priority, priority_other, qualification } = pf.values;
  const vf = venueFields(b, district);
  if (vf.error) return Response.json({ error: vf.error }, { status: 400 });
  const gf = g4Fields(b);
  if (gf.error) return Response.json({ error: gf.error }, { status: 400 });
  const g2 = g2Fields(b);
  if (g2.error) return Response.json({ error: g2.error }, { status: 400 });
  const cs = classSourceFields(b, vf.values.coaching_venue);
  if (cs.error) return Response.json({ error: cs.error }, { status: 400 });
  const go = g4OffField(b, district, districtOther);
  if (go.error) return Response.json({ error: go.error }, { status: 400 });
  const cx = cxFields(b, PREFIX[district]);
  const tw = twFields(b);
  if (tw.error) return Response.json({ error: tw.error }, { status: 400 });
  if (cx.error) return Response.json({ error: cx.error }, { status: 400 });
  const sf = studyFields(b);
  if (sf.error) return Response.json({ error: sf.error }, { status: 400 });
  const later = b.photo_now === 'no';
  const ph = later ? null : parsePhoto(b);
  if (ph?.error) return Response.json({ error: ph.error }, { status: 400 });
  const [dup] = await sql`SELECT reg_no FROM students WHERE mobile=${mobile}`;
  if (dup) return Response.json({ error: `இந்தக் கைபேசி எண் ஏற்கனவே பதிவு செய்யப்பட்டுள்ளது (பதிவு எண் ${dup.reg_no}). உள்நுழையவும்.` }, { status: 409 });
  const year = istYear();
  const p = PREFIX[district] + year;
  for (let i = 0; i < 8; i++) {
    const [{ n }] = await sql`SELECT COALESCE(MAX(substring(reg_no from 8)::int),0)+1 AS n FROM students WHERE reg_no LIKE ${p + '%'} AND reg_no ~ '^[A-Z]{3}[0-9]{10}$'`;
    const reg = regNo(PREFIX[district], year, n);
    try {
      const [s] = await sql`INSERT INTO students (reg_no,name,mobile,dob,district,qualification,gender,community,email,priority,priority_other)
        VALUES (${reg},${name},${mobile},${dob},${district},${qualification},${gender},${community},${email},${sql.json(priority)},${priority_other}) RETURNING id, reg_no`;
      if (ph) await savePhoto(s.id, ph); else await sql`UPDATE students SET photo_skipped_at=now() WHERE id=${s.id}`;
      await sql`UPDATE students SET coaching_venue=${vf.values.coaching_venue}, guidance=${sql.json(vf.values.guidance)}, guidance_at=${vf.values.answered ? new Date() : null},
        g2_applied=${g2.values.g2_applied}, g2_app_no=${g2.values.g2_app_no}, g2_hall_ticket=${g2.values.g2_hall_ticket}, district_other=${districtOther},
        g2_ht_deferred_at=${g2.deferHall ? new Date() : null}, last_login_at=now(), study_place=COALESCE(${sf.values.study_place}, study_place), study_note=${sf.values.study_note}, study_exams=${sf.values.study_exams}, study_exam_other=${sf.values.study_exam_other} WHERE id=${s.id}`;
      if (cx.values) await saveCx(sql, s.id, cx.values);
      await saveTw(sql, s.id, tw.values);
      await saveG4m(sql, s.id, go);
      if (cs.values) await sql`UPDATE students SET class_source=${cs.values.class_source}, class_source_other=${cs.values.class_source_other} WHERE id=${s.id}`;
      if (gf.values) await sql`UPDATE students SET g4_applied=${gf.values.g4_applied}, g4_app_no=${gf.values.g4_app_no}, g4_at=now() WHERE id=${s.id}`;
      if (gf.values?.g4_hall_ticket) await sql`UPDATE students SET g4_hall_ticket=${gf.values.g4_hall_ticket}, g4_ht_at=now() WHERE id=${s.id}`;
      else if (gf.values?.g4_applied && 'g4_hall_ticket' in gf.values) await sql`UPDATE students SET g4_ht_deferred_at=now() WHERE id=${s.id}`;
      await setStudent(s.id);
      if (later) await setPhotoSkip();
      const nx = safeNext(b.next);
      return Response.json({ redirect: nx ? `${nx}${nx.includes('?') ? '&' : '?'}new=${s.reg_no}` : `/dashboard?new=${s.reg_no}` });
    } catch (e) {
      if (e.code !== '23505') throw e;
      const [d2] = await sql`SELECT reg_no FROM students WHERE mobile=${mobile}`;
      if (d2) return Response.json({ error: `ஏற்கனவே பதிவு செய்யப்பட்டுள்ளது (பதிவு எண் ${d2.reg_no}).` }, { status: 409 });
    }
  }
  return Response.json({ error: 'மீண்டும் முயற்சிக்கவும்.' }, { status: 500 });
}
