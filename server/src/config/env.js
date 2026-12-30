const dotenv = require('dotenv');
dotenv.config();

const ENV = {
  APP_NAME: process.env.APP_NAME || 'Zyra',
  PORT: Number(process.env.PORT) || 5000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  DATABASE_URL: process.env.DATABASE_URL || '',
  CLIENT_HOST: process.env.CLIENT_HOST || 'http://localhost:5173',
  APP_HOST: process.env.APP_HOST || 'http://localhost:5173',
  JWT_SECRET: process.env.JWT_SECRET || 'dev-secret-change-me',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  WORKING_DAYS_PER_MONTH: Number(process.env.WORKING_DAYS_PER_MONTH) || 26,
};

module.exports = ENV;
