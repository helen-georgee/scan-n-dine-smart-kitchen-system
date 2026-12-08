// src/routes/table.routes.js
import express from 'express';
import {
  getAllTables,
  getTableById,
  getTableByQR,
  getTableQRImage,
  createTable,
  updateTable,
  deleteTable,
  regenerateQR,
  updateTableStatus,
  bulkCreateTables,
  clearTable,
  transferTableItems
} from '../controllers/table.controller.js';
import { protect, restrictTo } from '../middleware/auth.js';

const router = express.Router();

// ============================================
// PUBLIC ROUTES (Customer facing)
// ============================================

/**
 * GET /api/tables/qr/:qrCode
 * Get table information by scanning QR code
 * No authentication required
 */
router.get('/qr/:qrCode', getTableByQR);

/**
 * GET /api/tables/qr/:qrCode/image
 * Render PNG QR code for a table's fixed URL
 */
router.get('/qr/:qrCode/image', getTableQRImage);

// ============================================
// PROTECTED ROUTES (Staff: Cashier + Admin)
// ============================================

router.use(protect);

/**
 * GET /api/tables or /api/admin/tables
 * Get all tables for the restaurant
 */
router.get('/', restrictTo('admin', 'super_admin', 'cashier'), getAllTables);

/**
 * POST /api/tables or /api/admin/tables
 * Add an extra table (Cashier during busy service or Admin)
 */
router.post('/', restrictTo('admin', 'super_admin', 'cashier'), createTable);

/**
 * POST /api/tables/bulk or /api/admin/tables/bulk
 * Create multiple tables at once
 */
router.post('/bulk', restrictTo('admin', 'super_admin', 'cashier'), bulkCreateTables);

/**
 * POST /api/tables/:id/clear
 * Clear table (paid_cash, paid_external, comped, walkout, junk_scan, wrong_table, quick_reset, changed_mind, test_order)
 */
router.post('/:id/clear', restrictTo('admin', 'super_admin', 'cashier'), clearTable);

/**
 * POST /api/tables/:id/transfer
 * Transfer items from this table to another table
 */
router.post('/:id/transfer', restrictTo('admin', 'super_admin', 'cashier'), transferTableItems);

// ============================================
// ADMIN-ONLY ROUTES
// ============================================

router.use(restrictTo('admin', 'super_admin'));

router.get('/:id', getTableById);
router.patch('/:id', updateTable);
router.delete('/:id', deleteTable);
router.post('/:id/regenerate-qr', regenerateQR);
router.patch('/:id/status', updateTableStatus);

export default router;
