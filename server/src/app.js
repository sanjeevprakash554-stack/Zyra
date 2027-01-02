const express = require('express');
const cors = require('cors');
const ENV = require('./config/env');

const authRoutes = require('./modules/auth/auth.routes');
const userRoutes = require('./modules/user/user.routes');
const hrRoutes = require('./modules/hr/hr.routes');
const adminRoutes = require('./modules/admin/admin.routes');
const sharedRoutes = require('./modules/shared/shared.routes');
const questionnaireRoutes = require('./modules/questionnaire/questionnaire.routes');

const app = express();

// Lightweight baseline security headers (zero extra dependencies)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '0');
  next();
});

app.use(cors({ origin: ENV.CLIENT_HOST, credentials: true }));
app.use(express.json({ limit: '6mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: `${ENV.APP_NAME.toLowerCase()}-hrms` });
});

app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/hr', hrRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/shared', sharedRoutes);
app.use('/api/questionnaire', questionnaireRoutes);

app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) {
    console.error(err.message || 'Internal server error');
  }
  const message =
    status >= 500 && ENV.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error';
  res.status(status).json({ error: message });
});

module.exports = app;
