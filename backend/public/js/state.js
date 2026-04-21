// Global State Management - Backend Synchronized
// Single source of truth for the entire application

const AppState = {
  // Current user context
  user: {
    role: null, // 'customer', 'admin', 'cashier', 'kitchen'
    sessionToken: null, // Guest session token (customer)
    guestId: null,
    guestName: null,
    restaurantId: null,
    restaurantSlug: null,
    authToken: null, // Staff auth token
    userId: null // Staff user ID
  },

  // Current table session (customer)
  currentTable: {
    id: null,
    tableNumber: null,
    capacity: null,
    location: null,
    orderId: null,
    orderNumber: null,
    status: 'active' // 'active', 'ordered', 'completed'
  },

  // Current order (full object from backend)
  currentOrder: null,

  // Restaurant info
  restaurant: null,

  // Menu state (dynamically loaded from backend)
  menu: {
    categories: [], // Will be dynamically loaded
    items: []
  },

  // System settings
  settings: {
    cashPaymentTimerMinutes: 5,
    cashPaymentEnabled: true,
    hideOutOfStock: false
  },

  /**
   * Initialize state from sessionStorage
   */
  init() {
    try {
      const saved = sessionStorage.getItem('appState');
      if (saved) {
        const parsed = JSON.parse(saved);
        Object.assign(this.user, parsed.user || {});
        Object.assign(this.currentTable, parsed.currentTable || {});
        
        // Load restaurant branding
        const savedBranding = sessionStorage.getItem('branding');
        if (savedBranding) {
          this.restaurant = JSON.parse(savedBranding);
        }
      }

      // Check for auth token (staff) - Using sessionStorage for auto-logout on tab close
      const authToken = sessionStorage.getItem('authToken');
      if (authToken) {
        this.user.authToken = authToken;
      }
    } catch (error) {
      console.error('Error initializing state:', error);
    }
  },

  /**
   * Save state to sessionStorage
   */
  save() {
    try {
      const toSave = {
        user: this.user,
        currentTable: this.currentTable
      };
      sessionStorage.setItem('appState', JSON.stringify(toSave));
    } catch (error) {
      console.error('Error saving state:', error);
    }
  },

  /**
   * Clear all state
   */
  clear() {
    this.user = {
      role: null,
      sessionToken: null,
      guestId: null,
      guestName: null,
      restaurantId: null,
      restaurantSlug: null,
      authToken: null,
      userId: null
    };
    this.currentTable = {
      id: null,
      tableNumber: null,
      capacity: null,
      location: null,
      orderId: null,
      orderNumber: null,
      status: 'active'
    };
    this.currentOrder = null;
    this.restaurant = null;
    this.menu = { categories: [], items: [] };
    sessionStorage.removeItem('appState');
  },

  // ============================================
  // MENU FUNCTIONS
  // ============================================

  /**
   * Load menu from API
   */
  async loadMenu(restaurantSlug) {
    try {
      const [menuRes, categoriesRes] = await Promise.all([
        API.getMenu(restaurantSlug),
        API.getCategories(restaurantSlug)
      ]);

      if (menuRes.status === 'success') {
        // Map backend response to frontend format
        this.menu.items = menuRes.data.menuItems.map(item => ({
          id: item.menuItemId,
          menuItemId: item.menuItemId, // Keep backend ID
          name: item.name,
          description: item.description,
          category: item.category,
          price: item.price,
          image: item.imageUrl,
          inStock: item.isAvailable,
          preparationTime: item.preparationTime,
          calories: item.calories,
          isVegetarian: item.isVegetarian,
          isSpicy: item.isSpicy,
          allergens: item.allergens
        }));

        this.restaurant = menuRes.data.restaurant;
      }

      if (categoriesRes.status === 'success') {
        // DYNAMIC CATEGORIES - Only show categories that exist in the database
        this.menu.categories = categoriesRes.data.categories.map((cat, index) => ({
          id: cat,
          name: cat,
          order: index + 1
        }));
      }

      return true;
    } catch (error) {
      console.error('Error loading menu:', error);
      return false;
    }
  },

  // ============================================
  // QR SCAN & TABLE JOIN
  // ============================================

  /**
   * Handle QR scan and join table
   */
  async scanQR(qrToken, guestName = null) {
    try {
      const response = await API.scanQR(qrToken, guestName);

      if (response.status === 'success') {
        const { restaurant, table, order, guest } = response.data;

        // Store session info
        this.user.sessionToken = guest.sessionToken;
        this.user.guestId = guest.guestId;
        this.user.guestName = guest.guestName;
        this.user.restaurantId = restaurant.restaurantId;
        this.user.restaurantSlug = restaurant.slug;

        this.currentTable.id = table.tableId;
        this.currentTable.tableNumber = table.tableNumber;
        this.currentTable.capacity = table.capacity;
        this.currentTable.location = table.location;
        this.currentTable.orderId = order.orderId;
        this.currentTable.orderNumber = order.orderNumber;
        this.currentTable.status = order.status === 'pending' ? 'pending' : 'ordered';

        this.restaurant = restaurant;

        this.save();

        // Join Socket.io room
        if (typeof SocketClient !== 'undefined') {
          SocketClient.joinOrder(order.orderId);
        }

        return true;
      }
      return false;
    } catch (error) {
      console.error('Error scanning QR:', error);
      return false;
    }
  },

  // ============================================
  // ORDER FUNCTIONS
  // ============================================

  /**
   * Load current order from backend
   */
  async loadOrder() {
    try {
      if (!this.user.sessionToken) {
        console.warn('No session token available');
        return false;
      }

      const response = await API.getOrderBySession(this.user.sessionToken);

      if (response.status === 'success') {
        this.currentOrder = response.data.order;
        
        // Update table status
        if (this.currentOrder.status !== 'pending') {
          this.currentTable.status = 'ordered';
          this.save();
        }

        // Ensure socket room is joined
        if (typeof SocketClient !== 'undefined') {
          SocketClient.joinOrder(this.currentOrder.order_id);
        }

        return true;
      }
      return false;
    } catch (error) {
      console.error('Error loading order:', error);
      return false;
    }
  },

  /**
   * Add item to cart (calls API)
   */
  async addToCart(menuItemId, quantity = 1) {
    try {
      const response = await API.addItem(
        this.user.sessionToken,
        menuItemId,
        quantity
      );

      if (response.status === 'success') {
        // Reload order to get updated data
        await this.loadOrder();

        // Emit event
        if (typeof EventSystem !== 'undefined') {
          EventSystem.emit(EventSystem.EVENTS.CART_UPDATED, {
            orderItem: response.data.orderItem
          });
        }

        return true;
      }
      return false;
    } catch (error) {
      console.error('Error adding to cart:', error);
      throw error;
    }
  },

  /**
   * Update cart item quantity
   */
  async updateCartQuantity(orderItemId, quantity) {
    try {
      if (quantity <= 0) {
        return await this.removeFromCart(orderItemId);
      }

      const response = await API.updateItem(
        orderItemId,
        this.user.sessionToken,
        quantity
      );

      if (response.status === 'success') {
        await this.loadOrder();

        if (typeof EventSystem !== 'undefined') {
          EventSystem.emit(EventSystem.EVENTS.CART_UPDATED, {});
        }

        return true;
      }
      return false;
    } catch (error) {
      console.error('Error updating quantity:', error);
      throw error;
    }
  },

  /**
   * Remove item from cart
   */
  async removeFromCart(orderItemId) {
    try {
      const response = await API.removeItem(orderItemId, this.user.sessionToken);

      if (response.status === 'success') {
        await this.loadOrder();

        if (typeof EventSystem !== 'undefined') {
          EventSystem.emit(EventSystem.EVENTS.CART_UPDATED, {});
        }

        return true;
      }
      return false;
    } catch (error) {
      console.error('Error removing item:', error);
      throw error;
    }
  },

  /**
   * Place order (submit to kitchen)
   */
  async placeOrder(specialInstructions = null) {
    try {
      const response = await API.submitOrder(
        this.currentTable.orderId,
        this.user.sessionToken,
        specialInstructions
      );

      if (response.status === 'success') {
        this.currentTable.status = 'ordered';
        this.save();

        if (typeof EventSystem !== 'undefined') {
          EventSystem.emit(EventSystem.EVENTS.ORDER_PLACED, {
            orderId: this.currentTable.orderId
          });
        }

        return true;
      }
      return false;
    } catch (error) {
      console.error('Error placing order:', error);
      throw error;
    }
  },

  // ============================================
  // HELPER FUNCTIONS
  // ============================================

  /**
   * Get cart items in a friendly format
   */
  getCartItems() {
    if (!this.currentOrder || !this.currentOrder.items) return [];

    // Only return items that are still pending (not submitted)
    return this.currentOrder.items
      .filter(item => item.item_status === 'pending' || !item.item_status) // Filter pending only
      .map(item => ({
        id: item.order_item_id,
        orderItemId: item.order_item_id,
        menuItemId: item.menu_item_id,
        name: item.menuItem.name,
        description: item.menuItem.description,
        price: parseFloat(item.unit_price),
        quantity: item.quantity,
        image: item.menuItem.image_url,
        subtotal: parseFloat(item.subtotal),
        addedBy: item.addedByGuest?.guest_name || null,
        itemStatus: item.item_status || 'pending'
      }));
  },

  getSubmittedItems() {
    if (!this.currentOrder) return [];
    
    // Check if submittedItems array exists (from API response)
    if (this.currentOrder.submittedItems && Array.isArray(this.currentOrder.submittedItems)) {
      return this.currentOrder.submittedItems.map(item => ({
        id: item.order_item_id,
        orderItemId: item.order_item_id,
        menuItemId: item.menu_item_id,
        name: item.menuItem.name,
        description: item.menuItem.description,
        price: parseFloat(item.unit_price),
        quantity: item.quantity,
        image: item.menuItem.image_url,
        subtotal: parseFloat(item.subtotal),
        addedBy: item.addedByGuest?.guest_name || null,
        itemStatus: item.item_status || 'submitted',
        submittedAt: item.submitted_at
      }));
    }
    
    // Fallback: check items array for submitted items
    if (this.currentOrder.items && Array.isArray(this.currentOrder.items)) {
      return this.currentOrder.items
        .filter(item => item.item_status === 'submitted')
        .map(item => ({
          id: item.order_item_id,
          orderItemId: item.order_item_id,
          menuItemId: item.menu_item_id,
          name: item.menuItem.name,
          description: item.menuItem.description,
          price: parseFloat(item.unit_price),
          quantity: item.quantity,
          image: item.menuItem.image_url,
          subtotal: parseFloat(item.subtotal),
          addedBy: item.addedByGuest?.guest_name || null,
          itemStatus: item.item_status,
          submittedAt: item.submitted_at
        }));
    }
    
    return [];
  },

  hasSubmittedItems() {
    const submitted = this.getSubmittedItems();
    console.log('[AppState] hasSubmittedItems check:', submitted.length, 'items');
    return submitted.length > 0;
  },

  getCartTotal() {
    if (!this.currentOrder || !this.currentOrder.items) return 0;

    return this.currentOrder.items
      .filter(item => item.item_status === 'pending' || !item.item_status)
      .reduce((sum, item) => {
        return sum + parseFloat(item.subtotal);
      }, 0);
  },

  /**
   * Get cart item count
   */
  getCartItemCount() {
    const items = this.getCartItems();
    return items.reduce((sum, item) => sum + item.quantity, 0);
  },

  /**
   * Check if cart has items
   */
  hasItemsInCart() {
    return this.getCartItemCount() > 0;
  },

  // ============================================
  // STAFF FUNCTIONS (Admin/Kitchen/Cashier)
  // ============================================

  /**
   * Staff login
   */
  async staffLogin(email, password) {
    try {
      const response = await API.login(email, password);

      if (response.status === 'success') {
        this.user.authToken = response.data.token;
        this.user.userId = response.data.user.userId;
        this.user.role = response.data.user.role;
        this.user.restaurantId = response.data.user.restaurantId;
        this.restaurant = response.data.user.branding;

        // Save auth token
        sessionStorage.setItem('authToken', response.data.token);
        sessionStorage.setItem('user', JSON.stringify(response.data.user));
        sessionStorage.setItem('branding', JSON.stringify(response.data.user.branding));

        this.save();

        return response.data.user;
      }
      return null;
    } catch (error) {
      console.error('Error logging in:', error);
      throw error;
    }
  },

  /**
   * Staff logout
   */
  staffLogout() {
    API.logout();
    this.clear();
  },

  /**
   * Get all orders (staff)
   */
  async getAllOrders(filters = {}) {
    try {
      const response = await API.getAllOrders(filters);

      if (response.status === 'success') {
        return response.data.orders;
      }
      return [];
    } catch (error) {
      console.error('Error getting orders:', error);
      throw error;
    }
  },

  /**
   * Update order status (staff)
   */
  async updateOrderStatus(orderId, status) {
    try {
      const response = await API.updateOrderStatus(orderId, status);

      if (response.status === 'success') {
        if (typeof EventSystem !== 'undefined') {
          EventSystem.emit(EventSystem.EVENTS.ORDER_STATUS_CHANGED, {
            orderId,
            status
          });
        }

        return true;
      }
      return false;
    } catch (error) {
      console.error('Error updating order status:', error);
      throw error;
    }
  },

  // ============================================
  // ADMIN - MENU MANAGEMENT
  // ============================================

  /**
   * Add menu item (admin)
   */
  async addMenuItem(itemData) {
    try {
      // Map frontend format to backend format
      const backendData = {
        name: itemData.name,
        description: itemData.description,
        category: itemData.category,
        price: parseFloat(itemData.price),
        imageUrl: itemData.image,
        preparationTime: itemData.preparationTime,
        calories: itemData.calories,
        isVegetarian: itemData.isVegetarian,
        isSpicy: itemData.isSpicy,
        allergens: itemData.allergens,
        displayOrder: itemData.displayOrder
      };

      const response = await API.createMenuItem(backendData);

      if (response.status === 'success') {
        // Reload menu
        if (this.user.restaurantSlug) {
          await this.loadMenu(this.user.restaurantSlug);
        }

        if (typeof EventSystem !== 'undefined') {
          EventSystem.emit(EventSystem.EVENTS.MENU_UPDATED, this.menu);
        }

        return response.data.menuItem;
      }
      return null;
    } catch (error) {
      console.error('Error adding menu item:', error);
      throw error;
    }
  },

  /**
   * Update menu item (admin)
   */
  async updateMenuItem(itemId, updates) {
    try {
      // Map frontend format to backend format
      const backendUpdates = {
        name: updates.name,
        description: updates.description,
        category: updates.category,
        price: updates.price !== undefined ? parseFloat(updates.price) : undefined,
        imageUrl: updates.image,
        isAvailable: updates.inStock,
        preparationTime: updates.preparationTime,
        calories: updates.calories,
        isVegetarian: updates.isVegetarian,
        isSpicy: updates.isSpicy,
        allergens: updates.allergens,
        displayOrder: updates.displayOrder
      };

      // Remove undefined values
      Object.keys(backendUpdates).forEach(key => {
        if (backendUpdates[key] === undefined) {
          delete backendUpdates[key];
        }
      });

      const response = await API.updateMenuItem(itemId, backendUpdates);

      if (response.status === 'success') {
        // Reload menu
        if (this.user.restaurantSlug) {
          await this.loadMenu(this.user.restaurantSlug);
        }

        if (typeof EventSystem !== 'undefined') {
          EventSystem.emit(EventSystem.EVENTS.MENU_UPDATED, this.menu);
        }

        return true;
      }
      return false;
    } catch (error) {
      console.error('Error updating menu item:', error);
      throw error;
    }
  },

  /**
   * Delete menu item (admin)
   */
  async deleteMenuItem(itemId) {
    try {
      const response = await API.deleteMenuItem(itemId);

      if (response.status === 'success') {
        // Reload menu
        if (this.user.restaurantSlug) {
          await this.loadMenu(this.user.restaurantSlug);
        }

        if (typeof EventSystem !== 'undefined') {
          EventSystem.emit(EventSystem.EVENTS.MENU_UPDATED, this.menu);
        }

        return true;
      }
      return false;
    } catch (error) {
      console.error('Error deleting menu item:', error);
      throw error;
    }
  },

  /**
   * Toggle menu item availability (admin/cashier)
   */
  async toggleMenuItemAvailability(itemId) {
    try {
      const response = await API.toggleAvailability(itemId);

      if (response.status === 'success') {
        // Update local menu
        const item = this.menu.items.find(i => i.id === itemId || i.menuItemId === itemId);
        if (item) {
          item.inStock = response.data.isAvailable;
        }

        if (typeof EventSystem !== 'undefined') {
          EventSystem.emit(EventSystem.EVENTS.MENU_UPDATED, this.menu);
        }

        return true;
      }
      return false;
    } catch (error) {
      console.error('Error toggling availability:', error);
      throw error;
    }
  }
};

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = AppState;
}