'use client';
import { useState } from 'react';
import { TW_OPTS } from '@/lib/typewriting';

/** "Have you passed typewriting / shorthand?" – Yes → tick English / Tamil Higher / Lower, Shorthand. */
export default function TypewritingFields({ done = null, quals = [] }) {
  const [v, setV] = useState(done === true ? 'yes' : done === false ? 'no' : '');
  return (
    <div className="g4q">
      <label>⌨️ தட்டச்சு (Typewriting) / சுருக்கெழுத்து (Shorthand) தேர்வு முடித்துள்ளீர்களா? / Have you passed typewriting or shorthand? <span className="req">*</span></label>
      <div className="choices">
        <label className="choice"><input type="radio" name="tw_done" value="yes" required checked={v === 'yes'} onChange={() => setV('yes')} /> ஆம் / Yes</label>
        <label className="choice"><input type="radio" name="tw_done" value="no" required checked={v === 'no'} onChange={() => setV('no')} /> இல்லை / No</label>
      </div>
      {v === 'yes' && <>
        <label>முடித்தவற்றைத் தேர்வு செய்யவும் (ஒன்று அல்லது மேற்பட்டவை) <span className="req">*</span></label>
        <div className="src-list">{TW_OPTS.map(([k, ta, en]) => <label key={k} className="choice"><input type="checkbox" name="tw_quals" value={k} defaultChecked={quals?.includes(k)} /> {ta} / {en}</label>)}</div>
      </>}
    </div>
  );
}
