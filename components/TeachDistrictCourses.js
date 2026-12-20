'use client';
import { useState } from 'react';

const TD = [['MYD', 'மயிலாடுதுறை'], ['TVR', 'திருவாரூர்']];
/**
 * "In which districts do you take classes?" (Mayiladuthurai / Thiruvarur) → then that district's coaching classes.
 * courses: [{ id, name, district }]; posts teach_districts[] and courses[].
 */
export default function TeachDistrictCourses({ courses = [], districts = [], selected = [], required = true }) {
  const [ds, setDs] = useState(districts);
  const toggle = (d, on) => setDs((x) => (on ? [...new Set([...x, d])] : x.filter((y) => y !== d)));
  const sel = new Set(selected);
  return (
    <div className="tdc">
      <label>🗺️ எந்தெந்த மாவட்டங்களில் பயிற்சி வகுப்பு நடத்துகிறீர்கள்? {required && <span className="req">*</span>} <span className="small muted">(இரண்டிலும் நடத்தினால் இரண்டையும் தேர்வு செய்யவும்)</span></label>
      <div className="row" style={{ gap: 16 }}>
        {TD.map(([k, l]) => <label key={k} className="choice"><input type="checkbox" name="teach_districts" value={k} checked={ds.includes(k)} onChange={(e) => toggle(k, e.target.checked)} /> {l}</label>)}
      </div>
      {TD.filter(([k]) => ds.includes(k)).map(([k, l]) => {
        const list = courses.filter((c) => (c.district || 'MYD') === k);
        return (
          <div key={k} className="tdc-d">
            <div className="small"><b>📍 {l} – நீங்கள் பாடம் நடத்தும் பயிற்சி வகுப்புகள்</b> {required && list.length > 0 && <span className="req">*</span>}</div>
            {list.length === 0 ? <div className="small muted">இம்மாவட்டத்தில் Admin இன்னும் பயிற்சி வகுப்புகளைச் சேர்க்கவில்லை – பின்னர் தேர்வு செய்யலாம்.</div>
              : <div className="src-list">{list.map((c) => <label key={c.id} className="choice"><input type="checkbox" name="courses" value={c.id} defaultChecked={sel.has(c.id)} /> {c.name}{c.active === false && <span className="muted"> (நிறுத்தப்பட்டது)</span>}</label>)}</div>}
          </div>
        );
      })}
    </div>
  );
}
