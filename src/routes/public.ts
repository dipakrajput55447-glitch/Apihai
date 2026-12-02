import { Hono } from 'hono';
import { db } from '../lib/db';
import type { Env } from '../types';

export const publicRoutes = new Hono<{ Bindings: Env }>();

publicRoutes.get('/health', (c) => c.json({ ok: true, service: 'rajput-osint-api', time: new Date().toISOString() }));

publicRoutes.get('/announcements', async (c) => {
  const sql = db(c.env);
  const rows = await sql`SELECT id, title, body, created_at FROM announcements WHERE active = TRUE ORDER BY id DESC LIMIT 20`;
  return c.json({ announcements: rows });
});
