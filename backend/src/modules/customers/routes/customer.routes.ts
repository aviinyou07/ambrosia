import { Router } from 'express';
import * as customerController from '../controllers/customer.controller.js';
import { authenticateToken, requireAdmin } from '../../../middleware/auth.js';

const router = Router();

router.use(authenticateToken);

// Authenticated shopper address book routes
router.get('/me/addresses', customerController.listMyAddresses);
router.post('/me/addresses', customerController.addMyAddress);
router.put('/me/addresses/:addressId', customerController.editMyAddress);
router.delete('/me/addresses/:addressId', customerController.removeMyAddress);

// Admin CRM routes
router.get('/', requireAdmin, customerController.listCustomers);
router.get('/:id', requireAdmin, customerController.getCustomerDetails);
router.patch('/:id/role', requireAdmin, customerController.updateRole);
router.patch('/:id/status', requireAdmin, customerController.updateBlockStatus);

export default router;
