import { redirect } from 'next/navigation';
import { ensureSchema } from '@/lib/db';
import { isAdmin } from '@/lib/auth';
import { VENUE_LABEL } from '@/lib/venues';
import { g4HallList, g4htFilters, G4HT_DIST } from '@/lib/g4HallList';
export const dynamic = 'force-dynamic';

const fmt = (t) => t ? new Date(t).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

/** Admin: students who entered their TNPSC Group 4 (10.01.2027) hall ticket number, and those who have not yet. */
export default async function AdminG4Hall({ searchParams }) {
  await ensureSchema();
  if (!(await isAdmin())) redirect('/admin');
  const sp = await searchParams;
  const f = g4htFilters((k) => sp?.[k] || '');
  const { list, counts } = await g4HallList(f);
  const qs = (o) => new URLSearchParams(Object.entries({ ...f, ...o }).filter(([, v]) => v)).toString();
  return (
    <>
      <div className="card row" style={{ justifyContent: 'space-between' }}>
        <h1 style={{ margin: 0 }}>🎫 குரூப் 4 நுழைவுச் சீட்டு எண் / Group 4 hall tickets (10.01.2027)</h1>
        <div className="row" style={{ gap: 8 }}><a className="btn" href={`/api/admin/g4-hall?${qs({})}`}>⬇ Excel</a><a className="btn alt" href="/admin">← Admin</a></div>
      </div>
      <nav className="tabs">
        <a className={`tab ${f.s === 'yes' ? 'on' : ''}`} href={`?${qs({ s: 'yes' })}`}>✅ எண் பதிவிட்டவர்கள் ({f.d ? counts[f.d].yes : counts[''].yes})</a>
        <a className={`tab ${f.s === 'no' ? 'on' : ''}`} href={`?${qs({ s: 'no' })}`}>⏳ இன்னும் பதிவிடாதவர்கள் ({f.d ? counts[f.d].no : counts[''].no})</a>
      </nav>
      <div className="card">
        <div className="tablewrap"><table className="small">
          <thead><tr><th>மாவட்டம்</th><th className="num">எண் பதிவிட்டவர்கள்</th><th className="num">பதிவிடாதவர்கள்</th><th className="num">குரூப் 4 விண்ணப்பித்தவர்கள்</th></tr></thead>
          <tbody>{G4HT_DIST.map(([k, l]) => <tr key={k || 'all'} className={f.d === k ? 'hl' : ''}>
            <td><a href={`?${qs({ d: k })}`}>{k ? l : <b>மொத்தம்</b>}</a></td>
            <td className="num"><a href={`?${qs({ d: k, s: 'yes' })}`}>{counts[k].yes}</a></td>
            <td className="num"><a href={`?${qs({ d: k, s: 'no' })}`}>{counts[k].no}</a></td>
            <td className="num">{counts[k].yes + counts[k].no}</td></tr>)}</tbody>
        </table></div>
        <form className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <input type="hidden" name="s" value={f.s} />
          <div><label>மாவட்டம்</label><select name="d" defaultValue={f.d}>{G4HT_DIST.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div><label>தேடு (பெயர் / கைபேசி / பதிவு எண் / நுழைவுச் சீட்டு எண்)</label><input name="q" defaultValue={f.q} /></div>
          <button className="btn">காட்டு</button>
        </form>
      </div>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>{f.s === 'yes' ? 'நுழைவுச் சீட்டு எண் பதிவிட்டவர்கள்' : 'குரூப் 4 விண்ணப்பித்து, நுழைவுச் சீட்டு எண் இன்னும் பதிவிடாதவர்கள்'} · {list.length}</h2>
        <div className="tablewrap"><table className="small">
          <thead><tr><th>#</th><th>பதிவு எண்</th><th>பெயர்</th><th>கைபேசி</th><th>மாவட்டம்</th><th>பயிற்சி இடம்</th><th>G4 விண்ணப்ப எண்</th>
            {f.s === 'yes' ? <><th>நுழைவுச் சீட்டு எண்</th><th>பதிவிட்ட நேரம்</th></> : <th>&quot;இன்னும் இல்லை&quot; சொன்ன நேரம்</th>}</tr></thead>
          <tbody>{list.map((r, i) => <tr key={r.id}>
            <td>{i + 1}</td><td>{r.reg_no}</td><td>{r.name}</td><td>{r.mobile}</td><td>{r.district_other ? `${r.district} – ${r.district_other}` : r.district}</td>
            <td>{VENUE_LABEL(r.coaching_venue)}</td><td>{r.g4_app_no || ''}</td>
            {f.s === 'yes' ? <><td><b>{r.g4_hall_ticket}</b></td><td>{fmt(r.g4_ht_at)}</td></> : <td>{fmt(r.g4_ht_deferred_at)}</td>}
          </tr>)}</tbody>
        </table></div>
        {!list.length && <p className="muted">யாரும் இல்லை.</p>}
      </div>
    </>
  );
}
