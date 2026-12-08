// src/controllers/order.controller.js
import { Order, OrderItem, OrderGuest, MenuItem, Table, Restaurant, Payment } from '../models/index.js';
import { catchAsync, AppError, ErrorTypes } from '../middleware/errorHandler.js';
import QRService from '../services/qr.service.js';

/**
 * Initialize order session when customer scans QR
 * POST /api/orders/scan
 * Body: { qrToken, guestName?, deviceInfo? }
 */
export const scanQRAndJoin = catchAsync(async (req, res, next) => {
  const { qrToken, guestName, deviceInfo, sessionToken } = req.body;

  if (!qrToken) {
    return next(ErrorTypes.BadRequest('QR token is required'));
  }

  // Handle complete QR scan workflow
  const result = await QRService.handleQRScan(
    qrToken,
    guestName,
    deviceInfo || req.headers['user-agent'],
    sessionToken
  );

  if (!result.success) {
    return next(new AppError(result.error, 400));
  }

  // Emit socket event to notify others at the table
  const io = req.app.get('io');
  io.to(`order-${result.order.orderId}`).emit('guest-joined', {
    guestName: result.guest.guestName,
    guestId: result.guest.guestId
  });

  res.status(200).json({
    status: 'success',
    data: result
  });
});

/**
 * Get current order details for a guest
 * GET /api/orders/session/:sessionToken
 */
export const getOrderBySession = catchAsync(async (req, res, next) => {
  const { sessionToken } = req.params;

  // Validate guest session
  const validation = await QRService.validateGuestSession(sessionToken);
  
  if (!validation.success) {
    return next(new AppError(validation.error, 401));
  }

  console.log('[getOrderBySession] Session validated for guest:', validation.guest.guestName);
  console.log('[getOrderBySession] Order ID:', validation.guest.orderId);

  // Get full order details with ALL items
  const order = await Order.findByPk(validation.guest.orderId, {
    include: [
      {
        model: OrderItem,
        as: 'items',
        include: [
          {
            model: MenuItem,
            as: 'menuItem',
            attributes: ['menu_item_id', 'name', 'description', 'price', 'image_url', 'category']
          },
          {
            model: OrderGuest,
            as: 'addedByGuest',
            attributes: ['guest_id', 'guest_name']
          }
        ]
      },
      {
        model: OrderGuest,
        as: 'guests',
        attributes: ['guest_id', 'guest_name', 'joined_at']
      },
      {
        model: Table,
        as: 'table',
        attributes: ['table_id', 'table_number', 'capacity', 'location']
      },
      {
        model: Restaurant,
        as: 'restaurant',
        attributes: ['restaurant_id', 'name', 'slug', 'logo_url', 'primary_color', 'currency', 'tax_rate', 'service_charge_rate']
      }
    ]
  });

  if (!order) {
    return next(ErrorTypes.NotFound('Order'));
  }

  // Prevent modifying an order that has already been completed or paid
  if (order.status === 'completed' || order.payment_status === 'completed') {
    return next(ErrorTypes.BadRequest('Cannot change status of an already completed order'));
  }

  console.log('[getOrderBySession] Order found:', order.order_id);
  console.log('[getOrderBySession] Order status:', order.status);
  console.log('[getOrderBySession] Total items count:', order.items?.length);

  // Log each item's status
  if (order.items) {
    order.items.forEach((item, index) => {
      console.log(`[getOrderBySession] Item ${index + 1}: ${item.menuItem.name}, status: ${item.item_status}`);
    });
  }

  // Separate items into cart (pending) and submitted
  const allItems = order.items || [];
  const cartItems = allItems.filter(item => item.item_status === 'pending');
  const submittedItems = allItems.filter(item => item.item_status === 'submitted');

  console.log('[getOrderBySession] Total items:', allItems.length, 'Pending:', cartItems.length, 'Submitted:', submittedItems.length);

  // Create response object
  const orderData = order.toJSON();
  orderData.items = cartItems; // Only pending items in main array
  orderData.submittedItems = submittedItems; // Submitted items in separate array

  res.status(200).json({
    status: 'success',
    data: {
      order: orderData,
      currentGuest: validation.guest,
      hasSubmittedItems: submittedItems.length > 0,
      cartItemCount: cartItems.length
    }
  });
});
/**
 * Add item to order
 * POST /api/orders/items
 * Body: { sessionToken, menuItemId, quantity, specialInstructions? }
 */
export const addItemToOrder = catchAsync(async (req, res, next) => {
  const { sessionToken, menuItemId, quantity, specialInstructions } = req.body;

  if (!sessionToken || !menuItemId || !quantity) {
    return next(ErrorTypes.BadRequest('Session token, menu item ID, and quantity are required'));
  }

  if (quantity < 1) {
    return next(ErrorTypes.BadRequest('Quantity must be at least 1'));
  }

  // Parallelize validation and menu item fetch to save one round trip (approx 200-400ms)
  const [validation, menuItem] = await Promise.all([
    QRService.validateGuestSession(sessionToken),
    MenuItem.findByPk(menuItemId)
  ]);

  if (!validation.success) {
    return next(new AppError(validation.error, 401));
  }

  if (!menuItem) {
    return next(ErrorTypes.NotFound('Menu item'));
  }

  if (menuItem.restaurant_id !== validation.order.restaurantId) {
    return next(ErrorTypes.Forbidden('Menu item does not belong to this restaurant'));
  }

  if (!menuItem.is_available) {
    return next(ErrorTypes.MenuItemUnavailable(menuItem.name));
  }

  // Calculate subtotal
  const unitPrice = parseFloat(menuItem.price);
  const subtotal = unitPrice * quantity;

  // Add item to order
  const orderItem = await OrderItem.create({
    order_id: validation.guest.orderId,
    menu_item_id: menuItemId,
    added_by_guest_id: validation.guest.guestId,
    quantity,
    unit_price: unitPrice,
    subtotal,
    special_instructions: specialInstructions
  });

  // Recalculate order totals
  await recalculateOrderTotals(validation.guest.orderId);

  // Get the created item with relations
  const createdItem = await OrderItem.findByPk(orderItem.order_item_id, {
    include: [
      {
        model: MenuItem,
        as: 'menuItem',
        attributes: ['menu_item_id', 'name', 'description', 'price', 'image_url', 'category']
      },
      {
        model: OrderGuest,
        as: 'addedByGuest',
        attributes: ['guest_id', 'guest_name']
      }
    ]
  });

  // Emit socket event to all guests at this table
  const io = req.app.get('io');
  io.to(`order-${validation.guest.orderId}`).emit('item-added', {
    orderItem: createdItem,
    addedBy: validation.guest.guestName
  });

  res.status(201).json({
    status: 'success',
    data: {
      orderItem: createdItem
    }
  });
});

/**
 * Update order item quantity
 * PATCH /api/orders/items/:itemId
 * Body: { sessionToken, quantity }
 */
export const updateOrderItem = catchAsync(async (req, res, next) => {
  const { itemId } = req.params;
  const { sessionToken, quantity } = req.body;

  if (!sessionToken || !quantity) {
    return next(ErrorTypes.BadRequest('Session token and quantity are required'));
  }

  if (quantity < 1) {
    return next(ErrorTypes.BadRequest('Quantity must be at least 1'));
  }

  // Validate guest session
  const validation = await QRService.validateGuestSession(sessionToken);
  if (!validation.success) {
    return next(new AppError(validation.error, 401));
  }

  // Get order item
  const orderItem = await OrderItem.findByPk(itemId);
  if (!orderItem) {
    return next(ErrorTypes.NotFound('Order item'));
  }

  // Verify item belongs to this order
  if (orderItem.order_id !== validation.guest.orderId) {
    return next(ErrorTypes.Forbidden('This item does not belong to your order'));
  }

  // Only allow the guest who added the item to modify it while still pending in cart
  if (orderItem.item_status !== 'pending') {
    return next(new AppError('Submitted kitchen items cannot be modified by guests', 400));
  }

  if (orderItem.added_by_guest_id !== validation.guest.guestId) {
    return next(ErrorTypes.Forbidden('You can only modify items you added'));
  }

  // Update quantity and subtotal
  const newSubtotal = parseFloat(orderItem.unit_price) * quantity;
  await orderItem.update({
    quantity,
    subtotal: newSubtotal
  });

  // Recalculate order totals
  await recalculateOrderTotals(validation.guest.orderId);

  // Emit socket event
  const io = req.app.get('io');
  io.to(`order-${validation.guest.orderId}`).emit('item-updated', {
    orderItemId: itemId,
    quantity,
    updatedBy: validation.guest.guestName
  });

  res.status(200).json({
    status: 'success',
    data: {
      orderItem
    }
  });
});

/**
 * Remove item from order
 * DELETE /api/orders/items/:itemId
 * Body: { sessionToken }
 */
export const removeOrderItem = catchAsync(async (req, res, next) => {
  const { itemId } = req.params;
  const { sessionToken } = req.body;

  if (!sessionToken) {
    return next(ErrorTypes.BadRequest('Session token is required'));
  }

  // Validate guest session
  const validation = await QRService.validateGuestSession(sessionToken);
  if (!validation.success) {
    return next(new AppError(validation.error, 401));
  }

  // Get order item
  const orderItem = await OrderItem.findByPk(itemId);
  if (!orderItem) {
    return next(ErrorTypes.NotFound('Order item'));
  }

  // Verify item belongs to this order
  if (orderItem.order_id !== validation.guest.orderId) {
    return next(ErrorTypes.Forbidden('This item does not belong to your order'));
  }

  // Only allow the guest who added the item to remove it while still pending in cart
  if (orderItem.item_status !== 'pending') {
    return next(new AppError('Submitted kitchen items cannot be removed by guests', 400));
  }

  if (orderItem.added_by_guest_id !== validation.guest.guestId) {
    return next(ErrorTypes.Forbidden('You can only remove items you added'));
  }

  // Delete item
  await orderItem.destroy();

  // Recalculate order totals
  await recalculateOrderTotals(validation.guest.orderId);

  // Emit socket event
  const io = req.app.get('io');
  io.to(`order-${validation.guest.orderId}`).emit('item-removed', {
    orderItemId: itemId,
    removedBy: validation.guest.guestName
  });

  res.status(200).json({
    status: 'success',
    message: 'Item removed from order'
  });
});

/**
 * Get order items grouped by guest (for bill splitting)
 * GET /api/orders/:orderId/items-by-guest
 */
export const getOrderItemsByGuest = catchAsync(async (req, res, next) => {
  const { orderId } = req.params;
  const { sessionToken } = req.query;

  // Validate guest session
  const validation = await QRService.validateGuestSession(sessionToken);
  if (!validation.success) {
    return next(new AppError(validation.error, 401));
  }

  // Verify orderId matches
  if (validation.guest.orderId !== parseInt(orderId)) {
    return next(ErrorTypes.Forbidden('Access denied'));
  }

  // Get all items grouped by guest
  const items = await OrderItem.findAll({
    where: { order_id: orderId },
    include: [
      {
        model: MenuItem,
        as: 'menuItem',
        attributes: ['menu_item_id', 'name', 'price', 'image_url']
      },
      {
        model: OrderGuest,
        as: 'addedByGuest',
        attributes: ['guest_id', 'guest_name']
      }
    ]
  });

  // Group by guest
  const itemsByGuest = {};
  let totalAmount = 0;

  items.forEach(item => {
    const guestId = item.added_by_guest_id;
    const guestName = item.addedByGuest.guest_name;

    if (!itemsByGuest[guestId]) {
      itemsByGuest[guestId] = {
        guestId,
        guestName,
        items: [],
        subtotal: 0
      };
    }

    itemsByGuest[guestId].items.push(item);
    itemsByGuest[guestId].subtotal += parseFloat(item.subtotal);
    totalAmount += parseFloat(item.subtotal);
  });

  res.status(200).json({
    status: 'success',
    data: {
      itemsByGuest: Object.values(itemsByGuest),
      totalAmount
    }
  });
});

/**
 * Submit order to kitchen (confirm order)
 * POST /api/orders/:orderId/submit
 * Body: { sessionToken, specialInstructions? }
 */
export const submitOrder = catchAsync(async (req, res, next) => {
  const { orderId } = req.params;
  const { sessionToken, specialInstructions } = req.body;

  console.log('[submitOrder] Starting submission for order:', orderId);

  // Validate guest session
  const validation = await QRService.validateGuestSession(sessionToken);
  if (!validation.success) {
    return next(new AppError(validation.error, 401));
  }

  console.log('[submitOrder] Guest validated:', validation.guest.guestName);

  // Verify orderId matches
  if (validation.guest.orderId !== parseInt(orderId)) {
    return next(ErrorTypes.Forbidden('Access denied'));
  }

  // Get order with only PENDING items
  const order = await Order.findByPk(orderId, {
    include: [
      { 
        model: OrderItem, 
        as: 'items',
        where: { item_status: 'pending' },
        required: false
      },
      {
        model: Table,
        as: 'table',
        attributes: ['table_number']
      }
    ]
  });

  if (!order) {
    return next(ErrorTypes.NotFound('Order'));
  }

  console.log('[submitOrder] Found', order.items.length, 'pending items');

  // Check if there are pending items to submit
  if (!order.items || order.items.length === 0) {
    return next(ErrorTypes.BadRequest('No items to submit'));
  }

  // Mark submitted items as 'submitted'
  const itemIds = order.items.map(item => item.order_item_id);
  
  await OrderItem.update(
    { 
      item_status: 'submitted',
      submitted_at: new Date()
    },
    { 
      where: { 
        order_item_id: itemIds 
      } 
    }
  );

  console.log('[submitOrder] Marked', itemIds.length, 'items as submitted');

  // If this is the FIRST submission, change order status to confirmed
  if (order.status === 'pending') {
    await order.update({
      status: 'confirmed',
      special_instructions: specialInstructions
    });

    console.log('[submitOrder] Order status changed to confirmed');

    // Notify kitchen about NEW order
    const io = req.app.get('io');
    io.to(`restaurant-${order.restaurant_id}-cashier`).emit('new-order', {
      orderId,
      orderNumber: order.order_number,
      tableNumber: order.table?.table_number,
      itemCount: itemIds.length
    });
    io.to(`restaurant-${order.restaurant_id}-kitchen`).emit('new-order', {
      orderId,
      orderNumber: order.order_number,
      tableNumber: order.table?.table_number,
      itemCount: itemIds.length
    });
  } else {
    console.log('[submitOrder] Order already in progress, just adding items');
    
    // Order already in kitchen - this is an ADDITIONAL submission
    const io = req.app.get('io');
    io.to(`restaurant-${order.restaurant_id}-kitchen`).emit('order-items-added', {
      orderId,
      orderNumber: order.order_number,
      tableNumber: order.table?.table_number,
      additionalItemCount: itemIds.length,
      message: `${itemIds.length} new items added to existing order`
    });
  }

  // Emit socket event to all guests at table
  const io = req.app.get('io');
  io.to(`order-${orderId}`).emit('order-submitted', {
    orderId,
    status: order.status,
    submittedBy: validation.guest.guestName,
    itemCount: itemIds.length
  });

  console.log('[submitOrder] Socket events emitted');

  res.status(200).json({
    status: 'success',
    message: 'Order submitted to kitchen',
    data: {
      order: {
        order_id: order.order_id,
        order_number: order.order_number,
        status: order.status
      },
      submittedItemCount: itemIds.length
    }
  });
});

/**
 * Get all orders for a restaurant (Admin/Kitchen view)
 * GET /api/admin/orders
 */
export const getAllOrders = catchAsync(async (req, res, next) => {
  const restaurant_id = req.user.role === 'super_admin' && !req.user.restaurant_id
    ? req.query.restaurant_id
    : req.user.restaurant_id;
  const { status, table_id, date } = req.query;

  const whereClause = {};
  if (restaurant_id) whereClause.restaurant_id = restaurant_id;

  if (status) {
    // Handle comma-separated string from query params
    if (typeof status === 'string' && status.includes(',')) {
      // Split comma-separated values into array for Sequelize
      const { Op } = await import('sequelize');
      whereClause.status = {
        [Op.in]: status.split(',').map(s => s.trim())
      };
    } else if (Array.isArray(status)) {
      const { Op } = await import('sequelize');
      whereClause.status = {
        [Op.in]: status
      };
    } else {
      whereClause.status = status;
    }
  }

  if (table_id) {
    whereClause.table_id = table_id;
  }

  if (date) {
    const { Op } = await import('sequelize');
    const startDate = new Date(date);
    startDate.setHours(0, 0, 0, 0);
    const endDate = new Date(date);
    endDate.setHours(23, 59, 59, 999);

    whereClause.created_at = {
      [Op.gte]: startDate,
      [Op.lte]: endDate
    };
  }

  const orders = await Order.findAll({
    where: whereClause,
    include: [
      {
        model: Table,
        as: 'table',
        attributes: ['table_id', 'table_number', 'location']
      },
      {
        model: OrderGuest,
        as: 'guests',
        attributes: ['guest_name', 'joined_at']
      },
      {
        model: OrderItem,
        as: 'items',
        include: [{
          model: MenuItem,
          as: 'menuItem',
          attributes: ['name', 'category']
        }]
      }
    ],
    order: [['created_at', 'DESC']]
  });

  res.status(200).json({
    status: 'success',
    results: orders.length,
    data: {
      orders
    }
  });
});

/**
 * Update order status (Kitchen/Cashier)
 * PATCH /api/admin/orders/:orderId/status
 * Body: { status }
 */
export const updateOrderStatus = catchAsync(async (req, res, next) => {
  const { restaurant_id, role } = req.user;
  const { orderId } = req.params;
  const { status } = req.body;

  if (!status) {
    return next(ErrorTypes.BadRequest('Status is required'));
  }

  // Validate status
  const validStatuses = ['pending', 'confirmed', 'preparing', 'ready', 'served', 'completed', 'cancelled'];
  if (!validStatuses.includes(status)) {
    return next(ErrorTypes.BadRequest('Invalid status value'));
  }

  // Get order
  const order = await Order.findOne({
    where: {
      order_id: orderId,
      restaurant_id
    }
  });

  if (!order) {
    return next(ErrorTypes.NotFound('Order'));
  }

  // Update status
  await order.update({ status });

  // If completed, update table status
  if (status === 'completed' || status === 'cancelled') {
    await Table.update(
      { status: 'available' },
      { where: { table_id: order.table_id } }
    );
  }

  // Emit socket events
  const io = req.app.get('io');
  
  // Notify guests
  io.to(`order-${orderId}`).emit('order-status-updated', {
    orderId,
    status,
    updatedBy: req.user.full_name
  });

  // Notify kitchen/cashier
  io.to(`restaurant-${restaurant_id}-cashier`).emit('order-updated', { orderId, status });
  io.to(`restaurant-${restaurant_id}-kitchen`).emit('order-updated', {
    orderId,
    status
  });

  res.status(200).json({
    status: 'success',
    data: {
      order
    }
  });
});

/**
 * Helper function to recalculate order totals
 */
export async function recalculateOrderTotals(orderId, transaction = null) {
  const items = await OrderItem.findAll({
    where: { order_id: orderId },
    attributes: ['subtotal'],
    transaction
  });

  const subtotal = items.reduce((sum, item) => sum + parseFloat(item.subtotal), 0);

  // Get restaurant tax info from the order's restaurant
  const orderWithRestaurant = await Order.findByPk(orderId, {
    include: [{ model: Restaurant, as: 'restaurant', attributes: ['tax_rate', 'service_charge_rate'] }],
    transaction
  });

  if (!orderWithRestaurant) return;

  const taxRate = parseFloat(orderWithRestaurant.restaurant.tax_rate) / 100;
  const serviceChargeRate = parseFloat(orderWithRestaurant.restaurant.service_charge_rate) / 100;

  const taxAmount = subtotal * taxRate;
  const serviceCharge = subtotal * serviceChargeRate;
  const totalAmount = subtotal + taxAmount + serviceCharge;

  await orderWithRestaurant.update({
    subtotal: subtotal.toFixed(2),
    tax_amount: taxAmount.toFixed(2),
    service_charge: serviceCharge.toFixed(2),
    total_amount: totalAmount.toFixed(2)
  }, { transaction });

  return orderWithRestaurant;
}

export const completeOrder = catchAsync(async (req, res, next) => {
  const { orderId } = req.params;
  const { sessionToken, reason = 'paid_cash', paymentMethod = 'cash', note } = req.body;

  // Validate session token if provided (customer payment)
  if (sessionToken) {
    const validation = await QRService.validateGuestSession(sessionToken);
    if (!validation.success) {
      return next(new AppError(validation.error, 401));
    }

    // Verify orderId matches guest's order
    if (validation.guest.orderId !== parseInt(orderId)) {
      return next(ErrorTypes.Forbidden('Access denied'));
    }
  }

  // Get order
  const order = await Order.findByPk(orderId);

  if (!order) {
    return next(ErrorTypes.NotFound('Order'));
  }

  // Enforce restaurant isolation for staff users
  if (req.user && req.user.role !== 'super_admin' && order.restaurant_id !== req.user.restaurant_id) {
    return next(ErrorTypes.Forbidden('You do not have permission to complete orders for another restaurant'));
  }

  // Allow staff to clear even pending orders; otherwise verify active status
  const completableStatuses = ['pending', 'confirmed', 'preparing', 'ready', 'served'];
  if (!completableStatuses.includes(order.status)) {
    return next(ErrorTypes.BadRequest(`Order is already ${order.status}`));
  }

  // Update order status
  await order.update({
    status: 'completed',
    payment_status: 'completed',
    clear_reason: reason,
    cleared_by: req.user?.full_name || req.user?.fullName || 'staff',
    special_instructions: note
      ? [order.special_instructions, `[Clear Note: ${note}]`].filter(Boolean).join(' | ')
      : order.special_instructions,
    completed_at: new Date()
  });

  // Record payment entry if total > 0
  if (parseFloat(order.total_amount) > 0) {
    await Payment.create({
      order_id: order.order_id,
      amount: order.total_amount,
      payment_method: ['cash', 'card', 'wallet'].includes(paymentMethod) ? paymentMethod : 'cash',
      payment_status: 'completed',
      payment_gateway: 'cashier_manual',
      paid_at: new Date()
    });
  }

  // Reset table to available
  await Table.update(
    { status: 'available' },
    { where: { table_id: order.table_id } }
  );

  // Emit socket event to all guests at table & staff
  const io = req.app.get('io');
  io.to(`restaurant-${order.restaurant_id}-cashier`).emit('order-completed', { orderId: order.order_id, reason });
  io.to(`restaurant-${order.restaurant_id}-kitchen`).emit('order-completed', { orderId: order.order_id, reason });
  io.to(`restaurant-${order.restaurant_id}-cashier`).emit('tables-updated', { tableId: order.table_id });
  io.to(`order-${orderId}`).emit('order-completed', {
    orderId: order.order_id,
    reason,
    message: 'Thank you! Your session has ended.'
  });

  res.status(200).json({
    status: 'success',
    message: 'Order completed successfully',
    data: { order }
  });
});

export const requestCashPayment = catchAsync(async (req, res, next) => {
  const { orderId } = req.params;
  const { sessionToken } = req.body;

  console.log('[requestCashPayment] Received request for order:', orderId);
  
  if (!sessionToken) {
    return next(new AppError('Session token is required', 400));
  }

  const validation = await QRService.validateGuestSession(sessionToken);
  if (!validation.success) {
    return next(new AppError(validation.error, 401));
  }
  
  if (validation.guest.orderId !== parseInt(orderId)) {
    return next(ErrorTypes.Forbidden('Access denied'));
  }

  const order = await Order.findByPk(orderId, {
    include: [{ model: Table, as: 'table' }]
  });
  if (!order) {
    return next(ErrorTypes.NotFound('Order'));
  }

  const billableStatuses = ['confirmed', 'preparing', 'ready', 'served'];
  if (!billableStatuses.includes(order.status)) {
    return next(ErrorTypes.BadRequest(`Order cannot be paid in current status: ${order.status}`));
  }

  // Update payment status to processing for cash
  await order.update({
    payment_status: 'processing'
  });

  const io = req.app.get('io');
  
  // Notify cashier about cash request
  io.to(`restaurant-${order.restaurant_id}-cashier`).emit('cash-payment-requested', {
    orderId: order.order_id,
    orderNumber: order.order_number,
    tableId: order.table_id,
    tableNumber: order.table?.table_number || order.table_id,
    message: `Table ${order.table?.table_number || order.table_id} requested cash payment.`
  });

  // Notify order room so other customers see it's processing
  io.to(`order-${orderId}`).emit('payment-processing', {
    orderId,
    message: 'Cash payment requested. Please see the cashier.'
  });

  res.status(200).json({
    status: 'success',
    message: 'Cash payment requested'
  });
});

export const deleteOrderHistory = catchAsync(async (req, res, next) => {
  const { orderId } = req.params;

  // Only admin can delete history
  if (!req.user || !['admin', 'super_admin'].includes(req.user.role)) {
    return next(new AppError('Only admins can delete order history', 403));
  }

  const order = await Order.findByPk(orderId);
  if (!order) {
    return next(ErrorTypes.NotFound('Order'));
  }

  // Verify this order belongs to the admin's restaurant
  if (order.restaurant_id !== req.user.restaurant_id) {
    return next(ErrorTypes.Forbidden('Access denied'));
  }

  // Only allow deleting finalized orders
  if (!['completed', 'cancelled'].includes(order.status)) {
    return next(new AppError('Only completed or cancelled orders can be deleted from history', 400));
  }

  await order.destroy();

  // Notify all staff that history entry was deleted
  const io = req.app.get('io');
  io.to(`restaurant-${order.restaurant_id}-kitchen`).emit('history-deleted', { orderId: parseInt(orderId) });
  io.to(`restaurant-${order.restaurant_id}-cashier`).emit('history-deleted', { orderId: parseInt(orderId) });
  io.to(`restaurant-${order.restaurant_id}-admin`).emit('history-deleted', { orderId: parseInt(orderId) });

  res.status(200).json({
    status: 'success',
    message: 'Order history entry deleted'
  });
});
