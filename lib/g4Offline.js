import { PREFIX } from './util';
import { G4 } from './venues';

/** "Will you attend the in-person (offline) TNPSC Group 4 mock tests?" – Mayiladuthurai & Thiruvarur students, until the Group 4 exam. */
export const G4_OFF_Q = 'TNPSC குரூப் 4 தேர்வுக்காக மையங்களில் நடத்தப்பட உள்ள நேரடி (Offline) மாதிரித் தேர்வுகளில் கலந்துகொள்ள விருப்பமா?';
export const G4_OFF_EN = 'Would you like to attend the in-person (offline) TNPSC Group 4 mock tests?';
export const g4OffAsking = () => Date.now() < new Date(G4.showUntil).getTime();

/** In-person Group 4 mock test dates (Saturdays) and centres – the student picks one centre for all three days. */
export const G4M_DATES = ['19.12.2026', '26.12.2026', '02.01.2027'];
export const G4M_TIME = 'காலை 9.30 – மதியம் 12.30';
export const G4M_UNTIL = '2027-01-02T12:30:00+05:30'; // centre choice asked until the last mock test ends
export const g4mAsking = () => Date.now() < new Date(G4M_UNTIL).getTime();
export const G4M_CENTRES = [
  { code: 'TVR1', d: 'TVR', place: 'திருவாரூர்', name: 'திரு.வி.க. அரசு கலைக் கல்லூரி' },
  { code: 'TVR2', d: 'TVR', place: 'நன்னிலம்', name: 'அரசு கலை மற்றும் அறிவியல் கல்லூரி' },
  { code: 'TVR3', d: 'TVR', place: 'திருத்துறைப்பூண்டி', name: 'அரசு கலை மற்றும் அறிவியல் கல்லூரி, தண்டலச்சேரி' },
  { code: 'TVR4', d: 'TVR', place: 'மன்னார்குடி', name: 'மன்னை இராஜகோபாலசுவாமி அரசு கலைக் கல்லூரி' },
  { code: 'TVR5', d: 'TVR', place: 'கோட்டூர்', name: 'U.A.M.S. கலைவாணி மெட்ரிகுலேஷன் பள்ளி' },
  { code: 'MYD1', d: 'MYD', place: 'மயிலாடுதுறை', name: 'தியாகி ஜி. நாராயணசாமி நகராட்சி அரசு ஆண்கள் மேல்நிலைப் பள்ளி' },
];
export const G4M_LABEL = (c) => { const x = G4M_CENTRES.find((o) => o.code === c); return x ? `${x.place} – ${x.name}` : ''; };
/** Centres with the student's own district first. */
export const g4mCentresFor = (d) => [...G4M_CENTRES.filter((o) => o.d === d), ...G4M_CENTRES.filter((o) => o.d !== d)];
/** Still to answer: never answered, or said yes before the centres were announced. */
export const g4mPending = (me) => me.g4_offline == null || (me.g4_offline === true && !me.g4_off_centre);
/** Districts whose students may write the in-person Group 4 mock tests (any of the six centres). */
export const G4M_GROUPS = [['MYD', 'மயிலாடுதுறை', 'Mayiladuthurai'], ['TVR', 'திருவாரூர்', 'Thiruvarur'], ['NGP', 'நாகப்பட்டினம்', 'Nagapattinam'],
  ['TNJ', 'தஞ்சாவூர்', 'Thanjavur'], ['CDL', 'கடலூர்', 'Cuddalore'], ['ARL', 'அரியலூர்', 'Ariyalur']];
/** Admin district filter: '' all, 'MT' Mayiladuthurai + Thiruvarur, or one district. */
export const G4M_DFILTERS = [['', 'அனைத்து மாவட்டங்களும்'], ['MT', 'மயிலாடுதுறை + திருவாரூர்'], ...G4M_GROUPS.map(([k, ta]) => [k, ta])];
export const g4mInFilter = (grp, d) => !d || (d === 'MT' ? grp === 'MYD' || grp === 'TVR' : grp === d);
export const G4M_GROUP_NAME = Object.fromEntries(G4M_GROUPS.map(([k, ta]) => [k, ta]));
// "Other district" students type their district – recognise these four (Tamil / English spellings)
const OTHER_RE = [['TNJ', /தஞ்சா|thanja|tanja|thanjo/i], ['CDL', /கடலூ|cuddal|kadal|gadal/i], ['ARL', /அரியலூ|ariyal|ariyl/i], ['NGP', /நாகப்ப|nagapat|nagai|நாகை/i]];
/** Which mock-test district group a student belongs to (or null). */
export function g4mGroup(district, other) {
  const c = PREFIX[district] || district;
  if (G4M_GROUPS.some(([k]) => k === c)) return c;
  if (c === 'OTH' && other) return OTHER_RE.find(([, re]) => re.test(other))?.[0] || null;
  return null;
}
export const g4OffDistrict = (district, other) => !!g4mGroup(district, other);
/** form value g4_off_centre = centre code | 'no' → { value, centre } | { error } | {} when not asked */
export function g4OffField(b, district, other) {
  if (!g4OffDistrict(district, other) || !g4mAsking()) return {};
  const v = String(b.g4_off_centre || '');
  if (v === 'no') return { value: false, centre: null };
  if (G4M_CENTRES.some((o) => o.code === v)) return { value: true, centre: v };
  return { error: 'குரூப் 4 நேரடி மாதிரித் தேர்வுக்கு நீங்கள் கலந்துகொள்ளும் மையத்தைத் தேர்வு செய்யவும் (அல்லது "கலந்துகொள்ள இயலாது") / Choose your mock test centre.' };
}
