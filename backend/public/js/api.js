// API Wrapper for Backend Communication
// Handles all HTTP requests to the backend

const API = {
  baseURL: window.location.origin + '/api',

  /**
   * Generic API call handler
   */
  async call(endpoint, method = 'GET', body = null, requiresAuth = false) {
    const options = {
      method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    // Add auth token if required
    if (requiresAuth) {
      const authToken = sessionStorage.getItem('authToken');
      if (authToken) {
        options.headers['Authorization'] = `Bearer ${authToken}`;
      }
    }

    // Add body if provided
    if (body) {
      options.body = JSON.stringify(body);
    }

    try {
      const response = await fetch(`${this.baseURL}${endpoint}`, options);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Request failed');
      }

      return data;
    } catch (error) {
      console.error('API Error:', error);
      throw error;
    }
  },

  // ============================================
  // MENU ENDPOINTS
  // ============================================

  /**
   * Get restaurant menu
   */
  async getMenu(restaurantSlug) {
    return this.call(`/r/${restaurantSlug}/menu`);
  },

  /**
   * Get menu categories
   */
  async getCategories(restaurantSlug) {
    return this.call(`/r/${restaurantSlug}/menu/categories`);
  },

  /**
   * Get single menu item
   */
  async getMenuItem(restaurantSlug, itemId) {
    return this.call(`/r/${restaurantSlug}/menu/${itemId}`);
  },

  // ============================================
  // ORDER ENDPOINTS (Customer)
  // ============================================

  /**
   * Scan QR code and join table
   */
  async scanQR(qrToken, guestName = null, sessionToken = null) {
    return this.call('/orders/scan', 'POST', {
      qrToken,
      guestName,
      sessionToken,
      deviceInfo: navigator.userAgent
    });
  },

  /**
   * Get order by session token
   */
  async getOrderBySession(sessionToken) {
    return this.call(`/orders/session/${sessionToken}`);
  },

  /**
   * Add item to order
   */
  async addItem(sessionToken, menuItemId, quantity, specialInstructions = null) {
    return this.call('/orders/items', 'POST', {
      sessionToken,
      menuItemId,
      quantity,
      specialInstructions
    });
  },

  /**
   * Update order item quantity
   */
  async updateItem(itemId, sessionToken, quantity) {
    return this.call(`/orders/items/${itemId}`, 'PATCH', {
      sessionToken,
      quantity
    });
  },

  /**
   * Remove item from order
   */
  async removeItem(itemId, sessionToken) {
    return this.call(`/orders/items/${itemId}`, 'DELETE', {
      sessionToken
    });
  },

  /**
   * Get order items grouped by guest (for bill splitting)
   */
  async getOrderItemsByGuest(orderId, sessionToken) {
    return this.call(`/orders/${orderId}/items-by-guest?sessionToken=${sessionToken}`);
  },

  /**
   * Submit order to kitchen
   */
  async submitOrder(orderId, sessionToken, specialInstructions = null) {
    return this.call(`/orders/${orderId}/submit`, 'POST', {
      sessionToken,
      specialInstructions
    });
  },

  // ============================================
  // ADMIN - MENU MANAGEMENT
  // ============================================

  /**
   * Create menu item
   */
  async createMenuItem(data) {
    return this.call('/admin/menu', 'POST', data, true);
  },

  /**
   * Update menu item
   */
  async updateMenuItem(itemId, data) {
    return this.call(`/admin/menu/${itemId}`, 'PUT', data, true);
  },

  /**
   * Delete menu item
   */
  async deleteMenuItem(itemId) {
    return this.call(`/admin/menu/${itemId}`, 'DELETE', null, true);
  },

  /**
   * Toggle menu item availability
   */
  async toggleAvailability(itemId) {
    return this.call(`/admin/menu/${itemId}/toggle`, 'PATCH', null, true);
  },

  // ============================================
  // ADMIN/KITCHEN/CASHIER - ORDERS
  // ============================================

  /**
   * Get all orders (with filters)
   */
  async getAllOrders(filters = {}) {
    const params = new URLSearchParams();
    
    if (filters.status) {
      // Handle array of statuses correctly
      if (Array.isArray(filters.status)) {
        filters.status.forEach(s => params.append('status', s));
      } else {
        params.append('status', filters.status);
      }
    }
    
    if (filters.table_id) {
      params.append('table_id', filters.table_id);
    }
    
    if (filters.date) {
      params.append('date', filters.date);
    }
    
    const queryString = params.toString();
    const endpoint = queryString ? `/orders?${queryString}` : '/orders';
    
    return this.call(endpoint, 'GET', null, true);
  },

  /**
   * Update order status
   */
  async updateOrderStatus(orderId, status) {
    return this.call(`/orders/${orderId}/status`, 'PATCH', { status }, true);
  },

  // ============================================
  // AUTHENTICATION
  // ============================================

  /**
   * Staff login
   */
  async login(email, password) {
    return this.call('/auth/login', 'POST', { email, password });
  },

  async completeOrder(orderId, sessionToken) {
    return this.call(`/orders/${orderId}/complete`, 'PATCH', { sessionToken }, false);
  },

  async requestCashPayment(orderId, sessionToken) {
    return this.call(`/orders/${orderId}/request-payment`, 'PATCH', { sessionToken }, false);
  },

  /**
   * Logout
   */
  logout() {
    sessionStorage.removeItem('authToken');
    sessionStorage.removeItem('user');
    sessionStorage.removeItem('token'); // For super-admin consistency
  }
};