import Form from './Form';
import PhotoInput from './PhotoInput';

/** Admin: edit a faculty member's profile, subjects and the coaching classes (venues) they teach. Server-rendered, prefilled. */
export default function AdminFacultyEdit({ f, subjects, courses, photoUrl = null }) {
  const mine = String(f.subjects || '').split(';').map((x) => x.trim()).filter(Boolean);
  const listed = new Set(subjects.map((s) => s.name));
  const other = mine.filter((x) => !listed.has(x)).join('; ');
  const ids = new Set(f.course_ids || []);
  return (
    <details className="fac-edit">
      <summary>✏️ விவரங்களைத் திருத்து / Edit details</summary>
      <Form action="/api/admin/faculty" submit="💾 சேமி / Save">
        <input type="hidden" name="action" value="edit" />
        <input type="hidden" name="id" value={f.id} />
        <div className="grid2">
          <div><label>பெயர் <span className="req">*</span></label><input name="name" required minLength={3} maxLength={80} defaultValue={f.name} /></div>
          <div><label>கைபேசி எண் (உள்நுழைவுக்கு) <span className="req">*</span></label><input name="mobile" required inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} defaultValue={f.mobile} /></div>
        </div>
        <div className="grid2">
          <div><label>பதவி</label><input name="designation" maxLength={100} defaultValue={f.designation || ''} /></div>
          <div><label>பணியிடம் / அலுவலகம்</label><input name="office" maxLength={150} defaultValue={f.office || ''} /></div>
        </div>
        <div className="grid2">
          <div><label>மாவட்டம்</label><select name="district" defaultValue={f.district || ''}><option value="">—</option><option value="MYD">மயிலாடுதுறை</option><option value="NGP">நாகப்பட்டினம்</option><option value="TVR">திருவாரூர்</option><option value="OTH">இதர</option></select></div>
          <div><label>மின்னஞ்சல்</label><input name="email" type="email" maxLength={120} defaultValue={f.email || ''} /></div>
        </div>
        <label>📍 பாடம் நடத்தும் பயிற்சி வகுப்புகள் / இடங்கள்</label>
        <div className="src-list">{courses.map((c) => <label key={c.id} className="choice"><input type="checkbox" name="courses" value={c.id} defaultChecked={ids.has(c.id)} /> {c.name}{!c.active && <span className="muted"> (நிறுத்தப்பட்டது)</span>}</label>)}</div>
        <label>📚 நடத்தும் பாடங்கள்</label>
        <div className="src-list">{subjects.map((s) => <label key={s.id} className="choice"><input type="checkbox" name="subjects" value={s.name} defaultChecked={mine.includes(s.name)} /> {s.name}</label>)}</div>
        <input name="subjects_other" maxLength={200} placeholder="பிற பாடங்கள் (இருந்தால்)" defaultValue={other} />
        <div className="grid2">
          <div><label>அனுபவம் (ஆண்டுகள்)</label><input name="exp_years" type="number" min={0} max={60} step="0.5" defaultValue={f.exp_years ?? ''} /></div>
          <div><label>பாடம் கற்பித்த / பயிற்சி நடத்திய இடங்கள்</label><textarea name="exp_places" rows={2} maxLength={1000} defaultValue={f.exp_places || ''} /></div>
        </div>
        <label>புகைப்படம் (மாற்ற வேண்டுமெனில் மட்டும்)</label>
        <PhotoInput current={photoUrl} required={false} />
      </Form>
    </details>
  );
}
