import { Request, Response, NextFunction } from 'express';

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  keyPrefix: string;
  message: string;
  keyByUser?: boolean;
  enforceInTest?: boolean;
}

interface BucketEntry {
  timestamps: number[];
}

const stores = new Map<string, Map<string, BucketEntry>>();

export function resetRateLimitStores(): void {
  for (const store of stores.values()) {
    store.clear();
  }
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return forwarded[0].split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function createRateLimiter(options: RateLimitOptions) {
  const store = new Map<string, BucketEntry>();
  stores.set(options.keyPrefix, store);

  return (req: Request, res: Response, next: NextFunction) => {
    const isTestEnv = process.env.NODE_ENV === 'test' || Boolean(process.env.JEST_WORKER_ID);
    const forceInTest =
      options.enforceInTest || req.headers['x-enable-rate-limit-test'] === '1';

    if (isTestEnv && !forceInTest) {
      return next();
    }

    const now = Date.now();
    const windowStart = now - options.windowMs;
    const identity =
      options.keyByUser && req.user?.Id ? `user:${req.user.Id}` : `ip:${getClientIp(req)}`;
    const bucketKey = `${options.keyPrefix}:${identity}`;

    const existing = store.get(bucketKey);
    const activeTimestamps = existing
      ? existing.timestamps.filter((ts) => ts > windowStart)
      : [];

    if (activeTimestamps.length >= options.max) {
      const oldest = activeTimestamps[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      res.setHeader('X-RateLimit-Limit', String(options.max));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        Message: options.message,
        RetryAfterSeconds: retryAfterSeconds,
      });
    }

    activeTimestamps.push(now);
    store.set(bucketKey, { timestamps: activeTimestamps });

    // Periodic pruning agar memori tetap bersih di proses long-running
    if (store.size > 2000) {
      for (const [k, entry] of store.entries()) {
        const fresh = entry.timestamps.filter((ts) => ts > windowStart);
        if (fresh.length === 0) store.delete(k);
        else entry.timestamps = fresh;
      }
    }

    res.setHeader('X-RateLimit-Limit', String(options.max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.max - activeTimestamps.length)));
    return next();
  };
}

export const loginRateLimiter = createRateLimiter({
  keyPrefix: 'auth-login',
  windowMs: 15 * 60 * 1000, // 15 menit
  max: 10,
  keyByUser: false,
  message: 'Terlalu banyak percobaan masuk. Silakan coba lagi dalam beberapa menit.',
});

export const createReportRateLimiter = createRateLimiter({
  keyPrefix: 'create-report',
  windowMs: 10 * 60 * 1000, // 10 menit
  max: 5,
  keyByUser: true,
  message:
    'Anda terlalu sering mengirim laporan dalam waktu singkat. Mohon tunggu beberapa menit sebelum mengirim laporan baru.',
});

export const submitClaimRateLimiter = createRateLimiter({
  keyPrefix: 'submit-claim',
  windowMs: 10 * 60 * 1000, // 10 menit
  max: 10,
  keyByUser: true,
  message:
    'Terlalu banyak pengajuan klaim dalam waktu singkat. Mohon tunggu beberapa menit sebelum mencoba lagi.',
});

export const submitFindingRateLimiter = createRateLimiter({
  keyPrefix: 'submit-finding',
  windowMs: 10 * 60 * 1000, // 10 menit
  max: 10,
  keyByUser: true,
  message:
    'Terlalu banyak pengiriman informasi penemuan dalam waktu singkat. Mohon tunggu beberapa menit sebelum mencoba lagi.',
});
