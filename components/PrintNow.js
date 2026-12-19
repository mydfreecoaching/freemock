'use client';
import { useEffect } from 'react';

/** Opens the browser's print dialog (choose "Save as PDF"); auto = once on load. */
export default function PrintNow({ auto = true, label = '⬇ PDF ஆகச் சேமி / Save as PDF' }) {
  useEffect(() => { if (auto) { const t = setTimeout(() => window.print(), 600); return () => clearTimeout(t); } }, [auto]);
  return <button type="button" className="btn" onClick={() => window.print()}>{label}</button>;
}
