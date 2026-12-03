import { Request, Response, NextFunction } from 'express';

export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  console.error(err);
  
  if (err.name === 'ZodError') {
    return res.status(400).json({
      Message: 'Validation failed',
      Errors: err.errors
    });
  }

  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ Message: 'Ukuran file melebihi batas maksimal 5 MB.' });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ Message: 'Maksimal 3 foto per laporan.' });
    }
    return res.status(400).json({ Message: err.message });
  }

  if (err.message === 'Invalid file type. Only JPEG, PNG, and WebP are allowed.') {
    return res.status(400).json({ Message: err.message });
  }

  if (err.statusCode) {
    return res.status(err.statusCode).json({ Message: err.message });
  }

  res.status(500).json({ Message: 'Internal server error' });
};
