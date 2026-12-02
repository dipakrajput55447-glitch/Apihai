import { Hono } from 'hono';
import { db } from '../../lib/db';
import type { Env } from '../../types';

export const adminRedeemRoutes = new Hono<{ Bindings: Env }>();

adminRedeemRoutes.get('/', async (c) => {
  const sql = db(c.env);
  const rows = await sql`SELECT * FROM redeem_codes ORDER BY created_at DESC LIMIT 500`;
  return c.json({ codes: rows });
});

adminRedeemRoutes.post('/', async (c) => {
  const { credits, count, expires_at } = await c.req.json().catch(() => ({}));
  if (!credits || !count) return c.json({ error: 'credits, count required' }, 400);
  const sql = db(c.env);
  const created: string[] = [];
  for (let i = 0; i < count; i++) {
    const code = 'RJ-' + Math.random().toString(36).slice(2, 10).toUpperCase();
    await sql`INSERT INTO redeem_codes (code, credits, expires_at) VALUES (${code}, ${credits}, ${expires_at || null})`;
    created.push(code);
  }
  return c.json({ created });
});

adminRedeemRoutes.delete('/:code', async (c) => {
  const code = c.req.param('code');
  const sql = db(c.env);
  await sql`DELETE FROM redeem_codes WHERE code = ${code}`;
  return c.json({ ok: true });
});
