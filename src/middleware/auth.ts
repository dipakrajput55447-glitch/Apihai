import type { Context, Next } from 'hono';
import { verify } from '../lib/jwt';
import type { Env } from '../types';

export async function adminAuth(c: Context<{ Bindings: Env }>, next: Next) {
  const header = c.req.header('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return c.json({ error: 'missing token' }, 401);
  const payload = await verify(token, c.env.JWT_SECRET);
  if (!payload || payload.role !== 'admin') return c.json({ error: 'forbidden' }, 403);
  c.set('admin', payload);
  await next();
}

export async function userAuth(c: Context<{ Bindings: Env }>, next: Next) {
  const header = c.req.header('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return c.json({ error: 'missing token' }, 401);
  const payload = await verify(token, c.env.JWT_SECRET);
  if (!payload || payload.role !== 'user') return c.json({ error: 'forbidden' }, 403);
  c.set('user', payload);
  await next();
}
