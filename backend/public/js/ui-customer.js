// Customer UI Module - Modernized Version
const CustomerUI = {
  currentView: 'loading',
  cartOpen: false,

  async init() {
    console.log('[CustomerUI] Initializing...');

    if (typeof SocketClient !== 'undefined') {
      SocketClient.init();
    }

    // Set default signature colors while loading
    this.applySignatureBranding();

    await this.handleQREntry();
    this.setupEventListeners();
    this.setupSocketListeners();
  },

  applySignatureBranding() {
    const root = document.documentElement;
    const res = AppState.restaurant || {};

    let primary = res.primary_color || res.primaryColor || '#000000';
    let secondary = res.secondary_color || res.secondaryColor || '#FFFFFF';
    const font = res.font_family || res.fontFamily || 'Inter';

    const getLuminance = (hexColor) => {
      if (!hexColor || hexColor === 'transparent') return 0;
      const hex = hexColor.replace('#', '');
      const r = parseInt(hex.substr(0, 2), 16);
      const g = parseInt(hex.substr(2, 2), 16);
      const b = parseInt(hex.substr(4, 2), 16);
      return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    };

    const getContrastColor = (hexColor) => {
      return getLuminance(hexColor) > 0.6 ? '#000000' : '#FFFFFF';
    };

    // SMART ACCENT: If primary is black/white, and secondary is a color, swap them for the accent
    const pLum = getLuminance(primary);
    const sLum = getLuminance(secondary);
    if ((pLum < 0.1 || pLum > 0.9) && (sLum > 0.1 && sLum < 0.9)) {
      primary = res.secondary_color || res.secondaryColor;
      secondary = res.primary_color || res.primaryColor;
    }

    const isLightBg = getLuminance(secondary) > 0.6;
    const textOnAccent = getContrastColor(primary);

    // Dynamic Font Loading
    if (font && font !== 'Inter' && font !== 'sans-serif' && font !== 'serif') {
      const fontId = `font-${font.replace(/\s+/g, '-').toLowerCase()}`;
      if (!document.getElementById(fontId)) {
        const link = document.createElement('link');
        link.id = fontId;
        link.rel = 'stylesheet';
        link.href = `https://fonts.googleapis.com/css2?family=${font.replace(/\s+/g, '+')}:wght@400;600;700;800;900&display=swap`;
        document.head.appendChild(link);
      }
    }

    // Set core CSS variables for the theme
    root.style.setProperty('--bg-deep', isLightBg ? '#F8F9FA' : '#000000');
    root.style.setProperty('--bg-primary', isLightBg ? '#FFFFFF' : '#0A0A0A');
    root.style.setProperty('--bg-elevated', isLightBg ? '#F0F2F5' : '#141414');
    root.style.setProperty('--bg-surface', isLightBg ? '#E9ECEF' : '#1F1F1F');
    root.style.setProperty('--bg-hover', isLightBg ? '#DEE2E6' : '#252525');
    
    root.style.setProperty('--accent', primary);
    root.style.setProperty('--accent-secondary', primary);
    root.style.setProperty('--text-primary', isLightBg ? '#000000' : '#FFFFFF');
    root.style.setProperty('--text-secondary', isLightBg ? '#333333' : '#E5E5E5');
    root.style.setProperty('--text-muted', isLightBg ? 'rgba(0, 0, 0, 0.4)' : 'rgba(255, 255, 255, 0.4)');
    
    root.style.setProperty('--text-price', isLightBg ? '#000000' : '#FFFFFF');
    root.style.setProperty('--text-on-accent', textOnAccent);
    
    root.style.setProperty('--badge-bg', isLightBg ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.08)');
    root.style.setProperty('--status-card-bg', isLightBg ? '#FFFFFF' : '#141414');
    root.style.setProperty('--status-card-border', isLightBg ? '#E5E7EB' : 'rgba(255,255,255,0.06)');
    
    // Typography
    root.style.setProperty('--font-display', font);
    root.style.setProperty('--font-body', font);
  },

  async handleQREntry() {
    this.currentView = 'loading';
    this.renderLoadingScreen();

    // Check if we have existing session
    if (AppState.user.sessionToken) {
      console.log('[CustomerUI] Existing session found, loading order...');
      const success = await AppState.loadOrder();
      
      if (success) {
        await AppState.loadMenu(AppState.user.restaurantSlug);
        
        // RE-APPLY BRANDING now that we have restaurant data
        this.applySignatureBranding();
        
        // Check order status and route accordingly
        const orderStatus = AppState.currentOrder?.status;
        const hasSubmitted = AppState.hasSubmittedItems();
        
        this.showStatusScreen();
        return;
      }
    }

    // New session - scan QR
    const urlParams = new URLSearchParams(window.location.search);
    const qrToken = urlParams.get('qrToken') || 
                   document.querySelector('meta[name="qr-token"]')?.content;

    if (!qrToken) {
      App.showToast('Invalid QR code', 'error');
      return;
    }

    // Load table/restaurant info first to show on join screen
    const success = await AppState.scanQR(qrToken, null);
    if (success) {
      this.showJoinScreen();
    } else {
      App.showToast('Failed to load table details', 'error');
    }
  },

  showJoinScreen() {
    console.log('[CustomerUI] showJoinScreen called');
    this.currentView = 'join';
    const app = document.getElementById('app');
    
    const logoHtml = AppState.restaurant?.logoUrl 
      ? `<img src="${AppState.restaurant.logoUrl}" alt="${AppState.restaurant.name}" style="height: 60px; margin: 0 auto var(--space-md); display: block;">`
      : `<div style="font-size: 3rem; margin-bottom: var(--space-md);">🍴</div>`;

    app.innerHTML = `
      <div id="joinScreen" class="screen" style="display: flex; align-items: center; justify-content: center; background: var(--bg-deep);">
        <div class="join-container" style="text-align: center; width: 100%; max-width: 360px; padding: var(--space-xl);">
          <div class="join-brand" style="margin-bottom: var(--space-2xl);">
            ${logoHtml}
            <h1 style="color: var(--text-primary); margin-bottom: 4px; font-family: var(--font-display); font-weight: 800; font-size: 1.8rem;">${AppState.restaurant?.name || 'Restaurant'}</h1>
            <div class="join-subtitle" style="font-size: 0.8rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.1em; font-weight: 600;">TABLE ${AppState.currentTable.tableNumber}</div>
          </div>

          <div class="join-form" style="display: flex; flex-direction: column; gap: var(--space-md);">
            <input type="text" id="guestNameInput" class="input-field" placeholder="Enter your name (optional)" maxlength="20" style="width: 100%; text-align: center;">
            <button class="btn btn-primary btn-block btn-lg" onclick="CustomerUI.joinTable()">
              Join Table
            </button>
          </div>
          
          <div style="margin-top: var(--space-2xl); font-size: 0.6rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.1em; font-family: var(--font-display); opacity: 0.4;">
            Powered by ScannDine
          </div>
        </div>
      </div>
    `;
  },

  async joinTable() {
    const nameInput = document.getElementById('guestNameInput');
    const guestName = nameInput?.value.trim() || null;
    
    App.showLoading('Joining table...');
    
    const urlParams = new URLSearchParams(window.location.search);
    const qrToken = urlParams.get('qrToken') || 
                   document.querySelector('meta[name="qr-token"]')?.content;

    const success = await AppState.scanQR(qrToken, guestName);
    
    App.hideLoading();
    
    if (success) {
      await AppState.loadMenu(AppState.user.restaurantSlug);
      await AppState.loadOrder();
      
      // RE-APPLY BRANDING now that we have restaurant data
      this.applySignatureBranding();
      
      App.showToast(`Welcome, ${AppState.user.guestName}!`, 'success');
      this.showMenu();
    } else {
      App.showToast('Failed to join table', 'error');
    }
  },

  setupEventListeners() {
    EventSystem.on(EventSystem.EVENTS.CART_UPDATED, (data) => {
      console.log('[CustomerUI] Cart updated:', data);
      this.updateCartUI();
      if (this.currentView === 'cart') {
        this.showCartScreen();
      }
    });
  },

  setupSocketListeners() {
    if (typeof SocketClient === 'undefined') return;

    SocketClient.onGuestConnected((data) => {
      App.showToast(`${data.guestName} joined the table`, 'info', 2000);
      AppState.loadOrder().then(() => {
        this.refreshCurrentView();
      });
    });

    SocketClient.onItemAdded((data) => {
      App.showToast(`${data.addedBy} added an item`, 'info', 2000);
      AppState.loadOrder().then(() => this.updateCartUI());
    });

    SocketClient.onItemUpdated((data) => {
      AppState.loadOrder().then(() => this.updateCartUI());
    });

    SocketClient.onItemRemoved((data) => {
      AppState.loadOrder().then(() => this.updateCartUI());
    });

    SocketClient.onOrderStatusUpdated((data) => {
      console.log('[CustomerUI] ===== ORDER STATUS UPDATED =====');
      console.log('[CustomerUI] New status:', data.status);
      console.log('[CustomerUI] Current view:', this.currentView);
      
      // Update the status in AppState
      if (AppState.currentOrder) {
        AppState.currentOrder.status = data.status;
        AppState.save();
      }
      
      // IMPORTANT: Reload order data to get full updated order
      AppState.loadOrder().then(() => {
        // Refresh the view based on where user is
        if (this.currentView === 'order-status') {
          console.log('[CustomerUI] Refreshing order status view');
          this.showStatusScreen(); // Fixed: showStatusScreen() instead of showOrderStatus()
        } else if (this.currentView === 'menu') {
          // If status changed to 'served' while browsing menu, show notification
          if (data.status === 'served') {
            App.showToast('🎉 Your order is ready! You can now pay.', 'success', 5000);
          }
        }
      });
      
      // Show toast notification
      const statusMessages = {
        confirmed: 'Order confirmed by kitchen',
        preparing: '👨‍🍳 Your order is being prepared',
        ready: '✅ Your order is ready!',
        served: '🎉 Order served - Payment available now'
      };
      
      App.showToast(statusMessages[data.status] || `Order ${data.status}`, 'info', 3000);
    });

    // IMPORTANT: When order is submitted by ANY guest
    SocketClient.onOrderSubmitted((data) => {
      console.log('[CustomerUI] Order submitted event received:', data);
      
      // Reload order to get updated item statuses
      AppState.loadOrder().then(() => {
        console.log('[CustomerUI] Order reloaded after submission');
        
        // If current user is the one who submitted, show tracking
        if (data.submittedBy === AppState.user.guestName) {
          console.log('[CustomerUI] Current user submitted, showing tracking');
          this.showStatusScreen();
        } else {
          console.log('[CustomerUI] Another guest submitted, refreshing view');
          
          // Refresh current view to update button
          if (this.currentView === 'menu') {
            this.showMenu(); // This will now show the Track Order button
          } else if (this.currentView === 'order-status') {
            this.showOrderStatus(); // Update tracking page
          }
          
          App.showToast(`${data.submittedBy} placed an order (${data.itemCount} items)`, 'info', 3000);
        }
      });
    });

    SocketClient.onPaymentProcessing((data) => {
      if (AppState.currentOrder) {
        AppState.currentOrder.payment_status = 'processing';
        if (this.currentView === 'order-status') {
           this.showStatusScreen();
        }
      }
    });

    SocketClient.onOrderCompleted(async (data) => {
      App.hideModal();
      App.showToast('Payment Completed! Checking out...', 'success');
      // show receipt
      if (AppState.currentOrder) {
        this.showReceipt(AppState.currentOrder);
      }
    });
  },

  refreshCurrentView() {
    console.log('[CustomerUI] Refreshing current view:', this.currentView);
    switch (this.currentView) {
      case 'menu':
        this.showMenu();
        break;
      case 'cart':
        this.showCartScreen();
        break;
      case 'order-status':
        this.showStatusScreen();
        break;
      case 'pay':
        this.showPaymentScreen();
        break;
      case 'bill-split':
        this.showBillSplit();
        break;
      default:
        // No-op for loading/join screens
        break;
    }
  },

  renderLoadingScreen() {
    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="page flex items-center justify-center" style="background: #0F0F0F; color: white; height: 100vh;">
        <div class="text-center">
          <div class="spinner" style="margin: 0 auto 20px; border: 4px solid rgba(255,255,255,0.1); border-left-color: var(--accent); border-radius: 50%; width: 40px; height: 40px; animation: spin 1s linear infinite;"></div>
          <style>@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }</style>
          <h2 style="font-family: var(--font-display); font-weight: 800; color: white;">Welcome</h2>
          <p style="color: rgba(255,255,255,0.6); font-size: 0.9rem;">Connecting to table...</p>
        </div>
      </div>
    `;
  },

  renderMainLayout(activeTab, contentHtml) {
    const guestName = AppState.user.guestName || 'Guest';
    const tableNumber = AppState.currentTable.tableNumber || '?';
    const guestCount = AppState.guestCount || 1;

    return `
      <div class="screen" style="display: flex; flex-direction: column; height: 100vh; overflow: hidden; background: var(--bg-deep);">
        <!-- Top Bar -->
        <div class="top-bar" style="border-bottom: none; background: var(--bg-primary); padding: var(--space-md) var(--space-lg); flex-shrink: 0;">
          <div class="top-bar-left" style="display: flex; align-items: center; gap: var(--space-sm);">
            <span style="font-family: var(--font-display); font-weight: 800; color: var(--text-primary);">Table ${tableNumber}</span>
            <span class="guest-badge-pill">
              ${guestName.toLowerCase()}
            </span>
          </div>
          <div class="top-bar-right" style="display: flex; align-items: center;" onclick="CustomerUI.showGuestList()">
            <div class="guest-badge-indicator" style="display: flex; align-items: center; gap: 6px; background: rgba(0,0,0,0.05); padding: 4px 10px; border-radius: 20px; cursor: pointer; transition: all 0.2s ease; border: 1px solid rgba(255,255,255,0.05);">
              <span style="font-size: 1rem;">👥</span> 
              <span style="font-weight: 800; font-size: 0.9rem; color: var(--text-primary);">${guestCount}</span>
            </div>
            <style>
              .guest-badge-indicator:hover {
                background: var(--bg-hover);
                transform: translateY(-1px);
                box-shadow: 0 4px 12px rgba(0,0,0,0.1);
              }
              .guest-badge-indicator:active {
                transform: translateY(0);
              }
            </style>
          </div>
        </div>

        <!-- Main Tab Nav -->
        <div class="main-tab-nav" style="display: flex; background: var(--bg-primary); border-bottom: 1px solid rgba(255,255,255,0.05); padding: 0 var(--space-md); flex-shrink: 0;">
          <button class="nav-tab ${activeTab === 'menu' ? 'active' : ''}" onclick="CustomerUI.showMenu()" style="flex: 1; padding: 14px 0; background: none; border: none; font-family: var(--font-display); font-weight: 600; font-size: 0.85rem; color: ${activeTab === 'menu' ? 'var(--accent)' : 'var(--text-muted)'}; display: flex; align-items: center; justify-content: center; gap: 8px; border-bottom: 2px solid ${activeTab === 'menu' ? 'var(--accent)' : 'transparent'};">
            <span>🍴</span> Menu
          </button>
          <button class="nav-tab ${activeTab === 'cart' ? 'active' : ''}" onclick="CustomerUI.showCartScreen()" style="flex: 1; padding: 14px 0; background: none; border: none; font-family: var(--font-display); font-weight: 600; font-size: 0.85rem; color: ${activeTab === 'cart' ? 'var(--accent)' : 'var(--text-muted)'}; display: flex; align-items: center; justify-content: center; gap: 8px; border-bottom: 2px solid ${activeTab === 'cart' ? 'var(--accent)' : 'transparent'};">
            <span>🛒</span> Cart
          </button>
          <button class="nav-tab ${activeTab === 'status' ? 'active' : ''}" onclick="CustomerUI.showStatusScreen()" style="flex: 1; padding: 14px 0; background: none; border: none; font-family: var(--font-display); font-weight: 600; font-size: 0.85rem; color: ${activeTab === 'status' ? 'var(--accent)' : 'var(--text-muted)'}; display: flex; align-items: center; justify-content: center; gap: 8px; border-bottom: 2px solid ${activeTab === 'status' ? 'var(--accent)' : 'transparent'};">
            <span>📋</span> Status
          </button>
          <button class="nav-tab ${activeTab === 'pay' ? 'active' : ''}" onclick="CustomerUI.showPaymentScreen()" style="flex: 1; padding: 14px 0; background: none; border: none; font-family: var(--font-display); font-weight: 600; font-size: 0.85rem; color: ${activeTab === 'pay' ? 'var(--accent)' : 'var(--text-muted)'}; display: flex; align-items: center; justify-content: center; gap: 8px; border-bottom: 2px solid ${activeTab === 'pay' ? 'var(--accent)' : 'transparent'};">
            <span>💳</span> Pay
          </button>
        </div>

        <!-- Content Area -->
        <div id="content-scroll" style="flex: 1; overflow-y: auto; padding-bottom: 60px;">
          ${contentHtml}
        </div>
      </div>
    `;
  },

  showMenu() {
    this.currentView = 'menu';
    const app = document.getElementById('app');

    const contentHtml = `
      <!-- Category Pills -->
      <div class="category-bar" style="padding: var(--space-md) var(--space-md); position: sticky; top: 0; background: var(--bg-deep); z-index: 50; display: flex; gap: var(--space-sm); overflow-x: auto; scrollbar-width: none;">
        ${this.renderCategories()}
      </div>

      <div class="menu-list" style="padding: 0 var(--space-md);">
        ${this.renderMenuSections()}
      </div>
    `;

    app.innerHTML = this.renderMainLayout('menu', contentHtml);
    this.attachMenuEventListeners();
  },

  showCartScreen() {
    this.currentView = 'cart';
    const app = document.getElementById('app');
    const cart = AppState.getCartItems();
    const total = AppState.getCartTotal();

    const contentHtml = `
      <div style="padding: var(--space-lg);">
        <h2 style="font-family: var(--font-display); font-weight: 800; font-size: 1.5rem; margin-bottom: var(--space-lg);">Your Cart</h2>
        ${cart.length === 0 ? `
          <div style="text-align: center; padding: var(--space-3xl) 0; opacity: 0.4;">
            <div style="font-size: 3rem; margin-bottom: var(--space-md);">🛒</div>
            <p>Your cart is empty</p>
            <button class="btn btn-primary" style="margin-top: var(--space-lg);" onclick="CustomerUI.showMenu()">Browse Menu</button>
          </div>
        ` : `
          <div style="display: flex; flex-direction: column; gap: var(--space-md);">
            ${cart.map(item => this.renderCartItemExtended(item)).join('')}
          </div>
          <div class="summary" style="margin-top: var(--space-2xl); padding: var(--space-lg); background: var(--bg-elevated); border-radius: 16px;">
            <div class="flex justify-between" style="font-family: var(--font-display); font-weight: 800; font-size: 1.2rem; color: var(--text-primary);">
              <span>Total</span>
              <span style="color: var(--accent);">${App.formatCurrency(total)}</span>
            </div>
            <button class="btn btn-primary btn-block btn-lg" style="margin-top: var(--space-lg);" onclick="CustomerUI.placeOrder()">
               Place Order
            </button>
          </div>
        `}
      </div>
    `;

    app.innerHTML = this.renderMainLayout('cart', contentHtml);
  },

  showStatusScreen() {
    this.currentView = 'order-status';
    const app = document.getElementById('app');
    const order = AppState.currentOrder;
    const submittedItems = AppState.getSubmittedItems();

    if (!order || submittedItems.length === 0) {
      const emptyHtml = `
        <div style="text-align: center; padding: var(--space-3xl) 0; opacity: 0.4;">
          <div style="font-size: 3rem; margin-bottom: var(--space-md);">📋</div>
          <p style="color: var(--text-primary);">No active orders yet</p>
          <button class="btn btn-primary" style="margin-top: var(--space-lg);" onclick="CustomerUI.showMenu()">Start Ordering</button>
        </div>
      `;
      app.innerHTML = this.renderMainLayout('status', emptyHtml);
      return;
    }

    const contentHtml = `
      <div style="padding: var(--space-lg);">
        <h2 style="font-family: var(--font-display); font-weight: 800; font-size: 1.5rem; margin-bottom: var(--space-lg); color: var(--text-primary);">Order Status</h2>
        
        <div class="card card-glow" style="padding: var(--space-xl); margin-bottom: var(--space-lg); text-align: center; background: var(--status-card-bg); border-color: var(--status-card-border);">
           <div class="timeline" style="margin-bottom: var(--space-xl);">
             ${this.renderOrderTimeline(order)}
           </div>
           <div style="font-size: 0.7rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 4px;">Order Number</div>
           <h3 style="font-family: var(--font-display); font-size: 1.4rem; font-weight: 900; color: var(--text-primary); margin-bottom: var(--space-md);">#${order.order_number}</h3>
           <div style="display: inline-block; padding: 6px 16px; background: var(--accent); color: var(--text-on-accent); border-radius: 99px; font-weight: 800; font-size: 0.75rem; text-transform: uppercase;">
             ${order.status}
           </div>
        </div>

        <div class="items-list" style="background: var(--bg-elevated); border-radius: 16px; padding: var(--space-md);">
          <h4 style="font-size: 0.7rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: var(--space-md); padding-bottom: 8px; border-bottom: 1px solid rgba(255,255,255,0.05);">Items in progress</h4>
          <div style="display: flex; flex-direction: column;">
            ${submittedItems.map(item => this.renderOrderItem(item)).join('')}
          </div>
        </div>
        
        <div style="margin-top: var(--space-lg);">
          <button class="btn btn-secondary btn-block" onclick="CustomerUI.showMenu()">
            ➕ Add More Items
          </button>
        </div>
      </div>
    `;

    app.innerHTML = this.renderMainLayout('status', contentHtml);
  },

  showPaymentScreen() {
    this.currentView = 'pay';
    const app = document.getElementById('app');
    const order = AppState.currentOrder;

    if (!order) {
      const emptyHtml = `
        <div style="text-align: center; padding: var(--space-3xl) 0; opacity: 0.4;">
          <div style="font-size: 3rem; margin-bottom: var(--space-md);">💳</div>
          <p>No bill to pay yet</p>
        </div>
      `;
      app.innerHTML = this.renderMainLayout('pay', emptyHtml);
      return;
    }

    const contentHtml = `
      <div style="padding: var(--space-lg);">
        <h2 style="font-family: var(--font-display); font-weight: 800; font-size: 1.5rem; margin-bottom: var(--space-lg); color: var(--text-primary);">Payment</h2>
        <div style="background: var(--bg-elevated); border-radius: 16px; padding: var(--space-xl); border: 1px solid var(--status-card-border);">
            <div class="flex justify-between items-center" style="margin-bottom: var(--space-sm); color: var(--text-muted); font-size: 0.9rem;">
              <span>Subtotal</span>
              <span>${App.formatCurrency(order.subtotal)}</span>
            </div>
            <div class="flex justify-between items-center" style="margin-top: var(--space-md); padding-top: var(--space-md); border-top: 1px solid rgba(255,255,255,0.1);">
              <span style="font-family: var(--font-display); font-weight: 800; font-size: 1.2rem; color: var(--text-primary);">Total</span>
              <span style="font-family: var(--font-display); font-weight: 950; font-size: 2rem; color: var(--accent);">${App.formatCurrency(order.total_amount)}</span>
            </div>
            
            <div style="margin-top: var(--space-2xl); display: flex; flex-direction: column; gap: var(--space-md);">
              <button class="btn btn-primary btn-block btn-lg" onclick="CustomerUI.payWithCash()">
                 Pay Cash at Counter
              </button>
              <button class="btn btn-secondary btn-block" onclick="CustomerUI.showBillSplit()">
                 Split with Friends
              </button>
            </div>
        </div>
      </div>
    `;

    app.innerHTML = this.renderMainLayout('pay', contentHtml);
  },


  renderCategories() {
    const categories = AppState.menu.categories || [];
    if (categories.length === 0) return '';
    
    return categories
      .sort((a, b) => a.order - b.order)
      .map((cat, index) => `
        <button class="cat-pill ${index === 0 ? 'active' : ''}" 
                id="tab-${cat.id}"
                onclick="CustomerUI.scrollToCategory('${cat.id}')">
          ${cat.name}
        </button>
      `).join('');
  },

  renderMenuSections() {
    return AppState.menu.categories
      .sort((a, b) => a.order - b.order)
      .map(cat => {
        const items = AppState.menu.items.filter(item => item.category === cat.name);
        const visibleItems = AppState.settings.hideOutOfStock
          ? items.filter(item => item.inStock)
          : items;

        if (visibleItems.length === 0) return '';

        return `
          <section id="category-${cat.id}" style="margin-bottom: var(--space-2xl);">
            <h2 style="font-size: 0.75rem; color: var(--accent); text-transform: uppercase; letter-spacing: 0.15em; margin-bottom: var(--space-lg); display: flex; align-items: center; gap: 10px;">
              <span style="height: 1px; flex: 1; background: rgba(255,255,255,0.05);"></span>
              ${cat.name}
              <span style="height: 1px; flex: 1; background: rgba(255,255,255,0.05);"></span>
            </h2>
            <div class="menu-list-rows">
              ${visibleItems.map(item => this.renderMenuItem(item)).join('')}
            </div>
          </section>
        `;
      }).join('');
  },

  renderMenuItem(item) {
    const cart = AppState.getCartItems();
    const inCart = cart.find(i => i.menuItemId === item.id);
    const isDisabled = !item.inStock;

    return `
      <div class="menu-item-row" style="display: flex; justify-content: space-between; align-items: center; padding: var(--space-md) 0; border-bottom: 1px solid rgba(255,255,255,0.04); gap: var(--space-md);">
        <div class="menu-item-info" style="flex: 1; min-width: 0;">
          <h3 style="font-family: var(--font-display); font-size: 0.95rem; font-weight: 700; margin-bottom: 4px; color: var(--text-primary);">${item.name}</h3>
          <p style="font-size: 0.75rem; color: var(--text-muted); line-height: 1.4; margin-bottom: 8px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">${item.description || ''}</p>
          <div style="font-family: var(--font-display); font-weight: 800; color: var(--text-price); font-size: 0.9rem;">${App.formatCurrency(item.price)}</div>
        </div>
        <div class="menu-item-visual" style="position: relative; width: 90px; height: 90px; flex-shrink: 0;">
          <img src="${item.image}" alt="${item.name}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 12px; background: var(--bg-elevated);" onerror="this.src='https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=200'">
          <div class="add-btn-circle" 
               onclick="CustomerUI.addToCart('${item.id}', event)"
               style="position: absolute; bottom: -5px; right: -5px; width: 30px; height: 30px; border-radius: 50%; background: var(--accent); color: var(--text-on-accent); border: none; font-weight: 800; font-size: 1.2rem; display: flex; align-items: center; justify-content: center; box-shadow: var(--shadow-sm); cursor: pointer;">
            +
          </div>
        </div>
      </div>
    `;
  },

  renderCartItemExtended(item) {
    const itemName = item.name || item.menuItem?.name || 'Unknown Item';
    const itemImage = item.image || item.menuItem?.image_url || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=200';
    
    return `
      <div class="cart-item-row" style="display: flex; gap: var(--space-md); align-items: center; background: var(--bg-elevated); padding: var(--space-md); border-radius: 12px;">
        <img src="${itemImage}" style="width: 60px; height: 60px; border-radius: 8px; object-fit: cover;">
        <div style="flex: 1;">
          <h4 style="font-family: var(--font-display); font-size: 0.9rem; font-weight: 700; margin-bottom: 2px; color: var(--text-primary);">${itemName}</h4>
          <p style="font-size: 0.8rem; color: var(--text-price); font-weight: 700;">${App.formatCurrency(item.price)}</p>
        </div>
        <div class="qty-selector" style="display: flex; align-items: center; background: var(--bg-surface); border-radius: 8px; overflow: hidden;">
          <button class="qty-btn" onclick="CustomerUI.updateCartQuantity('${item.id || item.orderItemId}', ${item.quantity - 1}, event)" style="width: 32px; height: 32px; border: none; background: none; color: var(--text-primary);">-</button>
          <span style="width: 24px; text-align: center; font-size: 0.8rem; font-weight: 700;">${item.quantity}</span>
          <button class="qty-btn" onclick="CustomerUI.updateCartQuantity('${item.id || item.orderItemId}', ${item.quantity + 1}, event)" style="width: 32px; height: 32px; border: none; background: none; color: var(--text-primary);">+</button>
        </div>
      </div>
    `;
  },

  renderCartBottomSheet() {
    const cart = AppState.getCartItems();
    const total = AppState.getCartTotal();

    return `
      <div class="modal-overlay" id="cartOverlay" onclick="CustomerUI.closeCart()"></div>
      <div class="bottom-sheet" id="cartSheet">
        <div class="bottom-sheet-header">
          <div class="bottom-sheet-handle"></div>
          <h3 class="bottom-sheet-title">Your Cart</h3>
        </div>
        <div class="bottom-sheet-body">
          ${cart.length === 0 ? `
            <div class="empty-state">
              <div class="empty-state-icon">🛒</div>
              <p>Your cart is empty</p>
            </div>
          ` : `
            <div class="cart-items-list">
              ${cart.map(item => this.renderCartItem(item)).join('')}
            </div>
            
            <div class="cart-summary">
              <div class="cart-summary-row total">
                <span>Total</span>
                <span>${App.formatCurrency(total)}</span>
              </div>
              <button class="btn btn-primary btn-block btn-lg" onclick="CustomerUI.placeOrder()">
                Place Order — ${App.formatCurrency(total)}
              </button>
            </div>
          `}
        </div>
      </div>
    `;
  },

  renderCartItem(item) {
    return `
      <div class="cart-item">
        <div class="cart-item-info">
          <div class="cart-item-name">${item.menuItem?.name || item.name || 'Item'}</div>
          <div class="cart-item-price">${App.formatCurrency(item.price)}</div>
        </div>
        <div class="cart-item-actions">
          <button class="cart-item-btn" onclick="CustomerUI.updateCartQuantity('${item.id || item.orderItemId}', ${item.quantity - 1}, event)">-</button>
          <span class="cart-item-qty">${item.quantity}</span>
          <button class="cart-item-btn" onclick="CustomerUI.updateCartQuantity('${item.id || item.orderItemId}', ${item.quantity + 1}, event)">+</button>
        </div>
      </div>
    `;
  },

  updateCartUI() {
    console.log('[CustomerUI] updateCartUI called');
    const oldSheet = document.getElementById('cartSheet');
    if (oldSheet) {
      const wasOpen = oldSheet.classList.contains('show');
      oldSheet.remove();

      const app = document.getElementById('app');
      app.insertAdjacentHTML('beforeend', this.renderCartBottomSheet());

      if (wasOpen) {
        setTimeout(() => {
          document.getElementById('cartSheet').classList.add('show');
          this.cartOpen = true;
        }, 10);
      }
    }

    const oldFab = document.querySelector('.fab');
    if (oldFab) {
      oldFab.remove();
    }

    const fabHTML = this.renderCartFAB();
    if (fabHTML) {
      document.querySelector('.page').insertAdjacentHTML('beforeend', fabHTML);
    }

    if (this.currentView === 'menu') {
      this.attachMenuEventListeners(); // Re-attach scroll listener
    }
  },


  closeCart() {
    const sheet = document.getElementById('cartSheet');
    const overlay = document.getElementById('cartOverlay');
    if (sheet) sheet.classList.remove('open');
    if (overlay) overlay.classList.remove('active');
    this.cartOpen = false;
  },

  attachMenuEventListeners() {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const categoryId = entry.target.id.replace('category-', '');
          document.querySelectorAll('.cat-pill').forEach(tab => {
            tab.classList.toggle('active', tab.id === `tab-${categoryId}`);
          });
        }
      });
    }, { threshold: 0.5 });

    document.querySelectorAll('[id^="category-"]').forEach(section => {
      observer.observe(section);
    });
  },

  scrollToCategory(categoryId) {
    const section = document.getElementById(`category-${categoryId}`);
    const container = document.getElementById('content-scroll');
    if (section && container) {
      const offset = 20;
      const top = section.offsetTop - offset;
      container.scrollTo({ top, behavior: 'smooth' });
    }
  },

  async addToCart(menuItemId, event) {
    if (event) {
      event.stopPropagation();
    }
    
    // Prevent double clicking by checking a temporary lock
    if (this._addingToCart === menuItemId) return;
    this._addingToCart = menuItemId;

    try {
      const success = await AppState.addToCart(menuItemId, 1);
      
      if (success) {
        App.showToast('Item added to cart', 'success', 2000);
      }
      // Simplified: removed error toast as requested to prevent confusion during grouping
    } catch (error) {
       console.error('[CustomerUI] Add to cart error:', error);
    } finally {
      setTimeout(() => {
        this._addingToCart = null;
      }, 500);
    }
  },

  async removeFromCart(orderItemId) {
    try {
      const success = await AppState.removeFromCart(orderItemId);
      if (success) {
        App.showToast('Removed from cart', 'info', 2000);
        this.updateCartUI();
      } else {
        App.showToast('Failed to remove item', 'error');
      }
    } catch (error) {
      App.showToast('Failed to remove item', 'error');
    }
  },

  async updateCartQuantity(orderItemId, newQuantity, event) {
    if (event) event.stopPropagation();
    try {
      const success = await AppState.updateCartQuantity(orderItemId, newQuantity);
      if (success) {
        // Re-render the cart screen directly for immediate real-time feedback
        this.showCartScreen();
      } else {
        App.showToast('Failed to update quantity', 'error');
      }
    } catch (error) {
      console.error('[CustomerUI] Update quantity error:', error);
      App.showToast('Failed to update quantity', 'error');
    }
  },


  // Consolidated version above

  placeOrder() {
    this.closeCart();

    if (!AppState.hasItemsInCart()) {
      App.showToast('Cart is empty', 'warning');
      return;
    }

    // Direct placing as requested by user
    this.confirmPlaceOrder();
  },

  async confirmPlaceOrder() {
    App.hideModal();
    App.showLoading('Placing order...');

    try {
      const success = await AppState.placeOrder();

      App.hideLoading();

      if (success) {
        App.showToast('Order placed successfully!', 'success');
        
        // IMPORTANT: Reload order to get updated item statuses
        await AppState.loadOrder();
        
        // REPLACED: showOrderStatus() with showStatusScreen() to stay in tabs
        this.showStatusScreen();
      } else {
        App.showToast('Failed to place order', 'error');
      }
    } catch (error) {
      App.hideLoading();
      console.error('[CustomerUI] Place order error:', error);
      App.showToast('Failed to place order', 'error');
    }
  },

  backToMenu() {
    this.showMenu();
  },

  renderOrderTimeline(order) {
    const statuses = ['pending', 'confirmed', 'preparing', 'ready', 'served'];
    const statusLabels = {
      pending: 'Order Received',
      confirmed: 'Confirmed',
      preparing: 'Being Prepared',
      ready: 'Ready',
      served: 'Served'
    };

    const currentIndex = statuses.indexOf(order.status);

    return statuses.map((status, index) => {
      const isCompleted = index < currentIndex;
      const isActive = index === currentIndex;

      return `
        <div class="timeline-step ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''}">
          <div class="timeline-dot">✓</div>
          ${index < statuses.length - 1 ? '<div class="timeline-line"></div>' : ''}
          <div class="timeline-label">${statusLabels[status]}</div>
        </div>
      `;
    }).join('');
  },

  renderOrderItem(item) {
    const itemName = item.name || item.menuItem?.name || 'Unknown Item';
    return `
      <div class="status-item-row" style="display: flex; justify-content: space-between; align-items: center; padding: 12px 0; border-bottom: 1px solid rgba(255,255,255,0.03);">
        <span style="font-size: 0.9rem; color: var(--text-primary);">${itemName} <span style="color: var(--text-muted); font-size: 0.8rem; margin-left: 4px;">x${item.quantity}</span></span>
        <span style="font-family: var(--font-display); color: var(--text-price); font-weight: 700; font-size: 0.95rem;">
          ${App.formatCurrency(item.price * item.quantity)}
        </span>
      </div>
    `;
  },

  showPayment() {
    const order = AppState.currentOrder;
    const subtotal = parseFloat(order.subtotal || 0);
    const taxAmount = parseFloat(order.tax_amount || 0);
    const serviceCharge = parseFloat(order.service_charge || 0);
    const totalAmount = parseFloat(order.total_amount || 0);
    const taxRate = order.restaurant?.tax_rate || 0;
    const serviceRate = order.restaurant?.service_charge_rate || 0;

    App.showModal(
      'Payment',
      `
        <div style="padding: var(--space-4); color: var(--text-primary);">
          <div style="background: var(--bg-surface); border-radius: 16px; padding: var(--space-md); margin-bottom: var(--space-xl); border: 1px solid rgba(255,255,255,0.05);">
            <div class="flex justify-between items-center" style="margin-bottom: var(--space-sm); color: var(--text-muted); font-size: 0.9rem;">
              <span>Subtotal</span>
              <span>${App.formatCurrency(subtotal)}</span>
            </div>
            ${taxAmount > 0 ? `
              <div class="flex justify-between items-center" style="margin-bottom: var(--space-sm); color: var(--text-muted); font-size: 0.9rem;">
                <span>Tax ${taxRate ? `(${taxRate}%)` : ''}</span>
                <span>${App.formatCurrency(taxAmount)}</span>
              </div>
            ` : ''}
            ${serviceCharge > 0 ? `
              <div class="flex justify-between items-center" style="margin-bottom: var(--space-sm); color: var(--text-muted); font-size: 0.9rem;">
                <span>Service Charge ${serviceRate ? `(${serviceRate}%)` : ''}</span>
                <span>${App.formatCurrency(serviceCharge)}</span>
              </div>
            ` : ''}
            <div class="flex justify-between items-center" style="margin-top: var(--space-md); padding-top: var(--space-md); border-top: 1px solid rgba(255,255,255,0.1);">
              <span style="font-family: var(--font-display); font-weight: 700; font-size: 1.1rem; color: var(--accent);">Total</span>
              <span style="font-family: var(--font-display); font-weight: 900; font-size: 1.5rem; color: var(--accent);">${App.formatCurrency(totalAmount)}</span>
            </div>
          </div>
          
          <div style="display: flex; flex-direction: column; gap: var(--space-md);">
            <button class="btn btn-primary btn-block btn-lg" onclick="CustomerUI.payWithCash()">
               Pay with Cash / POS
            </button>
          </div>
          
          <p style="font-size: 0.75rem; color: var(--text-muted); margin-top: var(--space-lg); text-align: center; letter-spacing: 0.02em;">
            Order #${order.order_number} • Table ${AppState.currentTable.tableNumber}
          </p>
        </div>
      `,
      {
        buttons: [
          { text: 'Cancel', primary: false }
        ],
        closeOnOverlay: true
      }
    );
  },

  async showBillSplit() {
    App.showLoading('Calculating split...');
    
    try {
      const response = await API.getOrderItemsByGuest(
        AppState.currentTable.orderId,
        AppState.user.sessionToken
      );
      
      App.hideLoading();
      
      if (response.status !== 'success') {
        App.showToast('Failed to load bill split', 'error');
        return;
      }
      
      const { itemsByGuest, totalAmount } = response.data;
      const order = AppState.currentOrder;
      const guestCount = itemsByGuest.length || 1;
      const taxRate = parseFloat(order.restaurant?.tax_rate || 0) / 100;
      const serviceRate = parseFloat(order.restaurant?.service_charge_rate || 0) / 100;
      const taxRateDisplay = order.restaurant?.tax_rate || 0;
      const serviceRateDisplay = order.restaurant?.service_charge_rate || 0;
      
      // Calculate total with tax & service for equal split
      const overallTotal = parseFloat(order.total_amount || totalAmount);
      const equalShare = overallTotal / guestCount;
      
      this.currentView = 'bill-split';
      const app = document.getElementById('app');
      app.innerHTML = `
        <div class="screen" style="background: var(--bg-deep); min-height: 100vh; color: var(--text-primary);">
          <div class="top-bar">
            <div class="top-bar-left">
              <button class="btn" style="background:none; border:none; color: var(--text-primary); font-size: 1.2rem;" onclick="CustomerUI.showOrderStatus()">🔙</button>
              <div class="top-bar-table">SPLIT BILL</div>
            </div>
          </div>
          
          <div class="container" style="padding: var(--space-md);">
            <!-- Split Mode Tabs -->
            <div style="display: flex; gap: 4px; margin-bottom: var(--space-lg); background: rgba(255,255,255,0.05); border-radius: 12px; padding: 4px;">
              <button id="splitByItemsTab" class="btn" onclick="CustomerUI.switchSplitMode('items')" style="flex: 1; padding: 12px; border-radius: 8px; font-weight: 700; background: var(--accent); color: var(--text-inverse); border: none; font-family: var(--font-display); font-size: 0.8rem;">
                ORDERED ITEMS
              </button>
              <button id="splitEquallyTab" class="btn" onclick="CustomerUI.switchSplitMode('equal')" style="flex: 1; padding: 12px; border-radius: 8px; font-weight: 700; background: transparent; color: var(--text-muted); border: none; font-family: var(--font-display); font-size: 0.8rem;">
                EQUAL SPLIT
              </button>
            </div>
            
            <!-- Split By Items View -->
            <div id="splitByItemsView">
              ${itemsByGuest.map(guest => {
                const guestSubtotal = parseFloat(guest.subtotal);
                const guestTax = guestSubtotal * taxRate;
                const guestService = guestSubtotal * serviceRate;
                const guestTotal = guestSubtotal + guestTax + guestService;
                
                return `
                  <div class="card" style="margin-bottom: var(--space-md); border: 1px solid rgba(255,255,255,0.05);">
                    <div class="card-header" style="background: var(--bg-surface); padding: var(--space-md);">
                      <h3 class="card-title" style="display: flex; align-items: center; gap: var(--space-sm); font-size: 0.95rem;">
                        <span style="width: 32px; height: 32px; border-radius: 8px; background: var(--accent); color: var(--text-inverse); display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 800; font-family: var(--font-display);">
                          ${guest.guestName.charAt(0).toUpperCase()}
                        </span>
                        ${guest.guestName}
                      </h3>
                      <span style="font-family: var(--font-display); font-weight: 800; color: var(--accent); font-size: 1rem;">
                        ${App.formatCurrency(guestTotal)}
                      </span>
                    </div>
                    <div class="card-body" style="padding: var(--space-md);">
                      ${guest.items.map(item => `
                        <div class="flex justify-between items-center" style="padding: 10px 0; border-bottom: 1px solid rgba(255,255,255,0.03);">
                          <div>
                            <div style="font-weight: 600; font-size: 0.9rem;">${item.menuItem?.name || item.name}</div>
                            <div style="color: var(--text-muted); font-size: 0.75rem;">Qty: ${item.quantity}</div>
                          </div>
                          <span style="font-weight: 600; font-size: 0.9rem;">${App.formatCurrency(parseFloat(item.subtotal || item.unit_price * item.quantity))}</span>
                        </div>
                      `).join('')}
                      
                      <div style="margin-top: var(--space-md); padding-top: var(--space-md); border-top: 1px dashed rgba(255,255,255,0.1);">
                        <div class="flex justify-between" style="margin-bottom: 4px; font-size: 0.8rem; color: var(--text-muted);">
                          <span>Subtotal</span>
                          <span>${App.formatCurrency(guestSubtotal)}</span>
                        </div>
                        ${guestTax > 0 ? `
                          <div class="flex justify-between" style="margin-bottom: 4px; font-size: 0.8rem; color: var(--text-muted);">
                            <span>Tax ${taxRateDisplay ? `(${taxRateDisplay}%)` : ''}</span>
                            <span>${App.formatCurrency(guestTax)}</span>
                          </div>
                        ` : ''}
                        ${guestService > 0 ? `
                          <div class="flex justify-between" style="margin-bottom: 4px; font-size: 0.8rem; color: var(--text-muted);">
                            <span>Service ${serviceRateDisplay ? `(${serviceRateDisplay}%)` : ''}</span>
                            <span>${App.formatCurrency(guestService)}</span>
                          </div>
                        ` : ''}
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
            
            <!-- Split Equally View (hidden by default) -->
            <div id="splitEquallyView" style="display: none;">
              <div class="card" style="margin-bottom: var(--space-lg); border: 1px solid rgba(255,255,255,0.05); padding: var(--space-xl); text-align: center;">
                <div style="font-size: 3rem; margin-bottom: var(--space-md); opacity: 0.3;">➗</div>
                <h3 style="font-size: 1rem; color: var(--text-muted); margin-bottom: var(--space-sm); font-family: var(--font-display);">
                  SPLIT BETWEEN ${guestCount} ${guestCount === 1 ? 'GUEST' : 'GUESTS'}
                </h3>
                <div style="font-size: 2.2rem; font-weight: 900; color: var(--accent); margin-bottom: var(--space-sm); font-family: var(--font-display);">
                  ${App.formatCurrency(equalShare)}
                </div>
                <p style="font-size: 0.75rem; color: var(--text-muted); letter-spacing: 0.05em;">PER PERSON</p>
              </div>
              
              ${itemsByGuest.map(guest => `
                <div style="display: flex; align-items: center; gap: var(--space-md); padding: var(--space-md); background: var(--bg-surface); border-radius: 12px; margin-bottom: 8px; border: 1px solid rgba(255,255,255,0.03);">
                  <span style="width: 32px; height: 32px; border-radius: 8px; background: rgba(255,255,255,0.05); color: var(--text-primary); display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 800; font-family: var(--font-display);">
                    ${guest.guestName.charAt(0).toUpperCase()}
                  </span>
                  <span style="flex: 1; font-weight: 500; font-size: 0.9rem;">${guest.guestName}</span>
                  <span style="font-weight: 800; color: var(--accent); font-family: var(--font-display);">${App.formatCurrency(equalShare)}</span>
                </div>
              `).join('')}
            </div>
            
            <!-- Total Summary Bar -->
            <div style="background: var(--bg-surface); border-radius: 16px; padding: var(--space-md); margin-top: var(--space-lg); margin-bottom: var(--space-xl); border: 1px solid rgba(255,255,255,0.05);">
              <div class="flex justify-between items-center">
                <span style="font-weight: 600; color: var(--text-muted); font-size: 0.9rem; font-family: var(--font-display);">TOTAL BILL</span>
                <span style="font-size: 1.3rem; font-weight: 900; color: var(--accent); font-family: var(--font-display);">${App.formatCurrency(overallTotal)}</span>
              </div>
            </div>
            
            <!-- Action Buttons -->
            <button class="btn btn-primary btn-block btn-lg" onclick="CustomerUI.payWithCash()" style="margin-bottom: var(--space-md);">
               Pay with Cash / POS
            </button>
            <button class="btn btn-secondary btn-block" onclick="CustomerUI.showOrderStatus()">
              Back to Order
            </button>
          </div>
        </div>
      `;
    } catch (error) {
      App.hideLoading();
      console.error('[CustomerUI] Bill split error:', error);
      App.showToast('Failed to load bill split', 'error');
    }
  },

  switchSplitMode(mode) {
    const byItemsView = document.getElementById('splitByItemsView');
    const equallyView = document.getElementById('splitEquallyView');
    const byItemsTab = document.getElementById('splitByItemsTab');
    const equallyTab = document.getElementById('splitEquallyTab');
    
    if (mode === 'items') {
      byItemsView.style.display = 'block';
      equallyView.style.display = 'none';
      byItemsTab.style.background = 'var(--accent)';
      byItemsTab.style.color = 'var(--text-inverse)';
      equallyTab.style.background = 'transparent';
      equallyTab.style.color = 'var(--text-muted)';
    } else {
      byItemsView.style.display = 'none';
      equallyView.style.display = 'block';
      equallyTab.style.background = 'var(--accent)';
      equallyTab.style.color = 'var(--text-inverse)';
      byItemsTab.style.background = 'transparent';
      byItemsTab.style.color = 'var(--text-muted)';
    }
  },

  async payWithCash() {
    App.hideModal();
    const order = AppState.currentOrder;
    const subtotal = parseFloat(order.subtotal || 0);
    const taxAmount = parseFloat(order.tax_amount || 0);
    const serviceCharge = parseFloat(order.service_charge || 0);
    const totalAmount = parseFloat(order.total_amount || 0);
    const taxRate = order.restaurant?.tax_rate || 0;
    const serviceRate = order.restaurant?.service_charge_rate || 0;

    App.showModal(
      'Cash Payment',
      `
        <div style="text-align: center; padding: var(--space-4);">
          <div style="font-size: 4rem; margin-bottom: var(--space-4);">💵</div>
          
          <div style="background: var(--color-gray-50); border-radius: 12px; padding: var(--space-4); margin-bottom: var(--space-5); text-align: left;">
            <div class="flex justify-between" style="margin-bottom: var(--space-2);">
              <span style="color: var(--color-gray-600);">Subtotal</span>
              <span style="font-weight: var(--font-weight-semibold);">${App.formatCurrency(subtotal)}</span>
            </div>
            ${taxAmount > 0 ? `
              <div class="flex justify-between" style="margin-bottom: var(--space-2);">
                <span style="color: var(--color-gray-600);">Tax ${taxRate ? `(${taxRate}%)` : ''}</span>
                <span style="font-weight: var(--font-weight-semibold);">${App.formatCurrency(taxAmount)}</span>
              </div>
            ` : ''}
            ${serviceCharge > 0 ? `
              <div class="flex justify-between" style="margin-bottom: var(--space-2);">
                <span style="color: var(--color-gray-600);">Service Charge ${serviceRate ? `(${serviceRate}%)` : ''}</span>
                <span style="font-weight: var(--font-weight-semibold);">${App.formatCurrency(serviceCharge)}</span>
              </div>
            ` : ''}
            <div class="flex justify-between" style="margin-top: var(--space-3); padding-top: var(--space-3); border-top: 2px solid var(--color-gray-300);">
              <span style="font-size: var(--font-size-lg); font-weight: var(--font-weight-bold);">Total</span>
              <span style="font-size: var(--font-size-xl); font-weight: var(--font-weight-bold); color: #30364F;">${App.formatCurrency(totalAmount)}</span>
            </div>
          </div>
          
          <p style="color: var(--color-gray-600); margin-bottom: var(--space-4);">
            Please proceed to the cashier counter to complete your payment
          </p>
          <div style="font-size: var(--font-size-sm); color: var(--color-gray-700); background: #FEF3C7; padding: var(--space-4); border-radius: 12px; border-left: 4px solid #F59E0B;">
            <strong>⚠️ Show this screen to the cashier</strong><br>
            <span style="font-size: var(--font-size-xs); color: var(--color-gray-600);">Order #${order.order_number}</span>
          </div>
        </div>
      `,
      {
        buttons: [
          { text: 'Cancel', primary: false },
          { text: 'Request Cash Payment', primary: true, onClick: 'CustomerUI.requestCashPayment()' }
        ]
      }
    );
  },

  async requestCashPayment() {
    App.hideModal();
    App.showLoading('Sending request to cashier...');

    try {
      const response = await API.requestCashPayment(AppState.currentTable.orderId, AppState.user.sessionToken);

      if (response.status === 'success') {
        App.hideLoading();
        
        App.showModal(
          'Payment Processing',
          `
            <div style="text-align: center; padding: var(--space-4);">
              <div class="spinner" style="margin: 0 auto var(--space-4); width: 40px; height: 40px; border-width: 4px;"></div>
              <h3 style="margin-bottom: var(--space-2);">Cashier Notified</h3>
              <p style="color: var(--color-gray-600); margin-bottom: var(--space-4);">
                Please proceed to the cashier desk or wait for the waiter to arrive to collect your cash payment.
              </p>
            </div>
          `,
          {
            buttons: [
              { text: 'Close', primary: true, onClick: 'App.hideModal()' }
            ]
          }
        );
        
        // Update local state so it doesn't prompt again
        if (AppState.currentOrder) {
          AppState.currentOrder.payment_status = 'processing';
          this.showStatusScreen();
        }
      } else {
        App.hideLoading();
        App.showToast('Request failed. Please try again or ask the waiter.', 'error');
      }
    } catch (error) {
      App.hideLoading();
      console.error('Payment request error:', error);
      App.showToast('Request failed. Please try again.', 'error');
    }
  },

  showReceipt(order) {
      const orderNumber = order.order_number;
      const subtotal = parseFloat(order.subtotal || 0);
      const taxAmount = parseFloat(order.tax_amount || 0);
      const serviceCharge = parseFloat(order.service_charge || 0);
      const totalAmount = parseFloat(order.total_amount || 0);
      const taxRate = order.restaurant?.tax_rate || 0;
      const serviceRate = order.restaurant?.service_charge_rate || 0;
      const restaurantName = order.restaurant?.name || AppState.restaurant?.name || 'Restaurant';
      const tableNumber = AppState.currentTable.tableNumber;

        
        // Clear session storage
        sessionStorage.clear();
        AppState.clear();
        
        // Disconnect socket
        if (typeof SocketClient !== 'undefined') {
          SocketClient.disconnect();
        }
        
        // Show receipt-style thank you
        const app = document.getElementById('app');
        app.innerHTML = `
          <div class="screen flex items-center justify-center" style="background: var(--bg-deep); min-height: 100vh; color: var(--text-primary);">
            <div style="max-width: 420px; width: 100%; padding: var(--space-md);">
              <div style="text-align: center; margin-bottom: var(--space-xl);">
                <div style="width: 80px; height: 80px; border-radius: 50%; background: var(--accent); color: var(--text-inverse); display: flex; align-items: center; justify-content: center; font-size: 2rem; margin: 0 auto var(--space-md);">
                  ✓
                </div>
                <h1 style="font-size: 1.8rem; font-family: var(--font-display); font-weight: 800; margin-bottom: 8px; color: var(--text-primary);">
                  Payment Success!
                </h1>
                <p style="color: var(--text-muted); letter-spacing: 0.1em; font-size: 0.8rem; text-transform: uppercase;">${restaurantName}</p>
              </div>
              
              <div class="card" style="padding: var(--space-xl); margin-bottom: var(--space-xl); border: 1px solid rgba(255,255,255,0.05);">
                <div style="text-align: center; margin-bottom: var(--space-xl); padding-bottom: var(--space-lg); border-bottom: 1px dashed rgba(255,255,255,0.1);">
                  <p style="font-size: 0.7rem; color: var(--text-muted); margin-bottom: 4px; letter-spacing: 0.05em;">ORDER NUMBER</p>
                  <p style="font-size: 1.4rem; font-weight: 800; color: var(--text-primary); font-family: var(--font-display);">#${orderNumber}</p>
                  <p style="font-size: 0.8rem; color: var(--text-muted); margin-top: 4px;">Table ${tableNumber}</p>
                </div>
                
                <div style="margin-bottom: var(--space-md);">
                  <div class="flex justify-between" style="margin-bottom: 8px; font-size: 0.9rem; color: var(--text-muted);">
                    <span>Subtotal</span>
                    <span>${App.formatCurrency(subtotal)}</span>
                  </div>
                  ${taxAmount > 0 ? `
                    <div class="flex justify-between" style="margin-bottom: 8px; font-size: 0.9rem; color: var(--text-muted);">
                      <span>Tax ${taxRate ? `(${taxRate}%)` : ''}</span>
                      <span>${App.formatCurrency(taxAmount)}</span>
                    </div>
                  ` : ''}
                  ${serviceCharge > 0 ? `
                    <div class="flex justify-between" style="margin-bottom: 8px; font-size: 0.9rem; color: var(--text-muted);">
                      <span>Service Charge ${serviceRate ? `(${serviceRate}%)` : ''}</span>
                      <span>${App.formatCurrency(serviceCharge)}</span>
                    </div>
                  ` : ''}
                </div>
                <div class="flex justify-between" style="padding-top: var(--space-lg); border-top: 2px solid rgba(255,255,255,0.08);">
                  <span style="font-family: var(--font-display); font-weight: 700; font-size: 1.1rem; color: var(--accent);">Total Paid</span>
                  <span style="font-family: var(--font-display); font-weight: 900; font-size: 1.4rem; color: var(--accent);">${App.formatCurrency(totalAmount)}</span>
                </div>
              </div>
              
              <div style="text-align: center; padding: var(--space-xl); background: var(--bg-surface); border-radius: 16px; border: 1px solid rgba(255,255,255,0.05);">
                <p style="color: var(--text-primary); font-size: 0.9rem; font-family: var(--font-display);">
                  THANK YOU FOR DINING WITH US! 🍽️
                </p>
                <div style="margin-top: 12px; font-size: 0.6rem; color: var(--text-muted); letter-spacing: 0.1em;">POWERED BY SCANNDINE</div>
              </div>
            </div>
          </div>
        `;
  },

  showGuestList() {
    if (!AppState.currentOrder) return;
    
    // Show loading toast
    App.showToast('Loading guest list...', 'info', 1000);
    
    AppState.loadOrder().then(() => {
      const guests = AppState.currentOrder.guests || [];
      const submittedItems = AppState.currentOrder.submittedItems || [];
      
      // Group items by guest
      const itemsByGuest = {};
      guests.forEach(g => {
        itemsByGuest[g.guest_id] = {
          name: g.guest_name,
          items: []
        };
      });
      
      submittedItems.forEach(item => {
        const guestId = item.added_by_guest_id || item.guest_id;
        if (itemsByGuest[guestId]) {
          itemsByGuest[guestId].items.push(item);
        }
      });

      const modalContent = `
        <div class="guest-list-modal" style="padding: var(--space-md);">
          <h2 class="modal-title" style="font-family: var(--font-display); font-weight: 800; font-size: 1.5rem; margin-bottom: var(--space-lg); border-bottom: 2px solid var(--accent); display: inline-block;">Table Guests</h2>
          <div class="guest-items-container" style="max-height: 60vh; overflow-y: auto; margin-top: var(--space-md);">
            ${guests.map(g => {
              const guestData = itemsByGuest[g.guest_id] || { name: g.guest_name, items: [] };
              return `
                <div class="guest-entry" style="margin-bottom: var(--space-xl); border-left: 3px solid var(--accent); padding-left: var(--space-md);">
                  <div class="guest-header" style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: var(--space-sm);">
                    <span class="guest-name" style="font-weight: 700; color: var(--text-primary); font-size: 1.1rem;">
                      ${g.guest_id === AppState.user.guestId ? 'You (' + g.guest_name + ')' : g.guest_name}
                    </span>
                    <span class="guest-order-count" style="font-size: 0.75rem; color: var(--text-muted); opacity: 0.8;">${guestData.items.length} items ordered</span>
                  </div>
                  <div class="guest-orders">
                    ${guestData.items.map(item => `
                      <div class="guest-order-item" style="display: flex; justify-content: space-between; gap: var(--space-md); font-size: 0.85rem; margin-bottom: 6px;">
                        <span style="color: var(--text-secondary);">${item.quantity}x ${item.menuItem.name}</span>
                        <span style="font-weight: 600; color: var(--text-primary);">${App.formatCurrency(item.subtotal)}</span>
                      </div>
                    `).join('')}
                    ${guestData.items.length === 0 ? '<p class="no-items" style="font-size: 0.8rem; color: var(--text-muted); font-style: italic; opacity: 0.6;">No items finalized yet</p>' : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
      
      App.showModal('Table Guests', modalContent, { hideFooter: true });
    }).catch(err => {
      console.error('[CustomerUI] Failed to load guest list:', err);
      App.showToast('Failed to load guest list', 'error');
    });
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CustomerUI;
}
window.CustomerUI = CustomerUI;