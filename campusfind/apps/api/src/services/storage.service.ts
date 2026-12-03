import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const REPORT_IMAGES_BUCKET = 'campusfind-report-images';
export const SIGNED_URL_TTL_SECONDS = 3600;

export interface UploadableImageFile {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
}

export interface StoredImageRecord {
  FileName: string;
  FilePath: string;
  MimeType: string;
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export function isSupabaseStorageConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.SUPABASE_URL?.trim() && env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}

export function isSupabaseStorageObjectKey(filePath?: string | null): boolean {
  if (!filePath) return false;
  if (
    filePath.startsWith('/tmp/') ||
    filePath.startsWith('http://') ||
    filePath.startsWith('https://') ||
    filePath.includes('..') ||
    filePath.includes('\\')
  ) {
    return false;
  }
  return filePath.startsWith('reports/');
}

function resolveExtension(originalname: string, mimetype: string): string {
  const ext = path.extname(originalname).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg' || ext === '.png' || ext === '.webp') {
    return ext;
  }
  return MIME_TO_EXT[mimetype] || '.jpg';
}

export class StorageService {
  private cachedClient: SupabaseClient | null = null;
  private readonly injectedClient?: SupabaseClient;
  private readonly env: NodeJS.ProcessEnv;

  constructor(options?: { client?: SupabaseClient; env?: NodeJS.ProcessEnv }) {
    this.injectedClient = options?.client;
    this.env = options?.env ?? process.env;
  }

  private getClient(): SupabaseClient | null {
    if (this.injectedClient) return this.injectedClient;
    if (!isSupabaseStorageConfigured(this.env)) return null;
    if (!this.cachedClient) {
      this.cachedClient = createClient(
        this.env.SUPABASE_URL!.trim(),
        this.env.SUPABASE_SERVICE_ROLE_KEY!.trim(),
        {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
          },
        }
      );
    }
    return this.cachedClient;
  }

  async uploadReportImage(file: UploadableImageFile): Promise<StoredImageRecord> {
    if (!file.buffer || file.buffer.length === 0) {
      throw new Error('File gambar kosong atau tidak valid.');
    }

    const ext = resolveExtension(file.originalname, file.mimetype);
    const fileName = `${crypto.randomUUID()}${ext}`;
    const objectKey = `reports/${fileName}`;

    const client = this.getClient();
    if (client) {
      const { error } = await client.storage
        .from(REPORT_IMAGES_BUCKET)
        .upload(objectKey, file.buffer, {
          contentType: file.mimetype,
          upsert: false,
        });

      if (error) {
        throw new Error('Gagal mengunggah gambar laporan ke penyimpanan.');
      }

      return {
        FileName: fileName,
        FilePath: objectKey,
        MimeType: file.mimetype,
      };
    }

    if (this.env.VERCEL) {
      throw new Error(
        'Konfigurasi Supabase Storage (SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY) belum tersedia.'
      );
    }

    // Fallback penyimpanan lokal khusus untuk development non-Vercel
    const uploadDir = path.join(process.cwd(), this.env.UPLOAD_DIR || 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    const localPath = path.join(uploadDir, fileName);
    await fs.promises.writeFile(localPath, file.buffer);

    return {
      FileName: fileName,
      FilePath: `uploads/${fileName}`,
      MimeType: file.mimetype,
    };
  }

  async uploadReportImages(files: UploadableImageFile[]): Promise<StoredImageRecord[]> {
    const uploaded: StoredImageRecord[] = [];
    try {
      for (const file of files) {
        const record = await this.uploadReportImage(file);
        uploaded.push(record);
      }
      return uploaded;
    } catch (err) {
      if (uploaded.length > 0) {
        await this.deleteReportImages(uploaded);
      }
      throw err;
    }
  }

  async getImageUrl(image: { FileName: string; FilePath?: string | null }): Promise<string> {
    if (
      image.FilePath &&
      (image.FilePath.startsWith('http://') || image.FilePath.startsWith('https://'))
    ) {
      return image.FilePath;
    }

    const client = this.getClient();
    if (client && isSupabaseStorageObjectKey(image.FilePath)) {
      const { data, error } = await client.storage
        .from(REPORT_IMAGES_BUCKET)
        .createSignedUrl(image.FilePath!, SIGNED_URL_TTL_SECONDS);

      if (!error && data?.signedUrl) {
        return data.signedUrl;
      }
    }

    return `/uploads/${image.FileName}`;
  }

  async deleteReportImages(
    images: Array<{ FileName?: string | null; FilePath?: string | null }>
  ): Promise<void> {
    if (!images || images.length === 0) return;

    const client = this.getClient();
    const supabaseKeys = images
      .map((img) => img.FilePath)
      .filter((p): p is string => isSupabaseStorageObjectKey(p));

    if (client && supabaseKeys.length > 0) {
      try {
        const { error } = await client.storage.from(REPORT_IMAGES_BUCKET).remove(supabaseKeys);
        if (error) {
          console.error('[StorageService] Failed to remove Supabase Storage objects:', {
            keys: supabaseKeys,
            error,
          });
        }
      } catch (err) {
        // Jangan gagalkan operasi laporan yang sudah committed di DB, namun catat untuk penanganan ulang
        console.error('[StorageService] Exception while removing Supabase Storage objects:', {
          keys: supabaseKeys,
          error: err,
        });
      }
    }

    if (!this.env.VERCEL) {
      const uploadDir = path.join(process.cwd(), this.env.UPLOAD_DIR || 'uploads');
      for (const img of images) {
        if (img.FilePath && img.FilePath.startsWith('uploads/') && img.FileName) {
          const localFile = path.join(uploadDir, path.basename(img.FileName));
          try {
            await fs.promises.unlink(localFile);
          } catch {
            // Abaikan jika file lokal sudah tidak ada
          }
        }
      }
    }
  }
}

export const storageService = new StorageService();
