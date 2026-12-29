import { Router } from 'express';
import * as cmsController from '../controllers/cms.controller.js';
import { authenticateToken, requireAdmin } from '../../../middleware/auth.js';

const router = Router();

// Public storefront endpoints
router.get('/storefront', cmsController.getPublicStorefront);
router.get('/faqs', cmsController.getPublicFaqs);
router.get('/blogs', cmsController.getPublicBlogs);
router.get('/blogs/:slug', cmsController.getPublicBlogBySlug);

// Admin CMS endpoints
router.get('/admin/sections', authenticateToken, requireAdmin, cmsController.listAdminSections);
router.put('/admin/sections/:key', authenticateToken, requireAdmin, cmsController.upsertAdminSection);

router.get('/admin/faqs', authenticateToken, requireAdmin, cmsController.listAdminFaqs);
router.post('/admin/faqs', authenticateToken, requireAdmin, cmsController.createAdminFaq);
router.put('/admin/faqs/:id', authenticateToken, requireAdmin, cmsController.updateAdminFaq);
router.delete('/admin/faqs/:id', authenticateToken, requireAdmin, cmsController.deleteAdminFaq);

router.get('/admin/blogs', authenticateToken, requireAdmin, cmsController.listAdminBlogs);
router.post('/admin/blogs', authenticateToken, requireAdmin, cmsController.createAdminBlog);
router.put('/admin/blogs/:id', authenticateToken, requireAdmin, cmsController.updateAdminBlog);
router.delete('/admin/blogs/:id', authenticateToken, requireAdmin, cmsController.deleteAdminBlog);

export default router;
