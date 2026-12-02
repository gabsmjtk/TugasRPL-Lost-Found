import type { SupabaseClient } from '@supabase/supabase-js';
import {
  REPORT_IMAGES_BUCKET,
  SIGNED_URL_TTL_SECONDS,
  StorageService,
  isSupabaseStorageObjectKey,
} from '../src/services/storage.service';

function createMockSupabaseClient() {
  const upload = jest.fn();
  const createSignedUrl = jest.fn();
  const remove = jest.fn();
  const from = jest.fn().mockReturnValue({
    upload,
    createSignedUrl,
    remove,
  });

  const client = {
    storage: { from },
  } as unknown as SupabaseClient;

  return { client, from, upload, createSignedUrl, remove };
}

describe('StorageService (Supabase Storage)', () => {
  it('uploads image to campusfind-report-images with unique reports/<uuid>.<ext> object key', async () => {
    const mock = createMockSupabaseClient();
    mock.upload.mockResolvedValue({ data: { path: 'reports/mock.jpg' }, error: null });

    const service = new StorageService({
      client: mock.client,
      env: {
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
      },
    });

    const buffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
    const record = await service.uploadReportImage({
      originalname: 'iphone.jpg',
      mimetype: 'image/jpeg',
      buffer,
    });

    expect(mock.from).toHaveBeenCalledWith(REPORT_IMAGES_BUCKET);
    expect(record.FileName).toMatch(/^[0-9a-f-]{36}\.jpg$/);
    expect(record.FilePath).toBe(`reports/${record.FileName}`);
    expect(record.FilePath).not.toContain('/tmp/');
    expect(record.MimeType).toBe('image/jpeg');
    expect(mock.upload).toHaveBeenCalledWith(
      record.FilePath,
      buffer,
      expect.objectContaining({
        contentType: 'image/jpeg',
        upsert: false,
      })
    );
  });

  it('handles Supabase upload failure and cleans up previously uploaded files in batch', async () => {
    const mock = createMockSupabaseClient();
    mock.upload
      .mockResolvedValueOnce({ data: { path: 'reports/first.png' }, error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'Bucket quota exceeded' } });
    mock.remove.mockResolvedValue({ data: [], error: null });

    const service = new StorageService({
      client: mock.client,
      env: {
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
      },
    });

    await expect(
      service.uploadReportImages([
        { originalname: 'first.png', mimetype: 'image/png', buffer: Buffer.from([1, 2, 3]) },
        { originalname: 'second.png', mimetype: 'image/png', buffer: Buffer.from([4, 5, 6]) },
      ])
    ).rejects.toThrow('Gagal mengunggah gambar laporan ke penyimpanan.');

    expect(mock.remove).toHaveBeenCalledTimes(1);
    const removedKeys = mock.remove.mock.calls[0][0] as string[];
    expect(removedKeys).toHaveLength(1);
    expect(removedKeys[0]).toMatch(/^reports\/.+\.png$/);
  });

  it('fails explicitly on Vercel when Supabase Storage env vars are missing (never writes to /tmp/uploads)', async () => {
    const service = new StorageService({
      env: { VERCEL: '1' },
    });

    await expect(
      service.uploadReportImage({
        originalname: 'foto.jpg',
        mimetype: 'image/jpeg',
        buffer: Buffer.from([0xff, 0xd8]),
      })
    ).rejects.toThrow('Konfigurasi Supabase Storage');
  });

  it('generates signed URL for private bucket object key and preserves legacy fallback safely', async () => {
    const mock = createMockSupabaseClient();
    const signedUrl =
      'https://example.supabase.co/storage/v1/object/sign/campusfind-report-images/reports/abc.jpg?token=signed';
    mock.createSignedUrl.mockResolvedValue({ data: { signedUrl }, error: null });

    const service = new StorageService({
      client: mock.client,
      env: {
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
      },
    });

    const resolved = await service.getImageUrl({
      FileName: 'abc.jpg',
      FilePath: 'reports/abc.jpg',
    });
    expect(mock.from).toHaveBeenCalledWith(REPORT_IMAGES_BUCKET);
    expect(mock.createSignedUrl).toHaveBeenCalledWith('reports/abc.jpg', SIGNED_URL_TTL_SECONDS);
    expect(resolved).toBe(signedUrl);

    // Legacy /tmp/uploads/... record must not call Supabase createSignedUrl
    const legacy = await service.getImageUrl({
      FileName: 'old.jpg',
      FilePath: '/tmp/uploads/old.jpg',
    });
    expect(legacy).toBe('/uploads/old.jpg');
    expect(isSupabaseStorageObjectKey('/tmp/uploads/old.jpg')).toBe(false);
    expect(isSupabaseStorageObjectKey('reports/abc.jpg')).toBe(true);
  });

  it('deletes only Supabase Storage object keys when report is deleted', async () => {
    const mock = createMockSupabaseClient();
    mock.remove.mockResolvedValue({ data: [], error: null });

    const service = new StorageService({
      client: mock.client,
      env: {
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
      },
    });

    await service.deleteReportImages([
      { FileName: 'a.jpg', FilePath: 'reports/a.jpg' },
      { FileName: 'legacy.jpg', FilePath: '/tmp/uploads/legacy.jpg' },
    ]);

    expect(mock.from).toHaveBeenCalledWith(REPORT_IMAGES_BUCKET);
    expect(mock.remove).toHaveBeenCalledWith(['reports/a.jpg']);
  });
});
