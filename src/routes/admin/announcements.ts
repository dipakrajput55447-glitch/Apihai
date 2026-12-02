import { Hono } from 'hono';
import { db } from '../../lib/db';
import type { Env } from '../../types';

export const adminAnnouncementRoutes = new Hono<{ Bindings: Env }>();

adminAnnouncementRoutes.get('/', async (c) => {
  const sql = db(c.env);
  const rows = await sql`SELECT * FROM announcements ORDER BY id DESC`;
  return c.json({ announcements: rows });
});

adminAnnouncementRoutes.post('/', async (c) => {
  const { title, body, active } = await c.req.json().catch(() => ({}));
  if (!title || !body) return c.json({ error: 'title, body required' }, 400);
  const sql = db(c.env);
  const [row] = await sql`INSERT INTO announcements (title, body, active) VALUES (${title}, ${body}, ${active !== false}) RETURNING *`;
  return c.json({ announcement: row });
});

adminAnnouncementRoutes.put('/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const { title, body, active } = await c.req.json().catch(() => ({}));
  const sql = db(c.env);
  await sql`UPDATE announcements SET title = COALESCE(${title}, title), body = COALESCE(${body}, body), active = COALESCE(${active}, active) WHERE id = ${id}`;
  return c.json({ ok: true });
});

adminAnnouncementRoutes.delete('/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const sql = db(c.env);
  await sql`DELETE FROM announcements WHERE id = ${id}`;
  return c.json({ ok: true });
});
