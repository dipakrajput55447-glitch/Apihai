export type Env = {
  DATABASE_URL: string;
  JWT_SECRET: string;
  ADMIN_USERNAME: string;
  ADMIN_PASSWORD_HASH: string;
  ADMIN_SALT: string;
  ENCRYPTION_KEY: string;
  ENVIRONMENT: string;
};

export type ApiConfig = {
  id: number;
  name: string;
  category: string;
  endpoint: string;
  api_key_enc: string;
  method: string;
  request_params_json: string;
  headers_json: string;
  auth_type: string;
  auth_header: string;
  response_map_json: string | null;
  credit_cost_regular: number;
  credit_cost_premium: number;
  timeout_ms: number;
  enabled: boolean;
};
