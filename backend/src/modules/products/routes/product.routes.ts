import { Router } from 'express';
import * as productController from '../controllers/product.controller.js';
import { authenticateToken, optionalAuthenticateToken, requireAdmin } from '../../../middleware/auth.js';

const router = Router();

router.get('/', optionalAuthenticateToken, productController.listProducts);
router.get('/id/:id', authenticateToken, requireAdmin, productController.getProductById);
router.post('/bulk', authenticateToken, requireAdmin, productController.bulkAction);
router.get('/:slug', optionalAuthenticateToken, productController.getProduct);
router.post('/', authenticateToken, requireAdmin, productController.createProduct);
router.put('/:id', authenticateToken, requireAdmin, productController.updateProduct);
router.delete('/:id', authenticateToken, requireAdmin, productController.deleteProduct);

export default router;
