// Customer UI Module - COMPLETE FIXED VERSION
const CustomerUI = {
  currentView: 'loading',
  cartOpen: false,

  async init() {
    console.log('[CustomerUI] Initializing...');

    if (typeof SocketClient !== 'undefined') {
      SocketClient.init();
    }

    await this.handleQREntry();
    this.setupEventListeners();
    this.setupSocketListeners();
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
        
        // ===== FIX: Check order status and route accordingly =====
        const orderStatus = AppState.currentOrder?.status;
        const hasSubmitted = AppState.hasSubmittedItems();
        
        console.log('[CustomerUI] Order status:', orderStatus, '| Has submitted:', hasSubmitted);
        
       // If order is served or in progress, show order tracking
      if (orderStatus === 'served' || orderStatus === 'ready' || orderStatus === 'preparing' || orderStatus === 'confirmed') {
        console.log('[CustomerUI] Order in progress, showing tracking page');
        // Force reload order one more time to ensure we have latest status
        await AppState.loadOrder();
        this.showOrderStatus();
        return;
      }

      // If has submitted items but still pending, show tracking
      if (hasSubmitted) {
        console.log('[CustomerUI] Has submitted items, showing tracking page');
        // Force reload order one more time to ensure we have latest status
        await AppState.loadOrder();
        this.showOrderStatus();
        return;
      }
        
        // Otherwise show menu
        this.showMenu();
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

    const success = await AppState.scanQR(qrToken, null);

    if (success) {
      await AppState.loadMenu(AppState.user.restaurantSlug);
      
      // Load order to check for submitted items
      await AppState.loadOrder();
      
      App.showToast(`Joined Table ${AppState.currentTable.tableNumber}`, 'success');
      
      // Check if there are submitted items - if yes, show them
      const hasSubmittedItems = AppState.hasSubmittedItems();
      console.log('[CustomerUI] Guest joined - has submitted items:', hasSubmittedItems);
      
      this.showMenu();
    }
    else {
      App.showToast('Failed to join table', 'error');
    }
  },

  setupEventListeners() {
    EventSystem.on(EventSystem.EVENTS.CART_UPDATED, (data) => {
      console.log('[CustomerUI] Cart updated:', data);
      this.updateCartUI();
    });
  },

  setupSocketListeners() {
    if (typeof SocketClient === 'undefined') return;

    SocketClient.onGuestConnected((data) => {
      App.showToast(`${data.guestName} joined the table`, 'info', 2000);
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
          this.showOrderStatus(); // Auto-refresh tracking page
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
          this.showOrderStatus();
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
           this.showOrderStatus();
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

  renderLoadingScreen() {
    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="page flex items-center justify-center">
        <div class="text-center">
          <div class="spinner" style="margin: 0 auto var(--space-6);"></div>
          <h2 class="font-bold" style="font-size: var(--font-size-2xl); margin-bottom: var(--space-2);">
            Welcome!
          </h2>
          <p class="text-gray">Joining your table...</p>
        </div>
      </div>
    `;
  },

  showMenu() {
    console.log('[CustomerUI] showMenu called');
    this.currentView = 'menu';
    const app = document.getElementById('app');

    const cart = AppState.getCartItems();
    const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
    
    // Check if there are submitted items to track
    const hasSubmittedItems = AppState.hasSubmittedItems();
    
    console.log('[CustomerUI] Cart items:', cart.length);
    console.log('[CustomerUI] Has submitted items:', hasSubmittedItems);

    // Inject Dynamic Branding
    if (AppState.restaurant) {
      if (AppState.restaurant.primaryColor) {
        document.documentElement.style.setProperty('--color-primary', AppState.restaurant.primaryColor);
      }
      if (AppState.restaurant.secondaryColor) {
        document.documentElement.style.setProperty('--color-secondary', AppState.restaurant.secondaryColor);
        document.documentElement.style.setProperty('--color-gray-50', AppState.restaurant.secondaryColor); // Optionally map to backgrounds too
      }
      if (AppState.restaurant.fontFamily) {
        document.documentElement.style.setProperty('--font-family', `"${AppState.restaurant.fontFamily}", -apple-system, system-ui, sans-serif`);
      }
    }

    const logoHtml = AppState.restaurant?.logoUrl 
      ? `
        <div style="display: flex; align-items: center;">
          <img src="${AppState.restaurant.logoUrl}" 
               alt="${AppState.restaurant.name}" 
               style="height: 48px; object-fit: contain; border-radius: 4px;"
               onerror="this.style.display='none'; this.nextElementSibling.style.display='block';">
          <h1 style="display: none; margin: 0; font-size: var(--font-size-2xl); font-weight: var(--font-weight-bold); letter-spacing: -1px; text-transform: uppercase;">
            ${AppState.restaurant.name}
          </h1>
        </div>
      `
      : `<h1 class="page-title" style="margin-bottom: 0;">${AppState.restaurant?.name || 'Menu'}</h1>`;

    app.innerHTML = `
      <div class="page">
        <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; padding: var(--space-6) var(--space-4); background: var(--color-primary); color: white; border-bottom: none;">
          <div style="display: flex; flex-direction: column; gap: var(--space-1);">
            ${logoHtml}
            <p class="page-subtitle" style="margin: 0; font-weight: 500; color: rgba(255, 255, 255, 0.9);">Table ${AppState.currentTable.tableNumber} • ${AppState.user.guestName}</p>
          </div>
          <button class="btn btn-secondary" id="trackOrderBtn" style="background: rgba(255, 255, 255, 0.2); color: white; font-weight: 600; border: 1px solid rgba(255, 255, 255, 0.3); padding: 8px 16px; border-radius: 24px; cursor: pointer; font-size: 13px; white-space: nowrap; backdrop-filter: blur(4px); transition: all 0.2s;">
            ${hasSubmittedItems ? '📦 Track Order' : '📋 Order Status'}
          </button>
        </div>

        <div class="category-nav" id="categoryNav">
          ${this.renderCategories()}
        </div>

        <div class="container" style="margin-top: var(--space-6);">
          ${this.renderMenuSections()}
        </div>

        ${cartCount > 0 ? this.renderCartFAB() : ''}
      </div>

      ${this.renderCartBottomSheet()}
    `;

    this.attachMenuEventListeners();

    // Attach track order button listener
    const trackBtn = document.getElementById('trackOrderBtn');
    if (trackBtn) {
      trackBtn.addEventListener('click', () => {
        console.log('[CustomerUI] Track order button clicked');
        this.showOrderStatus();
      });
    }
  },

  renderCategories() {
    return AppState.menu.categories
      .sort((a, b) => a.order - b.order)
      .map((cat, index) => `
        <button class="category-tab ${index === 0 ? 'active' : ''}" 
                data-category="${cat.id}"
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
          <section id="category-${cat.id}" style="margin-bottom: var(--space-8);">
            <h2 style="font-size: var(--font-size-2xl); font-weight: var(--font-weight-bold); margin-bottom: var(--space-4);">
              ${cat.name}
            </h2>
            <div style="display: flex; flex-direction: column; gap: var(--space-3);">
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
      <div class="menu-item-list ${!item.inStock ? 'out-of-stock' : ''}" data-item-id="${item.id}">
        <img src="${item.image}" alt="${item.name}" class="menu-item-list-image" 
             onerror="this.src='https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=80'">
        <div class="menu-item-list-content">
          <h3 class="menu-item-list-name">${item.name}</h3>
          <p class="menu-item-list-description">${item.description}</p>
        </div>
        <div class="menu-item-list-actions">
          <span class="menu-item-list-price">${App.formatCurrency(item.price)}</span>
          <button class="btn btn-primary btn-sm" 
                  onclick="CustomerUI.addToCart('${item.id}')"
                  ${isDisabled ? 'disabled' : ''}>
            ${inCart ? `In Cart (${inCart.quantity})` : 'Add'}
          </button>
        </div>
      </div>
    `;
  },

  renderCartFAB() {
    const itemCount = AppState.getCartItemCount();
    if (itemCount === 0) return '';

    return `
      <button class="fab" onclick="CustomerUI.toggleCart()" style="width: auto; padding: 0 var(--space-6); border-radius: var(--radius-full);">
        <span style="margin-right: var(--space-2);">🛒</span>
        <span style="font-size: var(--font-size-base); font-weight: var(--font-weight-semibold);">
          ${itemCount} ${itemCount === 1 ? 'item' : 'items'}
        </span>
      </button>
    `;
  },

  renderCartBottomSheet() {
    const cart = AppState.getCartItems();
    const total = AppState.getCartTotal();

    return `
      <div class="bottom-sheet" id="cartSheet">
        <div class="bottom-sheet-header">
          <div class="bottom-sheet-handle"></div>
          <button onclick="CustomerUI.closeCart()" style="position: absolute; right: 20px; top: 20px; background: none; border: none; font-size: 24px; cursor: pointer;">✕</button>
          <h3 class="bottom-sheet-title">Your Cart</h3>
          <p style="text-align: center; font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">
            Table ${AppState.currentTable.tableNumber} • ${AppState.user.guestName}
          </p>
        </div>
        <div class="bottom-sheet-body">
          ${cart.length === 0 ? `
            <div class="text-center" style="padding: var(--space-8);">
              <p class="text-gray">Your cart is empty</p>
            </div>
          ` : `
            ${cart.map(item => this.renderCartItem(item)).join('')}
            
            <div style="margin-top: var(--space-6); padding-top: var(--space-4); border-top: 2px solid var(--color-gray-200);">
              <div class="flex justify-between items-center" style="margin-bottom: var(--space-4);">
                <span style="font-size: var(--font-size-lg); font-weight: var(--font-weight-semibold);">Total</span>
                <span style="font-size: var(--font-size-2xl); font-weight: var(--font-weight-bold); color: var(--color-primary);">
                  ${App.formatCurrency(total)}
                </span>
              </div>
            </div>
          `}
        </div>
        ${cart.length > 0 ? `
          <div class="bottom-sheet-footer">
            <button class="btn btn-primary btn-block btn-lg" 
                    onclick="CustomerUI.placeOrder()">
              Place Order
            </button>
          </div>
        ` : ''}
      </div>
    `;
  },

  renderCartItem(item) {
    return `
      <div class="cart-item">
        <img src="${item.image}" alt="${item.name}" class="cart-item-image"
             onerror="this.src='https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=60'">
        <div class="cart-item-details">
          <div class="cart-item-name">${item.name}</div>
          <div class="cart-item-price">${App.formatCurrency(item.price)} each</div>
          <div class="cart-item-controls">
            <button class="quantity-btn" onclick="CustomerUI.updateQuantity('${item.orderItemId}', ${item.quantity - 1})">−</button>
            <span class="quantity-display">${item.quantity}</span>
            <button class="quantity-btn" onclick="CustomerUI.updateQuantity('${item.orderItemId}', ${item.quantity + 1})">+</button>
            <button class="btn btn-sm btn-danger" style="margin-left: auto;" onclick="CustomerUI.removeFromCart('${item.orderItemId}')">Remove</button>
          </div>
        </div>
        <div style="text-align: right; font-weight: var(--font-weight-semibold);">
          ${App.formatCurrency(item.price * item.quantity)}
        </div>
      </div>
    `;
  },

  attachMenuEventListeners() {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const categoryId = entry.target.id.replace('category-', '');
          document.querySelectorAll('.category-tab').forEach(tab => {
            tab.classList.toggle('active', tab.dataset.category === categoryId);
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
    if (section) {
      const offset = 140;
      const top = section.offsetTop - offset;
      window.scrollTo({ top, behavior: 'smooth' });
    }
  },

  async addToCart(menuItemId) {
    const button = document.querySelector(`[data-item-id="${menuItemId}"] button`);
    if (button) button.disabled = true;

    try {
      const success = await AppState.addToCart(menuItemId, 1);
      
      if (success) {
        App.showToast('Added to cart', 'success', 2000);
        this.updateCartUI();

        if (button) {
          button.classList.add('animate-scale-in');
          setTimeout(() => button.classList.remove('animate-scale-in'), 300);
        }
      } else {
        App.showToast('Failed to add item', 'error');
      }
    } catch (error) {
      App.showToast('Failed to add item', 'error');
    }

    if (button) button.disabled = false;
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

  async updateQuantity(orderItemId, newQuantity) {
    try {
      const success = await AppState.updateCartQuantity(orderItemId, newQuantity);
      if (success) {
        this.updateCartUI();
      } else {
        App.showToast('Failed to update quantity', 'error');
      }
    } catch (error) {
      App.showToast('Failed to update quantity', 'error');
    }
  },

  toggleCart() {
    const sheet = document.getElementById('cartSheet');
    if (sheet) {
      this.cartOpen = !this.cartOpen;
      sheet.classList.toggle('show', this.cartOpen);
    }
  },

  closeCart() {
    const sheet = document.getElementById('cartSheet');
    if (sheet) {
      this.cartOpen = false;
      sheet.classList.remove('show');
    }
  },

  updateCartUI() {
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

    document.querySelectorAll('.menu-item-list').forEach(itemEl => {
      const itemId = itemEl.dataset.itemId;
      const cart = AppState.getCartItems();
      const inCart = cart.find(i => i.menuItemId == itemId);
      const button = itemEl.querySelector('button');

      if (button && inCart) {
        button.textContent = `In Cart (${inCart.quantity})`;
      } else if (button) {
        button.textContent = 'Add';
      }
    });
  },

  placeOrder() {
    this.closeCart();

    if (!AppState.hasItemsInCart()) {
      App.showToast('Cart is empty', 'warning');
      return;
    }

    const isIncremental = AppState.hasSubmittedItems();
    const modalTitle = isIncremental ? 'Add to Your Order?' : 'Confirm Order';
    const mainBody = isIncremental 
      ? `You already have an active order. These items will be ADDED to it.` 
      : `Are you sure you want to place this order?`;

    App.showModal(
      modalTitle,
      `
        <p style="margin-bottom: var(--space-4);">
          ${mainBody}
        </p>
        <p style="font-size: var(--font-size-sm); color: var(--color-gray-600);">
          This batch: <strong style="color: var(--color-primary); font-size: var(--font-size-lg);">${App.formatCurrency(AppState.getCartTotal())}</strong>
        </p>
        <p style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-2);">
          ${isIncremental ? 'Ready to add more?' : 'Once placed, your order will be sent to the kitchen.'}
        </p>
      `,
      {
        buttons: [
          { text: 'Wait, not yet', primary: false },
          { text: isIncremental ? 'Add to Order' : 'Confirm Order', primary: true, onClick: 'CustomerUI.confirmPlaceOrder()' }
        ]
      }
    );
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
        
        // Close cart and show order tracking
        this.closeCart();
        this.showOrderStatus();
      } else {
        App.showToast('Failed to place order', 'error');
      }
    } catch (error) {
      App.hideLoading();
      console.error('[CustomerUI] Place order error:', error);
      App.showToast('Failed to place order', 'error');
    }
  },

  showOrderStatus() {
    console.log('[CustomerUI] ===== showOrderStatus CLICKED =====');
    console.log('[CustomerUI] showOrderStatus called');
    this.currentView = 'order-status';
    const order = AppState.currentOrder;
     // ===== DEBUG LOGGING =====
    console.log('[CustomerUI] Full order object:', order);
    console.log('[CustomerUI] Order status:', order?.status);
    console.log('[CustomerUI] Order items:', order?.items);
    console.log('[CustomerUI] Submitted items count:', AppState.getSubmittedItems().length);

    console.log('[DEBUG] Order status:', order.status); 
    console.log('[DEBUG] Should show payment?', order.status === 'served'); 

    if (!order) {
      console.log('[CustomerUI] No order found, showing menu');
      this.showMenu();
      return;
    }

    // Get submitted items only
    const submittedItems = AppState.getSubmittedItems();
    
    console.log('[CustomerUI] Submitted items:', submittedItems.length);

    // If no submitted items, show empty state
    if (submittedItems.length === 0) {
      const app = document.getElementById('app');
      app.innerHTML = `
        <div class="page">
          <div class="page-header">
            <h1 class="page-title">Order Status</h1>
            <p class="page-subtitle">Table ${AppState.currentTable.tableNumber} • Order #${order.order_number}</p>
          </div>

          <div class="container" style="margin-top: var(--space-6);">
            <div class="card">
              <div class="card-body" style="text-align: center; padding: var(--space-8);">
                <div style="font-size: 4rem; margin-bottom: var(--space-4); opacity: 0.5;">📋</div>
                <h3 style="font-size: var(--font-size-xl); margin-bottom: var(--space-2); color: var(--color-gray-700);">
                  No Orders Yet
                </h3>
                <p style="color: var(--color-gray-600); margin-bottom: var(--space-6);">
                  Items will appear here once someone at your table places an order.
                </p>
                <button class="btn btn-primary btn-lg" onclick="CustomerUI.backToMenu()">
                  Browse Menu →
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
      return;
    }

    // Calculate total for submitted items
    const submittedTotal = submittedItems.reduce((sum, item) => 
      sum + (item.price * item.quantity), 0
    );

    // Get tax and service charge from the order object
    const subtotal = parseFloat(order.subtotal || submittedTotal);
    const taxAmount = parseFloat(order.tax_amount || 0);
    const serviceCharge = parseFloat(order.service_charge || 0);
    const totalAmount = parseFloat(order.total_amount || subtotal);
    const taxRate = order.restaurant?.tax_rate || 0;
    const serviceRate = order.restaurant?.service_charge_rate || 0;

    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="page">
        <div class="page-header" style="background: var(--color-primary); color: white; border-bottom: 2px solid var(--color-secondary); display: flex; align-items: center; justify-content: space-between; padding: var(--space-4) var(--space-6);">
          <div style="display: flex; align-items: center; gap: var(--space-4);">
            ${AppState.restaurant?.logoUrl ? 
              `<img src="${AppState.restaurant.logoUrl}" alt="Logo" class="logo" style="height: 40px; width: auto; object-fit: contain;">` : 
              `<span style="font-size: 1.5rem; font-weight: 900; letter-spacing: -1px; color: white;">SIZZLER</span>`
            }
            <div style="height: 24px; width: 1px; background: rgba(255,255,255,0.2);"></div>
            <h1 class="page-title" style="color: white; font-size: var(--font-size-lg); font-weight: 800; margin: 0;">Order Status</h1>
          </div>
          <div style="text-align: right;">
            <p class="page-subtitle" style="color: rgba(255, 255, 255, 0.8); font-size: 0.75rem; margin: 0;">Table ${AppState.currentTable.tableNumber}</p>
            <p style="font-size: 0.65rem; color: rgba(255, 255, 255, 0.5); margin: 0;">#${order.order_number}</p>
          </div>
        </div>

        <div class="container" style="margin-top: var(--space-6);">
          <div class="card" style="margin-bottom: var(--space-6);">
            <div class="card-header">
              <h3 class="card-title">Order Progress</h3>
              <span class="badge badge-${order.status}">${order.status.toUpperCase()}</span>
            </div>
            <div class="card-body">
              <div class="timeline" id="orderTimeline">
                ${this.renderOrderTimeline(order)}
              </div>
            </div>
          </div>

          <div class="card" style="margin-bottom: var(--space-6);">
            <div class="card-header">
              <h3 class="card-title">Submitted Items (${submittedItems.length})</h3>
            </div>
            <div class="card-body">
              ${submittedItems.map(item => this.renderOrderItem(item)).join('')}
              
              <div style="margin-top: var(--space-6); padding-top: var(--space-4); border-top: 2px solid var(--color-gray-200);">
                <div class="flex justify-between items-center" style="margin-bottom: var(--space-2);">
                  <span style="color: var(--color-gray-600);">Subtotal</span>
                  <span style="font-weight: var(--font-weight-semibold);">${App.formatCurrency(subtotal)}</span>
                </div>
                ${taxAmount > 0 ? `
                  <div class="flex justify-between items-center" style="margin-bottom: var(--space-2);">
                    <span style="color: var(--color-gray-600);">Tax ${taxRate ? `(${taxRate}%)` : ''}</span>
                    <span style="font-weight: var(--font-weight-semibold);">${App.formatCurrency(taxAmount)}</span>
                  </div>
                ` : ''}
                ${serviceCharge > 0 ? `
                  <div class="flex justify-between items-center" style="margin-bottom: var(--space-2);">
                    <span style="color: var(--color-gray-600);">Service Charge ${serviceRate ? `(${serviceRate}%)` : ''}</span>
                    <span style="font-weight: var(--font-weight-semibold);">${App.formatCurrency(serviceCharge)}</span>
                  </div>
                ` : ''}
                <div class="flex justify-between items-center" style="margin-top: var(--space-3); padding-top: var(--space-3); border-top: 1px solid var(--color-gray-200);">
                  <span style="font-size: var(--font-size-lg); font-weight: var(--font-weight-bold);">Total</span>
                  <span style="font-size: var(--font-size-2xl); font-weight: var(--font-weight-bold); color: var(--color-primary);">
                    ${App.formatCurrency(totalAmount)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          ${order.payment_status === 'processing' ? `
            <div style="text-align: center; padding: var(--space-6); background: var(--color-gray-50); border-radius: var(--radius-lg);">
              <p style="color: var(--color-gray-600); margin-bottom: var(--space-2);">
                ⏳ Processing Payment
              </p>
              <p style="font-size: var(--font-size-sm); color: var(--color-gray-500);">
                Please proceed to the cashier desk or wait for the waiter.
              </p>
            </div>
          ` : order.status === 'served' ? `
            <div style="display: flex; flex-direction: column; gap: var(--space-3);">
              <button class="btn btn-primary btn-block btn-lg" onclick="CustomerUI.showPayment()" style="padding: var(--space-5); font-size: var(--font-size-lg); background: var(--color-secondary); border: none;">
                💵 Proceed to Payment
              </button>
              <button class="btn btn-outline btn-block btn-lg" onclick="CustomerUI.showBillSplit()" style="padding: var(--space-5); font-size: var(--font-size-lg); border: 2px solid var(--color-primary); color: var(--color-primary);">
                👥 Split Bill
              </button>
            </div>
          ` : `
            <div style="text-align: center; padding: var(--space-6); background: var(--color-gray-50); border-radius: var(--radius-lg);">
              <p style="color: var(--color-gray-600); margin-bottom: var(--space-2);">
                ⏳ Your order is being prepared
              </p>
              <p style="font-size: var(--font-size-sm); color: var(--color-gray-500);">
                Payment will be available once your order is served
              </p>
            </div>
          `}

          <div style="margin-top: var(--space-4);">
            <button class="btn btn-secondary btn-block" onclick="CustomerUI.backToMenu()" style="background: var(--color-gray-100); border-color: var(--color-gray-200); color: var(--color-gray-700);">
              ➕ Add More Items
            </button>
          </div>
        </div>
      </div>
    `;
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
        <div class="timeline-item ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''}">
          <div class="timeline-dot"></div>
          <div class="timeline-content">
            <div class="timeline-title">${statusLabels[status]}</div>
          </div>
        </div>
      `;
    }).join('');
  },

  renderOrderItem(item) {
    return `
      <div class="flex justify-between items-center" style="padding: var(--space-3) 0; border-bottom: 1px solid var(--color-gray-100);">
        <div>
          <div style="font-weight: var(--font-weight-semibold);">${item.name}</div>
          <div style="font-size: var(--font-size-sm); color: var(--color-gray-600);">
            ${App.formatCurrency(item.price)} × ${item.quantity}
          </div>
        </div>
        <div style="font-weight: var(--font-weight-semibold);">
          ${App.formatCurrency(item.price * item.quantity)}
        </div>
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
        <div style="padding: var(--space-4);">
          <div style="background: var(--color-gray-50); border-radius: 12px; padding: var(--space-5); margin-bottom: var(--space-6);">
            <div class="flex justify-between items-center" style="margin-bottom: var(--space-2);">
              <span style="color: var(--color-gray-600);">Subtotal</span>
              <span style="font-weight: var(--font-weight-semibold);">${App.formatCurrency(subtotal)}</span>
            </div>
            ${taxAmount > 0 ? `
              <div class="flex justify-between items-center" style="margin-bottom: var(--space-2);">
                <span style="color: var(--color-gray-600);">Tax ${taxRate ? `(${taxRate}%)` : ''}</span>
                <span style="font-weight: var(--font-weight-semibold);">${App.formatCurrency(taxAmount)}</span>
              </div>
            ` : ''}
            ${serviceCharge > 0 ? `
              <div class="flex justify-between items-center" style="margin-bottom: var(--space-2);">
                <span style="color: var(--color-gray-600);">Service Charge ${serviceRate ? `(${serviceRate}%)` : ''}</span>
                <span style="font-weight: var(--font-weight-semibold);">${App.formatCurrency(serviceCharge)}</span>
              </div>
            ` : ''}
            <div class="flex justify-between items-center" style="margin-top: var(--space-3); padding-top: var(--space-3); border-top: 2px solid var(--color-gray-300);">
              <span style="font-size: var(--font-size-lg); font-weight: var(--font-weight-bold);">Total</span>
              <span style="font-size: var(--font-size-2xl); font-weight: var(--font-weight-bold); color: #30364F;">${App.formatCurrency(totalAmount)}</span>
            </div>
          </div>
          
          <div style="display: flex; flex-direction: column; gap: var(--space-3);">
            <button class="btn btn-primary btn-block btn-lg" onclick="CustomerUI.payWithCash()" style="padding: var(--space-5); font-size: var(--font-size-lg); background: #30364F;">
              💵 Pay with Cash
            </button>
          </div>
          
          <p style="font-size: var(--font-size-sm); color: var(--color-gray-500); margin-top: var(--space-4); text-align: center;">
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
        <div class="page">
          <div class="page-header">
            <h1 class="page-title">Split Bill</h1>
            <p class="page-subtitle">Table ${AppState.currentTable.tableNumber} • Order #${order.order_number}</p>
          </div>
          
          <div class="container" style="margin-top: var(--space-4);">
            <!-- Split Mode Tabs -->
            <div style="display: flex; gap: var(--space-2); margin-bottom: var(--space-6); background: var(--color-gray-100); border-radius: 12px; padding: 4px;">
              <button id="splitByItemsTab" class="btn" onclick="CustomerUI.switchSplitMode('items')" style="flex: 1; padding: var(--space-3); border-radius: 10px; font-weight: 600; background: #30364F; color: white; border: none; cursor: pointer;">
                🍽️ By Items
              </button>
              <button id="splitEquallyTab" class="btn" onclick="CustomerUI.switchSplitMode('equal')" style="flex: 1; padding: var(--space-3); border-radius: 10px; font-weight: 600; background: transparent; color: var(--color-gray-600); border: none; cursor: pointer;">
                ➗ Split Equally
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
                  <div class="card" style="margin-bottom: var(--space-4);">
                    <div class="card-header" style="background: var(--color-gray-50);">
                      <h3 class="card-title" style="display: flex; align-items: center; gap: var(--space-2);">
                        <span style="width: 36px; height: 36px; border-radius: 50%; background: #30364F; color: white; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 700;">
                          ${guest.guestName.charAt(0).toUpperCase()}
                        </span>
                        ${guest.guestName}
                      </h3>
                      <span style="font-size: var(--font-size-lg); font-weight: var(--font-weight-bold); color: #30364F;">
                        ${App.formatCurrency(guestTotal)}
                      </span>
                    </div>
                    <div class="card-body">
                      ${guest.items.map(item => `
                        <div class="flex justify-between items-center" style="padding: var(--space-2) 0; border-bottom: 1px solid var(--color-gray-100);">
                          <div>
                            <span style="font-weight: var(--font-weight-semibold);">${item.menuItem?.name || item.name}</span>
                            <span style="color: var(--color-gray-500); font-size: var(--font-size-sm);"> × ${item.quantity}</span>
                          </div>
                          <span style="font-weight: var(--font-weight-semibold);">${App.formatCurrency(parseFloat(item.subtotal || item.unit_price * item.quantity))}</span>
                        </div>
                      `).join('')}
                      
                      <div style="margin-top: var(--space-3); padding-top: var(--space-3); border-top: 2px solid var(--color-gray-200);">
                        <div class="flex justify-between" style="margin-bottom: var(--space-1); font-size: var(--font-size-sm); color: var(--color-gray-600);">
                          <span>Subtotal</span>
                          <span>${App.formatCurrency(guestSubtotal)}</span>
                        </div>
                        ${guestTax > 0 ? `
                          <div class="flex justify-between" style="margin-bottom: var(--space-1); font-size: var(--font-size-sm); color: var(--color-gray-600);">
                            <span>Tax ${taxRateDisplay ? `(${taxRateDisplay}%)` : ''}</span>
                            <span>${App.formatCurrency(guestTax)}</span>
                          </div>
                        ` : ''}
                        ${guestService > 0 ? `
                          <div class="flex justify-between" style="margin-bottom: var(--space-1); font-size: var(--font-size-sm); color: var(--color-gray-600);">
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
              <div class="card" style="margin-bottom: var(--space-4);">
                <div class="card-body" style="text-align: center; padding: var(--space-8);">
                  <div style="font-size: 3.5rem; margin-bottom: var(--space-4);">➗</div>
                  <h3 style="font-size: var(--font-size-xl); color: var(--color-gray-700); margin-bottom: var(--space-2);">
                    Split between ${guestCount} ${guestCount === 1 ? 'person' : 'people'}
                  </h3>
                  <div style="font-size: var(--font-size-4xl); font-weight: var(--font-weight-bold); color: #30364F; margin: var(--space-4) 0;">
                    ${App.formatCurrency(equalShare)}
                  </div>
                  <p style="font-size: var(--font-size-sm); color: var(--color-gray-500);">
                    per person
                  </p>
                  
                  <div style="margin-top: var(--space-6); background: var(--color-gray-50); border-radius: 12px; padding: var(--space-4); text-align: left;">
                    <div class="flex justify-between" style="margin-bottom: var(--space-2);">
                      <span style="color: var(--color-gray-600);">Total Bill</span>
                      <span style="font-weight: var(--font-weight-semibold);">${App.formatCurrency(overallTotal)}</span>
                    </div>
                    <div class="flex justify-between" style="margin-bottom: var(--space-2);">
                      <span style="color: var(--color-gray-600);">Number of Guests</span>
                      <span style="font-weight: var(--font-weight-semibold);">${guestCount}</span>
                    </div>
                    <div class="flex justify-between" style="padding-top: var(--space-2); border-top: 1px solid var(--color-gray-200);">
                      <span style="font-weight: var(--font-weight-bold);">Each Pays</span>
                      <span style="font-weight: var(--font-weight-bold); color: #30364F;">${App.formatCurrency(equalShare)}</span>
                    </div>
                  </div>
                </div>
              </div>
              
              ${itemsByGuest.map(guest => `
                <div style="display: flex; align-items: center; gap: var(--space-3); padding: var(--space-3); background: var(--color-gray-50); border-radius: 10px; margin-bottom: var(--space-2);">
                  <span style="width: 36px; height: 36px; border-radius: 50%; background: #30364F; color: white; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 700; flex-shrink: 0;">
                    ${guest.guestName.charAt(0).toUpperCase()}
                  </span>
                  <span style="flex: 1; font-weight: var(--font-weight-semibold);">${guest.guestName}</span>
                  <span style="font-weight: var(--font-weight-bold); color: #30364F;">${App.formatCurrency(equalShare)}</span>
                </div>
              `).join('')}
            </div>
            
            <!-- Total Summary Bar -->
            <div style="background: var(--color-gray-50); border-radius: 12px; padding: var(--space-4); margin-top: var(--space-4); margin-bottom: var(--space-4);">
              <div class="flex justify-between items-center">
                <span style="font-weight: var(--font-weight-semibold); color: var(--color-gray-600);">Total Bill</span>
                <span style="font-size: var(--font-size-xl); font-weight: var(--font-weight-bold); color: #30364F;">${App.formatCurrency(overallTotal)}</span>
              </div>
            </div>
            
            <!-- Action Buttons -->
            <button class="btn btn-primary btn-block btn-lg" onclick="CustomerUI.payWithCash()" style="padding: var(--space-5); font-size: var(--font-size-lg); background: #30364F; margin-bottom: var(--space-3);">
              💵 Pay with Cash
            </button>
            <button class="btn btn-secondary btn-block" onclick="CustomerUI.showOrderStatus()" style="background: var(--color-gray-100); border-color: var(--color-gray-200); color: var(--color-gray-700);">
              ← Back to Order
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
      byItemsTab.style.background = '#30364F';
      byItemsTab.style.color = 'white';
      equallyTab.style.background = 'transparent';
      equallyTab.style.color = 'var(--color-gray-600)';
    } else {
      byItemsView.style.display = 'none';
      equallyView.style.display = 'block';
      equallyTab.style.background = '#30364F';
      equallyTab.style.color = 'white';
      byItemsTab.style.background = 'transparent';
      byItemsTab.style.color = 'var(--color-gray-600)';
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
          this.showOrderStatus();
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
          <div class="page flex items-center justify-center">
            <div style="max-width: 420px; width: 100%; padding: var(--space-6);">
              <div style="text-align: center; margin-bottom: var(--space-6);">
                <div style="width: 80px; height: 80px; border-radius: 50%; background: #10B981; color: white; display: flex; align-items: center; justify-content: center; font-size: 2.5rem; margin: 0 auto var(--space-4);">
                  ✓
                </div>
                <h1 style="font-size: var(--font-size-3xl); font-weight: var(--font-weight-bold); margin-bottom: var(--space-2); color: #10B981;">
                  Payment Confirmed!
                </h1>
                <p style="color: var(--color-gray-500);">${restaurantName}</p>
              </div>
              
              <div style="background: var(--color-gray-50); border-radius: 16px; padding: var(--space-5); margin-bottom: var(--space-6); border: 1px solid var(--color-gray-200);">
                <div style="text-align: center; margin-bottom: var(--space-4); padding-bottom: var(--space-4); border-bottom: 1px dashed var(--color-gray-300);">
                  <p style="font-size: var(--font-size-sm); color: var(--color-gray-500); margin-bottom: var(--space-1);">Order Number</p>
                  <p style="font-size: var(--font-size-xl); font-weight: var(--font-weight-bold); color: #30364F;">#${orderNumber}</p>
                  <p style="font-size: var(--font-size-sm); color: var(--color-gray-500); margin-top: var(--space-1);">Table ${tableNumber}</p>
                </div>
                
                <div style="margin-bottom: var(--space-2);">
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
                </div>
                <div class="flex justify-between" style="padding-top: var(--space-3); border-top: 2px solid var(--color-gray-300);">
                  <span style="font-size: var(--font-size-lg); font-weight: var(--font-weight-bold);">Total Paid</span>
                  <span style="font-size: var(--font-size-xl); font-weight: var(--font-weight-bold); color: #10B981;">${App.formatCurrency(totalAmount)}</span>
                </div>
              </div>
              
              <div style="text-align: center; padding: var(--space-4); background: var(--color-gray-50); border-radius: 12px;">
                <p style="color: var(--color-gray-600); font-size: var(--font-size-base);">
        We hope to see you again soon! 🍽️
                </p>
              </div>
            </div>
          </div>
        `;
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CustomerUI;
}
window.CustomerUI = CustomerUI;