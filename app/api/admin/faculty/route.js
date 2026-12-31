import { assignFacNo } from '@/lib/facultyNo';
import { sql } from '@/lib/db';
import { guard } from '@/lib/adminGuard';
import { hashPassword } from '@/lib/auth';
import { parsePhoto } from '@/lib/photo';

const clean = (v, n) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);
/** action: create {name, mobile, password} | toggle {id} | reset {id, password} */
export async function POST(req) {
  const g = await guard(); if (g) return g;
  const b = await req.json().catch(() => ({}));
  if (b.action === 'edit') {
    // admin edits a faculty member's profile and where / what they teach
    const id = Number(b.id);
    const [cur] = await sql`SELECT id FROM faculty WHERE id=${id}`;
    if (!cur) return Response.json({ error: 'பயிற்றுநர் இல்லை.' }, { status: 404 });
    const name = clean(b.name, 80), mobile = clean(b.mobile, 10), designation = clean(b.designation, 100) || null, office = clean(b.office, 150) || null;
    const email = clean(b.email, 120) || null, district = ['MYD', 'NGP', 'TVR', 'OTH'].includes(b.district) ? b.district : null;
    if (name.length < 3) return Response.json({ error: 'பெயரை உள்ளிடவும்.' }, { status: 400 });
    if (!/^[6-9]\d{9}$/.test(mobile)) return Response.json({ error: '10 இலக்கக் கைபேசி எண்ணைச் சரியாக உள்ளிடவும்.' }, { status: 400 });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ error: 'மின்னஞ்சல் முகவரி சரியில்லை.' }, { status: 400 });
    const subjects = [...new Set([].concat(b.subjects || []).map((x) => clean(x, 80)).filter(Boolean))];
    const other = clean(b.subjects_other, 200);
    const subj = [...subjects, ...(other ? [other] : [])].join('; ') || null;
    const tds = [...new Set([].concat(b.teach_districts || []))].filter((d) => d === 'MYD' || d === 'TVR');
    const all = (await sql`SELECT id, COALESCE(district, 'MYD') d FROM coaching_courses`).filter((c) => tds.includes(c.d)).map((c) => c.id);
    const courseIds = [...new Set([].concat(b.courses || []).map(Number))].filter((x) => all.includes(x));
    const y = String(b.exp_years ?? '').trim();
    const years = y === '' ? null : Number(y);
    if (years != null && (!Number.isFinite(years) || years < 0 || years > 60)) return Response.json({ error: 'அனுபவ ஆண்டுகள் 0 – 60.' }, { status: 400 });
    const places = String(b.exp_places || '').replace(/[ \t]+/g, ' ').trim().slice(0, 1000) || null;
    let photo = null;
    if (b.photo) { photo = parsePhoto(b); if (photo.error) return Response.json({ error: photo.error }, { status: 400 }); }
    try {
      await sql`UPDATE faculty SET name=${name}, mobile=${mobile}, designation=${designation}, office=${office}, district=${district}, email=${email},
        subjects=${subj}, course_ids=${courseIds}, teach_districts=${tds.length ? tds : null}, exp_years=${years == null ? null : Math.round(years * 10) / 10}, exp_places=${places} WHERE id=${id}`;
    } catch (e) { if (e.code === '23505') return Response.json({ error: 'இந்தக் கைபேசி எண் வேறு பயிற்றுநருக்கு ஏற்கனவே உள்ளது.' }, { status: 409 }); throw e; }
    if (photo) await sql`INSERT INTO faculty_photos (faculty_id, photo, thumb) VALUES (${id}, ${photo.photo}, ${photo.thumb})
      ON CONFLICT (faculty_id) DO UPDATE SET photo=EXCLUDED.photo, thumb=EXCLUDED.thumb, updated_at=now()`;
    return Response.json({ message: `✅ ${name} – விவரங்கள் சேமிக்கப்பட்டன.`, reload: true });
  }
  if (b.action === 'create') {
    const name = String(b.name || '').trim(), mobile = String(b.mobile || '').trim(), pw = String(b.password || '');
    if (!name || !/^[6-9]\d{9}$/.test(mobile)) return Response.json({ error: 'பெயர், 10 இலக்கக் கைபேசி எண் தேவை.' }, { status: 400 });
    if (pw.length < 6) return Response.json({ error: 'கடவுச்சொல் குறைந்தது 6 எழுத்துகள்.' }, { status: 400 });
    let fid;
    try { [{ id: fid }] = await sql`INSERT INTO faculty (name, mobile, pass_hash) VALUES (${name}, ${mobile}, ${hashPassword(pw)}) RETURNING id`; }
    catch (e) { if (e.code === '23505') return Response.json({ error: 'இந்தக் கைபேசி எண் ஏற்கனவே உள்ளது.' }, { status: 409 }); throw e; }
    const no = await assignFacNo(fid);
    return Response.json({ message: `${name} சேர்க்கப்பட்டார் (பதிவு எண் ${no}). உள்நுழைவு: /faculty – கைபேசி எண் + கடவுச்சொல்.`, reload: true });
  }
  if (b.action === 'approve' || b.action === 'reject') {
    const ok = b.action === 'approve', note = String(b.note || '').trim().slice(0, 300) || null;
    await sql`UPDATE faculty SET status=${ok ? 'approved' : 'rejected'}, active=true, decided_at=now(), reject_note=${ok ? null : note} WHERE id=${Number(b.id)}`;
    return Response.json({ message: ok ? 'ஒப்புதல் அளிக்கப்பட்டது – இனி உள்நுழையலாம்.' : 'நிராகரிக்கப்பட்டது.', reload: true });
  }
  if (b.action === 'toggle') { await sql`UPDATE faculty SET active = NOT active WHERE id=${Number(b.id)}`; return Response.json({ reload: true }); }
  if (b.action === 'pw_approve' || b.action === 'pw_reject') {
    // faculty 'forgot password' request: apply the password they chose, or drop the request
    const [r] = await sql`DELETE FROM faculty_pw_requests WHERE faculty_id=${Number(b.id)} RETURNING pass_hash`;
    if (!r) return Response.json({ error: 'கோரிக்கை இல்லை.' }, { status: 404 });
    if (b.action === 'pw_approve') await sql`UPDATE faculty SET pass_hash=${r.pass_hash} WHERE id=${Number(b.id)}`;
    return Response.json({ message: b.action === 'pw_approve' ? 'புதிய கடவுச்சொல் செயல்படுத்தப்பட்டது.' : 'கோரிக்கை நிராகரிக்கப்பட்டது.', reload: true });
  }
  if (b.action === 'reset') {
    if (String(b.password || '').length < 6) return Response.json({ error: 'கடவுச்சொல் குறைந்தது 6 எழுத்துகள்.' }, { status: 400 });
    await sql`UPDATE faculty SET pass_hash=${hashPassword(b.password)} WHERE id=${Number(b.id)}`;
    return Response.json({ message: 'கடவுச்சொல் மாற்றப்பட்டது.' });
  }
  return Response.json({ error: 'தவறான கோரிக்கை' }, { status: 400 });
}
