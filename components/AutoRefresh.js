'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

/** "Refresh" button: re-renders the page from the server only when pressed (no automatic refresh – saves server usage). */
export default function AutoRefresh() {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [at, setAt] = useState('');
  const go = () => start(() => { router.refresh(); setAt(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })); });
  return (
    <div className="row" style={{ gap: 8, alignItems: 'center', margin: '6px 0' }}>
      <button type="button" className="btn alt" onClick={go} disabled={busy}>{busy ? 'புதுப்பிக்கிறது…' : '🔄 புதுப்பி / Refresh'}</button>
      {at && !busy && <span className="small muted">{at}-க்குப் புதுப்பிக்கப்பட்டது</span>}
    </div>
  );
}
