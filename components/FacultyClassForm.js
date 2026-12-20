'use client';
import { useState } from 'react';
import Form from './Form';

const DN = ['ஞாயிறு', 'திங்கள்', 'செவ்வாய்', 'புதன்', 'வியாழன்', 'வெள்ளி', 'சனி'];
const t12 = (t) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const hrs = (a, b) => { const m = (x) => { const [h, mm] = x.split(':').map(Number); return h * 60 + mm; }; return Math.round(((m(b) - m(a)) / 60) * 100) / 100; };
const dowOf = (d) => new Date(`${d}T00:00:00Z`).getUTCDay();

/**
 * Record a class taken – course → date (class days only, not future) → admin-defined time slot → subject & topic.
 * Faculty use it for themselves; the admin passes `faculty` (list with course_ids) to record on a faculty member's behalf.
 */
const mins2 = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const DIST = { MYD: 'மயிலாடுதுறை', TVR: 'திருவாரூர்' };
export default function FacultyClassForm({ courses: allCourses, subjects, today, faculty = null, action = '/api/faculty/class', init = null, mine = null }) {
  // init (admin edit): { id, faculty_id, course, day, slot, subject, topic }
  const [fid, setFid] = useState(init ? String(init.faculty_id) : '');
  const fm = faculty?.find((x) => String(x.id) === fid);
  const forFac = init ? allCourses : faculty ? (fm?.course_ids?.length ? allCourses.filter((x) => fm.course_ids.includes(x.id)) : allCourses) : allCourses;
  // district first (Mayiladuthurai / Thiruvarur) when the classes are in more than one district
  const dOf = (x) => x.district || 'MYD';
  const dists = [...new Set(forFac.map(dOf))];
  const initD = init ? dOf(allCourses.find((x) => String(x.id) === String(init.course)) || {}) : dists.length === 1 ? dists[0] : '';
  const [dist, setDist] = useState(initD);
  const courses = dists.length > 1 ? forFac.filter((x) => dOf(x) === dist) : forFac;
  const [cid, setCid] = useState(init ? String(init.course) : !faculty && forFac.length === 1 ? String(forFac[0].id) : '');
  const [day, setDay] = useState(init?.day || today);
  const c = courses.find((x) => String(x.id) === cid);
  const okDay = c && c.days.includes(dowOf(day)) && day >= c.start && (!c.end || day <= c.end);
  const [tf, setTf] = useState(init?.t_from || '');
  const [tt, setTt] = useState(init?.t_to || '');
  const span = tf && tt ? Math.round(((mins2(tt) - mins2(tf)) / 60) * 100) / 100 : 0;
  const slotHint = c ? (c.slots || []).filter((s2) => !s2.days?.length || s2.days.includes(dowOf(day))).map((s2) => `${t12(s2.from)} – ${t12(s2.to)}`).join(' · ') : '';
  const [subj, setSubj] = useState(init ? (subjects.includes(init.subject) ? init.subject : '__other') : '');
  return (
    <Form action={action} submit={init ? "💾 திருத்தத்தைச் சேமி" : "✅ வருகையைப் பதிவு செய்"}>
      {faculty && <>
        <input type="hidden" name="action" value={init ? "edit_session" : "record"} />
        {init && <input type="hidden" name="id" value={init.id} />}
        <label>பயிற்றுநர் / Faculty <span className="req">*</span></label>
        <select name="faculty_id" required value={fid} onChange={(e) => { setFid(e.target.value); setCid(''); setDist(''); }}>
          <option value="" disabled>தேர்வு செய்யவும்</option>
          {faculty.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.mobile}{x.subjects ? ` · ${x.subjects}` : ''}</option>)}
        </select>
        {fm && <p className="small muted" style={{ margin: '2px 0 0' }}>{[fm.designation, fm.office].filter(Boolean).join(' · ')}{fm.subjects ? ` · 📚 ${fm.subjects}` : ''}</p>}
      </>}
      {dists.length > 1 && <>
        <label>மாவட்டம் / District <span className="req">*</span></label>
        <select value={dist} required onChange={(e) => { setDist(e.target.value); setCid(''); }}>
          <option value="" disabled>முதலில் மாவட்டத்தைத் தேர்வு செய்யவும்</option>
          {dists.map((d) => <option key={d} value={d}>{DIST[d] || d}</option>)}
        </select>
      </>}
      <label>பயிற்சி வகுப்பு (தேர்வு – இடம்) / Course <span className="req">*</span></label>
      <select name="course" required value={cid} onChange={(e) => setCid(e.target.value)} disabled={dists.length > 1 && !dist}>
        <option value="" disabled>{dists.length > 1 && !dist ? 'மாவட்டத்தைத் தேர்வு செய்த பின்' : 'தேர்வு செய்யவும்'}</option>
        {mine?.length && courses.some((x) => mine.includes(x.id)) && courses.some((x) => !mine.includes(x.id)) ? <>
          <optgroup label="நான் நடத்தும் வகுப்புகள்">{courses.filter((x) => mine.includes(x.id)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>
          <optgroup label="பிற பயிற்சி வகுப்புகள்">{courses.filter((x) => !mine.includes(x.id)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>
        </> : courses.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
      {c && <p className="small muted" style={{ margin: '2px 0 0' }}>{c.exam && <>📚 <b>{c.exam}</b> · </>}📍 {c.place} · 📅 {c.days.map((d) => DN[d]).join(', ')}</p>}
      <label>வகுப்பு நடத்திய தேதி / Date <span className="req">*</span></label>
      <input type="date" name="day" required value={day} max={today} min={c?.start} onChange={(e) => setDay(e.target.value)} />
      {c && day && !okDay && <div className="err">இந்தத் தேதியில் ({DN[dowOf(day)]}) இந்த வகுப்பு நடைபெறுவதில்லை.</div>}
      <div className="grid2" style={{ gap: 8 }}>
        <div><label>தொடங்கிய நேரம் / Start <span className="req">*</span></label>
          <input type="time" name="t_from" required value={tf} onChange={(e) => setTf(e.target.value)} /></div>
        <div><label>முடிந்த நேரம் / End <span className="req">*</span></label>
          <input type="time" name="t_to" required value={tt} onChange={(e) => setTt(e.target.value)} /></div>
      </div>
      {span > 0 ? <div className="small muted">இடைவெளி: {t12(tf)} – {t12(tt)} = {span} மணி</div> : tf && tt ? <div className="err">முடிந்த நேரம் தொடங்கிய நேரத்துக்குப் பின் இருக்க வேண்டும்.</div> : null}
      {slotHint && <div className="small muted">🕒 அறிவிக்கப்பட்ட வகுப்பு நேரம்: {slotHint}</div>}
      <label>மொத்தம் எத்தனை மணி நேரம் பயிற்சி வகுப்பு நடத்தினீர்கள்? / Hours taught <span className="req">*</span></label>
      <input name="hrs" required inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" maxLength={5} placeholder="எ.கா. 6 / 5.5 / 4 / 3" defaultValue={init?.hrs ?? ''} style={{ maxWidth: 160 }} />
      <div className="small muted">இடைவேளை (மதிய உணவு போன்றவை) நீங்கலாக, உண்மையில் பாடம் நடத்திய மணி நேரம்.</div>
      <label>நடத்திய பாடம் / Subject <span className="req">*</span></label>
      <select name={subj === '__other' ? undefined : 'subject'} required value={subj} onChange={(e) => setSubj(e.target.value)}>
        <option value="" disabled>தேர்வு செய்யவும்</option>
        {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
        <option value="__other">பிற / Other</option>
      </select>
      {subj === '__other' && <input name="subject" required maxLength={120} placeholder="பாடத்தின் பெயர்" defaultValue={init && !subjects.includes(init.subject) ? init.subject : ""} />}
      <label>நடத்திய பாடப்பகுதி / Topic taught <span className="req">*</span></label>
      <input name="topic" required minLength={3} maxLength={500} placeholder="எ.கா. இந்திய அரசியலமைப்பு – அடிப்படை உரிமைகள் (பகுதி III)" defaultValue={init?.topic || ""} />
    </Form>
  );
}
