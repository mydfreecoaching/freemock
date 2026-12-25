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
/** Mock test dates still to come (a date counts until the test ends at 12.30). */
export const g4mUpcoming = () => G4M_DATES.filter((d) => { const [dd, mm, yy] = d.split('.'); return Date.now() < new Date(`${yy}-${mm}-${dd}T12:30:00+05:30`).getTime(); });
export const g4mAsking = () => Date.now() < new Date(G4M_UNTIL).getTime();
/** The three tests: each one is asked for separately – after a test is over, students are asked again for the next one. */
export const G4M_EXAMS = [{ no: 1, date: '2026-12-19', label: '19.12.2026' }, { no: 2, date: '2026-12-26', label: '26.12.2026' }, { no: 3, date: '2027-01-02', label: '02.01.2027' }];
export const g4mEnded = (e) => Date.now() >= new Date(`${e.date}T12:30:00+05:30`).getTime();
/** The next test still to be written (null after the last one). */
export const g4mNext = () => G4M_EXAMS.find((e) => !g4mEnded(e)) || null;
export const G4M_ORD = { 1: 'முதல்', 2: 'இரண்டாவது', 3: 'மூன்றாவது' };
/** Save a student's answer for the next test (and keep the latest answer on the student row). */
export async function saveG4m(sql, sid, f) {
  if (f.value === undefined) return;
  const e = g4mNext();
  await sql`UPDATE students SET g4_offline=${f.value}, g4_off_centre=${f.centre}, g4_offline_at=now() WHERE id=${sid}`;
  if (e) await sql`INSERT INTO g4m_regs (student_id, exam_date, attend, centre, at) VALUES (${sid}, ${e.date}, ${f.value}, ${f.centre}, now())
    ON CONFLICT (student_id, exam_date) DO UPDATE SET attend=EXCLUDED.attend, centre=EXCLUDED.centre, at=now()`;
}
/** The student's answer for the next test, or null when not answered yet. */
export async function g4mMine(sql, sid) {
  const e = g4mNext();
  if (!e) return null;
  const [r] = await sql`SELECT attend, centre FROM g4m_regs WHERE student_id=${sid} AND exam_date=${e.date}`;
  return r || null;
}
export const G4M_CENTRES = [
  { code: 'TVR1', d: 'TVR', place: 'திருவாரூர்', name: 'திரு.வி.க. அரசு கலைக் கல்லூரி' },
  { code: 'TVR2', d: 'TVR', place: 'நன்னிலம்', name: 'அரசு கலை மற்றும் அறிவியல் கல்லூரி' },
  { code: 'TVR3', d: 'TVR', place: 'திருத்துறைப்பூண்டி', name: 'அரசு கலை மற்றும் அறிவியல் கல்லூரி, தண்டலச்சேரி' },
  { code: 'TVR4', d: 'TVR', place: 'மன்னார்குடி', name: 'மன்னை இராஜகோபாலசுவாமி அரசு கலைக் கல்லூரி' },
  { code: 'TVR5', d: 'TVR', place: 'கோட்டூர்', name: 'U.A.M.S. கலைவாணி மெட்ரிகுலேஷன் பள்ளி' },
  { code: 'TVR6', d: 'TVR', place: 'வலங்கைமான்', name: 'அரசு ஆண்கள் மேல்நிலைப் பள்ளி, வலங்கைமான்' },
  { code: 'TVR7', d: 'TVR', place: 'முத்துப்பேட்டை', name: 'அரசு ஆண்கள் மேல்நிலைப் பள்ளி, முத்துப்பேட்டை' },
  { code: 'MYD1', d: 'MYD', place: 'மயிலாடுதுறை', name: 'தியாகி ஜி. நாராயணசாமி நகராட்சி அரசு ஆண்கள் மேல்நிலைப் பள்ளி' },
];
export const G4M_REPORT = 'காலை 9.00 மணிக்கு';
export const G4M_BRING = ['பாஸ்போர்ட் அளவு புகைப்படம்', 'ஆதார் அட்டை நகல்', 'TNPSC குரூப் 4 தேர்வுக்கு விண்ணப்பித்த விண்ணப்பத்தின் நகல்', 'கருப்பு பந்துமுனைப் பேனா (Black ball point pen)'];
export const G4M_LABEL = (c) => { const x = G4M_CENTRES.find((o) => o.code === c); return x ? `${x.place} – ${x.name}` : ''; };
/** Centres with the student's own district first. */
export const g4mCentresFor = (d) => [...G4M_CENTRES.filter((o) => o.d === d), ...G4M_CENTRES.filter((o) => o.d !== d)];
/** Still to answer: never answered, or said yes before the centres were announced. */
// Valangaiman and Muthupettai centres were added on 22.12.2026 – students who said "will not attend" before that are asked once more
export const G4M_REASK_BEFORE = '2026-12-22T00:00:00+05:30';
export const g4mPending = (me) => me.g4_offline == null || (me.g4_offline === true && !me.g4_off_centre)
  || (me.g4_offline === false && (!me.g4_offline_at || new Date(me.g4_offline_at).getTime() < new Date(G4M_REASK_BEFORE).getTime()));
/** Districts whose students may write the in-person Group 4 mock tests (any of the six centres). */
export const G4M_GROUPS = [['MYD', 'மயிலாடுதுறை', 'Mayiladuthurai'], ['TVR', 'திருவாரூர்', 'Thiruvarur'], ['NGP', 'நாகப்பட்டினம்', 'Nagapattinam'],
  ['TNJ', 'தஞ்சாவூர்', 'Thanjavur'], ['CDL', 'கடலூர்', 'Cuddalore'], ['ARL', 'அரியலூர்', 'Ariyalur']];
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
