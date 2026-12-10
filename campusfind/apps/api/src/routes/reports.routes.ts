import { Router } from 'express';
import { getPublicReports, getReportById, getPublicStats } from '../controllers/reports.controller';
import { authenticate, optionalAuthenticate } from '../middleware/auth.middleware';
import { upload, validateUploadedImages } from '../middleware/upload.middleware';
import {
  createReportRateLimiter,
  submitClaimRateLimiter,
  submitFindingRateLimiter,
} from '../middleware/rateLimit.middleware';
import { createReport, updateReport, deleteReport, markFound, submitClaim } from '../controllers/me.controller';
import { submitFinding } from '../controllers/finding.controller';
import { getPublicActivities } from '../controllers/activity.controller';

const router = Router();

router.get('/stats', getPublicStats);
router.get('/activities', getPublicActivities);
router.get('/', getPublicReports);
router.get('/:id', optionalAuthenticate, getReportById);

router.post(
  '/',
  authenticate,
  createReportRateLimiter,
  upload.array('images', 3),
  validateUploadedImages,
  createReport
);
router.put(
  '/:id',
  authenticate,
  upload.array('images', 3),
  validateUploadedImages,
  updateReport
);
router.delete('/:id', authenticate, deleteReport);
router.post('/:id/mark-found', authenticate, markFound);
router.post('/:id/claims', authenticate, submitClaimRateLimiter, submitClaim);
router.post(
  '/:id/findings',
  authenticate,
  submitFindingRateLimiter,
  upload.single('image'),
  validateUploadedImages,
  submitFinding
);

export default router;
