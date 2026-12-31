const dotenv = require('dotenv');
dotenv.config();

const WEAK_SECRETS = new Set([
  'dev-secret-change-me',
  'secret',
  'jwt-secret',
  'jwt_secret',
  'changeme',
  'change-me',
  'password',
  '123456',
  'example',
  'test',
  'your-secret-here',
]);

function validateJwtSecret(secret, nodeEnv) {
  const value = String(secret || '').trim();
  const isProd = String(nodeEnv || '').toLowerCase() === 'production';

  if (isProd) {
    if (!value) {
      throw new Error('FATAL: JWT_SECRET environment variable must be set in production.');
    }
    if (value.length < 32) {
      throw new Error('FATAL: JWT_SECRET must be at least 32 characters long in production.');
    }
    if (WEAK_SECRETS.has(value.toLowerCase())) {
      throw new Error('FATAL: JWT_SECRET uses an insecure default or placeholder value.');
    }
    return value;
  }

  return value || 'dev-secret-change-me';
}

const NODE_ENV = process.env.NODE_ENV || 'development';
const JWT_SECRET = validateJwtSecret(process.env.JWT_SECRET, NODE_ENV);

const ENV = {
  APP_NAME: process.env.APP_NAME || 'Zyra',
  PORT: Number(process.env.PORT) || 5000,
  NODE_ENV,
  DATABASE_URL: process.env.DATABASE_URL || '',
  CLIENT_HOST: process.env.CLIENT_HOST || 'http://localhost:5173',
  APP_HOST: process.env.APP_HOST || 'http://localhost:5173',
  JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  WORKING_DAYS_PER_MONTH: Number(process.env.WORKING_DAYS_PER_MONTH) || 26,

  // Password reset & rate-limit settings
  RESET_TOKEN_TTL_MINUTES: Number(process.env.RESET_TOKEN_TTL_MINUTES) || 60,
  RESET_RATE_LIMIT_MAX: Number(process.env.RESET_RATE_LIMIT_MAX) || 5,
  RESET_RATE_LIMIT_WINDOW_MS: Number(process.env.RESET_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,

  // Optional Nodemailer SMTP settings (never hardcode credentials)
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: Number(process.env.SMTP_PORT) || 587,
  SMTP_SECURE: String(process.env.SMTP_SECURE || '').toLowerCase() === 'true',
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  SMTP_FROM: process.env.SMTP_FROM || '',
};

ENV.validateJwtSecret = validateJwtSecret;

module.exports = ENV;
