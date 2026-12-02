import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { adminAuth, userAuth } from './middleware/auth';
import { adminAuthRoutes } from './routes/admin/auth';
import { adminApiRoutes } from './routes/admin/apis';
import { adminUserRoutes } from './routes/admin/users';
import { adminRedeemRoutes } from './routes/admin/redeem';
import { adminAnnouncementRoutes } from './routes/admin/announcements';
import { userAuthRoutes } from './routes/user/auth';
import { userLookupRoutes } from './routes/user/lookup';
import { userAccountRoutes } from './routes/user/account';
import { publicRoutes } from './routes/public';
import type { Env } from './types';

const app = new Hono<{ Bindings: Env }>();

app.use('*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
}));

app.route('/api/public', publicRoutes);
app.route('/api/auth', userAuthRoutes);

// admin login is public (login endpoint itself)
app.route('/api/admin', adminAuthRoutes);

// all other admin routes protected
app.use('/api/admin/apis/*', adminAuth);
app.use('/api/admin/users/*', adminAuth);
app.use('/api/admin/redeem/*', adminAuth);
app.use('/api/admin/announcements/*', adminAuth);

app.route('/api/admin/apis', adminApiRoutes);
app.route('/api/admin/users', adminUserRoutes);
app.route('/api/admin/redeem', adminRedeemRoutes);
app.route('/api/admin/announcements', adminAnnouncementRoutes);

// all user routes protected
app.use('/api/user/*', userAuth);
app.route('/api/user/lookup', userLookupRoutes);
app.route('/api/user/account', userAccountRoutes);

app.get('/', (c) => c.json({ name: 'rajput-osint-api', status: 'ok' }));

export default app;
