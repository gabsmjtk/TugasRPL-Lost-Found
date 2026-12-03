import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth.middleware';
import { 
  dashboard, listReports, getReportDetail, verifyReport, changeReportStatus, deleteReport,
  listClaims, getClaimDetail, decideClaim, recordHandover, 
  listCategories, createCategory, updateCategory, activateCategory,
  listUsers, activateUser 
} from '../controllers/admin.controller';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/dashboard', dashboard);

router.get('/reports', listReports);
router.get('/reports/:id', getReportDetail);
router.patch('/reports/:id/verify', verifyReport);
router.patch('/reports/:id/status', changeReportStatus);
router.delete('/reports/:id', deleteReport);

router.get('/claims', listClaims);
router.get('/claims/:id', getClaimDetail);
router.patch('/claims/:id/decision', decideClaim);

router.post('/handovers', recordHandover);

router.get('/categories', listCategories);
router.post('/categories', createCategory);
router.put('/categories/:id', updateCategory);
router.patch('/categories/:id/active', activateCategory);

router.get('/users', listUsers);
router.patch('/users/:id/active', activateUser);

export default router;
