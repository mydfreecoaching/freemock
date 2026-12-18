'use client';
import { useRef, useState } from 'react';

const pad = (n) => String(n).padStart(2, '0');
/** "23071993" / "23/07/1993" → "23/07/1993" while typing */
function mask(raw) {
  const s = String(raw || '').trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/); // pasted 1993-07-23
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const d = s.replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean).join('/');
}
/** "23/07/1993" → "1993-07-23" if a real date, else '' */
function toIso(v) {
  const m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return '';
  const [, dd, mm, yy] = m.map(Number);
  const dt = new Date(Date.UTC(yy, mm - 1, dd));
  if (dt.getUTCFullYear() !== yy || dt.getUTCMonth() !== mm - 1 || dt.getUTCDate() !== dd) return '';
  return `${yy}-${pad(mm)}-${pad(dd)}`;
}

/**
 * Date of birth as DD/MM/YYYY: type the 8 digits in a row (23071993 → 23/07/1993) or pick from the calendar.
 * Submits name="dob" as YYYY-MM-DD (hidden), same as the old date input.
 */
export default function DobInput({ name = 'dob', min, max, defaultValue = '' }) {
  const [text, setText] = useState(defaultValue ? mask(defaultValue) : '');
  const pick = useRef(null);
  const iso = toIso(text);
  const outOfRange = iso && ((min && iso < min) || (max && iso > max));
  const msg = text.length === 10 && !iso ? 'தேதி சரியில்லை / Invalid date' : outOfRange ? 'இந்தத் தேதியை ஏற்க இயலாது / Date out of range' : '';
  const onType = (e) => {
    const v = mask(e.target.value);
    setText(v);
    const i = toIso(v);
    e.target.setCustomValidity(v.length === 10 && !i ? 'DD/MM/YYYY – சரியான தேதியை உள்ளிடவும்' : i && ((min && i < min) || (max && i > max)) ? 'இந்தத் தேதியை ஏற்க இயலாது' : '');
  };
  const openPicker = () => {
    const el = pick.current;
    if (!el) return;
    if (iso) el.value = iso;
    try { el.showPicker(); } catch { el.focus(); el.click(); }
  };
  return (
    <div className="dob-in">
      <div className="row" style={{ gap: 6, alignItems: 'stretch', flexWrap: 'nowrap' }}>
        <input type="text" inputMode="numeric" autoComplete="bday" required placeholder="DD/MM/YYYY" maxLength={10}
          pattern="\d{2}/\d{2}/\d{4}" title="DD/MM/YYYY – எ.கா. 23/07/1993" value={text} onChange={onType} style={{ flex: 1, minWidth: 0 }} aria-label="Date of birth DD/MM/YYYY" />
        <button type="button" className="btn alt" onClick={openPicker} aria-label="நாட்காட்டியில் தேர்ந்தெடு / Pick from calendar" style={{ padding: '0 12px' }}>📅</button>
        <input ref={pick} type="date" tabIndex={-1} aria-hidden="true" min={min} max={max} className="dob-pick"
          onChange={(e) => { if (e.target.value) { const v = mask(e.target.value); setText(v); } }} />
      </div>
      <input type="hidden" name={name} value={outOfRange ? '' : iso} />
      <div className="small muted">தேதி / மாதம் / வருடம் வரிசையில் இடைவெளியின்றி தட்டச்சு செய்யவும் (எ.கா. 23071993 → 23/07/1993) அல்லது 📅 அழுத்தித் தேர்ந்தெடுக்கவும்.</div>
      {msg && <div className="small" style={{ color: '#c0392b' }}>{msg}</div>}
    </div>
  );
}
