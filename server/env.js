import 'dotenv/config';

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export const env = {
  DATABASE_URL: required('DATABASE_URL'),
  JWT_SECRET: required('JWT_SECRET'),
  JWT_ISSUER: process.env.JWT_ISSUER || 'viola-clinics',
  CRON_SECRET: process.env.CRON_SECRET || '',
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT || 3000),
  ALLOWED_ORIGINS: (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};

export const isProduction = env.NODE_ENV === 'production';
export const CLINIC_TIME_ZONE = 'Africa/Cairo';
export const SESSION_COOKIE = 'viola_session';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
export const BOOKING_LEAD_MINUTES = 60;
