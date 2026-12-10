import { Router } from 'express';
import { createComment, deleteComment, listMyComments, listPostComments } from '../controllers/commentController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { allowRoles } from '../middleware/roleMiddleware.js';
import { validateIdParam } from '../middleware/validateIdParam.js';

const router = Router();
router.get('/mine', authenticate, listMyComments);
router.get('/posts/:id/comments', validateIdParam('id'), authenticate, listPostComments);
router.post('/posts/:id/comments', validateIdParam('id'), authenticate, allowRoles('student', 'staff'), createComment);
router.delete('/:id', validateIdParam('id'), authenticate, allowRoles('admin'), deleteComment);
export default router;
