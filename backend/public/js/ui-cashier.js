// Cashier Dashboard UI Module
// Handles cashier-specific interface and operations

const CashierUI = {
  refreshInterval: null,

  /**
   * Initialize cashier UI
   */
  init() {
    console.log('[CashierUI] Initializing...');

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
            <h2 class="card-title">Cashier Login</h2>
          </div>
          <div class="card-body">
            <form onsubmit="CashierUI.handleLogin(event)">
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

      if (user && user.role === 'cashier') {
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
    EventSystem.on(EventSystem.EVENTS.ORDER_PLACED, () => {
      this.refreshOrders();
    });

    EventSystem.on(EventSystem.EVENTS.ORDER_STATUS_CHANGED, () => {
      this.refreshOrders();
    });
  },

  /**
   * Setup Socket.io listeners
   */
  setupSocketListeners() {
    if (typeof SocketClient === 'undefined' || !AppState.user.restaurantId) return;

    // Join cashier room
    SocketClient.joinCashier(AppState.user.restaurantId);

    // Listen for orders ready for payment
    SocketClient.onOrderReadyForPayment((data) => {
      App.showToast(`Order from Table ${data.tableId} is ready!`, 'info');
      this.refreshOrders();
    });
  },

  /**
   * Render cashier dashboard
   */
  async render() {
    const app = document.getElementById('app');

    app.innerHTML = `
      <div class="page">
        <div class="page-header">
          <h1 class="page-title">Cashier Dashboard</h1>
          <p class="page-subtitle">Manage orders and payments</p>
          <button class="btn btn-secondary" onclick="CashierUI.logout()" style="position: absolute; right: 20px; top: 20px;">
            Logout
          </button>
        </div>

        <div class="container" style="margin-top: var(--space-6);">
          <!-- Stats -->
          <div class="grid grid-cols-2 grid-cols-md-4 gap-4" style="margin-bottom: var(--space-8);" id="cashierStats">
            ${this.renderStatsPlaceholder()}
          </div>

          <!-- Tabs -->
          <div class="flex gap-2" style="margin-bottom: var(--space-6); border-bottom: 2px solid var(--color-gray-200);">
            <button class="category-tab active" onclick="CashierUI.switchTab('pending')">
              Pending Orders
            </button>
            <button class="category-tab" onclick="CashierUI.switchTab('active')">
              Active Orders
            </button>
          </div>

          <!-- Content -->
          <div id="cashierContent">
            <div class="text-center" style="padding: var(--space-12);">
              <div class="spinner"></div>
              <p class="text-gray" style="margin-top: var(--space-4);">Loading orders...</p>
            </div>
          </div>
        </div>
      </div>
    `;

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
          <div style="font-size: var(--font-size-3xl); font-weight: var(--font-weight-bold); color: var(--color-warning);">-</div>
          <div style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">Pending</div>
        </div>
      </div>
      <div class="card">
        <div class="card-body text-center">
          <div style="font-size: var(--font-size-3xl); font-weight: var(--font-weight-bold); color: var(--color-info);">-</div>
          <div style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">Active</div>
        </div>
      </div>
      <div class="card">
        <div class="card-body text-center">
          <div style="font-size: var(--font-size-3xl); font-weight: var(--font-weight-bold); color: var(--color-success);">-</div>
          <div style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">Served</div>
        </div>
      </div>
      <div class="card">
        <div class="card-body text-center">
          <div style="font-size: var(--font-size-3xl); font-weight: var(--font-weight-bold); color: var(--color-primary);">$-</div>
          <div style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">Revenue</div>
        </div>
      </div>
    `;
  },

  /**
   * Render stats
   */
  renderStats(orders) {
    const pendingOrders = orders.filter(o => o.status === 'pending').length;
    const activeOrders = orders.filter(o => ['confirmed', 'preparing', 'ready'].includes(o.status)).length;
    const servedOrders = orders.filter(o => o.status === 'served').length;
    const totalRevenue = orders
      .filter(o => o.payment_status === 'completed')
      .reduce((sum, o) => sum + parseFloat(o.total_amount), 0);

    return `
      <div class="card">
        <div class="card-body text-center">
          <div style="font-size: var(--font-size-3xl); font-weight: var(--font-weight-bold); color: var(--color-warning);">
            ${pendingOrders}
          </div>
          <div style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">
            Pending
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-body text-center">
          <div style="font-size: var(--font-size-3xl); font-weight: var(--font-weight-bold); color: var(--color-info);">
            ${activeOrders}
          </div>
          <div style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">
            Active
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-body text-center">
          <div style="font-size: var(--font-size-3xl); font-weight: var(--font-weight-bold); color: var(--color-success);">
            ${servedOrders}
          </div>
          <div style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">
            Served
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-body text-center">
          <div style="font-size: var(--font-size-3xl); font-weight: var(--font-weight-bold); color: var(--color-primary);">
            ${App.formatCurrency(totalRevenue)}
          </div>
          <div style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">
            Revenue
          </div>
        </div>
      </div>
    `;
  },

  /**
   * Switch tab
   */
  switchTab(tab) {
    // Update tab styles
    document.querySelectorAll('.category-tab').forEach(t => t.classList.remove('active'));
    event.target.classList.add('active');

    // Render content
    this.renderTabContent(tab);
  },

  /**
   * Render tab content
   */
  async renderTabContent(tab) {
    const content = document.getElementById('cashierContent');
    
    content.innerHTML = `
      <div class="text-center" style="padding: var(--space-12);">
        <div class="spinner"></div>
        <p class="text-gray" style="margin-top: var(--space-4);">Loading orders...</p>
      </div>
    `;

    try {
      let orders;
      if (tab === 'pending') {
        orders = await AppState.getAllOrders({ status: 'pending' });
        content.innerHTML = this.renderPendingOrders(orders);
      } else if (tab === 'active') {
        orders = await AppState.getAllOrders({ status: 'confirmed,preparing,ready' });
        content.innerHTML = this.renderActiveOrders(orders);
      }
    } catch (error) {
      content.innerHTML = `
        <div class="text-center" style="padding: var(--space-12);">
          <p class="text-gray">Failed to load orders</p>
        </div>
      `;
    }
  },

  /**
   * Refresh orders
   */
  async refreshOrders() {
    try {
      const orders = await AppState.getAllOrders();

      // Update stats
      const statsContainer = document.getElementById('cashierStats');
      if (statsContainer) {
        statsContainer.innerHTML = this.renderStats(orders);
      }

      // Update current tab
      const activeTab = document.querySelector('.category-tab.active');
      if (activeTab) {
        const tabText = activeTab.textContent.trim();
        if (tabText.includes('Pending')) {
          const pendingOrders = orders.filter(o => o.status === 'pending');
          const content = document.getElementById('cashierContent');
          if (content) {
            content.innerHTML = this.renderPendingOrders(pendingOrders);
          }
        } else if (tabText.includes('Active')) {
          const activeOrders = orders.filter(o => ['confirmed', 'preparing', 'ready'].includes(o.status));
          const content = document.getElementById('cashierContent');
          if (content) {
            content.innerHTML = this.renderActiveOrders(activeOrders);
          }
        }
      }
    } catch (error) {
      console.error('Error refreshing orders:', error);
    }
  },

  /**
   * Render pending orders
   */
  renderPendingOrders(orders) {
    if (orders.length === 0) {
      return `
        <div class="text-center" style="padding: var(--space-12);">
          <p class="text-gray">No pending orders</p>
        </div>
      `;
    }

    return `
      <div class="grid gap-4">
        ${orders.map(order => this.renderOrderCard(order, true)).join('')}
      </div>
    `;
  },

  /**
   * Render active orders
   */
  renderActiveOrders(orders) {
    if (orders.length === 0) {
      return `
        <div class="text-center" style="padding: var(--space-12);">
          <p class="text-gray">No active orders</p>
        </div>
      `;
    }

    return `
      <div class="grid gap-4">
        ${orders.map(order => this.renderOrderCard(order, false)).join('')}
      </div>
    `;
  },

  /**
   * Render order card
   */
  renderOrderCard(order, showConfirm) {
    return `
      <div class="card">
        <div class="card-header">
          <div class="flex justify-between items-center">
            <div>
              <h3 class="card-title">Table ${order.table.table_number}</h3>
              <p style="font-size: var(--font-size-sm); color: var(--color-gray-600);">
                Order #${order.order_number} • ${App.formatTime(order.created_at)}
              </p>
            </div>
            <span class="badge badge-${this.getStatusBadge(order.status)}">${order.status}</span>
          </div>
        </div>
        <div class="card-body">
          <div style="margin-bottom: var(--space-4);">
            ${order.items.map(item => `
              <div class="flex justify-between" style="padding: var(--space-2) 0; border-bottom: 1px solid var(--color-gray-100);">
                <span>${item.quantity}x ${item.menuItem.name}</span>
                <span class="font-semibold">${App.formatCurrency(parseFloat(item.unit_price) * item.quantity)}</span>
              </div>
            `).join('')}
          </div>
          
          <div class="flex justify-between items-center" style="padding-top: var(--space-3); border-top: 2px solid var(--color-gray-200);">
            <span class="font-bold">Total</span>
            <span class="font-bold text-primary" style="font-size: var(--font-size-xl);">
              ${App.formatCurrency(order.total_amount)}
            </span>
          </div>
        </div>
        <div class="card-footer">
          <div class="flex gap-3">
            ${showConfirm ? `
              <button class="btn btn-primary btn-block" onclick="CashierUI.confirmOrder(${order.order_id})">
                Confirm Order
              </button>
            ` : `
              ${order.status === 'ready' ? `
                <button class="btn btn-success btn-block" onclick="CashierUI.markServed(${order.order_id})">
                  Mark as Served
                </button>
              ` : `
                <button class="btn btn-secondary btn-block" disabled>
                  In Kitchen
                </button>
              `}
            `}
          </div>
        </div>
      </div>
    `;
  },

  /**
   * Get status badge class
   */
  getStatusBadge(status) {
    const statusMap = {
      'pending': 'warning',
      'confirmed': 'info',
      'preparing': 'info',
      'ready': 'success',
      'served': 'success'
    };
    return statusMap[status] || 'secondary';
  },

  /**
   * Confirm order
   */
  async confirmOrder(orderId) {
    try {
      const success = await AppState.updateOrderStatus(orderId, 'confirmed');
      
      if (success) {
        App.showToast('Order confirmed and sent to kitchen', 'success');
        await this.refreshOrders();
      } else {
        App.showToast('Failed to confirm order', 'error');
      }
    } catch (error) {
      App.showToast('Failed to confirm order', 'error');
    }
  },

  /**
   * Mark as served
   */
  async markServed(orderId) {
    try {
      const success = await AppState.updateOrderStatus(orderId, 'served');
      
      if (success) {
        App.showToast('Order marked as served', 'success');
        await this.refreshOrders();
      } else {
        App.showToast('Failed to update order', 'error');
      }
    } catch (error) {
      App.showToast('Failed to update order', 'error');
    }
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
  module.exports = CashierUI;
}