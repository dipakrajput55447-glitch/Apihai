import { Hono } from 'hono';
import { db } from '../../lib/db';
import type { Env } from '../../types';

export const adminUserRoutes = new Hono<{ Bindings: Env }>();

adminUserRoutes.get('/', async (c) => {
  const sql = db(c.env);
  const rows = await sql`SELECT id, username, credits, is_premium, status, created_at FROM users ORDER BY id DESC LIMIT 500`;
  return c.json({ users: rows });
});

adminUserRoutes.post('/:id/credits', async (c) => {
  const id = Number(c.req.param('id'));
  const { delta, reason } = await c.req.json().catch(() => ({}));
  if (!id || typeof delta !== 'number') return c.json({ error: 'bad request' }, 400);
  const sql = db(c.env);
  await sql`UPDATE users SET credits = credits + ${delta} WHERE id = ${id}`;
  await sql`INSERT INTO credit_transactions (user_id, delta, reason) VALUES (${id}, ${delta}, ${reason || 'admin_adjust'})`;
  const [u] = await sql`SELECT id, username, credits FROM users WHERE id = ${id}`;
  return c.json({ user: u });
});

adminUserRoutes.post('/:id/status', async (c) => {
  const id = Number(c.req.param('id'));
  const { status } = await c.req.json().catch(() => ({}));
  if (!['active', 'banned'].includes(status)) return c.json({ error: 'bad status' }, 400);
  const sql = db(c.env);
  await sql`UPDATE users SET status = ${status} WHERE id = ${id}`;
  return c.json({ ok: true });
});

adminUserRoutes.post('/:id/premium', async (c) => {
  const id = Number(c.req.param('id'));
  const { is_premium } = await c.req.json().catch(() => ({}));
  const sql = db(c.env);
  await sql`UPDATE users SET is_premium = ${!!is_premium} WHERE id = ${id}`;
  return c.json({ ok: true });
});
