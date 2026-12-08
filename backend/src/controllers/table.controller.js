// src/controllers/table.controller.js
import crypto from 'crypto';
import QRCode from 'qrcode';
import { query } from '../config/database.js';
import { Order, OrderItem, OrderGuest, Table, Restaurant, Payment, sequelize } from '../models/index.js';
import { catchAsync, AppError, ErrorTypes } from '../middleware/errorHandler.js';
import QRService from '../services/qr.service.js';
import { recalculateOrderTotals } from './order.controller.js';

const ACTIVE_ORDER_STATUSES = ['pending', 'confirmed', 'preparing', 'ready', 'served'];

function formatTableRow(row) {
  return {
    ...row,
    qr_url: QRService.getTableScanUrl(row.qr_code),
    qr_image_url: row.qr_image_url || QRService.getTableQRImageUrl(row.qr_code)
  };
}

/**
 * Get all tables for a restaurant
 * GET /api/tables or /api/admin/tables
 */
export const getAllTables = catchAsync(async (req, res, next) => {
  const restaurant_id = req.user.role === 'super_admin' && !req.user.restaurant_id
    ? req.query.restaurant_id
    : req.user.restaurant_id;
  const { status, location } = req.query;

  let queryText = `
    SELECT 
      table_id,
      restaurant_id,
      table_number,
      qr_code,
      qr_image_url,
      capacity,
      status,
      location,
      created_at,
      updated_at
    FROM tables
    WHERE restaurant_id = $1
  `;

  const params = [restaurant_id];
  let paramCount = 1;

  if (status) {
    paramCount++;
    queryText += ` AND status = $${paramCount}`;
    params.push(status);
  }

  if (location) {
    paramCount++;
    queryText += ` AND location = $${paramCount}`;
    params.push(location);
  }

  queryText += ` ORDER BY NULLIF(regexp_replace(table_number, '\\D', '', 'g'), '')::int NULLS LAST, table_number ASC`;

  const result = await query(queryText, params);
  const tables = result.rows.map(formatTableRow);

  res.status(200).json({
    status: 'success',
    results: tables.length,
    data: {
      tables
    }
  });
});

/**
 * Get single table by ID
 * GET /api/admin/tables/:id
 */
export const getTableById = catchAsync(async (req, res, next) => {
  const { restaurant_id } = req.user;
  const { id } = req.params;

  const result = await query(
    `SELECT * FROM tables WHERE table_id = $1 AND restaurant_id = $2`,
    [id, restaurant_id]
  );

  if (result.rows.length === 0) {
    return next(ErrorTypes.NotFound('Table'));
  }

  res.status(200).json({
    status: 'success',
    data: {
      table: formatTableRow(result.rows[0])
    }
  });
});

/**
 * Get table by QR code (for customers)
 * GET /api/tables/qr/:qrCode
 */
export const getTableByQR = catchAsync(async (req, res, next) => {
  const { qrCode } = req.params;

  const result = await query(
    `
    SELECT 
      t.table_id,
      t.table_number,
      t.qr_code,
      t.capacity,
      t.status,
      t.location,
      r.restaurant_id,
      r.name as restaurant_name,
      r.slug as restaurant_slug,
      r.logo_url as logoUrl,
      r.primary_color as primaryColor,
      r.secondary_color as secondaryColor,
      r.font_family as fontFamily,
      r.currency
    FROM tables t
    JOIN restaurants r ON t.restaurant_id = r.restaurant_id
    WHERE t.qr_code = $1 AND r.is_active = true
    `,
    [qrCode]
  );

  if (result.rows.length === 0) {
    return next(new AppError('Invalid QR code or table not found', 404));
  }

  const table = result.rows[0];

  if (table.status === 'maintenance') {
    return next(new AppError('This table is currently under maintenance', 400));
  }

  res.status(200).json({
    status: 'success',
    data: {
      table
    }
  });
});

/**
 * Render scannable PNG QR code for a table's fixed URL
 * GET /api/tables/qr/:qrCode/image
 */
export const getTableQRImage = catchAsync(async (req, res, next) => {
  const { qrCode } = req.params;

  const result = await query(
    `SELECT t.table_id, t.qr_code FROM tables t JOIN restaurants r ON t.restaurant_id = r.restaurant_id WHERE t.qr_code = $1 AND r.is_active = true LIMIT 1`,
    [qrCode]
  );

  if (result.rows.length === 0) {
    return next(new AppError('QR code not found', 404));
  }

  const scanUrl = QRService.getTableScanUrl(qrCode);
  const pngBuffer = await QRCode.toBuffer(scanUrl, {
    type: 'png',
    width: 400,
    margin: 2,
    errorCorrectionLevel: 'M'
  });

  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.status(200).send(pngBuffer);
});

async function createSingleTableRecord({ restaurantId, slug, tableNumber, capacity = 4, location = null, status = 'available' }) {
  const existingTable = await query(
    'SELECT table_id FROM tables WHERE restaurant_id = $1 AND table_number = $2',
    [restaurantId, String(tableNumber)]
  );

  if (existingTable.rows.length > 0) {
    throw ErrorTypes.AlreadyExists(`Table ${tableNumber}`);
  }

  const qrCode = QRService.generateQRToken(slug, tableNumber);
  const qrImageUrl = QRService.getTableQRImageUrl(qrCode);

  const result = await query(
    `
    INSERT INTO tables (
      restaurant_id,
      table_number,
      qr_code,
      qr_image_url,
      capacity,
      status,
      location
    ) VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING *
    `,
    [restaurantId, String(tableNumber), qrCode, qrImageUrl, capacity || 4, status, location]
  );

  return formatTableRow(result.rows[0]);
}

async function getRestaurantSlugAndNextNumber(restaurantId) {
  const [restRes, maxRes] = await Promise.all([
    query('SELECT slug FROM restaurants WHERE restaurant_id = $1 LIMIT 1', [restaurantId]),
    query(
      `SELECT COALESCE(MAX(NULLIF(regexp_replace(table_number, '\\D', '', 'g'), '')::int), 0) AS max_num
       FROM tables WHERE restaurant_id = $1`,
      [restaurantId]
    )
  ]);

  if (restRes.rows.length === 0) {
    throw ErrorTypes.NotFound('Restaurant');
  }

  return {
    slug: restRes.rows[0].slug,
    nextNumber: (parseInt(maxRes.rows[0]?.max_num || '0', 10) || 0) + 1
  };
}

/**
 * Create new table (Cashier or Admin)
 * POST /api/tables or /api/admin/tables
 */
export const createTable = catchAsync(async (req, res, next) => {
  const { restaurant_id } = req.user;
  const {
    table_number,
    capacity,
    location,
    status = 'available'
  } = req.body;

  const { slug, nextNumber } = await getRestaurantSlugAndNextNumber(restaurant_id);
  const finalNumber = table_number ? String(table_number).trim() : String(nextNumber);

  if (!finalNumber) {
    return next(ErrorTypes.BadRequest('Table number is required'));
  }

  const created = await createSingleTableRecord({
    restaurantId: restaurant_id,
    slug,
    tableNumber: finalNumber,
    capacity: parseInt(capacity, 10) || 4,
    location: location || null,
    status
  });

  const io = req.app.get('io');
  io?.to(`restaurant-${restaurant_id}-cashier`).emit('tables-updated', { table: created });
  io?.to(`restaurant-${restaurant_id}-admin`).emit('tables-updated', { table: created });

  res.status(201).json({
    status: 'success',
    data: {
      table: created
    }
  });
});

/**
 * Update table
 * PATCH /api/admin/tables/:id
 */
export const updateTable = catchAsync(async (req, res, next) => {
  const { restaurant_id } = req.user;
  const { id } = req.params;
  const {
    table_number,
    capacity,
    status,
    location
  } = req.body;

  const existingTable = await query(
    'SELECT * FROM tables WHERE table_id = $1 AND restaurant_id = $2',
    [id, restaurant_id]
  );

  if (existingTable.rows.length === 0) {
    return next(ErrorTypes.NotFound('Table'));
  }

  if (table_number && table_number !== existingTable.rows[0].table_number) {
    const duplicate = await query(
      'SELECT table_id FROM tables WHERE restaurant_id = $1 AND table_number = $2 AND table_id != $3',
      [restaurant_id, table_number, id]
    );

    if (duplicate.rows.length > 0) {
      return next(ErrorTypes.AlreadyExists(`Table ${table_number}`));
    }
  }

  const updates = [];
  const values = [];
  let paramCount = 0;

  if (table_number !== undefined) {
    paramCount++;
    updates.push(`table_number = $${paramCount}`);
    values.push(table_number);
  }

  if (capacity !== undefined) {
    paramCount++;
    updates.push(`capacity = $${paramCount}`);
    values.push(capacity);
  }

  if (status !== undefined) {
    paramCount++;
    updates.push(`status = $${paramCount}`);
    values.push(status);
  }

  if (location !== undefined) {
    paramCount++;
    updates.push(`location = $${paramCount}`);
    values.push(location);
  }

  if (updates.length === 0) {
    return next(ErrorTypes.BadRequest('No valid fields to update'));
  }

  paramCount++;
  updates.push(`updated_at = $${paramCount}`);
  values.push(new Date());

  paramCount++;
  values.push(id);
  const tableIdParam = paramCount;

  paramCount++;
  values.push(restaurant_id);
  const restaurantIdParam = paramCount;

  const updateQuery = `
    UPDATE tables
    SET ${updates.join(', ')}
    WHERE table_id = $${tableIdParam} AND restaurant_id = $${restaurantIdParam}
    RETURNING *
  `;

  const result = await query(updateQuery, values);
  const updated = formatTableRow(result.rows[0]);

  const io = req.app.get('io');
  io?.to(`restaurant-${restaurant_id}-cashier`).emit('tables-updated', { table: updated });

  res.status(200).json({
    status: 'success',
    data: {
      table: updated
    }
  });
});

/**
 * Delete table
 * DELETE /api/admin/tables/:id
 */
export const deleteTable = catchAsync(async (req, res, next) => {
  const { restaurant_id } = req.user;
  const { id } = req.params;

  const activeOrders = await query(
    `
    SELECT COUNT(*) as count 
    FROM orders 
    WHERE table_id = $1 
    AND status NOT IN ('completed', 'cancelled')
    `,
    [id]
  );

  if (parseInt(activeOrders.rows[0].count, 10) > 0) {
    return next(new AppError('Cannot delete table with active orders', 400));
  }

  const result = await query(
    'DELETE FROM tables WHERE table_id = $1 AND restaurant_id = $2 RETURNING table_id',
    [id, restaurant_id]
  );

  if (result.rows.length === 0) {
    return next(ErrorTypes.NotFound('Table'));
  }

  const io = req.app.get('io');
  io?.to(`restaurant-${restaurant_id}-cashier`).emit('tables-updated', { deletedTableId: id });

  res.status(200).json({
    status: 'success',
    message: 'Table deleted successfully'
  });
});

/**
 * Regenerate QR code for a table
 * POST /api/admin/tables/:id/regenerate-qr
 */
export const regenerateQR = catchAsync(async (req, res, next) => {
  const { restaurant_id } = req.user;
  const { id } = req.params;

  const existingTable = await query(
    `SELECT t.*, r.slug FROM tables t JOIN restaurants r ON t.restaurant_id = r.restaurant_id
     WHERE t.table_id = $1 AND t.restaurant_id = $2`,
    [id, restaurant_id]
  );

  if (existingTable.rows.length === 0) {
    return next(ErrorTypes.NotFound('Table'));
  }

  const table = existingTable.rows[0];
  const qrCode = QRService.generateQRToken(table.slug, table.table_number);
  const qrImageUrl = QRService.getTableQRImageUrl(qrCode);

  const result = await query(
    `
    UPDATE tables
    SET qr_code = $1, qr_image_url = $2, updated_at = CURRENT_TIMESTAMP
    WHERE table_id = $3
    RETURNING *
    `,
    [qrCode, qrImageUrl, id]
  );

  res.status(200).json({
    status: 'success',
    message: 'QR code regenerated successfully',
    data: {
      table: formatTableRow(result.rows[0])
    }
  });
});

/**
 * Update table status
 * PATCH /api/admin/tables/:id/status
 */
export const updateTableStatus = catchAsync(async (req, res, next) => {
  const { restaurant_id } = req.user;
  const { id } = req.params;
  const { status } = req.body;

  if (!status) {
    return next(ErrorTypes.BadRequest('Status is required'));
  }

  const validStatuses = ['available', 'occupied', 'reserved', 'maintenance'];
  if (!validStatuses.includes(status)) {
    return next(ErrorTypes.BadRequest('Invalid status value'));
  }

  const result = await query(
    `
    UPDATE tables
    SET status = $1, updated_at = CURRENT_TIMESTAMP
    WHERE table_id = $2 AND restaurant_id = $3
    RETURNING *
    `,
    [status, id, restaurant_id]
  );

  if (result.rows.length === 0) {
    return next(ErrorTypes.NotFound('Table'));
  }

  res.status(200).json({
    status: 'success',
    data: {
      table: formatTableRow(result.rows[0])
    }
  });
});

/**
 * Bulk create tables (accepts { tables: [...] } OR { count: N, capacity?, location? })
 * POST /api/tables/bulk or /api/admin/tables/bulk
 */
export const bulkCreateTables = catchAsync(async (req, res, next) => {
  const { restaurant_id } = req.user;
  const { tables, count, capacity = 4, location = null } = req.body;

  const { slug, nextNumber } = await getRestaurantSlugAndNextNumber(restaurant_id);

  let toCreate = [];
  if (Array.isArray(tables) && tables.length > 0) {
    toCreate = tables;
  } else if (count && parseInt(count, 10) > 0) {
    const n = Math.min(50, parseInt(count, 10));
    for (let i = 0; i < n; i++) {
      toCreate.push({
        table_number: String(nextNumber + i),
        capacity: parseInt(capacity, 10) || 4,
        location
      });
    }
  } else {
    return next(ErrorTypes.BadRequest('Either tables array or count > 0 is required'));
  }

  const createdTables = [];
  const errors = [];

  for (const tableData of toCreate) {
    try {
      const tblNum = tableData.table_number ? String(tableData.table_number).trim() : null;
      if (!tblNum) {
        errors.push({ table_number: tblNum, error: 'Table number is required' });
        continue;
      }

      const created = await createSingleTableRecord({
        restaurantId: restaurant_id,
        slug,
        tableNumber: tblNum,
        capacity: parseInt(tableData.capacity, 10) || 4,
        location: tableData.location || null
      });

      createdTables.push(created);
    } catch (error) {
      errors.push({ table_number: tableData.table_number, error: error.message });
    }
  }

  const io = req.app.get('io');
  io?.to(`restaurant-${restaurant_id}-cashier`).emit('tables-updated', { createdCount: createdTables.length });
  io?.to(`restaurant-${restaurant_id}-admin`).emit('tables-updated', { createdCount: createdTables.length });

  res.status(201).json({
    status: 'success',
    data: {
      created: createdTables.length,
      failed: errors.length,
      tables: createdTables,
      errors: errors.length > 0 ? errors : undefined
    }
  });
});

/**
 * Clear a table with reason (paid_cash, paid_external, comped, walkout, junk_scan, wrong_table, quick_reset, changed_mind, test_order)
 * POST /api/tables/:id/clear
 */
export const clearTable = catchAsync(async (req, res, next) => {
  const { restaurant_id } = req.user;
  const { id } = req.params;
  const {
    reason = 'paid_cash',
    paymentMethod = 'cash',
    note = ''
  } = req.body || {};

  const paidReasons = ['paid_cash', 'paid_external'];
  const validReasons = [
    'paid_cash',
    'paid_external',
    'comped',
    'walkout',
    'junk_scan',
    'wrong_table',
    'quick_reset',
    'changed_mind',
    'test_order'
  ];

  if (!validReasons.includes(reason)) {
    return next(ErrorTypes.BadRequest(`Invalid clear reason: ${reason}`));
  }

  const clearedBy = req.user.full_name || req.user.fullName || req.user.role || 'cashier';

  const result = await sequelize.transaction(async (transaction) => {
    const table = await Table.findOne({
      where: { table_id: id, restaurant_id },
      transaction
    });

    if (!table) {
      throw ErrorTypes.NotFound('Table');
    }

    const activeOrders = await Order.findAll({
      where: {
        table_id: table.table_id,
        restaurant_id,
        status: ACTIVE_ORDER_STATUSES
      },
      order: [['created_at', 'DESC']],
      transaction
    });

    const updatedOrders = [];

    for (const order of activeOrders) {
      const noteText = note && String(note).trim() ? `[Clear: ${reason} - ${String(note).trim()}]` : null;
      const mergedInstructions = noteText
        ? [order.special_instructions, noteText].filter(Boolean).join(' | ')
        : order.special_instructions;

      if (paidReasons.includes(reason)) {
        await order.update({
          status: 'completed',
          payment_status: 'completed',
          clear_reason: reason,
          cleared_by: clearedBy,
          special_instructions: mergedInstructions,
          completed_at: new Date()
        }, { transaction });

        if (parseFloat(order.total_amount) > 0) {
          await Payment.create({
            order_id: order.order_id,
            amount: order.total_amount,
            payment_method: ['cash', 'card', 'wallet'].includes(paymentMethod) ? paymentMethod : 'cash',
            payment_status: 'completed',
            payment_gateway: 'cashier_manual',
            paid_at: new Date()
          }, { transaction });
        }
      } else if (reason === 'comped') {
        const origTotal = parseFloat(order.total_amount) || 0;
        await order.update({
          status: 'completed',
          payment_status: 'completed',
          discount_amount: origTotal.toFixed(2),
          total_amount: '0.00',
          clear_reason: 'comped',
          cleared_by: clearedBy,
          special_instructions: mergedInstructions,
          completed_at: new Date()
        }, { transaction });
      } else {
        const payStatus = reason === 'walkout' ? 'failed' : 'pending';
        await order.update({
          status: 'cancelled',
          payment_status: payStatus,
          clear_reason: reason,
          cleared_by: clearedBy,
          special_instructions: mergedInstructions,
          completed_at: new Date()
        }, { transaction });

        await OrderItem.update(
          { item_status: 'cancelled' },
          { where: { order_id: order.order_id }, transaction }
        );
      }

      updatedOrders.push(order);
    }

    await table.update({ status: 'available' }, { transaction });

    return { table, updatedOrders };
  });

  const io = req.app.get('io');
  for (const ord of result.updatedOrders) {
    io?.to(`order-${ord.order_id}`).emit('order-completed', {
      orderId: ord.order_id,
      reason,
      message: paidReasons.includes(reason)
        ? 'Thank you! Your session has ended.'
        : 'This table session was closed by restaurant staff.'
    });
    io?.to(`restaurant-${restaurant_id}-cashier`).emit('order-completed', { orderId: ord.order_id, reason });
    io?.to(`restaurant-${restaurant_id}-kitchen`).emit('order-completed', { orderId: ord.order_id, reason });
  }
  io?.to(`restaurant-${restaurant_id}-cashier`).emit('tables-updated', { tableId: result.table.table_id });

  res.status(200).json({
    status: 'success',
    message: `Table ${result.table.table_number} cleared (${reason})`,
    data: {
      table: formatTableRow(result.table.toJSON()),
      clearedOrders: result.updatedOrders
    }
  });
});

/**
 * Transfer items (all or selected) from one table to another table
 * POST /api/tables/:id/transfer
 * Body: { targetTableId?, targetTableNumber?, itemIds?: number[] }
 */
export const transferTableItems = catchAsync(async (req, res, next) => {
  const { restaurant_id } = req.user;
  const { id } = req.params;
  const { targetTableId, targetTableNumber, itemIds } = req.body || {};

  if (!targetTableId && !targetTableNumber) {
    return next(ErrorTypes.BadRequest('Target table ID or table number is required'));
  }

  const clearedBy = req.user.full_name || req.user.fullName || req.user.role || 'cashier';

  const txResult = await sequelize.transaction(async (transaction) => {
    const sourceTable = await Table.findOne({
      where: { table_id: id, restaurant_id },
      transaction
    });
    if (!sourceTable) {
      throw ErrorTypes.NotFound('Source table');
    }

    const targetWhere = targetTableId
      ? { table_id: targetTableId, restaurant_id }
      : { table_number: String(targetTableNumber), restaurant_id };

    const targetTable = await Table.findOne({ where: targetWhere, transaction });
    if (!targetTable) {
      throw ErrorTypes.NotFound('Target table');
    }

    if (sourceTable.table_id === targetTable.table_id) {
      throw ErrorTypes.BadRequest('Source and destination tables must be different');
    }

    const sourceOrder = await Order.findOne({
      where: {
        table_id: sourceTable.table_id,
        restaurant_id,
        status: ACTIVE_ORDER_STATUSES
      },
      order: [['created_at', 'DESC']],
      transaction
    });

    if (!sourceOrder) {
      throw ErrorTypes.BadRequest(`Table ${sourceTable.table_number} has no active order to transfer`);
    }

    const sourceItems = await OrderItem.findAll({
      where: { order_id: sourceOrder.order_id },
      transaction
    });

    let itemsToMove = sourceItems;
    if (Array.isArray(itemIds) && itemIds.length > 0) {
      const wanted = new Set(itemIds.map(Number));
      itemsToMove = sourceItems.filter((it) => wanted.has(it.order_item_id));
      if (itemsToMove.length === 0) {
        throw ErrorTypes.BadRequest('No matching items selected to transfer');
      }
    }

    const existingTargetOrder = await Order.findOne({
      where: {
        table_id: targetTable.table_id,
        restaurant_id,
        status: ACTIVE_ORDER_STATUSES
      },
      order: [['created_at', 'DESC']],
      transaction
    });

    const isMovingAll = itemsToMove.length === sourceItems.length;

    // Case A: Full table move to an empty destination table — move the whole order cleanly!
    if (isMovingAll && !existingTargetOrder) {
      await sourceOrder.update({ table_id: targetTable.table_id }, { transaction });
      await sourceTable.update({ status: 'available' }, { transaction });
      await targetTable.update({ status: 'occupied' }, { transaction });

      return {
        mode: 'full_move',
        sourceTable,
        targetTable,
        sourceOrder,
        targetOrder: sourceOrder,
        movedCount: itemsToMove.length,
        sourceEmptied: true
      };
    }

    // Case B: Partial transfer or merging into an occupied destination table
    if (itemsToMove.length === 0) {
      throw ErrorTypes.BadRequest('Cannot merge an empty order into an occupied table');
    }

    let targetOrder = existingTargetOrder;
    if (!targetOrder) {
      const orderNumber = await QRService.generateOrderNumber(restaurant_id);
      targetOrder = await Order.create({
        restaurant_id,
        table_id: targetTable.table_id,
        order_number: orderNumber,
        status: sourceOrder.status,
        subtotal: 0.00,
        tax_amount: 0.00,
        service_charge: 0.00,
        total_amount: 0.00,
        payment_status: 'pending'
      }, { transaction });
    } else if (
      targetOrder.status === 'pending' &&
      itemsToMove.some((it) => it.item_status === 'submitted')
    ) {
      await targetOrder.update({ status: 'confirmed' }, { transaction });
    }

    await targetTable.update({ status: 'occupied' }, { transaction });

    // Map guests from source order to target order so FK constraints stay valid
    const guestMap = new Map();
    for (const item of itemsToMove) {
      let targetGuestId = guestMap.get(item.added_by_guest_id);
      if (!targetGuestId) {
        const sourceGuest = await OrderGuest.findByPk(item.added_by_guest_id, { transaction });
        const guestName = sourceGuest?.guest_name || 'Guest';

        let targetGuest = await OrderGuest.findOne({
          where: { order_id: targetOrder.order_id, guest_name: guestName },
          transaction
        });

        if (!targetGuest) {
          targetGuest = await OrderGuest.create({
            order_id: targetOrder.order_id,
            guest_name: guestName,
            session_token: crypto.randomBytes(32).toString('hex'),
            device_info: sourceGuest?.device_info || null
          }, { transaction });
        }

        targetGuestId = targetGuest.guest_id;
        guestMap.set(item.added_by_guest_id, targetGuestId);
      }

      await item.update({
        order_id: targetOrder.order_id,
        added_by_guest_id: targetGuestId
      }, { transaction });
    }

    await recalculateOrderTotals(targetOrder.order_id, transaction);

    const remainingCount = await OrderItem.count({
      where: { order_id: sourceOrder.order_id },
      transaction
    });

    let sourceEmptied = false;
    if (remainingCount === 0) {
      sourceEmptied = true;
      await sourceOrder.update({
        status: 'cancelled',
        payment_status: 'pending',
        clear_reason: 'transferred',
        cleared_by: clearedBy,
        subtotal: '0.00',
        tax_amount: '0.00',
        service_charge: '0.00',
        total_amount: '0.00',
        completed_at: new Date()
      }, { transaction });
      await sourceTable.update({ status: 'available' }, { transaction });
    } else {
      await recalculateOrderTotals(sourceOrder.order_id, transaction);
    }

    return {
      mode: 'item_transfer',
      sourceTable,
      targetTable,
      sourceOrder,
      targetOrder,
      movedCount: itemsToMove.length,
      sourceEmptied
    };
  });

  const io = req.app.get('io');
  const payload = {
    sourceTableId: txResult.sourceTable.table_id,
    sourceTableNumber: txResult.sourceTable.table_number,
    targetTableId: txResult.targetTable.table_id,
    targetTableNumber: txResult.targetTable.table_number,
    newTableNumber: txResult.targetTable.table_number,
    newQrCode: txResult.targetTable.qr_code,
    movedCount: txResult.movedCount
  };

  if (txResult.mode === 'full_move') {
    io?.to(`order-${txResult.sourceOrder.order_id}`).emit('table-transferred', payload);
  } else {
    io?.to(`order-${txResult.sourceOrder.order_id}`).emit('table-transferred', {
      ...payload,
      sessionClosed: txResult.sourceEmptied
    });
    io?.to(`order-${txResult.targetOrder.order_id}`).emit('order-updated', payload);
  }

  io?.to(`restaurant-${restaurant_id}-cashier`).emit('tables-updated', payload);
  io?.to(`restaurant-${restaurant_id}-kitchen`).emit('order-updated', payload);

  res.status(200).json({
    status: 'success',
    message: `Transferred ${txResult.movedCount} item(s) from Table ${txResult.sourceTable.table_number} to Table ${txResult.targetTable.table_number}`,
    data: {
      mode: txResult.mode,
      movedCount: txResult.movedCount,
      sourceTableNumber: txResult.sourceTable.table_number,
      targetTableNumber: txResult.targetTable.table_number,
      targetOrderId: txResult.targetOrder.order_id
    }
  });
});
