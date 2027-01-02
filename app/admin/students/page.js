import FillFromExcel from '@/components/FillFromExcel';
import { examsText } from '@/lib/study';
import { sourceText } from '@/lib/classSource';
import { redirect } from 'next/navigation';
import { isAdmin } from '@/lib/auth';
import { ensureSchema } from '@/lib/db';
import { DISTRICT_LIST, DISTRICT_EN, GENDER_LABEL, PRIORITY_LABEL, QUALIFICATIONS, istYear, fmt } from '@/lib/util';
import { studentList, XLSX_PAGE, listFilters } from '@/lib/studentList';
import { VENUE_LABEL, venueOptions } from '@/lib/venues';
import { sql } from '@/lib/db';
import { photoUrl } from '@/lib/photo';
import AllPhotosExcel from '@/components/AllPhotosExcel';
import PrintButton from '@/components/PrintButton';
import DistrictVenueFilter from '@/components/DistrictVenueFilter';
import PrintHead from '@/components/PrintHead';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'தேர்வர் பட்டியல் / Students' };

/** Admin: registered students with photos — filter, Excel (with photos) and PDF. */
export default async function Students({ searchParams }) {
  await ensureSchema();
  if (!(await isAdmin())) redirect('/admin');
  const sp = await searchParams;
  const f = listFilters((k) => { const x = sp?.[k]; return Array.isArray(x) ? x.join(',') : typeof x === 'string' ? x : ''; });
  const vc = await sql`SELECT coaching_venue v, count(*)::int n FROM students WHERE coaching_venue IS NOT NULL GROUP BY 1 ORDER BY 2 DESC`;
  const [{ none: noVenue }] = await sql`SELECT count(*)::int none FROM students WHERE coaching_venue IS NULL ${f.d ? sql`AND district=${f.d}` : sql``}`;
  const qc = Object.fromEntries((await sql`SELECT COALESCE(qualification,'-') q, count(*)::int n FROM students GROUP BY 1`).map((r) => [r.q, r.n]));
  const [g4c] = await sql`SELECT count(*) FILTER (WHERE g4_applied)::int yes, count(*) FILTER (WHERE g4_applied IS NOT TRUE)::int no, count(*) FILTER (WHERE g4_applied IS NULL OR (g4_applied AND COALESCE(g4_app_no, '') = ''))::int pend, count(*) FILTER (WHERE g2_applied)::int yes2, count(*) FILTER (WHERE g2_applied IS NOT TRUE)::int no2, count(*) FILTER (WHERE COALESCE(g4_hall_ticket, '') <> '')::int ht, count(*) FILTER (WHERE g4_applied AND COALESCE(g4_hall_ticket, '') = '')::int noht FROM students`;
  // venues per district (only that district's venues are offered in the filter), with student counts
  const vcount = Object.fromEntries(vc.map((x) => [x.v, x.n]));
  const vbd = {};
  for (const [ta, , code] of DISTRICT_LIST) {
    const codes = [...new Set([...venueOptions(code).map((o) => o.code), ...vc.map((x) => x.v).filter((c) => c.startsWith(`${code}_`) || (code === 'TVR' && /^TVC\d+$/.test(c)))])];
    const list = codes.map((c) => ({ code: c, label: VENUE_LABEL(c), n: vcount[c] || 0 })).filter((x) => venueOptions(code).length > 1 || x.n);
    if (list.length) vbd[ta] = list;
  }
  const rows = await studentList(f);
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  const parts = Math.ceil(rows.length / XLSX_PAGE);
  const noPhoto = rows.filter((r) => !r.has_photo).length;
  // the full list is not drawn (4000+ rows made the page slow): each 400-row part opens on its own page (?v=N) with its Excel / PDF;
  // a search (name / reg no / mobile) shows its matches directly
  const v = Math.min(Math.max(0, Number(sp?.v) || 0), parts);
  const shown = v ? rows.slice((v - 1) * XLSX_PAGE, v * XLSX_PAGE) : f.q ? rows.slice(0, XLSX_PAGE) : [];
  const base = (v - 1 > 0 ? v - 1 : 0) * XLSX_PAGE;
  const partHref = (i) => `?${qs}${qs ? '&' : ''}v=${i}`;
  const range = (i) => `${(i - 1) * XLSX_PAGE + 1}–${Math.min(rows.length, i * XLSX_PAGE)}`;
  const years = []; for (let y = istYear(); y >= 2025; y--) years.push(String(y));
  const label = [f.d && `${f.d} – ${DISTRICT_EN[f.d]}`, f.y && `${f.y} பதிவு`, f.q && `"${f.q}"`, f.photo === 'no' && 'புகைப்படம் இல்லாதவர்கள்', f.v && f.v.split(',').map((c) => (c === 'NONE' ? 'பயிற்சி இடம் தேர்வு செய்யாதவர்கள்' : VENUE_LABEL(c))).join(', '), f.g === 'yes' && 'குரூப் 4 விண்ணப்பித்தவர்கள்', f.ht === 'yes' && 'குரூப் 4 நுழைவுச் சீட்டு எண் வழங்கியவர்கள்', f.ht === 'no' && 'குரூப் 4 நுழைவுச் சீட்டு எண் வழங்காதவர்கள்', f.g === 'no' && 'குரூப் 4 விண்ணப்பிக்காதவர்கள்', f.qu && (f.qu === '-' ? 'கல்வித் தகுதி இல்லாதவர்கள்' : f.qu), f.g2 === 'yes' && 'குரூப் 2/2A விண்ணப்பித்தவர்கள்', f.g2 === 'no' && 'குரூப் 2/2A விண்ணப்பிக்காதவர்கள்'].filter(Boolean).join(' · ') || 'அனைவரும் / All';
  return (
    <div className="card rep">
      <PrintHead title={`தேர்வர் பட்டியல் / Registered candidates — ${label}`} sub={`மொத்தம் / Total: ${rows.length} · ${fmt(new Date())}`} footer={`தேர்வர் பட்டியல் · ${label}`} landscape />
      <div className="noprint">
        <div className="row" style={{ justifyContent: 'space-between' }}><h1 style={{ margin: 0 }}>தேர்வர் பட்டியல் / Registered candidates</h1><a className="btn alt" href="/admin">← Admin</a></div>
        <form className="row" method="get" style={{ margin: '12px 0' }}>
          <DistrictVenueFilter districts={DISTRICT_LIST.filter(([ta], i, a) => a.findIndex((x) => x[0] === ta) === i).map(([ta, en]) => [ta, en])} venuesByDistrict={vbd} d={f.d} selected={f.v ? f.v.split(',') : []} noneCount={noVenue} />
          <select name="y" defaultValue={f.y} style={{ width: 'auto' }}><option value="">எல்லா ஆண்டுகளும்</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select>
          <select name="photo" defaultValue={f.photo} style={{ width: 'auto' }}><option value="">புகைப்படம்: அனைவரும்</option><option value="yes">புகைப்படம் உள்ளவர்கள்</option><option value="no">புகைப்படம் இல்லாதவர்கள்</option></select>
          <select name="g" defaultValue={f.g} style={{ width: 'auto' }}><option value="">குரூப் 4: அனைவரும்</option><option value="yes">விண்ணப்பித்தவர்கள் ({g4c.yes})</option><option value="no">விண்ணப்பிக்காதவர்கள் ({g4c.no})</option><option value="pend">விண்ணப்ப எண் / பதில் தராதவர்கள் ({g4c.pend})</option></select>
          <select name="ht" defaultValue={f.ht} style={{ width: 'auto' }}><option value="">குரூப் 4 நுழைவுச் சீட்டு: அனைவரும்</option><option value="yes">நுழைவுச் சீட்டு எண் வழங்கியவர்கள் ({g4c.ht})</option><option value="no">வழங்காதவர்கள் – விண்ணப்பித்தவர்களில் ({g4c.noht})</option></select>
<select name="qu" defaultValue={f.qu} style={{ width: 'auto', maxWidth: 260 }}><option value="">கல்வித் தகுதி: அனைத்தும்</option>{QUALIFICATIONS.map((q) => <option key={q} value={q}>{q} ({qc[q] || 0})</option>)}<option value="-">தேர்வு செய்யாதவர்கள் ({qc['-'] || 0})</option></select>
          <select name="g2" defaultValue={f.g2} style={{ width: 'auto' }}><option value="">குரூப் 2/2A: அனைவரும்</option><option value="yes">விண்ணப்பித்தவர்கள் ({g4c.yes2})</option><option value="no">விண்ணப்பிக்காதவர்கள் ({g4c.no2})</option></select>
          <input name="q" defaultValue={f.q} placeholder="பெயர் / பதிவு எண் / கைபேசி" style={{ width: 220 }} />
          <button>காட்டு</button>
        </form>
        <p className="small"><b>{rows.length}</b> தேர்வர்கள்{noPhoto > 0 && <> · <span style={{ color: 'var(--bad)' }}>{noPhoto} பேருக்குப் புகைப்படம் இல்லை</span></>}</p>
        {v ? (
          <div className="row noprint" style={{ marginBottom: 12, gap: 8 }}>
            <a className="btn alt" href={`?${qs}`}>← அனைத்துப் பகுதிகள்</a>
            <b>பகுதி {v} / {parts} · வரிசை {range(v)}</b>
            <a className="btn" href={`/api/admin/students?${qs}${qs ? '&' : ''}p=${v}`}>📊 Excel பதிவிறக்கு (புகைப்படங்களுடன்)</a>
            <PrintButton label="📄 PDF பதிவிறக்கு (புகைப்படங்களுடன்)" />
            {v > 1 && <a className="btn alt" href={partHref(v - 1)}>◀ பகுதி {v - 1}</a>}
            {v < parts && <a className="btn alt" href={partHref(v + 1)}>பகுதி {v + 1} ▶</a>}
          </div>
        ) : (<>
          <p className="small noprint" style={{ marginBottom: 6 }}>பகுதியைத் தொட்டால் அந்த 400 பேரின் பட்டியல் தனிப் பக்கத்தில் திறக்கும் – அங்கே <b>Excel</b> / <b>PDF</b> பதிவிறக்கலாம். (பெயர் / பதிவு எண் / கைபேசி மூலம் தேடினால் பொருந்தியவர்கள் இங்கேயே காட்டப்படுவர்.)</p>
          <div className="row noprint" style={{ marginBottom: 12 }}>
            {Array.from({ length: parts }, (_, i) => <a key={i} className="btn" href={partHref(i + 1)}>📂 பகுதி {i + 1} ({range(i + 1)})</a>)}
          </div>
          <div className="row noprint" style={{ marginBottom: 12 }}>
            <AllPhotosExcel qs={qs} total={rows.length} name={`students_with_photos${f.d ? '_' + DISTRICT_EN[f.d].replace(/\W+/g, '') : ''}`} />
            <a className="btn alt" href="/api/admin/export?type=students">CSV (புகைப்படம் இன்றி)</a>
          </div>
        </>)}
        {!v && <details className="noprint" style={{ marginBottom: 12 }}>
          <summary><b>📥 விடுபட்ட விவரங்களை Excel மூலம் நிரப்பு / Fill missing details from Excel</b></summary>
          <p className="small">மேலே உள்ள Excel அல்லது CSV-யைப் பதிவிறக்கி, விடுபட்ட இடங்களை மட்டும் நிரப்பி (குரூப் 4 / குரூப் 2 விண்ணப்ப எண், நுழைவுச் சீட்டு எண், பெயர், மின்னஞ்சல், பிறந்த தேதி, மாவட்டம், பயிற்சி இடம்), அதே கோப்பை மொத்தமாகப் பதிவேற்றவும்.
            மாணவர் <b>பதிவு எண்</b> (இல்லையெனில் கைபேசி) மூலம் பொருத்தப்படும். <b>காலியாக உள்ள விவரங்கள் மட்டுமே சேர்க்கப்படும்</b> – ஏற்கனவே உள்ள விவரங்கள் மாறாது; வேறுபாடுகள் அறிக்கையில் காட்டப்படும். மற்ற நெடுவரிசைகள் கண்டுகொள்ளப்படாது.</p>
          <FillFromExcel />
        </details>}
      </div>
      {shown.length > 0 && <div className="tablewrap"><table>
        <thead><tr><th>#</th><th>புகைப்படம்</th><th>பதிவு எண்</th><th>பெயர்</th><th>கைபேசி</th><th>மின்னஞ்சல்</th><th>பிறந்த தேதி</th><th>பாலினம்</th><th>சமூகம்</th><th>மாவட்டம்</th><th>கல்வித் தகுதி</th><th>முன்னுரிமை</th><th>பயிற்சி இடம்</th><th>குரூப் 2/2A விண்ணப்ப எண்</th><th>குரூப் 2/2A நுழைவுச் சீட்டு எண்</th><th>குரூப் 4 விண்ணப்ப எண்</th><th>குரூப் 4 நுழைவுச் சீட்டு எண்</th><th>வகுப்பு பற்றி அறிந்த விதம்</th><th>படிக்கும் தேர்வுகள்</th><th>படிக்கும் இடம்</th><th>படிப்பு / அனுபவம்</th><th>பதிவு நாள்</th></tr></thead>
        <tbody>{shown.map((r, i) => (
          <tr key={r.id}>
            <td>{base + i + 1}</td>
            <td>{r.has_photo ? <img className="thumb" loading="lazy" src={photoUrl(r.id, r.photo_v, true)} alt="" /> : <span className="muted small">—</span>}</td>
            <td>{r.reg_no}</td><td>{r.name}</td><td>{r.mobile}</td><td>{r.email}</td><td>{r.dob}</td><td>{GENDER_LABEL[r.gender] || ''}</td><td>{r.community}</td>
            <td>{r.district}{r.district_other ? ` – ${r.district_other}` : ''}</td><td>{r.qualification}</td>
            <td>{(r.priority || []).map((p) => (p === 'OTHER' ? `Other: ${r.priority_other || ''}` : PRIORITY_LABEL[p] || p)).join('; ')}</td><td>{VENUE_LABEL(r.coaching_venue)}</td><td>{r.g2_applied ? r.g2_app_no : r.g2_applied === false ? 'இல்லை' : '—'}</td><td>{r.g2_applied ? r.g2_hall_ticket || '—' : ''}</td><td>{r.g4_applied ? r.g4_app_no || '—' : r.g4_applied === false ? 'இல்லை' : <span className="muted" title="பிறகு தருகிறேன் அழுத்திய முறை">— ({r.g4_skips || 0}/5)</span>}</td><td>{r.g4_hall_ticket || (r.g4_applied ? <span className="muted">—</span> : '')}</td><td>{sourceText(r)}</td><td>{examsText(r)}</td><td>{r.study_place ? r.study_place.split(' / ')[0] : ''}</td><td style={{ whiteSpace: 'pre-wrap', minWidth: 200 }}>{r.study_note || ''}</td><td>{r.reg_at}</td>
          </tr>))}
        </tbody>
      </table></div>}
      {f.q && !v && rows.length > XLSX_PAGE && <p className="small muted">முதல் {XLSX_PAGE} பேர் மட்டும் காட்டப்படுகின்றனர் – தேடலைச் சுருக்கவும்.</p>}
      {f.q && !v && !rows.length && <p className="muted">பொருந்தியவர்கள் இல்லை.</p>}
    </div>
  );
}
