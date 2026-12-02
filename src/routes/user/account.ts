import { Hono } from 'hono';
import { db } from '../../lib/db';
import type { Env } from '../../types';

export const userAccountRoutes = new Hono<{ Bindings: Env }>();

userAccountRoutes.get('/me', async (c) => {
  const sql = db(c.env);
  const userId = Number(c.get('user').sub);
  const [u] = await sql`SELECT id, username, credits, is_premium, status, created_at FROM users WHERE id = ${userId}`;
  if (!u) return c.json({ error: 'not found' }, 404);
  return c.json({ user: u });
});

userAccountRoutes.post('/redeem', async (c) => {
  const { code } = await c.req.json().catch(() => ({}));
  if (!code) return c.json({ error: 'code required' }, 400);
  const sql = db(c.env);
  const userId = Number(c.get('user').sub);
  const [rc] = await sql`SELECT * FROM redeem_codes WHERE code = ${code}`;
  if (!rc) return c.json({ error: 'invalid code' }, 404);
  if (rc.used_by) return c.json({ error: 'already used' }, 409);
  if (rc.expires_at && new Date(rc.expires_at) < new Date()) return c.json({ error: 'expired' }, 410);

  await sql`UPDATE redeem_codes SET used_by = ${userId}, used_at = NOW() WHERE code = ${code} AND used_by IS NULL`;
  const [u] = await sql`UPDATE users SET credits = credits + ${rc.credits} WHERE id = ${userId} RETURNING credits`;
  await sql`INSERT INTO credit_transactions (user_id, delta, reason, ref_id) VALUES (${userId}, ${rc.credits}, 'redeem', ${code})`;
  return c.json({ ok: true, credits_added: rc.credits, new_balance: u.credits });
});

userAccountRoutes.get('/history', async (c) => {
  const sql = db(c.env);
  const userId = Number(c.get('user').sub);
  const rows = await sql`SELECT * FROM credit_transactions WHERE user_id = ${userId} ORDER BY id DESC LIMIT 100`;
  return c.json({ history: rows });
});
