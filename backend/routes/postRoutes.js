import { Router } from 'express';
import { createPost, deletePost, getPost, listPosts, updatePost } from '../controllers/postController.js';
import { authenticate, optionalAuthenticate } from '../middleware/authMiddleware.js';
import { allowRoles } from '../middleware/roleMiddleware.js';
import { uploadImage } from '../middleware/uploadMiddleware.js';
import { validateIdParam } from '../middleware/validateIdParam.js';

const router = Router();
router.get('/', optionalAuthenticate, listPosts);
router.get('/:id', validateIdParam('id'), optionalAuthenticate, getPost);
router.post('/', authenticate, allowRoles('admin'), uploadImage.single('image'), createPost);
router.put('/:id', validateIdParam('id'), authenticate, allowRoles('admin'), uploadImage.single('image'), updatePost);
router.delete('/:id', validateIdParam('id'), authenticate, allowRoles('admin'), deletePost);
export default router;
