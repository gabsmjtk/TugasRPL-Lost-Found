import type { IncomingMessage, ServerResponse } from 'http';

export const proxyBodyParserConfig = {
  api: {
    bodyParser: false,
  },
};

export const PREVIEW_BACKEND_BY_BRANCH: Readonly<Record<string, string>> = Object.freeze({
  'p10-bugfix': 'https://campusfind-api-git-p10-bugfix-ariel-f746.vercel.app',
  'design/campusfind-visual-refresh':
    'https://campusfind-api-git-design-campusfind-visual-refresh-ariel-f746.vercel.app',
  'integration/campus-hardening-2026-12-10':
    'https://campusfind-api-git-integration-campus-hardeni-f62d8b-ariel-f746.vercel.app',
  'integration/campus-wayfinding-radar':
    'https://campusfind-api-git-integration-campus-wayfind-cc7111-ariel-f746.vercel.app',
  'fix/preview-proxy-routing':
    'https://campusfind-api-git-fix-preview-proxy-routing-ariel-f746.vercel.app',
});

export const PREVIEW_BACKEND_ORIGIN = PREVIEW_BACKEND_BY_BRANCH['p10-bugfix'];
export const ALLOWED_PREVIEW_BRANCHES = Object.keys(PREVIEW_BACKEND_BY_BRANCH);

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

export function resolvePreviewBackendOrigin(env: NodeJS.ProcessEnv = process.env): string | null {
  if (env.VERCEL_ENV !== 'preview') {
    return null;
  }
  const branch = env.VERCEL_GIT_COMMIT_REF?.trim();
  if (!branch || !Object.prototype.hasOwnProperty.call(PREVIEW_BACKEND_BY_BRANCH, branch)) {
    return null;
  }
  return PREVIEW_BACKEND_BY_BRANCH[branch];
}

export function isAllowedPreviewEnvironment(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(resolvePreviewBackendOrigin(env));
}

function getProxyPathFromRequest(req: ProxyRequest): string | undefined {
  const fromQuery = req.query?.proxyPath;
  if (Array.isArray(fromQuery)) {
    const joined = fromQuery.filter(Boolean).join('/');
    if (joined) return joined;
  } else if (typeof fromQuery === 'string' && fromQuery.length > 0) {
    return fromQuery;
  }

  if (req.url) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      const urlParam = parsed.searchParams.get('proxyPath');
      if (urlParam) return urlParam;
    } catch {
      // Abaikan jika URL tidak dapat diparse
    }
  }

  return undefined;
}

/**
 * Mengekstrak dan memvalidasi sub-path proxy dengan prioritas req.query.proxyPath,
 * menolak path traversal, arbitrary URL/host, serta path di luar allowlist.
 * Mengembalikan path upstream (mis. /api/auth/login atau /uploads/foto.jpg) atau null jika tidak valid.
 */
export function resolveUpstreamPath(
  rawUrl?: string,
  proxyPath?: string | string[]
): string | null {
  let rawSubPath = '';

  if (Array.isArray(proxyPath)) {
    rawSubPath = proxyPath.join('/');
  } else if (typeof proxyPath === 'string' && proxyPath.length > 0) {
    rawSubPath = proxyPath;
  } else if (rawUrl) {
    const [pathname] = rawUrl.split('?');
    if (pathname.startsWith('/api/proxy/')) {
      rawSubPath = pathname.slice('/api/proxy/'.length);
    } else {
      return null;
    }
  } else {
    return null;
  }

  // Tolak URL absolut, protocol-relative, backslash, null byte, atau path traversal (termasuk encoded)
  if (!rawSubPath) return null;
  if (
    rawSubPath.includes('://') ||
    rawSubPath.startsWith('//') ||
    rawSubPath.includes('\\') ||
    rawSubPath.includes('\0')
  ) {
    return null;
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(rawSubPath);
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

  const withLeadingSlash = rawSubPath.startsWith('/') ? rawSubPath : `/${rawSubPath}`;
  const normalized = withLeadingSlash.replace(/\/{2,}/g, '/');

  if (normalized === '/' || normalized.includes('..')) {
    return null;
  }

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

/**
 * Membangun query string untuk backend dengan menghapus parameter internal proxyPath
 * sambil mempertahankan semua query string asli lainnya (Search, Page, Limit, dll.).
 */
export function buildForwardedQueryString(
  rawUrl?: string,
  query?: Record<string, string | string[] | undefined>
): string {
  const params = new URLSearchParams();

  if (rawUrl && rawUrl.includes('?')) {
    const qString = rawUrl.slice(rawUrl.indexOf('?') + 1);
    const parsed = new URLSearchParams(qString);
    parsed.forEach((value, key) => {
      if (key !== 'proxyPath') {
        params.append(key, value);
      }
    });
  } else if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (key === 'proxyPath' || value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          params.append(key, item);
        }
      } else {
        params.append(key, value);
      }
    }
  }

  const serialized = params.toString();
  return serialized ? `?${serialized}` : '';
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

  const backendOrigin = resolvePreviewBackendOrigin(env);
  if (!backendOrigin) {
    sendJson(res, 403, {
      Message: 'API proxy hanya aktif pada environment Preview untuk branch yang diizinkan.',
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

  const proxyPath = getProxyPathFromRequest(req);
  const upstreamPath = resolveUpstreamPath(req.url, proxyPath);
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

  const queryString = buildForwardedQueryString(req.url, req.query);
  const targetUrl = `${backendOrigin}${upstreamPath}${queryString}`;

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
