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
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

module.exports = app;
