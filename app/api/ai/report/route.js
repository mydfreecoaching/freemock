import { sql, ensureSchema } from '@/lib/db';
import { studentId } from '@/lib/auth';

/** Student reports a wrong AI question. */
export async function POST(req) {
  await ensureSchema();
  const sid = await studentId();
  if (!sid) return Response.json({ error: 'உள்நுழையவும்.' }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const [s] = await sql`SELECT id, n FROM ai_sets WHERE id=${Number(b.set_id)}`;
  const q = Number(b.q);
  if (!s || !Number.isInteger(q) || q < 0 || q >= s.n) return Response.json({ error: 'தவறான கோரிக்கை.' }, { status: 400 });
  const note = String(b.note || '').replace(/\s+/g, ' ').trim().slice(0, 300) || null;
  const [dup] = await sql`SELECT 1 FROM ai_reports WHERE set_id=${s.id} AND q=${q} AND student_id=${sid}`;
  if (!dup) await sql`INSERT INTO ai_reports (set_id, q, student_id, note) VALUES (${s.id}, ${q}, ${sid}, ${note})`;
  return Response.json({ message: 'நன்றி – தெரிவிக்கப்பட்டது. Admin சரிபார்ப்பார்.' });
}
