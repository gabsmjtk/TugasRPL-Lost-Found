import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { errorHandler } from './middleware/error.middleware';

import authRoutes from './routes/auth.routes';
import reportsRoutes from './routes/reports.routes';
import meRoutes from './routes/me.routes';
import adminRoutes from './routes/admin.routes';
import categoriesRoutes from './routes/categories.routes';

const app = express();

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

export const TRUSTED_VERCEL_ORIGINS = [
  'https://tugas-rpl-lost-found.vercel.app',
  'https://tugas-rpl-lost-found-git-p10-bugfix-ariel-f746.vercel.app',
];

export const parseExplicitOrigins = (...values: Array<string | undefined>): string[] => {
  const result: string[] = [];
  for (const raw of values) {
    if (!raw) continue;
    for (const part of raw.split(',')) {
      const trimmed = part.trim();
      if (!trimmed || trimmed.includes('*')) continue;
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          result.push(parsed.origin);
        }
      } catch {
        // Abaikan nilai environment yang bukan URL origin valid
      }
    }
  }
  return result;
};

export const buildAllowedOrigins = (env: NodeJS.ProcessEnv = process.env): string[] =>
  Array.from(
    new Set([
      ...parseExplicitOrigins(env.CLIENT_URL, env.FRONTEND_URL),
      ...TRUSTED_VERCEL_ORIGINS,
      'http://localhost:5173',
      'http://localhost:3000',
    ])
  );

export const allowedOrigins = buildAllowedOrigins();

export const isOriginAllowed = (
  origin: string | undefined,
  origins: string[] = allowedOrigins
): boolean => {
  // Izinkan request tanpa origin (seperti curl, mobile app, postman, serverless invoke)
  if (!origin) return true;
  const cleanOrigin = origin.replace(/\/$/, '');
  return origins.includes(cleanOrigin);
};

app.use(cors({
  origin: (origin, callback) => {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origin tidak diizinkan oleh CORS'));
  },
  credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve folder upload lokal hanya untuk development non-Vercel (Production/Preview memakai Supabase Storage)
if (!process.env.VERCEL) {
  const uploadStaticDir = path.join(process.cwd(), process.env.UPLOAD_DIR || 'uploads');
  app.use('/uploads', express.static(uploadStaticDir));
}

app.get('/api/health', (_req, res) => res.json({ Status: 'ok', timestamp: new Date().toISOString() }));
app.get('/health', (_req, res) => res.json({ Status: 'ok', timestamp: new Date().toISOString() }));

app.use('/api/auth', authRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/me', meRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/categories', categoriesRoutes);

app.use(errorHandler);

export default app;
