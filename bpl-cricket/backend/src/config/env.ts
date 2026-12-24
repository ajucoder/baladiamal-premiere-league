import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config();

export const env = {
  PORT: Number(process.env.PORT || 5000),
  NODE_ENV: process.env.NODE_ENV || 'development',
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',
  CORS_ORIGINS: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:4173,http://127.0.0.1:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  DB_MODE: (process.env.DB_MODE || (process.env.DATABASE_URL?.startsWith('postgres') ? 'postgres' : 'sqlite')) as 'sqlite' | 'postgres',
  DATABASE_URL: process.env.DATABASE_URL || '',
  SQLITE_PATH: process.env.SQLITE_PATH || path.resolve(process.cwd(), 'data/bpl.sqlite'),
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET || 'bpl_dev_access_secret_2027_change_in_prod',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'bpl_dev_refresh_secret_2027_change_in_prod',
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '2h',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  EXTERNAL_CRICKET_PROVIDER: process.env.EXTERNAL_CRICKET_PROVIDER || 'none',
  EXTERNAL_CRICKET_API_KEY: process.env.EXTERNAL_CRICKET_API_KEY || '',
  EXTERNAL_CRICKET_BASE_URL: process.env.EXTERNAL_CRICKET_BASE_URL || '',
};
