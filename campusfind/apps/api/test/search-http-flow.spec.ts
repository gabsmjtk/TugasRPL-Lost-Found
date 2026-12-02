import http from 'http';
import { Socket } from 'net';
import app from '../src/app';
import { prisma } from '../src/utils/prisma';
import { ReportStatus, ReportType } from '@campusfind/shared';

jest.mock('../src/utils/prisma', () => ({
  prisma: {
    report: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
  },
}));

const dispatchAppRequest = (
  method: string,
  url: string,
  headers: Record<string, string> = {}
): Promise<{ status: number; headers: http.OutgoingHttpHeaders; body: any }> => {
  return new Promise((resolve, reject) => {
    const socket = new Socket();
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = headers;

    const res = new http.ServerResponse(req);
    const chunks: Buffer[] = [];
    const originalWrite = res.write.bind(res);
    const originalEnd = res.end.bind(res);

    res.write = ((chunk: any, ...args: any[]) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      return originalWrite(chunk, ...args);
    }) as any;

    res.end = ((chunk?: any, ...args: any[]) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      const raw = Buffer.concat(chunks).toString('utf8');
      let parsed: any = raw;
      try {
        parsed = raw ? JSON.parse(raw) : null;
      } catch {
        // leave raw string if not JSON
      }
      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        body: parsed,
      });
      return originalEnd(chunk, ...args);
    }) as any;

    (app as any)(req, res, (err: any) => {
      if (err) reject(err);
    });
  });
};

describe('HTTP End-to-End Search & Preview CORS Flow', () => {
  const iphoneReport = {
    Id: 'rep-iphone-18',
    ReporterId: 'usr-1',
    Type: ReportType.LOST,
    Status: ReportStatus.OPEN,
    Title: 'Iphone 18 Pro Max Burgundy',
    Brand: 'Apple',
    Color: 'Burgundy',
    Description: 'Tertinggal di ruang seminar lantai 2',
    Location: 'Gedung Kuliah Umum',
    EventAt: new Date('2026-11-20T09:00:00.000Z'),
    CreatedAt: new Date('2026-11-20T09:30:00.000Z'),
    UpdatedAt: new Date('2026-11-20T09:30:00.000Z'),
    CategoryId: 'cat-elektronik',
    Category: { Id: 'cat-elektronik', Name: 'Elektronik' },
    Images: [],
    Reporter: { Id: 'usr-1', Name: 'Mahasiswa' },
  };

  const matchCondition = (value: string, filter: { contains: string; mode?: string }) => {
    if (filter.mode === 'insensitive') {
      return value.toLowerCase().includes(filter.contains.toLowerCase());
    }
    return value.includes(filter.contains);
  };

  beforeEach(() => {
    jest.clearAllMocks();
    const dataset = [iphoneReport];
    (prisma.report.findMany as jest.Mock).mockImplementation(async ({ where }: any) => {
      return dataset.filter((item) => {
        if (where.OR) {
          return where.OR.some((cond: any) => {
            if (cond.Title) return matchCondition(item.Title, cond.Title);
            if (cond.Description) return matchCondition(item.Description, cond.Description);
            if (cond.Location) return matchCondition(item.Location, cond.Location);
            return false;
          });
        }
        return true;
      });
    });
    (prisma.report.count as jest.Mock).mockImplementation(async ({ where }: any) => {
      const matched = await (prisma.report.findMany as jest.Mock)({ where });
      return matched.length;
    });
  });

  it.each(['iphone', 'IPHONE', 'Iphone'])(
    'GET /api/reports?Search=%s dengan Origin Preview mengizinkan CORS dan mengembalikan "Iphone 18 Pro Max Burgundy"',
    async (keyword) => {
      const previewOrigin = 'https://tugas-rpl-lost-found-git-p10-bugfix-ariel-f746.vercel.app';
      const response = await dispatchAppRequest(
        'GET',
        `/api/reports?Search=${encodeURIComponent(keyword)}`,
        { origin: previewOrigin }
      );

      expect(response.status).toBe(200);
      expect(response.headers['access-control-allow-origin']).toBe(previewOrigin);
      expect(response.body.Total).toBe(1);
      expect(response.body.Data).toHaveLength(1);
      expect(response.body.Data[0].Id).toBe('rep-iphone-18');
      expect(response.body.Data[0].Title).toBe('Iphone 18 Pro Max Burgundy');
    }
  );
});
