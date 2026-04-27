// Kitchen Dashboard UI Module
// Handles kitchen-specific interface and operations

const KitchenUI = {
  refreshInterval: null,

  /**
   * Initialize kitchen UI
   */
  init() {
    console.log('[KitchenUI] Initializing...');

    // Initialize Socket.io
    if (typeof SocketClient !== 'undefined') {
      SocketClient.init();
    }

    // Check if user is logged in
    if (!AppState.user.authToken) {
      this.showLogin();
      return;
    }

    this.render();
    this.setupEventListeners();
    this.setupSocketListeners();

    // Auto-refresh every 5 seconds
    this.startAutoRefresh();
  },

  /**
   * Show login screen
   */
  showLogin() {
    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="page flex items-center justify-center">
        <div class="card" style="max-width: 400px; width: 100%;">
          <div class="card-header">
            <h2 class="card-title">Kitchen Login</h2>
          </div>
          <div class="card-body">
            <form onsubmit="KitchenUI.handleLogin(event)">
              <div class="form-group">
                <label class="form-label">Email</label>
                <input type="email" class="form-input" id="loginEmail" required>
              </div>
              <div class="form-group">
                <label class="form-label">Password</label>
                <input type="password" class="form-input" id="loginPassword" required>
              </div>
              <button type="submit" class="btn btn-primary btn-block">Login</button>
            </form>
          </div>
        </div>
      </div>
    `;
  },

  /**
   * Handle login
   */
  async handleLogin(event) {
    event.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    App.showLoading('Logging in...');

    try {
      const user = await AppState.staffLogin(email, password);
      App.hideLoading();

      if (user && user.role === 'kitchen') {
        App.showToast('Login successful', 'success');
        this.render();
        this.setupEventListeners();
        this.setupSocketListeners();
        this.startAutoRefresh();
      } else {
        App.showToast('Invalid credentials or insufficient permissions', 'error');
      }
    } catch (error) {
      App.hideLoading();
      App.showToast('Login failed', 'error');
    }
  },

  /**
   * Set up event listeners
   */
  setupEventListeners() {
    EventSystem.on(EventSystem.EVENTS.ORDER_STATUS_CHANGED, () => {
      this.refreshOrders();
    });
  },

  /**
   * Setup Socket.io listeners
   */
  setupSocketListeners() {
    if (typeof SocketClient === 'undefined' || !AppState.user.restaurantId) return;

    // Join kitchen room
    SocketClient.joinKitchen(AppState.user.restaurantId, 'kitchen');

    // Listen for new orders
    SocketClient.onNewOrder((data) => {
      App.showToast(`New order from Table ${data.tableNumber}!`, 'info');
      this.refreshOrders();
    });

    // Listen for order updates
    SocketClient.onOrderUpdated((data) => {
      this.refreshOrders();
    });
  },

  /**
   * Render kitchen dashboard
   */
  async render() {
    const app = document.getElementById('app');

    app.innerHTML = `
      <div class="page">
        <div class="page-header">
          <div style="display: flex; align-items: center; justify-content: space-between; max-width: 1280px; width: 100%; margin: 0 auto; padding: 0 var(--space-4);">
            <div style="display: flex; align-items: center; gap: var(--space-4);">
              ${AppState.restaurant?.logoUrl ? 
                `<img src="${AppState.restaurant.logoUrl}" alt="Logo" class="logo" style="height: 45px; width: auto; object-fit: contain;" onerror="this.style.display='none'; this.nextElementSibling.style.display='block';">
                 <span style="display: none; font-size: 1.5rem; font-weight: 900; letter-spacing: -1px; color: var(--color-on-primary, white);">${(AppState.restaurant?.name || 'Restaurant').toUpperCase()}</span>` : 
                `<span style="font-size: 1.5rem; font-weight: 900; letter-spacing: -1px; color: var(--color-on-primary, white);">${(AppState.restaurant?.name || 'SIZZLER').toUpperCase()}</span>`
              }
              <div style="height: 30px; width: 2px; background: rgba(255,255,255,0.2);"></div>
              <div>
                <h1 class="page-title" style="font-size: var(--font-size-lg); line-height: 1; color: var(--color-on-primary, white);">Kitchen Dashboard</h1>
                <p class="page-subtitle" style="font-size: 0.75rem; color: var(--color-on-primary, white); opacity: 0.8;">${AppState.restaurant?.name || 'Restaurant'} Management</p>
              </div>
            </div>
            <button class="btn btn-secondary btn-sm" onclick="KitchenUI.logout()" style="background: rgba(255,255,255,0.1); color: var(--color-on-primary, white); border: 1px solid rgba(255,255,255,0.2);">
              Logout
            </button>
          </div>
        </div>

        <div class="container" style="margin-top: var(--space-6);">
          <!-- Stats -->
          <div class="grid grid-cols-3 gap-4" style="margin-bottom: var(--space-8);" id="kitchenStats">
            ${this.renderStatsPlaceholder()}
          </div>

          <!-- Orders -->
          <div id="kitchenOrders">
            <div class="text-center" style="padding: var(--space-12);">
              <div class="spinner"></div>
              <p class="text-gray" style="margin-top: var(--space-4);">Loading orders...</p>
            </div>
          </div>
        </div>
      </div>
    `;

    // Apply branding colors
    if (typeof App !== 'undefined' && App.applyBranding) {
      App.applyBranding();
    }

    // Load orders
    await this.refreshOrders();
  },

  /**
   * Render stats placeholder
   */
  renderStatsPlaceholder() {
    return `
      <div class="card">
        <div class="card-body text-center">
          <div style="font-size: var(--font-size-3xl); font-weight: var(--font-weight-bold); color: var(--color-info);">
            -
          </div>
          <div style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">
            New Orders
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-body text-center">
          <div style="font-size: var(--font-size-3xl); font-weight: var(--font-weight-bold); color: var(--color-warning);">
            -
          </div>
          <div style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">
            Preparing
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-body text-center">
          <div style="font-size: var(--font-size-3xl); font-weight: var(--font-weight-bold); color: var(--color-success);">
            -
          </div>
          <div style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">
            Ready
          </div>
        </div>
      </div>
    `;
  },

  /**
   * Render stats
   */
  renderStats(orders) {
    const confirmedOrders = orders.filter(o => o.status === 'confirmed').length;
    const preparingOrders = orders.filter(o => o.status === 'preparing').length;
    const readyOrders = orders.filter(o => o.status === 'ready').length;

    return `
      <div class="card">
        <div class="card-body text-center">
          <div style="font-size: var(--font-size-3xl); font-weight: var(--font-weight-bold); color: var(--color-info);">
            ${confirmedOrders}
          </div>
          <div style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">
            New Orders
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-body text-center">
          <div style="font-size: var(--font-size-3xl); font-weight: var(--font-weight-bold); color: var(--color-warning);">
            ${preparingOrders}
          </div>
          <div style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">
            Preparing
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-body text-center">
          <div style="font-size: var(--font-size-3xl); font-weight: var(--font-weight-bold); color: var(--color-success);">
            ${readyOrders}
          </div>
          <div style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">
            Ready
          </div>
        </div>
      </div>
    `;
  },

  /**
   * Refresh orders
   */
  async refreshOrders() {
    try {
      const orders = await AppState.getAllOrders({
        status: 'confirmed,preparing,ready'
      });

      // Update stats
      const statsContainer = document.getElementById('kitchenStats');
      if (statsContainer) {
        statsContainer.innerHTML = this.renderStats(orders);
      }

      // Update orders list
      const ordersContainer = document.getElementById('kitchenOrders');
      if (ordersContainer) {
        if (orders.length === 0) {
          ordersContainer.innerHTML = `
            <div class="text-center" style="padding: var(--space-12);">
              <p class="text-gray">No orders to prepare</p>
            </div>
          `;
        } else {
          // Sort by status priority
          const statusPriority = { confirmed: 1, preparing: 2, ready: 3 };
          orders.sort((a, b) => statusPriority[a.status] - statusPriority[b.status]);

          ordersContainer.innerHTML = `
            <div class="grid grid-cols-md-2 grid-cols-lg-3 gap-4">
              ${orders.map(order => this.renderOrderCard(order)).join('')}
            </div>
          `;
        }
      }
    } catch (error) {
      console.error('Error refreshing orders:', error);
    }
  },

  /**
   * Render order card
   */
  renderOrderCard(order) {
    return `
      <div class="card">
        <div class="card-header">
          <div class="flex justify-between items-center">
            <div>
              <h3 class="card-title">Table ${order.table.table_number}</h3>
              <p style="font-size: var(--font-size-sm); color: var(--color-gray-600);">
                Order #${order.order_number}
              </p>
            </div>
            <span class="badge badge-${this.getStatusBadge(order.status)}">${order.status}</span>
          </div>
        </div>
        <div class="card-body">
          <div style="margin-bottom: var(--space-4);">
            <h4 style="font-size: var(--font-size-sm); font-weight: var(--font-weight-semibold); color: var(--color-gray-700); margin-bottom: var(--space-3);">
              Items to Prepare:
            </h4>
            ${order.items.map(item => `
              <div class="flex justify-between items-center" style="padding: var(--space-3); background: var(--color-gray-50); border-radius: var(--radius-md); margin-bottom: var(--space-2);">
                <div>
                  <div style="font-weight: var(--font-weight-semibold);">${item.menuItem.name}</div>
                  <div style="font-size: var(--font-size-sm); color: var(--color-gray-600);">
                    Quantity: ${item.quantity}
                  </div>
                </div>
                <div style="width: 40px; height: 40px; background: var(--color-primary); color: var(--color-white); border-radius: var(--radius-md); display: flex; align-items: center; justify-content: center; font-size: var(--font-size-xl); font-weight: var(--font-weight-bold);">
                  ${item.quantity}
                </div>
              </div>
            `).join('')}
          </div>
          
          <div style="padding-top: var(--space-3); border-top: 1px solid var(--color-gray-200); font-size: var(--font-size-sm); color: var(--color-gray-600);">
            <strong>Ordered at:</strong> ${App.formatTime(order.created_at)}
          </div>
        </div>
        <div class="card-footer">
          ${this.renderOrderActions(order)}
        </div>
      </div>
    `;
  },

  /**
   * Render order actions based on status
   */
  renderOrderActions(order) {
    if (order.status === 'confirmed') {
      return `
        <button class="btn btn-primary btn-block" onclick="KitchenUI.updateOrderStatus(${order.order_id}, 'preparing')">
          Start Preparing
        </button>
      `;
    } else if (order.status === 'preparing') {
      return `
        <button class="btn btn-success btn-block" onclick="KitchenUI.updateOrderStatus(${order.order_id}, 'ready')">
          Mark as Ready
        </button>
      `;
    } else if (order.status === 'ready') {
      return `
        <div class="text-center" style="padding: var(--space-2);">
          <span class="badge badge-success" style="font-size: var(--font-size-base); padding: var(--space-2) var(--space-4);">
            ✓ Ready for Service
          </span>
          <p style="font-size: var(--font-size-xs); color: var(--color-gray-600); margin-top: var(--space-2);">
            Waiting for cashier to serve
          </p>
        </div>
      `;
    }
  },

  /**
   * Update order status
   */
  async updateOrderStatus(orderId, status) {
    try {
      const success = await AppState.updateOrderStatus(orderId, status);
      
      if (success) {
        App.showToast(`Order updated to ${status}`, 'success');
        await this.refreshOrders();
      } else {
        App.showToast('Failed to update order', 'error');
      }
    } catch (error) {
      App.showToast('Failed to update order', 'error');
    }
  },

  /**
   * Get status badge class
   */
  getStatusBadge(status) {
    const statusMap = {
      'confirmed': 'info',
      'preparing': 'warning',
      'ready': 'success'
    };
    return statusMap[status] || 'secondary';
  },

  /**
   * Start auto-refresh
   */
  startAutoRefresh() {
    this.stopAutoRefresh();
    this.refreshInterval = setInterval(() => {
      this.refreshOrders();
    }, 5000); // Refresh every 5 seconds
  },

  /**
   * Stop auto-refresh
   */
  stopAutoRefresh() {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
      this.refreshInterval = null;
    }
  },

  /**
   * Logout
   */
  logout() {
    this.stopAutoRefresh();
    AppState.staffLogout();
    if (typeof SocketClient !== 'undefined') {
      SocketClient.disconnect();
    }
    this.showLogin();
  }
};

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = KitchenUI;
}