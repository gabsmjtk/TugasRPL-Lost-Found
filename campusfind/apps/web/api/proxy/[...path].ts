import type { IncomingMessage, ServerResponse } from 'http';

export const config = {
  api: {
    bodyParser: false,
  },
};

export const PREVIEW_BACKEND_ORIGIN = 'https://campusfind-api-git-p10-bugfix-ariel-f746.vercel.app';
export const ALLOWED_PREVIEW_BRANCH = 'p10-bugfix';

const ALLOWED_METHODS = new Set(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE']);

const ALLOWED_API_PREFIXES = ['/auth', '/reports', '/me', '/admin', '/categories', '/health'];
const ALLOWED_UPLOAD_PREFIX = '/uploads';

const FORWARDED_REQUEST_HEADERS = [
  'authorization',
  'content-type',
  'accept',
  'if-none-match',
  'range',
];

const FORWARDED_RESPONSE_HEADERS = [
  'content-type',
  'cache-control',
  'etag',
  'last-modified',
  'content-disposition',
  'accept-ranges',
  'content-range',
];

export interface ProxyRequest extends IncomingMessage {
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface ProxyDependencies {
  fetchImpl?: typeof fetch;
  env?: NodeJS.ProcessEnv;
}

export function isAllowedPreviewHost(hostHeader?: string | string[]): boolean {
  const rawHost = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  if (!rawHost) return false;
  const hostname = rawHost.split(':')[0].trim().toLowerCase();
  if (hostname === 'tugas-rpl-lost-found-git-p10-bugfix-ariel-f746.vercel.app') {
    return true;
  }
  return /^tugas-rpl-lost-found-[a-z0-9-]+-ariel-f746\.vercel\.app$/.test(hostname);
}

export function isAllowedPreviewEnvironment(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.VERCEL_ENV === 'preview' && env.VERCEL_GIT_COMMIT_REF === ALLOWED_PREVIEW_BRANCH;
}

/**
 * Mengekstrak dan memvalidasi sub-path proxy, menolak path traversal,
 * arbitrary URL/host, serta path di luar allowlist.
 * Mengembalikan path upstream (mis. /api/auth/login atau /uploads/foto.jpg) atau null jika tidak valid.
 */
export function resolveUpstreamPath(rawUrl?: string, queryPath?: string | string[]): string | null {
  let subPath = '';

  if (rawUrl) {
    const [pathname] = rawUrl.split('?');
    if (pathname.startsWith('/api/proxy/')) {
      subPath = pathname.slice('/api/proxy'.length);
    } else if (pathname === '/api/proxy') {
      subPath = '';
    } else {
      return null;
    }
  } else if (queryPath) {
    const segments = Array.isArray(queryPath) ? queryPath : [queryPath];
    subPath = `/${segments.join('/')}`;
  } else {
    return null;
  }

  // Tolak URL absolut, protocol-relative, backslash, null byte, atau path traversal (termasuk encoded)
  if (!subPath || subPath === '/') return null;
  if (
    subPath.includes('://') ||
    subPath.startsWith('//') ||
    subPath.includes('\\') ||
    subPath.includes('\0')
  ) {
    return null;
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(subPath);
  } catch {
    return null;
  }

  if (
    decoded.includes('..') ||
    decoded.includes('\\') ||
    decoded.includes('\0') ||
    decoded.includes('://') ||
    decoded.startsWith('//')
  ) {
    return null;
  }

  const normalized = subPath.replace(/\/{2,}/g, '/');

  if (normalized === ALLOWED_UPLOAD_PREFIX || normalized.startsWith(`${ALLOWED_UPLOAD_PREFIX}/`)) {
    return normalized;
  }

  const isAllowedApi = ALLOWED_API_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );

  if (!isAllowedApi) {
    return null;
  }

  return `/api${normalized}`;
}

function extractQueryString(rawUrl?: string): string {
  if (!rawUrl) return '';
  const qIndex = rawUrl.indexOf('?');
  if (qIndex === -1) return '';
  return rawUrl.slice(qIndex);
}

async function readRawBody(req: ProxyRequest): Promise<Buffer | undefined> {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD') {
    return undefined;
  }

  if (Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return Buffer.from(req.body, 'utf8');
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  if (chunks.length === 0) {
    return undefined;
  }
  return Buffer.concat(chunks);
}

function sendJson(res: ServerResponse, statusCode: number, payload: Record<string, string>) {
  const body = JSON.stringify(payload);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Length', Buffer.byteLength(body));
  res.end(body);
}

export async function handleProxyRequest(
  req: ProxyRequest,
  res: ServerResponse,
  deps: ProxyDependencies = {}
): Promise<void> {
  const env = deps.env ?? process.env;
  const fetchImpl = deps.fetchImpl ?? fetch;

  if (!isAllowedPreviewEnvironment(env)) {
    sendJson(res, 403, {
      Message: 'API proxy hanya aktif pada environment Preview branch p10-bugfix.',
    });
    return;
  }

  const requestHost = req.headers['x-forwarded-host'] || req.headers.host;
  if (!isAllowedPreviewHost(requestHost)) {
    sendJson(res, 403, {
      Message: 'Host tidak diizinkan menggunakan Preview API proxy.',
    });
    return;
  }

  const method = (req.method || 'GET').toUpperCase();
  if (!ALLOWED_METHODS.has(method)) {
    sendJson(res, 405, { Message: 'Metode HTTP tidak diizinkan.' });
    return;
  }

  const upstreamPath = resolveUpstreamPath(req.url, req.query?.path);
  if (!upstreamPath) {
    sendJson(res, 404, { Message: 'Endpoint proxy tidak ditemukan.' });
    return;
  }

  const bypassSecret = env.CAMPUSFIND_BACKEND_PREVIEW_BYPASS_SECRET?.trim();
  if (!bypassSecret) {
    sendJson(res, 503, {
      Message: 'Konfigurasi server proxy Preview belum lengkap. Hubungi pengelola deployment.',
    });
    return;
  }

  const queryString = extractQueryString(req.url);
  const targetUrl = `${PREVIEW_BACKEND_ORIGIN}${upstreamPath}${queryString}`;

  const upstreamHeaders: Record<string, string> = {
    'x-vercel-protection-bypass': bypassSecret,
  };

  for (const headerName of FORWARDED_REQUEST_HEADERS) {
    const value = req.headers[headerName];
    if (typeof value === 'string' && value.length > 0) {
      upstreamHeaders[headerName] = value;
    } else if (Array.isArray(value) && value.length > 0) {
      upstreamHeaders[headerName] = value.join(', ');
    }
  }

  let bodyBuffer: Buffer | undefined;
  try {
    bodyBuffer = await readRawBody(req);
  } catch {
    sendJson(res, 400, { Message: 'Gagal membaca body request.' });
    return;
  }

  try {
    const upstreamResponse = await fetchImpl(targetUrl, {
      method,
      headers: upstreamHeaders,
      body: bodyBuffer ? new Uint8Array(bodyBuffer) : undefined,
      redirect: 'manual',
    });

    const responseArrayBuffer = await upstreamResponse.arrayBuffer();
    const responseBuffer = Buffer.from(responseArrayBuffer);

    res.statusCode = upstreamResponse.status;
    for (const headerName of FORWARDED_RESPONSE_HEADERS) {
      const val = upstreamResponse.headers.get(headerName);
      if (val) {
        res.setHeader(headerName, val);
      }
    }
    res.setHeader('Content-Length', responseBuffer.byteLength);

    if (method === 'HEAD') {
      res.end();
      return;
    }

    res.end(responseBuffer);
  } catch {
    sendJson(res, 502, {
      Message: 'Gagal menghubungi backend Preview CampusFind.',
    });
  }
}

export default async function handler(req: ProxyRequest, res: ServerResponse): Promise<void> {
  return handleProxyRequest(req, res);
}
