import { redirect } from 'next/navigation';
import { ensureSchema } from '@/lib/db';
import { isAdmin } from '@/lib/auth';
import { VENUE_LABEL } from '@/lib/venues';
import { g4OffList } from '@/lib/g4OfflineList';
import { G4M_CENTRES, G4M_LABEL, G4M_DATES, G4M_GROUP_NAME, G4M_DFILTERS } from '@/lib/g4Offline';
export const dynamic = 'force-dynamic';

const DN = G4M_GROUP_NAME;
/** Admin: who will attend the offline TNPSC Group 4 mock tests (Mayiladuthurai & Thiruvarur). */
export default async function AdminG4Offline({ searchParams }) {
  await ensureSchema();
  if (!(await isAdmin())) redirect('/admin');
  const sp = await searchParams;
  const f = { d: G4M_DFILTERS.some(([k]) => k && k === sp?.d) ? sp.d : '', a: ['yes', 'no', 'none', 'nocentre'].includes(sp?.a) ? sp.a : 'yes', g: ['yes', 'no'].includes(sp?.g) ? sp.g : '', c: G4M_CENTRES.some((o) => o.code === sp?.c) ? sp.c : '' };
  const { list, summary, centres, noCentre } = await g4OffList(f);
  const qs = (o) => new URLSearchParams(Object.entries({ ...f, ...o }).filter(([, v]) => v)).toString();
  return (
    <>
      <div className="card row" style={{ justifyContent: 'space-between' }}>
        <h1 style={{ margin: 0 }}>குரூப் 4 – நேரடி மாதிரித் தேர்வு விருப்பம் / Offline Group 4 mock tests</h1>
        <div className="row" style={{ gap: 8 }}><a className="btn" href={`/api/admin/g4-offline?${qs({})}`}>⬇ Excel</a><a className="btn alt" href="/admin">← Admin</a></div>
      </div>
      <nav className="tabs">
        <span className="small muted" style={{ alignSelf: 'center' }}>மாவட்டம்:</span>
        {G4M_DFILTERS.map(([k, l]) => <a key={k} className={`tab ${f.d === k ? 'on' : ''}`} href={`?${qs({ d: k })}`}>{l}</a>)}
      </nav>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>🏫 மைய வாரியாக / Centre-wise{f.d && <span className="small muted"> – {G4M_DFILTERS.find(([k]) => k === f.d)?.[1]} மாணவர்கள் மட்டும்</span>}</h2>
        <p className="small muted" style={{ marginTop: 0 }}>🗓️ {G4M_DATES.join(', ')} – ஒவ்வொரு நாளும் இதே மையத்தில் எழுதுவார்கள். வினாத்தாள் எண்ணிக்கைக்கு "தேர்வு செய்தவர்கள்" எண்ணிக்கையைப் பயன்படுத்தவும்.</p>
        <div className="tablewrap"><table className="small">
          <thead><tr><th>#</th><th>மையம்</th><th className="num">தேர்வு செய்தவர்கள்</th><th className="num">திருவாரூர் மாணவர்</th><th className="num">மயிலாடுதுறை மாணவர்</th><th className="num">பிற மாவட்ட மாணவர்</th><th className="num">குரூப் 4 விண்ணப்பித்தவர்</th><th></th></tr></thead>
          <tbody>{centres.map((o, i) => <tr key={o.code}><td>{i + 1}</td><td><b>{o.place}</b> – {o.name}</td><td className="num"><b>{o.total}</b></td><td className="num">{o.tvr}</td><td className="num">{o.myd}</td><td className="num">{o.oth}</td><td className="num">{o.applied}</td><td><a href={`?${qs({ c: o.code, a: 'yes' })}`}>பட்டியல்</a></td></tr>)}</tbody>
          <tfoot><tr className="tot"><td></td><td>மொத்தம்</td>{['total', 'tvr', 'myd', 'oth', 'applied'].map((k) => <td key={k} className="num"><b>{centres.reduce((t, o) => t + o[k], 0)}</b></td>)}<td></td></tr></tfoot>
        </table></div>
        {noCentre > 0 && <p className="small" style={{ marginBottom: 0 }}>⚠️ முன்பு "ஆம்" என்று சொல்லி இன்னும் மையம் தேர்வு செய்யாதவர்கள்: <a href={`?${qs({ a: 'nocentre', c: '' })}`}><b>{noCentre}</b></a> (அடுத்த உள்நுழைவில் மையம் கேட்கப்படும்)</p>}
      </div>
      <div className="card"><div className="tablewrap"><table className="small">
        <thead><tr><th>மாவட்டம்</th><th className="num">மாணவர்கள்</th><th className="num">✅ விருப்பம் உண்டு</th><th className="num">– குரூப் 4 விண்ணப்பித்தவர்</th><th className="num">– விண்ணப்பிக்காதவர்</th><th className="num">இல்லை</th><th className="num">பதில் அளிக்காதவர்</th></tr></thead>
        <tbody>{summary.map((s) => <tr key={s.d}><td>{DN[s.d]}</td><td className="num">{s.total}</td><td className="num"><b>{s.yes}</b></td><td className="num">{s.yesApplied}</td><td className="num">{s.yesNotApplied}</td><td className="num">{s.no}</td><td className="num">{s.none}</td></tr>)}</tbody>
        {summary.length > 1 && <tfoot><tr className="tot"><td>மொத்தம்</td>{['total', 'yes', 'yesApplied', 'yesNotApplied', 'no', 'none'].map((k) => <td key={k} className="num"><b>{summary.reduce((t, s) => t + s[k], 0)}</b></td>)}</tr></tfoot>}
      </table></div>
      <p className="small muted" style={{ marginBottom: 0 }}>பதில் அளிக்காதவர்களிடம் அடுத்த உள்நுழைவில் கேட்கப்படும் (குரூப் 4 தேர்வு நாள் வரை).</p></div>
      <nav className="tabs">
        {[['yes', '✅ விருப்பம் உண்டு'], ['nocentre', 'மையம் தேர்வு செய்யாதவர்'], ['no', 'இல்லை'], ['none', 'பதில் அளிக்காதவர்']].map(([k, l]) => <a key={k} className={`tab ${f.a === k ? 'on' : ''}`} href={`?${qs({ a: k })}`}>{l}</a>)}
        <span style={{ width: 12 }} />
        {[['', 'குரூப் 4: அனைவரும்'], ['yes', 'விண்ணப்பித்தவர்'], ['no', 'விண்ணப்பிக்காதவர்']].map(([k, l]) => <a key={k} className={`tab ${f.g === k ? 'on' : ''}`} href={`?${qs({ g: k })}`}>{l}</a>)}
      </nav>
      {f.c && <div className="card row" style={{ justifyContent: 'space-between' }}><b>🏫 {G4M_LABEL(f.c)}</b><a href={`?${qs({ c: '' })}`}>✕ மைய வடிகட்டியை நீக்க</a></div>}
      <div className="card"><p className="small" style={{ marginTop: 0 }}>{list.length} மாணவர்கள்</p><div className="tablewrap"><table className="small">
        <thead><tr><th>#</th><th>பதிவு எண்</th><th>பெயர்</th><th>கைபேசி</th><th>மாவட்டம்</th><th>பயிற்சி இடம்</th><th>மாதிரித் தேர்வு மையம்</th><th>குரூப் 4 விண்ணப்ப எண்</th><th>பதில் அளித்தது</th></tr></thead>
        <tbody>{list.map((s, i) => <tr key={s.id}><td>{i + 1}</td><td>{s.reg_no}</td><td>{s.name}</td><td>{s.mobile}</td><td>{s.district_other || s.district}</td><td>{VENUE_LABEL(s.coaching_venue)}</td><td>{G4M_LABEL(s.g4_off_centre)}</td><td>{s.g4_applied ? s.g4_app_no : <span className="muted">விண்ணப்பிக்கவில்லை</span>}</td><td>{s.answered_at || ''}</td></tr>)}</tbody>
      </table></div></div>
    </>
  );
}
