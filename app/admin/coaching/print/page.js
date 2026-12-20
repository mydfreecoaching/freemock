import { redirect } from 'next/navigation';
import { sql, ensureSchema } from '@/lib/db';
import { isAdmin } from '@/lib/auth';
import { sessionList, hours, t12, dmy, DAY_NAMES, dow } from '@/lib/coaching';
import PrintNow from '@/components/PrintNow';
export const dynamic = 'force-dynamic';

const r2 = (n) => Math.round(n * 100) / 100;
/** Faculty class attendance – print / Save as PDF (same filters as the Excel). */
export default async function CoachingPrint({ searchParams }) {
  await ensureSchema();
  if (!(await isAdmin())) redirect('/admin');
  const sp = await searchParams;
  const f = { d: ['MYD', 'TVR'].includes(sp?.d) ? sp.d : '', course: sp?.course || '', faculty: sp?.faculty || '', from: sp?.from || '', to: sp?.to || '' };
  const rows = (await sessionList(f)).slice().sort((a, b) => (a.d === b.d ? a.t_from.localeCompare(b.t_from) : a.d.localeCompare(b.d)));
  const [c] = f.course ? await sql`SELECT name FROM coaching_courses WHERE id=${Number(f.course)}` : [];
  const [fc] = f.faculty ? await sql`SELECT name FROM faculty WHERE id=${Number(f.faculty)}` : [];
  const total = rows.reduce((t, r) => t + hours(r.t_from, r.t_to), 0);
  const by = (key) => { const m = new Map(); for (const r of rows) { const k = key(r); const x = m.get(k) || { r, n: 0, h: 0, days: new Set(), subj: new Set(), fac: new Set() }; x.n++; x.h += hours(r.t_from, r.t_to); x.days.add(r.d); x.subj.add(r.subject); x.fac.add(r.faculty); m.set(k, x); } return [...m.values()]; };
  const facSum = by((r) => r.faculty_id).sort((a, b) => b.h - a.h);
  const crsSum = by((r) => r.course_id);
  const period = f.from || f.to ? `${f.from ? dmy(f.from) : '…'} முதல் ${f.to ? dmy(f.to) : '…'} வரை` : 'அனைத்து நாட்களும்';
  const now = new Date(Date.now() + 5.5 * 3600e3).toISOString().replace('T', ' ').slice(0, 16);
  return (
    <>
      <style>{`@page{size:A4 landscape;margin:10mm}
        @media print{body *{visibility:hidden!important}.pa,.pa *{visibility:visible!important}.pa{position:absolute;left:0;top:0;width:100%;border:0!important;box-shadow:none!important;padding:0!important}.pa .noprint{display:none!important}}
        .pa table{width:100%;border-collapse:collapse;font-size:11px}.pa th,.pa td{border:1px solid #999;padding:3px 5px;vertical-align:top}.pa th{background:#e8eef8}
        .pa tr{break-inside:avoid}.pa h1{font-size:17px;margin:0}.pa h2{font-size:14px;margin:14px 0 6px}.pa .num{text-align:right}.pa .tot td{font-weight:700}`}</style>
      <div className="card pa">
        <div className="row noprint" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
          <PrintNow />
          <a className="btn alt" href={`/admin/coaching?${new URLSearchParams(Object.entries(f).filter(([, v]) => v))}`}>← திரும்ப</a>
        </div>
        <p className="small muted noprint" style={{ marginTop: 0 }}>அச்சுப் பெட்டியில் "Destination / இலக்கு" என்பதில் <b>Save as PDF</b> என்பதைத் தேர்வு செய்து சேமிக்கவும்.</p>
        <h1>மாவட்ட வேலைவாய்ப்பு மற்றும் தொழில்நெறி வழிகாட்டும் மையம் – தன்னார்வ பயிலும் வட்டம்</h1>
        <div style={{ fontSize: 15, fontWeight: 700, margin: '4px 0' }}>பயிற்றுநர் வருகை விவரம் / Faculty attendance</div>
        <div className="small">{f.d && <>மாவட்டம்: <b>{f.d === 'TVR' ? 'திருவாரூர்' : 'மயிலாடுதுறை'}</b> · </>}காலம்: <b>{period}</b>{c && <> · வகுப்பு: <b>{c.name}</b></>}{fc && <> · பயிற்றுநர்: <b>{fc.name}</b></>} · வகுப்புகள்: <b>{rows.length}</b> · மொத்த நேரம்: <b>{r2(total)}</b> மணி</div>

        <h2>வருகை விவரம்</h2>
        <table>
          <thead><tr><th>#</th><th>தேதி</th><th>கிழமை</th><th>பயிற்சி வகுப்பு / இடம்</th><th>பயிற்றுநர்</th><th>கைபேசி</th><th>பாடம்</th><th>பாடப்பகுதி</th><th>நேரம்</th><th className="num">மணி</th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={r.id}><td>{i + 1}</td><td style={{ whiteSpace: 'nowrap' }}>{dmy(r.d)}</td><td>{DAY_NAMES[dow(r.d)]}</td><td>{r.course}</td><td>{r.faculty}{r.by_admin ? ' (Admin)' : ''}</td><td>{r.mobile}</td><td>{r.subject}</td><td>{r.topic}</td><td style={{ whiteSpace: 'nowrap' }}>{t12(r.t_from)} – {t12(r.t_to)}</td><td className="num">{hours(r.t_from, r.t_to)}</td></tr>)}</tbody>
          <tfoot><tr className="tot"><td colSpan={9} className="num">மொத்தம்</td><td className="num">{r2(total)}</td></tr></tfoot>
        </table>

        <h2>பயிற்றுநர் வாரியாக</h2>
        <table>
          <thead><tr><th>#</th><th>பயிற்றுநர்</th><th>கைபேசி</th><th className="num">வகுப்புகள்</th><th className="num">நாட்கள்</th><th className="num">மணி</th><th>பாடங்கள்</th></tr></thead>
          <tbody>{facSum.map((x, i) => <tr key={x.r.faculty_id}><td>{i + 1}</td><td>{x.r.faculty}</td><td>{x.r.mobile}</td><td className="num">{x.n}</td><td className="num">{x.days.size}</td><td className="num">{r2(x.h)}</td><td>{[...x.subj].join(', ')}</td></tr>)}</tbody>
        </table>

        <h2>பயிற்சி வகுப்பு வாரியாக</h2>
        <table>
          <thead><tr><th>#</th><th>பயிற்சி வகுப்பு / இடம்</th><th className="num">வகுப்புகள்</th><th className="num">நடந்த நாட்கள்</th><th className="num">மணி</th><th>பயிற்றுநர்கள்</th></tr></thead>
          <tbody>{crsSum.map((x, i) => <tr key={x.r.course_id}><td>{i + 1}</td><td>{x.r.course}</td><td className="num">{x.n}</td><td className="num">{x.days.size}</td><td className="num">{r2(x.h)}</td><td>{[...x.fac].join(', ')}</td></tr>)}</tbody>
        </table>
        <p className="small muted" style={{ marginTop: 10 }}>அச்சிட்ட நேரம்: {now.split(' ')[0].split('-').reverse().join('.')} {now.split(' ')[1]}</p>
      </div>
    </>
  );
}
