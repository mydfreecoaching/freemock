import { CX_WA, wantsCentralWa } from '@/lib/centralExams';

/** WhatsApp group card for students preparing for SSC / RRB / bank / central-government exams. */
export default function CentralWa({ me, fresh = false }) {
  if (!wantsCentralWa(me)) return null;
  return (
    <div className="card wa-join">
      <div>
        <b>📲 {fresh ? '👉 ' : ''}SSC / RRB / வங்கி (SBI, IBPS, RBI) மற்றும் மத்திய அரசுப் போட்டித் தேர்வுகளுக்கான WhatsApp குழுவில் இப்போதே இணையுங்கள்</b>
        <div className="small">தேர்வு அறிவிப்புகள், பயிற்சி வகுப்புகள், மாதிரித் தேர்வுகள் பற்றிய தகவல்கள் இந்தக் குழுவில் பகிரப்படும்.</div>
        <div className="small">Join the WhatsApp group for SSC, RRB, banking (SBI / IBPS / RBI) and other central-government exams.</div>
      </div>
      <a className="btn wa-btn" href={CX_WA} target="_blank" rel="noopener noreferrer">WhatsApp குழுவில் இணைய →</a>
    </div>
  );
}
