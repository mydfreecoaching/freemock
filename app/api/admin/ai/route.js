import { sql, ensureSchema } from '@/lib/db';
import { guard } from '@/lib/adminGuard';

/** Admin: hide / show an AI question set, resolve error reports. */
export async function POST(req) {
  await ensureSchema();
  const g = await guard(); if (g) return g;
  const b = await req.json().catch(() => ({}));
  const id = Number(b.id);
  if (b.action === 'hide' || b.action === 'show') { await sql`UPDATE ai_sets SET hidden=${b.action === 'hide'} WHERE id=${id}`; return Response.json({ reload: true }); }
  if (b.action === 'resolve') { await sql`UPDATE ai_reports SET resolved=true WHERE set_id=${id} AND q=${Number(b.q)}`; return Response.json({ reload: true }); }
  return Response.json({ error: 'தவறான கோரிக்கை.' }, { status: 400 });
}
