import { redirect } from 'next/navigation';
import { ensureSchema } from '@/lib/db';
import { isAdmin } from '@/lib/auth';
import { VENUE_LABEL } from '@/lib/venues';
import { g4OffList, G4M_TABS } from '@/lib/g4OfflineList';
import { G4M_LABEL, G4M_DATES } from '@/lib/g4Offline';
export const dynamic = 'force-dynamic';

/** Admin: in-person TNPSC Group 4 mock tests – coaching venue × exam centre table for Thiruvarur / Mayiladuthurai. */
export default async function AdminG4Offline({ searchParams }) {
  await ensureSchema();
  if (!(await isAdmin())) redirect('/admin');
  const sp = await searchParams;
  const f = { d: sp?.d === 'MYD' ? 'MYD' : 'TVR', a: ['yes', 'no', 'none', 'nocentre'].includes(sp?.a) ? sp.a : 'yes', g: ['yes', 'no'].includes(sp?.g) ? sp.g : '',
    c: /^(TVR|MYD)\d$/.test(sp?.c || '') ? sp.c : '', v: /^[A-Z0-9_]{2,20}$/.test(sp?.v || '') ? sp.v : '' };
  const { cols, matrix, colTotals, grand, regTotal, noCentre, list, counts } = await g4OffList(f);
  const qs = (o) => new URLSearchParams(Object.entries({ ...f, ...o }).filter(([, v]) => v)).toString();
  const dName = G4M_TABS.find(([k]) => k === f.d)[1];
  const vTitle = f.v ? (matrix.find((r) => r.key === f.v)?.title || VENUE_LABEL(f.v)) : '';
  return (
    <>
      <div className="card row" style={{ justifyContent: 'space-between' }}>
        <h1 style={{ margin: 0 }}>குரூப் 4 – நேரடி மாதிரித் தேர்வு / In-person Group 4 mock tests</h1>
        <div className="row" style={{ gap: 8 }}><a className="btn" href={`/api/admin/g4-offline?${qs({})}`}>⬇ Excel</a><a className="btn alt" href="/admin">← Admin</a></div>
      </div>
      <nav className="tabs">
        {G4M_TABS.map(([k, l]) => <a key={k} className={`tab ${f.d === k ? 'on' : ''}`} href={`?${new URLSearchParams({ d: k })}`}>{l} மாவட்டம்</a>)}
      </nav>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>{dName} மாவட்டம் – பயிற்சி இடம் × நேரடித் தேர்வு மையம்</h2>
        <p className="small muted" style={{ marginTop: 0 }}>🗓️ {G4M_DATES.join(', ')} · இடது: மாணவர் பதிவு செய்த பயிற்சி இடம் · மேலே: அவர் தேர்வு செய்த நேரடித் தேர்வு மையம் · வலது / கீழ்: மொத்தம். எண்ணை அழுத்தினால் அந்த மாணவர்களின் பட்டியல்.</p>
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
