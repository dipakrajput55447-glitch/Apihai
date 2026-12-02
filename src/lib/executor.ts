import { decrypt } from './crypto';
import type { ApiConfig, Env } from '../types';

export type ExecResult = {
  status: number;
  data: unknown;
  responseTimeMs: number;
  error?: string;
};

function renderTemplate(str: string, vars: Record<string, string>): string {
  return str.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? '');
}

function resolvePath(obj: unknown, path: string): unknown {
  if (!path) return obj;
  const parts = path.split('.');
  let cur: any = obj;
  for (const p of parts) {
    if (cur == null) return undefined;
    cur = cur[p];
  }
  return cur;
}

function applyResponseMap(raw: unknown, mapJson: string | null): unknown {
  if (!mapJson || mapJson === 'null') return raw;
  try {
    const map = JSON.parse(mapJson) as Record<string, string>;
    const out: Record<string, unknown> = {};
    for (const [outKey, path] of Object.entries(map)) {
      out[outKey] = resolvePath(raw, path);
    }
    return out;
  } catch {
    return raw;
  }
}

export async function executeApi(
  cfg: ApiConfig,
  userQuery: string,
  env: Env
): Promise<ExecResult> {
  const started = Date.now();
  try {
    const apiKey = await decrypt(cfg.api_key_enc, env.ENCRYPTION_KEY);
    const vars: Record<string, string> = { api_key: apiKey, query: userQuery };

    const params = JSON.parse(cfg.request_params_json || '{}') as Record<string, string>;
    const headers = JSON.parse(cfg.headers_json || '{}') as Record<string, string>;

    let url = cfg.endpoint;
    const urlObj = new URL(url);

    if (cfg.auth_type === 'query') {
      urlObj.searchParams.set(cfg.auth_header || 'key', apiKey);
    } else if (cfg.auth_type === 'bearer') {
      headers['Authorization'] = `Bearer ${apiKey}`;
    } else if (cfg.auth_type === 'header') {
      headers[cfg.auth_header || 'X-API-Key'] = apiKey;
    }

    let body: string | undefined;
    for (const [k, tmpl] of Object.entries(params)) {
      const value = renderTemplate(String(tmpl), vars);
      if (cfg.method.toUpperCase() === 'GET') {
        urlObj.searchParams.set(k, value);
      }
    }

    if (cfg.method.toUpperCase() === 'POST') {
      const bodyObj: Record<string, string> = {};
      for (const [k, tmpl] of Object.entries(params)) {
        bodyObj[k] = renderTemplate(String(tmpl), vars);
      }
      body = JSON.stringify(bodyObj);
      if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeout_ms || 15000);

    let res: Response;
    try {
      res = await fetch(urlObj.toString(), {
        method: cfg.method.toUpperCase(),
        headers,
        body,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    const responseTimeMs = Date.now() - started;
    const text = await res.text();

    let parsed: unknown;
    try { parsed = JSON.parse(text); } catch { parsed = text; }

    if (!res.ok) {
      return {
        status: res.status,
        data: applyResponseMap(parsed, cfg.response_map_json),
        responseTimeMs,
        error: `Upstream ${res.status}`,
      };
    }

    return {
      status: res.status,
      data: applyResponseMap(parsed, cfg.response_map_json),
      responseTimeMs,
    };
  } catch (e: any) {
    return {
      status: 0,
      data: null,
      responseTimeMs: Date.now() - started,
      error: e?.message || String(e),
    };
  }
}
