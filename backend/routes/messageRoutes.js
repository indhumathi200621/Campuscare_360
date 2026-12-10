import { Router } from 'express';
import { createMessage, listMessages, markMessageRead } from '../controllers/messageController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { allowRoles } from '../middleware/roleMiddleware.js';
import { validateIdParam } from '../middleware/validateIdParam.js';

const router = Router();
router.get('/', authenticate, listMessages);
router.post('/', authenticate, allowRoles('student', 'staff', 'admin'), createMessage);
router.put('/:id/read', validateIdParam('id'), authenticate, markMessageRead);
export default router;
