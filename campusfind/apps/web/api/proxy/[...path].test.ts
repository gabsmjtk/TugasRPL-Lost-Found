import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Readable } from 'stream';
import type { ServerResponse } from 'http';
import {
  handleProxyRequest,
  PREVIEW_BACKEND_ORIGIN,
  resolveUpstreamPath,
  type ProxyRequest,
} from './[...path]';

const VALID_PREVIEW_HOST = 'tugas-rpl-lost-found-git-p10-bugfix-ariel-f746.vercel.app';
const TEST_SECRET = 'super-secret-bypass-token-value-12345';

const validPreviewEnv: NodeJS.ProcessEnv = {
  VERCEL_ENV: 'preview',
  VERCEL_GIT_COMMIT_REF: 'p10-bugfix',
  CAMPUSFIND_BACKEND_PREVIEW_BYPASS_SECRET: TEST_SECRET,
};

function createMockReq(options: {
  method?: string;
  url?: string;
  headers?: Record<string, string>;
  body?: Buffer | string;
}): ProxyRequest {
  const chunks = options.body
    ? [Buffer.isBuffer(options.body) ? options.body : Buffer.from(options.body, 'utf8')]
    : [];
  const stream = Readable.from(chunks) as unknown as ProxyRequest;
  stream.method = options.method ?? 'GET';
  stream.url = options.url ?? '/api/proxy/health';
  stream.headers = {
    host: VALID_PREVIEW_HOST,
    ...(options.headers ?? {}),
  };
  return stream;
}

function createMockRes() {
  const headers: Record<string, string | number | string[]> = {};
  let bodyBuffer = Buffer.alloc(0);

  const res = {
    statusCode: 200,
    setHeader(name: string, value: string | number | string[]) {
      headers[name.toLowerCase()] = value;
    },
    getHeader(name: string) {
      return headers[name.toLowerCase()];
    },
    end(chunk?: Buffer | string) {
      if (chunk) {
        bodyBuffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'utf8');
      }
    },
  } as unknown as ServerResponse;

  return {
    res,
    headers,
    getBodyBuffer: () => bodyBuffer,
    getJson: () => JSON.parse(bodyBuffer.toString('utf8')),
  };
}

describe('Preview API Proxy (/api/proxy/[...path])', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('forwards GET request with query string and Authorization header to Preview backend', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ Data: [], Total: 0 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );

    const req = createMockReq({
      method: 'GET',
      url: '/api/proxy/reports?Search=iphone&Page=1',
      headers: {
        authorization: 'Bearer jwt-token-abc',
        accept: 'application/json',
        connection: 'keep-alive',
      },
    });
    const mockRes = createMockRes();

    await handleProxyRequest(req, mockRes.res, {
      fetchImpl: fetchMock,
      env: validPreviewEnv,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [targetUrl, init] = fetchMock.mock.calls[0];
    expect(targetUrl).toBe(`${PREVIEW_BACKEND_ORIGIN}/api/reports?Search=iphone&Page=1`);
    expect(init.method).toBe('GET');
    expect(init.headers['authorization']).toBe('Bearer jwt-token-abc');
    expect(init.headers['x-vercel-protection-bypass']).toBe(TEST_SECRET);
    expect(init.headers['connection']).toBeUndefined();

    expect(mockRes.res.statusCode).toBe(200);
    expect(mockRes.headers['content-type']).toBe('application/json');
    expect(mockRes.getJson()).toEqual({ Data: [], Total: 0 });
  });

  it('forwards POST /auth/login with JSON body and preserves response status', async () => {
    const loginPayload = JSON.stringify({ Email: 'mhs@campus.ac.id', Password: 'Password123!' });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ Token: 'signed-jwt', User: { Id: 'u1' } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );

    const req = createMockReq({
      method: 'POST',
      url: '/api/proxy/auth/login',
      headers: { 'content-type': 'application/json' },
      body: loginPayload,
    });
    const mockRes = createMockRes();

    await handleProxyRequest(req, mockRes.res, {
      fetchImpl: fetchMock,
      env: validPreviewEnv,
    });

    const [targetUrl, init] = fetchMock.mock.calls[0];
    expect(targetUrl).toBe(`${PREVIEW_BACKEND_ORIGIN}/api/auth/login`);
    expect(init.method).toBe('POST');
    expect(Buffer.from(init.body).toString('utf8')).toBe(loginPayload);
    expect(mockRes.res.statusCode).toBe(200);
    expect(mockRes.getJson()).toEqual({ Token: 'signed-jwt', User: { Id: 'u1' } });
  });

  it('preserves multipart/form-data boundary and binary upload body intact', async () => {
    const boundary = '----WebKitFormBoundary7MA4YWxkTrZu0gW';
    const rawMultipart = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="Title"\r\n\r\nLaptop\r\n`),
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="Images"; filename="a.png"\r\nContent-Type: image/png\r\n\r\n`),
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ Id: 'rep-new' }), {
        status: 201,
        headers: { 'content-type': 'application/json' },
      })
    );

    const req = createMockReq({
      method: 'POST',
      url: '/api/proxy/reports',
      headers: {
        'content-type': `multipart/form-data; boundary=${boundary}`,
        authorization: 'Bearer jwt-token-abc',
      },
      body: rawMultipart,
    });
    const mockRes = createMockRes();

    await handleProxyRequest(req, mockRes.res, {
      fetchImpl: fetchMock,
      env: validPreviewEnv,
    });

    const [targetUrl, init] = fetchMock.mock.calls[0];
    expect(targetUrl).toBe(`${PREVIEW_BACKEND_ORIGIN}/api/reports`);
    expect(init.headers['content-type']).toBe(`multipart/form-data; boundary=${boundary}`);
    expect(Buffer.from(init.body).equals(rawMultipart)).toBe(true);
    expect(mockRes.res.statusCode).toBe(201);
  });

  it('forwards /uploads/* image files without /api prefix and preserves binary bytes & content-type', async () => {
    const fakeJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(fakeJpeg, {
        status: 200,
        headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=3600' },
      })
    );

    const req = createMockReq({
      method: 'GET',
      url: '/api/proxy/uploads/foto-barang.jpg',
    });
    const mockRes = createMockRes();

    await handleProxyRequest(req, mockRes.res, {
      fetchImpl: fetchMock,
      env: validPreviewEnv,
    });

    const [targetUrl] = fetchMock.mock.calls[0];
    expect(targetUrl).toBe(`${PREVIEW_BACKEND_ORIGIN}/uploads/foto-barang.jpg`);
    expect(mockRes.res.statusCode).toBe(200);
    expect(mockRes.headers['content-type']).toBe('image/jpeg');
    expect(mockRes.getBodyBuffer().equals(fakeJpeg)).toBe(true);
  });

  it('rejects disallowed paths, arbitrary URLs, and path traversal with HTTP 404', async () => {
    const fetchMock = vi.fn();
    const invalidUrls = [
      '/api/proxy/internal/metrics',
      '/api/proxy/unknown',
      '/api/proxy/https://evil.com/steal',
      '/api/proxy//evil.com/steal',
      '/api/proxy/reports/../../etc/passwd',
      '/api/proxy/uploads/%2e%2e/secret',
    ];

    for (const url of invalidUrls) {
      const req = createMockReq({ method: 'GET', url });
      const mockRes = createMockRes();
      await handleProxyRequest(req, mockRes.res, {
        fetchImpl: fetchMock,
        env: validPreviewEnv,
      });
      expect(mockRes.res.statusCode).toBe(404);
    }

    expect(fetchMock).not.toHaveBeenCalled();
    expect(resolveUpstreamPath('/api/proxy/reports/..\\secret')).toBeNull();
  });

  it('never leaks bypass secret in response headers, response body, or console logs', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const fetchMock = vi.fn().mockRejectedValue(new Error(`Upstream error with ${TEST_SECRET}`));
    const req = createMockReq({ method: 'GET', url: '/api/proxy/health' });
    const mockRes = createMockRes();

    await handleProxyRequest(req, mockRes.res, {
      fetchImpl: fetchMock,
      env: validPreviewEnv,
    });

    expect(mockRes.res.statusCode).toBe(502);
    expect(mockRes.getBodyBuffer().toString('utf8')).not.toContain(TEST_SECRET);
    expect(JSON.stringify(mockRes.headers)).not.toContain(TEST_SECRET);

    const allLogs = [...logSpy.mock.calls, ...errSpy.mock.calls, ...warnSpy.mock.calls]
      .flat()
      .map(String)
      .join(' ');
    expect(allLogs).not.toContain(TEST_SECRET);
  });

  it('rejects non-Preview or non-p10-bugfix environments and untrusted hosts with HTTP 403', async () => {
    const fetchMock = vi.fn();

    const prodRes = createMockRes();
    await handleProxyRequest(
      createMockReq({ url: '/api/proxy/health' }),
      prodRes.res,
      {
        fetchImpl: fetchMock,
        env: { ...validPreviewEnv, VERCEL_ENV: 'production' },
      }
    );
    expect(prodRes.res.statusCode).toBe(403);

    const otherBranchRes = createMockRes();
    await handleProxyRequest(
      createMockReq({ url: '/api/proxy/health' }),
      otherBranchRes.res,
      {
        fetchImpl: fetchMock,
        env: { ...validPreviewEnv, VERCEL_GIT_COMMIT_REF: 'P9-Deployment' },
      }
    );
    expect(otherBranchRes.res.statusCode).toBe(403);

    const badHostRes = createMockRes();
    await handleProxyRequest(
      createMockReq({
        url: '/api/proxy/health',
        headers: { host: 'tugas-rpl-lost-found.vercel.app' },
      }),
      badHostRes.res,
      {
        fetchImpl: fetchMock,
        env: validPreviewEnv,
      }
    );
    expect(badHostRes.res.statusCode).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns HTTP 503 when bypass secret is missing and never falls back to Production backend', async () => {
    const fetchMock = vi.fn();
    const req = createMockReq({ method: 'GET', url: '/api/proxy/health' });
    const mockRes = createMockRes();

    await handleProxyRequest(req, mockRes.res, {
      fetchImpl: fetchMock,
      env: {
        VERCEL_ENV: 'preview',
        VERCEL_GIT_COMMIT_REF: 'p10-bugfix',
      },
    });

    expect(mockRes.res.statusCode).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockRes.getBodyBuffer().toString('utf8')).not.toContain('campusfind-api-one.vercel.app');
  });
});
