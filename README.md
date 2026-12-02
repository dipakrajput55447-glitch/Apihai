# rajput-osint-api

Cloudflare Workers backend for Rajput OSINT.
Stack: Hono + Neon Postgres + AES-GCM encrypted API keys.

Endpoints:
- GET  /api/public/health
- GET  /api/public/announcements
- POST /api/auth/register
- POST /api/auth/login
- POST /api/admin/login
- GET  /api/admin/apis            (list)
- POST /api/admin/apis            (create)
- GET  /api/admin/apis/:id
- PUT  /api/admin/apis/:id
- DELETE /api/admin/apis/:id
- POST /api/admin/apis/:id/toggle
- POST /api/admin/apis/:id/test
- GET  /api/admin/apis/:id/logs
- GET  /api/admin/users
- POST /api/admin/users/:id/credits
- POST /api/admin/users/:id/status
- POST /api/admin/users/:id/premium
- GET  /api/admin/redeem
- POST /api/admin/redeem
- DELETE /api/admin/redeem/:code
- GET  /api/admin/announcements
- POST /api/admin/announcements
- PUT  /api/admin/announcements/:id
- DELETE /api/admin/announcements/:id
- GET  /api/user/lookup/categories
- GET  /api/user/lookup/by-category/:cat
- POST /api/user/lookup/run/:id
- GET  /api/user/account/me
- POST /api/user/account/redeem
- GET  /api/user/account/history
