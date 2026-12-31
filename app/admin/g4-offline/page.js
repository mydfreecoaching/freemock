import { redirect } from 'next/navigation';
import { ensureSchema } from '@/lib/db';
import { isAdmin } from '@/lib/auth';
import { VENUE_LABEL } from '@/lib/venues';
import { g4OffList, G4M_TABS, g4mCombined, G4M_SHORT } from '@/lib/g4OfflineList';
import { G4M_LABEL, G4M_EXAMS, G4M_ORD, g4mEnded } from '@/lib/g4Offline';
export const dynamic = 'force-dynamic';

/** Admin: in-person TNPSC Group 4 mock tests – coaching venue × exam centre table for Thiruvarur / Mayiladuthurai. */
export default async function AdminG4Offline({ searchParams }) {
  await ensureSchema();
  if (!(await isAdmin())) redirect('/admin');
  const sp = await searchParams;
  if (!sp?.e || sp.e === 'all') return <Combined sp={sp || {}} />;
  const f = { d: sp?.d === 'MYD' ? 'MYD' : 'TVR', a: ['yes', 'no', 'none', 'nocentre'].includes(sp?.a) ? sp.a : 'yes', g: ['yes', 'no'].includes(sp?.g) ? sp.g : '',
    c: /^(TVR|MYD)\d$/.test(sp?.c || '') ? sp.c : '', v: /^[A-Z0-9_]{2,20}$/.test(sp?.v || '') ? sp.v : '',
    e: G4M_EXAMS.some((x) => x.date === sp?.e) ? sp.e : '',
    from: /^\d{4}-\d{2}-\d{2}$/.test(sp?.from || '') ? sp.from : '', to: /^\d{4}-\d{2}-\d{2}$/.test(sp?.to || '') ? sp.to : '' };
  const { exam, cols, matrix, colTotals, grand, regTotal, noCentre, list, counts, byDay } = await g4OffList(f);
  f.e = exam.date;
  const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  const yday = new Date(Date.now() + 5.5 * 3600e3 - 864e5).toISOString().slice(0, 10);
  const dmy = (x) => x.split('-').reverse().join('.');
  const period = f.from || f.to ? (f.from === f.to ? dmy(f.from) : `${f.from ? dmy(f.from) : 'தொடக்கம்'} முதல் ${f.to ? dmy(f.to) : 'இன்று'} வரை`) : '';
  const qs = (o) => new URLSearchParams(Object.entries({ ...f, ...o }).filter(([, v]) => v)).toString();
  const dName = G4M_TABS.find(([k]) => k === f.d)[1];
  const vTitle = f.v ? (matrix.find((r) => r.key === f.v)?.title || VENUE_LABEL(f.v)) : '';
  return (
    <>
      <div className="card row" style={{ justifyContent: 'space-between' }}>
        <h1 style={{ margin: 0 }}>குரூப் 4 – நேரடி மாதிரித் தேர்வு / In-person Group 4 mock tests</h1>
        <div className="row" style={{ gap: 8 }}><a className="btn" href={`/api/admin/g4-offline?${qs({})}`}>⬇ Excel</a><a className="btn alt" href="/admin">← Admin</a></div>
      </div>
      <nav className="tabs g4m-etabs">
        <a className="tab" href="?e=all">📊 மூன்று தேர்வுகளும் – மொத்தம்</a>
        {G4M_EXAMS.map((x) => <a key={x.date} className={`tab ${exam.date === x.date ? 'on' : ''}`} href={`?${new URLSearchParams({ d: f.d, e: x.date })}`}>{G4M_ORD[x.no]} தேர்வு · {x.label}{g4mEnded(x) ? ' ✔' : ''}</a>)}
      </nav>
      <nav className="tabs">
        {G4M_TABS.map(([k, l]) => <a key={k} className={`tab ${f.d === k ? 'on' : ''}`} href={`?${new URLSearchParams({ d: k, e: f.e, ...(f.from ? { from: f.from } : {}), ...(f.to ? { to: f.to } : {}) })}`}>{l} மாவட்டம்</a>)}
      </nav>
      <div className="card">
        <form className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <input type="hidden" name="d" value={f.d} /><input type="hidden" name="e" value={f.e} />
          <div><label>விருப்பம் தெரிவித்த நாள் – முதல்</label><input type="date" name="from" defaultValue={f.from} /></div>
          <div><label>வரை</label><input type="date" name="to" defaultValue={f.to} /></div>
          <button className="btn">காட்டு</button>
          <a className="btn alt" href={`?${new URLSearchParams({ d: f.d, e: f.e, from: today, to: today })}`}>இன்று</a>
          <a className="btn alt" href={`?${new URLSearchParams({ d: f.d, e: f.e, from: yday, to: yday })}`}>நேற்று</a>
          {period && <a className="btn alt" href={`?${new URLSearchParams({ d: f.d, e: f.e })}`}>✕ அனைத்து நாட்களும்</a>}
        </form>
        <p className="small muted" style={{ margin: '6px 0 0' }}>{period ? <>📅 <b>{period}</b> விருப்பம் தெரிவித்தவர்கள் / மையத்தை மாற்றியவர்கள் மட்டும் கீழே கணக்கிடப்படுகின்றனர் (கடைசியாகப் பதில் அளித்த / மாற்றிய நாள்).</> : 'தேதி தேர்வு செய்யாவிட்டால் அனைத்து நாட்களும் கணக்கிடப்படும்.'}</p>
      </div>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>{G4M_ORD[exam.no]} தேர்வு ({exam.label}) · {dName} மாவட்டம் – பயிற்சி இடம் × நேரடித் தேர்வு மையம்{period && <span className="small muted"> · {period}</span>}</h2>
        <p className="small muted" style={{ marginTop: 0 }}>🗓️ இந்தத் தேர்வுக்குப் பதிவு செய்தவர்கள் மட்டும் · இடது: மாணவர் பதிவு செய்த பயிற்சி இடம் · மேலே: அவர் தேர்வு செய்த நேரடித் தேர்வு மையம் · வலது / கீழ்: மொத்தம். எண்ணை அழுத்தினால் அந்த மாணவர்களின் பட்டியல்.</p>
        <div className="tablewrap"><table className="small g4m-x">
          <thead><tr><th>#</th><th>பயிற்சி இடம் ↓ / தேர்வு மையம் →</th><th className="num">பயிற்சியில் பதிவு செய்தவர்கள்</th>
            {cols.map((o) => <th key={o.code} className="num">{o.place}<div className="muted" style={{ fontWeight: 400 }}>{o.name}</div></th>)}
            <th className="num">மொத்தம்</th><th className="num">%</th></tr></thead>
          <tbody>{matrix.map((r, i) => <tr key={r.key} className={f.v === r.key ? 'hl' : ''}>
            <td>{i + 1}</td><td>{r.title}</td><td className="num">{r.registered ?? '–'}</td>
            {r.cells.map((n, j) => <td key={j} className="num">{n ? <a href={`?${qs({ a: 'yes', v: r.key, c: cols[j].code })}`}>{n}</a> : <span className="muted">0</span>}</td>)}
            <td className="num"><b>{r.total ? <a href={`?${qs({ a: 'yes', v: r.key, c: '' })}`}>{r.total}</a> : 0}</b></td>
            <td className="num">{r.registered ? `${Math.round((r.total * 100) / r.registered)}%` : ''}</td>
          </tr>)}</tbody>
          <tfoot><tr className="tot"><td></td><td>மொத்தம்</td><td className="num"><b>{regTotal}</b></td>
            {colTotals.map((n, j) => <td key={j} className="num"><b><a href={`?${qs({ a: 'yes', c: cols[j].code, v: '' })}`}>{n}</a></b></td>)}
            <td className="num"><b><a href={`?${qs({ a: 'yes', c: '', v: '' })}`}>{grand}</a></b></td><td></td></tr></tfoot>
        </table></div>
        <p className="small" style={{ marginBottom: 0 }}>
          {dName} மாவட்ட மாணவர்களில்: <a href={`?${qs({ a: 'no', c: '', v: '' })}`}>கலந்துகொள்ள இயலாது <b>{counts.no}</b></a> · <a href={`?${qs({ a: 'none', c: '', v: '' })}`}>இன்னும் பதில் அளிக்காதவர் <b>{counts.none}</b></a>
          {noCentre > 0 && <> · <a href={`?${qs({ a: 'nocentre', c: '', v: '' })}`}>"ஆம்" சொல்லி மையம் தேர்வு செய்யாதவர் <b>{noCentre}</b></a></>} (இவர்களிடம் அடுத்த உள்நுழைவில் கேட்கப்படும்)
        </p>
      </div>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>📅 தேதி வாரியாக – மையம் தேர்வு செய்தவர்கள்</h2>
        {byDay.length === 0 ? <p className="muted">இந்தக் காலத்தில் யாரும் மையம் தேர்வு செய்யவில்லை.</p> : <div className="tablewrap"><table className="small g4m-x">
          <thead><tr><th>தேதி</th>{cols.map((o) => <th key={o.code} className="num">{o.place}</th>)}<th className="num">மொத்தம்</th></tr></thead>
          <tbody>{byDay.map((r) => <tr key={r.day}><td style={{ whiteSpace: 'nowrap' }}><a href={`?${qs({ from: r.day, to: r.day })}`}>{dmy(r.day)}</a></td>{r.cells.map((n, j) => <td key={j} className="num">{n || <span className="muted">0</span>}</td>)}<td className="num"><b>{r.total}</b></td></tr>)}</tbody>
          <tfoot><tr className="tot"><td>மொத்தம்</td>{cols.map((o, j) => <td key={o.code} className="num"><b>{byDay.reduce((t, r) => t + r.cells[j], 0)}</b></td>)}<td className="num"><b>{byDay.reduce((t, r) => t + r.total, 0)}</b></td></tr></tfoot>
        </table></div>}
      </div>
      <nav className="tabs">
        {[['yes', '✅ மையம் தேர்வு செய்தவர்'], ['nocentre', 'மையம் தேர்வு செய்யாதவர்'], ['no', 'கலந்துகொள்ள இயலாது'], ['none', 'பதில் அளிக்காதவர்']].map(([k, l]) => <a key={k} className={`tab ${f.a === k ? 'on' : ''}`} href={`?${qs({ a: k, ...(k === 'yes' ? {} : { c: '' }) })}`}>{l}</a>)}
        <span style={{ width: 12 }} />
        {[['', 'குரூப் 4: அனைவரும்'], ['yes', 'விண்ணப்பித்தவர்'], ['no', 'விண்ணப்பிக்காதவர்']].map(([k, l]) => <a key={k} className={`tab ${f.g === k ? 'on' : ''}`} href={`?${qs({ g: k })}`}>{l}</a>)}
      </nav>
      {(f.c || f.v) && <div className="card row" style={{ justifyContent: 'space-between' }}>
        <b>{f.v && <>📚 {vTitle}</>}{f.v && f.c && ' · '}{f.c && <>🏫 {G4M_LABEL(f.c)}</>}</b>
        <a href={`?${qs({ c: '', v: '' })}`}>✕ வடிகட்டியை நீக்க</a>
      </div>}
      <div className="card"><p className="small" style={{ marginTop: 0 }}>{list.length} மாணவர்கள்</p><div className="tablewrap"><table className="small">
        <thead><tr><th>#</th><th>பதிவு எண்</th><th>பெயர்</th><th>கைபேசி</th><th>மாவட்டம்</th><th>பயிற்சி இடம்</th><th>நேரடித் தேர்வு மையம்</th><th>குரூப் 4 விண்ணப்ப எண்</th><th>பதில் அளித்தது</th></tr></thead>
        <tbody>{list.map((s, i) => <tr key={s.id}><td>{i + 1}</td><td>{s.reg_no}</td><td>{s.name}</td><td>{s.mobile}</td><td>{s.district_other || s.district}</td><td>{VENUE_LABEL(s.coaching_venue)}</td><td>{G4M_LABEL(s.g4_off_centre)}</td><td>{s.g4_applied ? s.g4_app_no : <span className="muted">விண்ணப்பிக்கவில்லை</span>}</td><td>{s.answered_at || ''}</td></tr>)}</tbody>
      </table></div></div>
    </>
  );
}

const etabs = (on) => (
  <nav className="tabs g4m-etabs">
    <a className={`tab ${on === 'all' ? 'on' : ''}`} href="?e=all">📊 மூன்று தேர்வுகளும் – மொத்தம்</a>
    {G4M_EXAMS.map((x) => <a key={x.date} className={`tab ${on === x.date ? 'on' : ''}`} href={`?${new URLSearchParams({ d: 'TVR', e: x.date })}`}>{G4M_ORD[x.no]} தேர்வு · {x.label}{g4mEnded(x) ? ' ✔' : ''}</a>)}
  </nav>
);

/** All three mock tests together: test date × centre counts and one row per student with the centre chosen for each date. */
async function Combined({ sp }) {
  const f = { e: 'all', d: ['TVR', 'MYD'].includes(sp.d) ? sp.d : '', x: G4M_EXAMS.some((x) => x.date === sp.x) ? sp.x : '', c: /^(TVR|MYD)\d$/.test(sp.c || '') ? sp.c : '' };
  const { cols, summary, colTotals, grand, students, nCount, list } = await g4mCombined({ d: f.d, e: f.x, c: f.c });
  const qs = (o) => new URLSearchParams(Object.entries({ ...f, ...o }).filter(([, v]) => v)).toString();
  return (
    <>
      <div className="card row" style={{ justifyContent: 'space-between' }}>
        <h1 style={{ margin: 0 }}>குரூப் 4 – நேரடி மாதிரித் தேர்வு / In-person Group 4 mock tests</h1>
        <div className="row" style={{ gap: 8 }}><a className="btn" href={`/api/admin/g4-offline?${qs({})}`}>⬇ Excel</a><a className="btn alt" href="/admin">← Admin</a></div>
      </div>
      {etabs('all')}
      <nav className="tabs">
        {[['', 'இரண்டு மாவட்டங்களும்'], ...G4M_TABS].map(([k, l]) => <a key={k} className={`tab ${f.d === k ? 'on' : ''}`} href={`?${qs({ d: k, c: '' })}`}>{k ? `${l} மாவட்டம்` : l}</a>)}
      </nav>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>📅 தேதி வாரியாக – கலந்துகொள்ள விண்ணப்பித்தவர்கள் (மூன்று தேர்வுகளும்)</h2>
        <p className="small muted" style={{ marginTop: 0 }}>ஒவ்வொரு தேர்வுக்கும் மையத்தைத் தேர்வு செய்து கலந்துகொள்ள விண்ணப்பித்தவர்கள். எண்ணை அழுத்தினால் அந்த மாணவர்களின் பட்டியல்.</p>
        <div className="tablewrap"><table className="small g4m-x">
          <thead><tr><th>தேர்வு / தேதி ↓ · மையம் →</th>{cols.map((o) => <th key={o.code} className="num">{o.place}<div className="muted" style={{ fontWeight: 400 }}>{o.name}</div></th>)}<th className="num">மொத்தம்</th></tr></thead>
          <tbody>{summary.map((r) => <tr key={r.date} className={f.x === r.date ? 'hl' : ''}>
            <td style={{ whiteSpace: 'nowrap' }}><a href={`?${qs({ x: r.date, c: '' })}`}>{G4M_ORD[r.no]} தேர்வு · <b>{r.label}</b></a></td>
            {r.cells.map((n, j) => <td key={j} className="num">{n ? <a href={`?${qs({ x: r.date, c: cols[j].code })}`}>{n}</a> : <span className="muted">0</span>}</td>)}
            <td className="num"><b><a href={`?${qs({ x: r.date, c: '' })}`}>{r.total}</a></b></td></tr>)}</tbody>
          <tfoot><tr className="tot"><td>மொத்தம் (மூன்று தேர்வுகள்)</td>{colTotals.map((n, j) => <td key={j} className="num"><b><a href={`?${qs({ x: '', c: cols[j].code })}`}>{n}</a></b></td>)}<td className="num"><b><a href={`?${qs({ x: '', c: '' })}`}>{grand}</a></b></td></tr></tfoot>
        </table></div>
        <p className="small" style={{ marginBottom: 0 }}>தனி மாணவர்கள்: <b>{students}</b> · ஒரு தேர்வுக்கு மட்டும்: <b>{nCount[0]}</b> · இரண்டு தேர்வுகளுக்கு: <b>{nCount[1]}</b> · மூன்று தேர்வுகளுக்கும்: <b>{nCount[2]}</b></p>
      </div>
      {(f.x || f.c) && <div className="card row" style={{ justifyContent: 'space-between' }}>
        <b>{f.x && <>📅 {G4M_EXAMS.find((x) => x.date === f.x).label}</>}{f.x && f.c && ' · '}{f.c && <>🏫 {G4M_LABEL(f.c)}</>}</b>
        <a href={`?${qs({ x: '', c: '' })}`}>✕ வடிகட்டியை நீக்க</a>
      </div>}
      <div className="card"><p className="small" style={{ marginTop: 0 }}>{list.length} மாணவர்கள்</p><div className="tablewrap"><table className="small">
        <thead><tr><th>#</th><th>பதிவு எண்</th><th>பெயர்</th><th>கைபேசி</th><th>மாவட்டம்</th><th>பயிற்சி இடம்</th>
          {G4M_EXAMS.map((x) => <th key={x.date}>{x.label}</th>)}<th className="num">தேர்வுகள்</th><th>குரூப் 4 விண்ணப்ப எண்</th></tr></thead>
        <tbody>{list.map((s, i) => <tr key={s.id}><td>{i + 1}</td><td>{s.reg_no}</td><td>{s.name}</td><td>{s.mobile}</td><td>{s.district_other || s.district}</td><td>{VENUE_LABEL(s.coaching_venue)}</td>
          {G4M_EXAMS.map((x) => <td key={x.date}>{s.tests[x.date] ? G4M_SHORT(s.tests[x.date]) : <span className="muted">—</span>}</td>)}
          <td className="num">{s.n}</td><td>{s.g4_applied ? s.g4_app_no : <span className="muted">விண்ணப்பிக்கவில்லை</span>}</td></tr>)}</tbody>
      </table></div></div>
    </>
  );
}
