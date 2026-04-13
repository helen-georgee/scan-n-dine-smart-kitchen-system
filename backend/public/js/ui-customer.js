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
          // Other guests: refresh view to show "Track Order" button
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
        document.documentElement.style.setProperty('--font-family-base', `"${AppState.restaurant.fontFamily}", -apple-system, system-ui, sans-serif`);
      }
    }

    const logoHtml = AppState.restaurant?.logoUrl 
      ? `<img src="${AppState.restaurant.logoUrl}" alt="${AppState.restaurant.name}" style="height: 48px; object-fit: contain; border-radius: 8px;">`
      : `<h1 class="page-title" style="margin-bottom: 0;">${AppState.restaurant?.name || 'Menu'}</h1>`;

    app.innerHTML = `
      <div class="page">
        <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; padding: var(--space-6) var(--space-4); border-bottom: 1px solid var(--color-gray-200);">
          <div style="display: flex; flex-direction: column; gap: var(--space-2);">
            ${logoHtml}
            <p class="page-subtitle" style="margin: 0; font-weight: 500;">Table ${AppState.currentTable.tableNumber} • ${AppState.user.guestName}</p>
          </div>
          <button class="btn btn-secondary" id="trackOrderBtn" style="background: white; color: var(--color-primary); font-weight: 600; border: 2px solid var(--color-primary); padding: 10px 20px; border-radius: 24px; cursor: pointer; font-size: 14px; white-space: nowrap; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05); transition: all 0.2s;">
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

    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="page">
        <div class="page-header">
          <h1 class="page-title">Order Status</h1>
          <p class="page-subtitle">Table ${AppState.currentTable.tableNumber} • Order #${order.order_number}</p>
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
                <div class="flex justify-between items-center">
                  <span style="font-size: var(--font-size-lg); font-weight: var(--font-weight-semibold);">Subtotal</span>
                  <span style="font-size: var(--font-size-2xl); font-weight: var(--font-weight-bold); color: var(--color-primary);">
                    ${App.formatCurrency(submittedTotal)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          ${order.status === 'served' ? `
            <button class="btn btn-primary btn-block btn-lg" onclick="CustomerUI.showPayment()">
              💳 Proceed to Payment
            </button>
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
    App.showModal(
      'Choose Payment Method',
      `
        <div style="text-align: center; padding: var(--space-4);">
          <h3 style="font-size: var(--font-size-xl); margin-bottom: var(--space-6); color: var(--color-gray-700);">
            Total Amount: <span style="color: #30364F; font-weight: bold;">${App.formatCurrency(AppState.currentOrder.total_amount)}</span>
          </h3>
          
          <div style="display: flex; flex-direction: column; gap: var(--space-4); margin-bottom: var(--space-4);">
            <button class="btn btn-primary btn-block btn-lg" onclick="CustomerUI.payWithCard()" style="padding: var(--space-6); font-size: var(--font-size-lg); background: #30364F;">
              💳 Pay with Card
            </button>
            <button class="btn btn-outline btn-block btn-lg" onclick="CustomerUI.payWithCash()" style="padding: var(--space-6); font-size: var(--font-size-lg); border: 2px solid #30364F; color: #30364F;">
              💵 Pay with Cash
            </button>
          </div>
          
          <p style="font-size: var(--font-size-sm); color: var(--color-gray-500); margin-top: var(--space-4);">
            Select your preferred payment method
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

  async payWithCard() {
    App.hideModal();
    App.showLoading('Processing card payment...');
    
    // Simulate card payment processing
    setTimeout(async () => {
      await this.completePayment();
    }, 2000);
  },

  async payWithCash() {
    App.hideModal();
    App.showModal(
      'Cash Payment',
      `
        <div style="text-align: center; padding: var(--space-6);">
          <div style="font-size: 4rem; margin-bottom: var(--space-4);">💵</div>
          <h3 style="font-size: var(--font-size-xl); margin-bottom: var(--space-4); color: #30364F;">
            Total: ${App.formatCurrency(AppState.currentOrder.total_amount)}
          </h3>
          <p style="color: var(--color-gray-600); margin-bottom: var(--space-6);">
            Please proceed to the cashier counter to complete your payment
          </p>
          <div style="font-size: var(--font-size-sm); color: var(--color-gray-700); background: #FEF3C7; padding: var(--space-4); border-radius: 12px; border-left: 4px solid #F59E0B;">
            <strong>⚠️ Show this screen to the cashier</strong><br>
            <span style="font-size: var(--font-size-xs); color: var(--color-gray-600);">Order #${AppState.currentOrder.order_number}</span>
          </div>
        </div>
      `,
      {
        buttons: [
          { text: 'Cancel', primary: false },
          { text: 'Payment Completed ✓', primary: true, onClick: 'CustomerUI.completePayment()' }
        ]
      }
    );
  },
  async completePayment() {
    App.hideModal();
    App.showLoading('Processing payment...');

    try {
      const response = await API.completeOrder(AppState.currentTable.orderId, AppState.user.sessionToken);

      if (response.status === 'success') {
        App.hideLoading();
        
        // Store order number before clearing
        const orderNumber = AppState.currentOrder.order_number;
        
        // Clear session storage
        sessionStorage.clear();
        AppState.clear();
        
        // Disconnect socket
        if (typeof SocketClient !== 'undefined') {
          SocketClient.disconnect();
        }
        
        // Show thank you message
        const app = document.getElementById('app');
        app.innerHTML = `
          <div class="page flex items-center justify-center">
            <div class="text-center" style="max-width: 500px; padding: var(--space-8);">
              <div style="font-size: 6rem; margin-bottom: var(--space-6);">✓</div>
              <h1 style="font-size: var(--font-size-4xl); font-weight: var(--font-weight-bold); margin-bottom: var(--space-4); color: #10B981;">
                Thank You!
              </h1>
              <p style="font-size: var(--font-size-lg); color: var(--color-gray-600); margin-bottom: var(--space-2);">
                Your payment has been processed successfully.
              </p>
              <p style="font-size: var(--font-size-base); color: var(--color-gray-500); margin-top: var(--space-4);">
                Order #${orderNumber}
              </p>
              <div style="margin-top: var(--space-8); padding: var(--space-6); background: var(--color-gray-50); border-radius: 12px;">
                <p style="color: var(--color-gray-600); font-size: var(--font-size-base);">
                  We hope to see you again soon! 🍽️
                </p>
              </div>
            </div>
          </div>
        `;
      } else {
        App.hideLoading();
        App.showToast('Payment failed. Please try again.', 'error');
      }
    } catch (error) {
      App.hideLoading();
      console.error('Payment error:', error);
      App.showToast('Payment failed. Please try again.', 'error');
    }
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CustomerUI;
}
window.CustomerUI = CustomerUI;