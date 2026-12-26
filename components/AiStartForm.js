'use client';
import { useState } from 'react';
import Form from './Form';

const IDEAS = ['இந்திய அரசியலமைப்பு – அடிப்படை உரிமைகள்', 'திருக்குறள் – அறத்துப்பால்', 'சதவீதம் (Percentage)', 'தமிழ்நாட்டின் ஆறுகள்', 'மனித உடல் – இரத்த ஓட்ட மண்டலம்', 'இந்திய தேசிய இயக்கம் – காந்திய காலம்'];
export default function AiStartForm({ sizes = [10, 20], perDay = 3 }) {
  const [t, setT] = useState('');
  return (
    <Form action="/api/ai/start" submit="🤖 வினாக்களை உருவாக்கு / Generate" busyText="AI வினாக்களை உருவாக்குகிறது… (30–60 விநாடிகள் ஆகலாம்)">
      <label>தலைப்பு / Topic <span className="req">*</span></label>
      <input name="topic" required minLength={3} maxLength={120} value={t} onChange={(e) => setT(e.target.value)} placeholder="எ.கா. இந்திய அரசியலமைப்பு – அடிப்படை உரிமைகள்" />
      <div className="row small" style={{ gap: 6, flexWrap: 'wrap', margin: '6px 0' }}>{IDEAS.map((x) => <button type="button" key={x} className="chip" onClick={() => setT(x)}>{x}</button>)}</div>
      <label>வினாக்களின் எண்ணிக்கை</label>
      <select name="n" defaultValue={sizes[0]}>{sizes.map((n) => <option key={n} value={n}>{n}</option>)}</select>
      <p className="small muted">புதிய தலைப்புகள்: நாளுக்கு {perDay} வரை. மற்றவர்கள் ஏற்கனவே உருவாக்கிய தலைப்புகள் உடனே கிடைக்கும்.</p>
    </Form>
  );
}
