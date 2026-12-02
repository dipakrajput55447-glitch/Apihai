import { Hono } from 'hono';
import { db } from '../../lib/db';
import { encrypt } from '../../lib/crypto';
import { executeApi } from '../../lib/executor';
import type { Env } from '../../types';

export const adminApiRoutes = new Hono<{ Bindings: Env }>();

// list
adminApiRoutes.get('/', async (c) => {
  const sql = db(c.env);
  const rows = await sql`SELECT id, name, category, endpoint, method, auth_type, auth_header, credit_cost_regular, credit_cost_premium, timeout_ms, enabled, created_at, updated_at FROM api_configs ORDER BY id DESC`;
  return c.json({ apis: rows });
});

// get one (full, with encrypted key visible for edit)
adminApiRoutes.get('/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const sql = db(c.env);
  const [row] = await sql`SELECT * FROM api_configs WHERE id = ${id}`;
  if (!row) return c.json({ error: 'not found' }, 404);
  return c.json({ api: row });
});

// create
adminApiRoutes.post('/', async (c) => {
  const b = await c.req.json().catch(() => null);
  if (!b || !b.name || !b.category || !b.endpoint || !b.api_key) {
    return c.json({ error: 'name, category, endpoint, api_key required' }, 400);
  }
  const enc = await encrypt(b.api_key, c.env.ENCRYPTION_KEY);
  const sql = db(c.env);
  const [row] = await sql`
    INSERT INTO api_configs (
      name, category, endpoint, api_key_enc, method,
      request_params_json, headers_json, auth_type, auth_header,
      response_map_json, credit_cost_regular, credit_cost_premium,
      timeout_ms, enabled
    ) VALUES (
      ${b.name}, ${b.category}, ${b.endpoint}, ${enc}, ${b.method || 'GET'},
      ${JSON.stringify(b.request_params || {})}, ${JSON.stringify(b.headers || {})},
      ${b.auth_type || 'query'}, ${b.auth_header || 'key'},
      ${b.response_map ? JSON.stringify(b.response_map) : null},
      ${b.credit_cost_regular ?? 1}, ${b.credit_cost_premium ?? 1},
      ${b.timeout_ms ?? 15000}, ${b.enabled !== false}
    ) RETURNING id, name, category, endpoint, enabled
  `;
  return c.json({ api: row });
});

// update
adminApiRoutes.put('/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const b = await c.req.json().catch(() => ({}));
  const sql = db(c.env);
  const [existing] = await sql`SELECT * FROM api_configs WHERE id = ${id}`;
  if (!existing) return c.json({ error: 'not found' }, 404);

  const enc = b.api_key ? await encrypt(b.api_key, c.env.ENCRYPTION_KEY) : existing.api_key_enc;

  await sql`
    UPDATE api_configs SET
      name = ${b.name ?? existing.name},
      category = ${b.category ?? existing.category},
      endpoint = ${b.endpoint ?? existing.endpoint},
      api_key_enc = ${enc},
      method = ${b.method ?? existing.method},
      request_params_json = ${b.request_params ? JSON.stringify(b.request_params) : existing.request_params_json},
      headers_json = ${b.headers ? JSON.stringify(b.headers) : existing.headers_json},
      auth_type = ${b.auth_type ?? existing.auth_type},
      auth_header = ${b.auth_header ?? existing.auth_header},
      response_map_json = ${b.response_map !== undefined ? (b.response_map ? JSON.stringify(b.response_map) : null) : existing.response_map_json},
      credit_cost_regular = ${b.credit_cost_regular ?? existing.credit_cost_regular},
      credit_cost_premium = ${b.credit_cost_premium ?? existing.credit_cost_premium},
      timeout_ms = ${b.timeout_ms ?? existing.timeout_ms},
      enabled = ${b.enabled ?? existing.enabled},
      updated_at = NOW()
    WHERE id = ${id}
  `;
  return c.json({ ok: true });
});

// delete
adminApiRoutes.delete('/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const sql = db(c.env);
  await sql`DELETE FROM api_configs WHERE id = ${id}`;
  return c.json({ ok: true });
});

// toggle
adminApiRoutes.post('/:id/toggle', async (c) => {
  const id = Number(c.req.param('id'));
  const sql = db(c.env);
  await sql`UPDATE api_configs SET enabled = NOT enabled, updated_at = NOW() WHERE id = ${id}`;
  return c.json({ ok: true });
});

// test (admin runs a lookup against the API without charging credits)
adminApiRoutes.post('/:id/test', async (c) => {
  const id = Number(c.req.param('id'));
  const { query } = await c.req.json().catch(() => ({}));
  const sql = db(c.env);
  const [cfg] = await sql`SELECT * FROM api_configs WHERE id = ${id}`;
  if (!cfg) return c.json({ error: 'not found' }, 404);

  const result = await executeApi(cfg as any, query || '', c.env);
  await sql`
    INSERT INTO api_logs (api_id, user_id, query, status_code, response_time_ms, credits_charged, error)
    VALUES (${id}, NULL, ${query || ''}, ${result.status}, ${result.responseTimeMs}, 0, ${result.error || null})
  `;
  return c.json(result);
});

// logs
adminApiRoutes.get('/:id/logs', async (c) => {
  const id = Number(c.req.param('id'));
  const sql = db(c.env);
  const rows = await sql`SELECT * FROM api_logs WHERE api_id = ${id} ORDER BY id DESC LIMIT 200`;
  return c.json({ logs: rows });
});
