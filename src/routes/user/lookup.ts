import { Hono } from 'hono';
import { db } from '../../lib/db';
import { executeApi } from '../../lib/executor';
import type { Env } from '../../types';

export const userLookupRoutes = new Hono<{ Bindings: Env }>();

// dynamic category list — driver by api_configs, no frontend change needed
userLookupRoutes.get('/categories', async (c) => {
  const sql = db(c.env);
  const rows = await sql`SELECT DISTINCT category FROM api_configs WHERE enabled = TRUE ORDER BY category`;
  return c.json({ categories: rows.map((r: any) => r.category) });
});

// list APIs in a category (no keys exposed)
userLookupRoutes.get('/by-category/:category', async (c) => {
  const cat = c.req.param('category');
  const sql = db(c.env);
  const rows = await sql`
    SELECT id, name, category, credit_cost_regular, credit_cost_premium
    FROM api_configs WHERE enabled = TRUE AND category = ${cat} ORDER BY id
  `;
  return c.json({ apis: rows });
});

// perform lookup
userLookupRoutes.post('/run/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const { query } = await c.req.json().catch(() => ({}));
  if (!query) return c.json({ error: 'query required' }, 400);

  const sql = db(c.env);
  const [cfg] = await sql`SELECT * FROM api_configs WHERE id = ${id} AND enabled = TRUE`;
  if (!cfg) return c.json({ error: 'api not found or disabled' }, 404);

  const userId = Number(c.get('user').sub);
  const [u] = await sql`SELECT * FROM users WHERE id = ${userId}`;
  if (!u) return c.json({ error: 'user missing' }, 401);
  if (u.status === 'banned') return c.json({ error: 'banned' }, 403);

  const cost = u.is_premium ? cfg.credit_cost_premium : cfg.credit_cost_regular;
  if (u.credits < cost) return c.json({ error: 'insufficient credits', balance: u.credits, required: cost }, 402);

  const result = await executeApi(cfg as any, query, c.env);

  let newBalance = u.credits;
  let creditsCharged = 0;
  if (result.status >= 200 && result.status < 300 && !result.error) {
    const [updated] = await sql`UPDATE users SET credits = credits - ${cost} WHERE id = ${userId} AND credits >= ${cost} RETURNING credits`;
    if (updated) {
      newBalance = updated.credits;
      creditsCharged = cost;
    }
  }

  await sql`
    INSERT INTO api_logs (api_id, user_id, query, status_code, response_time_ms, credits_charged, error)
    VALUES (${id}, ${userId}, ${query}, ${result.status}, ${result.responseTimeMs}, ${creditsCharged}, ${result.error || null})
  `;

  return c.json({
    ok: !result.error,
    status: result.status,
    data: result.data,
    credits_charged: creditsCharged,
    new_balance: newBalance,
    error: result.error || null,
  });
});
