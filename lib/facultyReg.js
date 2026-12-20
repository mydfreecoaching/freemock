import { activeCourses } from './coaching';
import { parseFacultyProfile, parseTeachDistricts } from './facultyProfile';

const clean = (v, n) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);
/**
 * Faculty registration details (shared by new registration and the re-submission after a rejection).
 * hasPhoto: keep the stored photo when no new one is sent. Returns { values, prof, td } or { error }.
 */
export async function parseFacultyReg(b, { hasPhoto = false } = {}) {
  const name = clean(b.name, 80), designation = clean(b.designation, 100), office = clean(b.office, 150);
  const email = clean(b.email, 120), district = ['MYD', 'NGP', 'TVR', 'OTH'].includes(b.district) ? b.district : '';
  const subjects = [...new Set([].concat(b.subjects || []).map((s) => clean(s, 80)).filter(Boolean))];
  const other = clean(b.subjects_other, 200);
  if (name.length < 3) return { error: 'பெயரை உள்ளிடவும்.' };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'மின்னஞ்சல் முகவரி சரியில்லை.' };
  if (designation.length < 2 || office.length < 3) return { error: 'பதவி மற்றும் பணியிடம் / அலுவலகத்தை உள்ளிடவும்.' };
  if (!district) return { error: 'மாவட்டத்தைத் தேர்வு செய்யவும்.' };
  if (!subjects.length && other.length < 2) return { error: 'நீங்கள் நடத்தும் பாடங்களைத் தேர்வு செய்யவும்.' };
  const td = parseTeachDistricts(b, await activeCourses());
  if (td.error) return { error: td.error };
  const prof = parseFacultyProfile(b, { hasPhoto }); // passport photo + experience
  if (prof.error) return { error: prof.error };
  const subj = [...subjects, ...(other ? [other] : [])].join('; ');
  return { values: { name, designation, office, district, email: email || null, subjects: subj }, prof, td: td.values };
}
