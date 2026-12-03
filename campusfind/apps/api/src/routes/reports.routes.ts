import { Router } from 'express';
import { getPublicReports, getReportById, getPublicStats } from '../controllers/reports.controller';
import { authenticate, optionalAuthenticate } from '../middleware/auth.middleware';
import { upload } from '../middleware/upload.middleware';
import { createReport, updateReport, deleteReport, markFound, submitClaim } from '../controllers/me.controller';
import { submitFinding } from '../controllers/finding.controller';
import { getPublicActivities } from '../controllers/activity.controller';

const router = Router();

router.get('/stats', getPublicStats);
router.get('/activities', getPublicActivities);
router.get('/', getPublicReports);
router.get('/:id', optionalAuthenticate, getReportById);

router.post('/', authenticate, upload.array('images', 3), createReport);
router.put('/:id', authenticate, upload.array('images', 3), updateReport);
router.delete('/:id', authenticate, deleteReport);
router.post('/:id/mark-found', authenticate, markFound);
router.post('/:id/claims', authenticate, submitClaim);
router.post('/:id/findings', authenticate, upload.single('image'), submitFinding);

export default router;
