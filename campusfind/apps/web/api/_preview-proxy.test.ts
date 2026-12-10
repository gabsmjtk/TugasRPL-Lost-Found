import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Readable } from 'stream';
import type { ServerResponse } from 'http';
import {
  handleProxyRequest,
  PREVIEW_BACKEND_BY_BRANCH,
  PREVIEW_BACKEND_ORIGIN,
  resolvePreviewBackendOrigin,
  resolveUpstreamPath,
  type ProxyRequest,
} from './_preview-proxy';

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
  query?: Record<string, string | string[] | undefined>;
  headers?: Record<string, string>;
  body?: Buffer | string;
}): ProxyRequest {
  const chunks = options.body
    ? [Buffer.isBuffer(options.body) ? options.body : Buffer.from(options.body, 'utf8')]
    : [];
  const stream = Readable.from(chunks) as unknown as ProxyRequest;
  stream.method = options.method ?? 'GET';
  stream.url = options.url ?? '/api/proxy-handler?proxyPath=health';
  stream.query = options.query;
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

describe('Preview Static Proxy Handler (/api/proxy-handler + _preview-proxy)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('1. GET /api/proxy/health (via rewrite proxyPath=health) succeeds', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ Status: 'ok' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );

    const req = createMockReq({
      method: 'GET',
      url: '/api/proxy-handler?proxyPath=health',
      query: { proxyPath: 'health' },
    });
    const mockRes = createMockRes();

    await handleProxyRequest(req, mockRes.res, { fetchImpl: fetchMock, env: validPreviewEnv });

    const [targetUrl] = fetchMock.mock.calls[0];
    expect(targetUrl).toBe(`${PREVIEW_BACKEND_ORIGIN}/api/health`);
    expect(mockRes.res.statusCode).toBe(200);
    expect(mockRes.getJson()).toEqual({ Status: 'ok' });
  });

  it('2 & 5. POST /api/proxy/auth/login forwards to /api/auth/login with JSON body intact', async () => {
    const loginPayload = JSON.stringify({ Email: 'mhs@campus.ac.id', Password: 'Password123!' });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ Token: 'signed-jwt', User: { Id: 'u1' } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );

    const req = createMockReq({
      method: 'POST',
      url: '/api/proxy-handler?proxyPath=auth/login',
      query: { proxyPath: 'auth/login' },
      headers: { 'content-type': 'application/json' },
      body: loginPayload,
    });
    const mockRes = createMockRes();

    await handleProxyRequest(req, mockRes.res, { fetchImpl: fetchMock, env: validPreviewEnv });

    const [targetUrl, init] = fetchMock.mock.calls[0];
    expect(targetUrl).toBe(`${PREVIEW_BACKEND_ORIGIN}/api/auth/login`);
    expect(init.method).toBe('POST');
    expect(Buffer.from(init.body).toString('utf8')).toBe(loginPayload);
    expect(mockRes.res.statusCode).toBe(200);
    expect(mockRes.getJson()).toEqual({ Token: 'signed-jwt', User: { Id: 'u1' } });
  });

  it('3, 6, 7 & 8. GET /api/proxy/reports preserves Search/Page/Limit & Authorization while stripping proxyPath', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ Data: [], Total: 0 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );

    const req = createMockReq({
      method: 'GET',
      url: '/api/proxy-handler?proxyPath=reports&Search=iphone&Page=2&Limit=9',
      query: { proxyPath: 'reports', Search: 'iphone', Page: '2', Limit: '9' },
      headers: {
        authorization: 'Bearer jwt-token-abc',
        accept: 'application/json',
        connection: 'keep-alive',
      },
    });
    const mockRes = createMockRes();

    await handleProxyRequest(req, mockRes.res, { fetchImpl: fetchMock, env: validPreviewEnv });

    const [targetUrl, init] = fetchMock.mock.calls[0];
    expect(targetUrl).toBe(`${PREVIEW_BACKEND_ORIGIN}/api/reports?Search=iphone&Page=2&Limit=9`);
    expect(targetUrl).not.toContain('proxyPath');
    expect(init.headers['authorization']).toBe('Bearer jwt-token-abc');
    expect(init.headers['x-vercel-protection-bypass']).toBe(TEST_SECRET);
    expect(init.headers['connection']).toBeUndefined();
    expect(mockRes.res.statusCode).toBe(200);
  });

  it('4. GET /api/proxy/reports/123 forwards multi-segment path to /api/reports/123', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ Id: '123', Title: 'Iphone 18 Pro Max Burgundy' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );

    const req = createMockReq({
      method: 'GET',
      url: '/api/proxy-handler?proxyPath=reports/123',
      query: { proxyPath: 'reports/123' },
    });
    const mockRes = createMockRes();

    await handleProxyRequest(req, mockRes.res, { fetchImpl: fetchMock, env: validPreviewEnv });

    const [targetUrl] = fetchMock.mock.calls[0];
    expect(targetUrl).toBe(`${PREVIEW_BACKEND_ORIGIN}/api/reports/123`);
    expect(mockRes.res.statusCode).toBe(200);
    expect(mockRes.getJson()).toEqual({ Id: '123', Title: 'Iphone 18 Pro Max Burgundy' });
  });

  it('9. Preserves multipart/form-data boundary and binary upload body intact', async () => {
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
      url: '/api/proxy-handler?proxyPath=reports',
      query: { proxyPath: 'reports' },
      headers: {
        'content-type': `multipart/form-data; boundary=${boundary}`,
        authorization: 'Bearer jwt-token-abc',
      },
      body: rawMultipart,
    });
    const mockRes = createMockRes();

    await handleProxyRequest(req, mockRes.res, { fetchImpl: fetchMock, env: validPreviewEnv });

    const [targetUrl, init] = fetchMock.mock.calls[0];
    expect(targetUrl).toBe(`${PREVIEW_BACKEND_ORIGIN}/api/reports`);
    expect(init.headers['content-type']).toBe(`multipart/form-data; boundary=${boundary}`);
    expect(Buffer.from(init.body).equals(rawMultipart)).toBe(true);
    expect(mockRes.res.statusCode).toBe(201);
  });

  it('10. Forwards /uploads/* binary image files without /api prefix', async () => {
    const fakeJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(fakeJpeg, {
        status: 200,
        headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=3600' },
      })
    );

    const req = createMockReq({
      method: 'GET',
      url: '/api/proxy-handler?proxyPath=uploads/foto-barang.jpg',
      query: { proxyPath: 'uploads/foto-barang.jpg' },
    });
    const mockRes = createMockRes();

    await handleProxyRequest(req, mockRes.res, { fetchImpl: fetchMock, env: validPreviewEnv });

    const [targetUrl] = fetchMock.mock.calls[0];
    expect(targetUrl).toBe(`${PREVIEW_BACKEND_ORIGIN}/uploads/foto-barang.jpg`);
    expect(mockRes.res.statusCode).toBe(200);
    expect(mockRes.headers['content-type']).toBe('image/jpeg');
    expect(mockRes.getBodyBuffer().equals(fakeJpeg)).toBe(true);
  });

  it('11 & 12. Rejects path traversal, arbitrary hostnames/URLs, and disallowed paths with 404', async () => {
    const fetchMock = vi.fn();
    const invalidProxyPaths = [
      'internal/metrics',
      'unknown',
      'https://evil.com/steal',
      '//evil.com/steal',
      'reports/../../etc/passwd',
      'uploads/%2e%2e/secret',
      'reports\\..\\secret',
    ];

    for (const proxyPath of invalidProxyPaths) {
      const req = createMockReq({
        method: 'GET',
        url: `/api/proxy-handler?proxyPath=${encodeURIComponent(proxyPath)}`,
        query: { proxyPath },
      });
      const mockRes = createMockRes();
      await handleProxyRequest(req, mockRes.res, { fetchImpl: fetchMock, env: validPreviewEnv });
      expect(mockRes.res.statusCode).toBe(404);
    }

    expect(fetchMock).not.toHaveBeenCalled();
    expect(resolveUpstreamPath(undefined, 'https://evil.com/auth/login')).toBeNull();
  });

  it('13 & 14. Never leaks bypass secret in response headers, response body, or logs', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const fetchMock = vi.fn().mockRejectedValue(new Error(`Upstream error with ${TEST_SECRET}`));
    const req = createMockReq({
      method: 'GET',
      url: '/api/proxy-handler?proxyPath=health',
      query: { proxyPath: 'health' },
    });
    const mockRes = createMockRes();

    await handleProxyRequest(req, mockRes.res, { fetchImpl: fetchMock, env: validPreviewEnv });

    expect(mockRes.res.statusCode).toBe(502);
    expect(mockRes.getBodyBuffer().toString('utf8')).not.toContain(TEST_SECRET);
    expect(JSON.stringify(mockRes.headers)).not.toContain(TEST_SECRET);

    const allLogs = [...logSpy.mock.calls, ...errSpy.mock.calls, ...warnSpy.mock.calls]
      .flat()
      .map(String)
      .join(' ');
    expect(allLogs).not.toContain(TEST_SECRET);
  });

  it('15. Rejects Production, non-p10-bugfix branches, untrusted hosts (403) and missing secret (503) without fallback', async () => {
    const fetchMock = vi.fn();

    const prodRes = createMockRes();
    await handleProxyRequest(
      createMockReq({ query: { proxyPath: 'health' } }),
      prodRes.res,
      { fetchImpl: fetchMock, env: { ...validPreviewEnv, VERCEL_ENV: 'production' } }
    );
    expect(prodRes.res.statusCode).toBe(403);

    const otherBranchRes = createMockRes();
    await handleProxyRequest(
      createMockReq({ query: { proxyPath: 'health' } }),
      otherBranchRes.res,
      { fetchImpl: fetchMock, env: { ...validPreviewEnv, VERCEL_GIT_COMMIT_REF: 'P9-Deployment' } }
    );
    expect(otherBranchRes.res.statusCode).toBe(403);

    const badHostRes = createMockRes();
    await handleProxyRequest(
      createMockReq({
        query: { proxyPath: 'health' },
        headers: { host: 'tugas-rpl-lost-found.vercel.app' },
      }),
      badHostRes.res,
      { fetchImpl: fetchMock, env: validPreviewEnv }
    );
    expect(badHostRes.res.statusCode).toBe(403);

    const missingSecretRes = createMockRes();
    await handleProxyRequest(
      createMockReq({ query: { proxyPath: 'health' } }),
      missingSecretRes.res,
      {
        fetchImpl: fetchMock,
        env: { VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'p10-bugfix' },
      }
    );
    expect(missingSecretRes.res.statusCode).toBe(503);
    expect(missingSecretRes.getBodyBuffer().toString('utf8')).not.toContain(
      'campusfind-api-one.vercel.app'
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('16. Routes design/campusfind-visual-refresh Preview to its dedicated backend for /reports/stats and /reports?PageSize=6', async () => {
    const redesignOrigin = PREVIEW_BACKEND_BY_BRANCH['design/campusfind-visual-refresh'];
    const redesignEnv: NodeJS.ProcessEnv = {
      VERCEL_ENV: 'preview',
      VERCEL_GIT_COMMIT_REF: 'design/campusfind-visual-refresh',
      CAMPUSFIND_BACKEND_PREVIEW_BYPASS_SECRET: TEST_SECRET,
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ OpenLostReports: 4, OpenFoundReports: 2, CompletedHandovers: 1 }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ Data: [{ Id: 'r1', Title: 'Laptop' }], Total: 1 }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      );

    const statsReq = createMockReq({
      method: 'GET',
      url: '/api/proxy-handler?proxyPath=reports/stats',
      query: { proxyPath: 'reports/stats' },
      headers: {
        host: 'tugas-rpl-lost-found-git-design-campusfind-visual-refresh-ariel-f746.vercel.app',
      },
    });
    const statsRes = createMockRes();
    await handleProxyRequest(statsReq, statsRes.res, { fetchImpl: fetchMock, env: redesignEnv });

    expect(fetchMock.mock.calls[0][0]).toBe(`${redesignOrigin}/api/reports/stats`);
    expect(statsRes.res.statusCode).toBe(200);
    expect(statsRes.getJson()).toEqual({
      OpenLostReports: 4,
      OpenFoundReports: 2,
      CompletedHandovers: 1,
    });

    const listReq = createMockReq({
      method: 'GET',
      url: '/api/proxy-handler?proxyPath=reports&PageSize=6',
      query: { proxyPath: 'reports', PageSize: '6' },
      headers: {
        host: 'tugas-rpl-lost-found-hnuoocqak-ariel-f746.vercel.app',
        authorization: 'Bearer student-jwt',
      },
    });
    const listRes = createMockRes();
    await handleProxyRequest(listReq, listRes.res, { fetchImpl: fetchMock, env: redesignEnv });

    expect(fetchMock.mock.calls[1][0]).toBe(`${redesignOrigin}/api/reports?PageSize=6`);
    expect(fetchMock.mock.calls[1][1].headers['authorization']).toBe('Bearer student-jwt');
    expect(listRes.res.statusCode).toBe(200);
    expect(listRes.getJson().Total).toBe(1);

    // Unknown branches & prototype keys must always be rejected
    expect(
      resolvePreviewBackendOrigin({
        VERCEL_ENV: 'preview',
        VERCEL_GIT_COMMIT_REF: 'feature/unknown-branch',
      })
    ).toBeNull();
    expect(
      resolvePreviewBackendOrigin({
        VERCEL_ENV: 'preview',
        VERCEL_GIT_COMMIT_REF: 'toString',
      })
    ).toBeNull();
  });

  it('17. Routes integration/campus-wayfinding-radar Preview to its dedicated backend for /reports/stats and /reports/activities', async () => {
    const wayfindingOrigin = PREVIEW_BACKEND_BY_BRANCH['integration/campus-wayfinding-radar'];
    expect(wayfindingOrigin).toBe(
      'https://campusfind-api-git-integration-campus-wayfind-cc7111-ariel-f746.vercel.app'
    );

    const wayfindingEnv: NodeJS.ProcessEnv = {
      VERCEL_ENV: 'preview',
      VERCEL_GIT_COMMIT_REF: 'integration/campus-wayfinding-radar',
      CAMPUSFIND_BACKEND_PREVIEW_BYPASS_SECRET: TEST_SECRET,
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ OpenLostReports: 3, OpenFoundReports: 2, CompletedHandovers: 1 }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            Data: [{ Id: 'act-1', Category: 'REPORT_VERIFIED', Title: 'Laporan diverifikasi' }],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      );

    const statsReq = createMockReq({
      method: 'GET',
      url: '/api/proxy-handler?proxyPath=reports/stats',
      query: { proxyPath: 'reports/stats' },
      headers: {
        host: 'tugas-rpl-lost-found-git-integration-campus-w-a2b13a-ariel-f746.vercel.app',
      },
    });
    const statsRes = createMockRes();
    await handleProxyRequest(statsReq, statsRes.res, {
      fetchImpl: fetchMock,
      env: wayfindingEnv,
    });

    expect(fetchMock.mock.calls[0][0]).toBe(`${wayfindingOrigin}/api/reports/stats`);
    expect(fetchMock.mock.calls[0][1].headers['x-vercel-protection-bypass']).toBe(TEST_SECRET);
    expect(statsRes.res.statusCode).toBe(200);
    expect(statsRes.getJson()).toEqual({
      OpenLostReports: 3,
      OpenFoundReports: 2,
      CompletedHandovers: 1,
    });

    const actReq = createMockReq({
      method: 'GET',
      url: '/api/proxy-handler?proxyPath=reports/activities&Limit=30',
      query: { proxyPath: 'reports/activities', Limit: '30' },
      headers: {
        host: 'tugas-rpl-lost-found-abc123def-ariel-f746.vercel.app',
      },
    });
    const actRes = createMockRes();
    await handleProxyRequest(actReq, actRes.res, {
      fetchImpl: fetchMock,
      env: wayfindingEnv,
    });

    expect(fetchMock.mock.calls[1][0]).toBe(`${wayfindingOrigin}/api/reports/activities?Limit=30`);
    expect(actRes.res.statusCode).toBe(200);
    expect(actRes.getJson().Data).toHaveLength(1);
  });

  it('18. Routes integration/campus-hardening-2026-12-10 Preview to its dedicated backend', async () => {
    const hardeningOrigin =
      PREVIEW_BACKEND_BY_BRANCH['integration/campus-hardening-2026-12-10'];
    expect(hardeningOrigin).toBe(
      'https://campusfind-api-git-integration-campus-hardeni-f62d8b-ariel-f746.vercel.app'
    );

    const hardeningEnv: NodeJS.ProcessEnv = {
      ...validPreviewEnv,
      VERCEL_GIT_COMMIT_REF: 'integration/campus-hardening-2026-12-10',
    };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ Status: 'ok' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
    const req = createMockReq({
      method: 'GET',
      url: '/api/proxy-handler?proxyPath=health',
      query: { proxyPath: 'health' },
      headers: {
        host: 'tugas-rpl-lost-found-l2cdqzkby-ariel-f746.vercel.app',
      },
    });
    const mockRes = createMockRes();

    await handleProxyRequest(req, mockRes.res, {
      fetchImpl: fetchMock,
      env: hardeningEnv,
    });

    expect(fetchMock.mock.calls[0][0]).toBe(`${hardeningOrigin}/api/health`);
    expect(mockRes.res.statusCode).toBe(200);
    expect(mockRes.getJson()).toEqual({ Status: 'ok' });
  });

});
