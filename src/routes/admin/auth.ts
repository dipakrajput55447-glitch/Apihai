import { Hono } from 'hono';
import { sign } from '../../lib/jwt';
import { sha256Hex } from '../../lib/crypto';
import type { Env } from '../../types';

export const adminAuthRoutes = new Hono<{ Bindings: Env }>();

adminAuthRoutes.post('/login', async (c) => {
  const { username, password } = await c.req.json().catch(() => ({}));
  if (!username || !password) return c.json({ error: 'missing fields' }, 400);

  if (username !== c.env.ADMIN_USERNAME) return c.json({ error: 'invalid' }, 401);

  const hash = await sha256Hex(`${password}:${c.env.ADMIN_SALT}`);
  if (hash !== c.env.ADMIN_PASSWORD_HASH) return c.json({ error: 'invalid' }, 401);

  const now = Math.floor(Date.now() / 1000);
  const token = await sign({ sub: 'admin', role: 'admin', exp: now + 60 * 60 * 12 }, c.env.JWT_SECRET);
  return c.json({ token, expires_in: 60 * 60 * 12 });
});
