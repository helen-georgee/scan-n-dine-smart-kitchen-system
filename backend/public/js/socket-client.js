// Socket.io Client Wrapper
// Handles real-time communication with backend

const SocketClient = {
  socket: null,
  reconnectAttempts: 0,
  maxReconnectAttempts: 5,

  /**
   * Initialize Socket.io connection
   */
  init() {
    if (this.socket) {
      console.log('[Socket] Already connected');
      return;
    }

    this.socket = io(window.location.origin, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: this.maxReconnectAttempts
    });

    this.setupGlobalListeners();
    console.log('[Socket] Initialized');
  },

  /**
   * Setup global socket listeners
   */
  setupGlobalListeners() {
    this.socket.on('connect', () => {
      console.log('[Socket] Connected:', this.socket.id);
      this.reconnectAttempts = 0;
    });

    this.socket.on('disconnect', (reason) => {
      console.log('[Socket] Disconnected:', reason);
    });

    this.socket.on('reconnect_attempt', () => {
      this.reconnectAttempts++;
      console.log(`[Socket] Reconnect attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts}`);
    });

    this.socket.on('error', (error) => {
      console.error('[Socket] Error:', error);
    });
  },

  // ============================================
  // CUSTOMER - ORDER ROOM
  // ============================================

  /**
   * Join order room
   */
  joinOrder(orderId) {
    if (!this.socket) {
      console.error('[Socket] Not initialized');
      return;
    }
    this.socket.emit('join-order', { orderId });
    console.log(`[Socket] Joining order room: order-${orderId}`);
  },

  /**
   * Leave order room
   */
  leaveOrder(orderId) {
    if (this.socket) {
      this.socket.emit('leave-room', `order-${orderId}`);
    }
  },

  /**
   * Listen for guest connected
   */
  onGuestConnected(callback) {
    if (this.socket) {
      this.socket.on('guest-connected', callback);
    }
  },

  /**
   * Listen for guest disconnected
   */
  onGuestDisconnected(callback) {
    if (this.socket) {
      this.socket.on('guest-disconnected', callback);
    }
  },

  /**
   * Listen for item added to order
   */
  onItemAdded(callback) {
    if (this.socket) {
      this.socket.on('item-added', callback);
    }
  },

  /**
   * Listen for item updated
   */
  onItemUpdated(callback) {
    if (this.socket) {
      this.socket.on('item-updated', callback);
    }
  },

  /**
   * Listen for item removed
   */
  onItemRemoved(callback) {
    if (this.socket) {
      this.socket.on('item-removed', callback);
    }
  },

  /**
   * Listen for order submitted
   */
  onOrderSubmitted(callback) {
    if (this.socket) {
      this.socket.on('order-submitted', callback);
    }
  },

  /**
   * Listen for order status updates
   */
  onOrderStatusUpdated(callback) {
    if (this.socket) {
      this.socket.on('order-status-updated', callback);
    }
  },

  /**
   * Listen for order status updates
   */
  onOrderStatusUpdated(callback) {
    if (this.socket) {
      this.socket.on('order-status-updated', callback);
    }
  },

  onOrderCompleted(callback) {
    if (this.socket) {
      this.socket.on('order-completed', callback);
    }
  },

  onPaymentProcessing(callback) {
    if (this.socket) {
      this.socket.on('payment-processing', callback);
    }
  },

  /**
  requestOrderState() {
    if (this.socket) {
      this.socket.emit('request-order-state');
    }
  },

  /**
   * Listen for order state response
   */
  onOrderState(callback) {
    if (this.socket) {
      this.socket.on('order-state', callback);
    }
  },

  // ============================================
  // KITCHEN - KITCHEN ROOM
  // ============================================

  /**
   * Join kitchen room
   */
  joinKitchen(restaurantId, role = 'kitchen') {
    if (!this.socket) {
      console.error('[Socket] Not initialized');
      return;
    }
    if (role === 'kitchen') {
      this.socket.emit('join-kitchen', { restaurantId });
    } else if (role === 'cashier') {
      this.socket.emit('join-cashier', { restaurantId });
    }
    console.log(`[Socket] Joining kitchen room (${role})`);
  },

  /**
   * Leave kitchen room
   */
  leaveKitchen() {
    if (this.socket) {
      this.socket.emit('leave-kitchen');
    }
  },

  /**
   * Listen for kitchen joined confirmation
   */
  onKitchenJoined(callback) {
    if (this.socket) {
      this.socket.on('kitchen-joined', callback);
    }
  },

  /**
   * Listen for new orders
   */
  onNewOrder(callback) {
    if (this.socket) {
      this.socket.on('new-order', callback);
    }
  },

  /**
   * Listen for order updates
   */
  onOrderUpdated(callback) {
    if (this.socket) {
      this.socket.on('order-updated', callback);
    }
  },

  /**
   * Update order status (emit)
   */
  updateOrderStatus(orderId, status, estimatedTime = null) {
    if (this.socket) {
      this.socket.emit('update-order-status', { orderId, status, estimatedTime });
    }
  },

  /**
   * Listen for status update confirmation
   */
  onStatusUpdated(callback) {
    if (this.socket) {
      this.socket.on('status-updated', callback);
    }
  },

  // ============================================
  // CASHIER - CASHIER ROOM
  // ============================================

  /**
   * Join cashier room
   */
  joinCashier(restaurantId) {
    this.joinKitchen(restaurantId, 'cashier');
  },

  /**
   * Listen for orders ready for payment
   */
  onOrderReadyForPayment(callback) {
    if (this.socket) {
      this.socket.on('order-ready-for-payment', callback);
    }
  },

  // ============================================
  // GENERIC METHODS
  // ============================================

  /**
   * Generic emit
   */
  emit(event, data) {
    if (this.socket) {
      this.socket.emit(event, data);
    }
  },

  /**
   * Generic listener
   */
  on(event, callback) {
    if (this.socket) {
      this.socket.on(event, callback);
    }
  },

  /**
   * Remove listener
   */
  off(event, callback) {
    if (this.socket) {
      this.socket.off(event, callback);
    }
  },

  /**
   * Disconnect
   */
  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      console.log('[Socket] Disconnected manually');
    }
  }
};