export type SupportedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

/**
 * Memeriksa header biner (magic bytes) untuk memastikan konten file benar-benar
 * gambar JPEG, PNG, atau WebP — bukan file berbahaya (.exe, .html, script) yang
 * sekadar diubah ekstensi atau header Content-Type-nya.
 */
export function detectImageMimeFromBuffer(buffer: Buffer): SupportedImageMime | null {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: "RIFF" (0..3) + 4-byte size + "WEBP" (8..11)
  const isRiff =
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46;
  const isWebp =
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50;

  if (isRiff && isWebp) {
    return 'image/webp';
  }

  return null;
}

export function isValidUploadedImageBuffer(
  buffer: Buffer | undefined,
  declaredMime?: string
): { valid: boolean; detectedMime: SupportedImageMime | null; message?: string } {
  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) {
    return {
      valid: false,
      detectedMime: null,
      message: 'File gambar kosong atau tidak dapat dibaca.',
    };
  }

  const detectedMime = detectImageMimeFromBuffer(buffer);
  if (!detectedMime) {
    return {
      valid: false,
      detectedMime: null,
      message:
        'Konten file tidak valid. Hanya gambar asli berformat JPEG, PNG, atau WebP yang diperbolehkan.',
    };
  }

  const normalizedDeclared = declaredMime?.trim().toLowerCase();
  if (normalizedDeclared && normalizedDeclared !== detectedMime) {
    // Allow image/jpg alias for JPEG
    const isJpgAlias = normalizedDeclared === 'image/jpg' && detectedMime === 'image/jpeg';
    if (!isJpgAlias) {
      return {
        valid: false,
        detectedMime,
        message:
          'Format konten file tidak cocok dengan tipe file yang dikirim. Unggah file JPEG, PNG, atau WebP yang valid.',
      };
    }
  }

  return { valid: true, detectedMime };
}
