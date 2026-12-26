/** Typewriting / shorthand (Government Technical Examinations) – asked at registration, profile and once after login. */
export const TW_OPTS = [
  ['ENG_HIGHER', 'ஆங்கிலம் – உயர்நிலை', 'English Higher'],
  ['ENG_LOWER', 'ஆங்கிலம் – இளநிலை', 'English Lower'],
  ['TAM_HIGHER', 'தமிழ் – உயர்நிலை', 'Tamil Higher'],
  ['TAM_LOWER', 'தமிழ் – இளநிலை', 'Tamil Lower'],
  ['SHORTHAND', 'சுருக்கெழுத்து', 'Shorthand'],
];
const KEYS = TW_OPTS.map((o) => o[0]);
/** form → { values } | { error } */
export function twFields(b) {
  const v = String(b.tw_done || '');
  if (v !== 'yes' && v !== 'no') return { error: 'தட்டச்சு / சுருக்கெழுத்துத் தேர்வு முடித்துள்ளீர்களா என்பதைத் தேர்வு செய்யவும் / Have you passed typewriting or shorthand?' };
  const quals = [...new Set([].concat(b.tw_quals || []))].filter((k) => KEYS.includes(k));
  if (v === 'yes' && !quals.length) return { error: 'நீங்கள் முடித்த தட்டச்சு / சுருக்கெழுத்துத் தேர்வுகளைத் தேர்வு செய்யவும் / Tick what you have passed.' };
  return { values: { typing_done: v === 'yes', typing_quals: v === 'yes' ? quals : [] } };
}
export const saveTw = (sql, sid, v) => sql`UPDATE students SET typing_done=${v.typing_done}, typing_quals=${v.typing_quals}, typing_at=now() WHERE id=${sid}`;
export const twText = (r) => (r.typing_done == null ? '' : r.typing_done ? (r.typing_quals || []).map((k) => TW_OPTS.find((o) => o[0] === k)?.[2] || k).join(', ') : 'No');
