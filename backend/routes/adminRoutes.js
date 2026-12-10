import { Router } from 'express';
import { createAnnouncement, dashboard, listAnnouncements, listComments, users } from '../controllers/adminController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { allowRoles } from '../middleware/roleMiddleware.js';

const router = Router();
router.use(authenticate);
router.get('/announcements', listAnnouncements);
router.use(allowRoles('admin'));
router.get('/dashboard', dashboard);
router.get('/users', users);
router.get('/comments', listComments);
router.post('/announcements', createAnnouncement);
export default router;
