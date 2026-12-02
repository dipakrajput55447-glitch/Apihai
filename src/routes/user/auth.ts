import { Hono } from 'hono';
import { db } from '../../lib/db';
import { sign } from '../../lib/jwt';
import { sha256Hex } from '../../lib/crypto';
import type { Env } from '../../types';

export const userAuthRoutes = new Hono<{ Bindings: Env }>();

function randomSalt(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

userAuthRoutes.post('/register', async (c) => {
  const { username, password } = await c.req.json().catch(() => ({}));
  if (!username || !password || password.length < 6) return c.json({ error: 'username + password (min 6) required' }, 400);
  const sql = db(c.env);
  const [exists] = await sql`SELECT id FROM users WHERE username = ${username}`;
  if (exists) return c.json({ error: 'username taken' }, 409);
  const salt = randomSalt();
  const hash = await sha256Hex(`${password}:${salt}`);
  const [row] = await sql`INSERT INTO users (username, password_hash, salt, credits) VALUES (${username}, ${hash}, ${salt}, 0) RETURNING id, username, credits`;
  const now = Math.floor(Date.now() / 1000);
  const token = await sign({ sub: row.id, role: 'user', exp: now + 60 * 60 * 24 * 7 }, c.env.JWT_SECRET);
  return c.json({ token, user: row });
});

userAuthRoutes.post('/login', async (c) => {
  const { username, password } = await c.req.json().catch(() => ({}));
  if (!username || !password) return c.json({ error: 'missing' }, 400);
  const sql = db(c.env);
  const [u] = await sql`SELECT * FROM users WHERE username = ${username}`;
  if (!u) return c.json({ error: 'invalid' }, 401);
  if (u.status === 'banned') return c.json({ error: 'banned' }, 403);
  const hash = await sha256Hex(`${password}:${u.salt}`);
  if (hash !== u.password_hash) return c.json({ error: 'invalid' }, 401);
  const now = Math.floor(Date.now() / 1000);
  const token = await sign({ sub: u.id, role: 'user', exp: now + 60 * 60 * 24 * 7 }, c.env.JWT_SECRET);
  return c.json({ token, user: { id: u.id, username: u.username, credits: u.credits, is_premium: u.is_premium } });
});
