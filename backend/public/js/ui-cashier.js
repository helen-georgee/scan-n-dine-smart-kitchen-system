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

    if (SocketClient.socket) {
      SocketClient.socket.on('cash-payment-requested', (data) => {
        App.showToast(`Table ${data.tableId} requested cash payment.`, 'warning', 5000);
        this.refreshOrders();
      });
    }
  },

  /**
   * Render cashier dashboard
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
                <h1 class="page-title" style="font-size: var(--font-size-lg); line-height: 1; color: var(--color-on-primary, white);">Cashier Dashboard</h1>
                <p class="page-subtitle" style="font-size: 0.75rem; color: var(--color-on-primary, white); opacity: 0.8;">${AppState.restaurant?.name || 'Restaurant'} Management</p>
              </div>
            </div>
            <button class="btn btn-secondary btn-sm" onclick="CashierUI.logout()" style="background: rgba(255,255,255,0.1); color: var(--color-on-primary, white); border: 1px solid rgba(255,255,255,0.2);">
              Logout
            </button>
          </div>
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
            <button class="category-tab" onclick="CashierUI.switchTab('payments')" id="paymentsTab">
              Payments <span id="paymentBadge" class="badge badge-error" style="display: none; margin-left: 5px; font-size: 0.7rem;">0</span>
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
      } else if (tab === 'payments') {
        const allOrders = await AppState.getAllOrders();
        const payments = allOrders.filter(o => o.payment_status === 'processing');
        content.innerHTML = this.renderPaymentOrders(payments);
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
        } else if (tabText.includes('Payments')) {
          const paymentOrders = orders.filter(o => o.payment_status === 'processing');
          const content = document.getElementById('cashierContent');
          if (content) {
            content.innerHTML = this.renderPaymentOrders(paymentOrders);
          }
        }
      }

      // Update badge
      const paymentCount = orders.filter(o => o.payment_status === 'processing').length;
      const badge = document.getElementById('paymentBadge');
      if (badge) {
        if (paymentCount > 0) {
          badge.textContent = paymentCount;
          badge.style.display = 'inline-block';
        } else {
          badge.style.display = 'none';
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
   * Render payment orders
   */
  renderPaymentOrders(orders) {
    if (orders.length === 0) {
      return `
        <div class="text-center" style="padding: var(--space-12);">
          <p class="text-gray">No pending payments</p>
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
              ${order.payment_status === 'processing' ? `
                <button class="btn btn-primary btn-block" onclick="CashierUI.completePayment(${order.order_id})" style="background: var(--color-success); border-color: var(--color-success);">
                  <span style="margin-right: 8px;">💵</span> Complete Payment
                </button>
              ` : order.status === 'ready' ? `
                <button class="btn btn-success btn-block" onclick="CashierUI.markServed(${order.order_id})">
                  Mark as Served
                </button>
              ` : order.status === 'served' ? `
                <button class="btn btn-secondary btn-block" disabled style="background: var(--color-gray-100); color: var(--color-gray-600);">
                  Served (Waiting for Payment)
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
  },

  async completePayment(orderId) {
    if (!confirm('Are you sure you want to mark this order as paid in cash?')) return;
    
    App.showLoading('Confirming payment...');
    try {
      const response = await API.completeOrder(orderId, null);
      if (response.status === 'success') {
        App.hideLoading();
        App.showToast('Payment completed successfully!', 'success');
        this.refreshOrders();
      } else {
        App.hideLoading();
        App.showToast('Failed to complete payment.', 'error');
      }
    } catch (error) {
       App.hideLoading();
       console.error('Complete payment error:', error);
       App.showToast('Failed to complete payment.', 'error');
    }
  }
};

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CashierUI;
}