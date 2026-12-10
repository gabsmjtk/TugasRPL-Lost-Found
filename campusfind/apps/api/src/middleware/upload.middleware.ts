import { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { isValidUploadedImageBuffer } from '../utils/imageSignature';

const storage = multer.memoryStorage();

export const upload = multer({
  storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE_MB || '5', 10) * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, and WebP are allowed.'));
    }
  },
});

/**
 * Validasi konten biner asli (magic bytes) setelah Multer memuat file ke memori.
 * Menolak file berbahaya (.exe, .html, script) yang sekadar diubah ekstensi/MIME-nya.
 */
export const validateUploadedImages = (req: Request, res: Response, next: NextFunction) => {
  const uploadedFiles: Express.Multer.File[] = [];

  if (req.file) {
    uploadedFiles.push(req.file);
  }
  if (Array.isArray(req.files)) {
    uploadedFiles.push(...req.files);
  } else if (req.files && typeof req.files === 'object') {
    for (const group of Object.values(req.files)) {
      if (Array.isArray(group)) {
        uploadedFiles.push(...group);
      }
    }
  }

  for (const file of uploadedFiles) {
    const check = isValidUploadedImageBuffer(file.buffer, file.mimetype);
    if (!check.valid) {
      return res.status(400).json({
        Message:
          check.message ||
          'Konten file gambar tidak valid. Unggah gambar JPEG, PNG, atau WebP yang valid.',
      });
    }
  }

  return next();
};
