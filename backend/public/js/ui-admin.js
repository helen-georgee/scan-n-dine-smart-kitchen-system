// Admin Dashboard UI Module
// Handles admin-specific interface and operations

const AdminUI = {
  currentTab: 'analytics',
  editingItem: null,

  /**
   * Initialize admin UI — always verify token with backend first
   */
  async init() {
    console.log('[AdminUI] Initializing...');

    // Initialize Socket.io
    if (typeof SocketClient !== 'undefined') {
      SocketClient.init();
    }

    // Show a loading state while we verify
    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="page flex items-center justify-center" style="min-height: 100vh;">
        <div style="text-align: center;">
          <div class="spinner" style="margin: 0 auto var(--space-4);"></div>
          <p style="color: var(--color-gray-600);">Loading dashboard...</p>
        </div>
      </div>
    `;

    // Verify token against backend (never trust localStorage blindly)
    const isValid = await this.verifySession();

    if (!isValid) {
      this.showLogin();
      return;
    }

    this.render();
    this.setupEventListeners();
  },

  /**
   * Verifies the stored auth token by calling /api/auth/me
   * Returns true if valid admin session exists, false otherwise
   */
  async verifySession() {
    const token = sessionStorage.getItem('authToken');
    if (!token) return false;

    try {
      const response = await fetch('/api/auth/me', {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) {
        // Token expired or invalid — clear it
        sessionStorage.removeItem('authToken');
        sessionStorage.removeItem('user');
        AppState.user.authToken = null;
        return false;
      }

      const data = await response.json();
      const user = data.data?.user;

      if (!user || !['admin', 'super_admin'].includes(user.role)) {
        sessionStorage.removeItem('authToken');
        sessionStorage.removeItem('user');
        AppState.user.authToken = null;
        return false;
      }

      // Valid — restore user state from backend data
      AppState.user.authToken = token;
      AppState.user.userId = user.userId;
      AppState.user.role = user.role;
      AppState.user.restaurantId = user.restaurantId;

      // Also load slug from localStorage user record
      try {
        const stored = JSON.parse(sessionStorage.getItem('user'));
        if (stored?.restaurantSlug) {
          AppState.user.restaurantSlug = stored.restaurantSlug;
        }
      } catch (_) {}

      return true;
    } catch (err) {
      console.error('[AdminUI] Session verification failed:', err);
      return false;
    }
  },

  /**
   * Show login screen
   */
  showLogin() {
    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="page flex items-center justify-center">
        <div class="card" style="max-width: 420px; width: 100%; margin: auto;">
          <div class="card-header auth-card-header" style="background: #1f2937; color: white; padding: var(--space-6); margin: calc(-1 * var(--space-4)) calc(-1 * var(--space-4)) var(--space-6); border-radius: var(--radius-xl) var(--radius-xl) 0 0; text-align: center;">
            <div style="font-size: 2rem; margin-bottom: var(--space-2);">🍽️</div>
            <h2 style="font-size: var(--font-size-2xl); font-weight: var(--font-weight-bold); margin: 0;">Admin Login</h2>
            <p style="opacity: 0.85; margin-top: var(--space-1); font-size: var(--font-size-sm);">Restaurant Management System</p>
          </div>
          <div class="card-body">
            <form onsubmit="AdminUI.handleLogin(event)">
              <div class="form-group">
                <label class="form-label">Email Address</label>
                <input type="email" class="form-input" id="loginEmail" placeholder="admin@restaurant.com" required>
              </div>
              <div class="form-group">
                <label class="form-label">Password</label>
                <input type="password" class="form-input" id="loginPassword" placeholder="••••••••" required>
              </div>
              <button type="submit" class="btn btn-primary btn-block" style="margin-top: var(--space-2);">Sign In</button>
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

    App.showLoading('Signing in...');

    try {
      const user = await AppState.staffLogin(email, password);
      App.hideLoading();

      if (user && (user.role === 'admin' || user.role === 'super_admin')) {
        App.showToast('Welcome back!', 'success');

        // Load restaurant slug for menu management
        const userInfo = JSON.parse(sessionStorage.getItem('user'));
        if (userInfo && userInfo.restaurantSlug) {
          AppState.user.restaurantSlug = userInfo.restaurantSlug;
        }

        this.render();
        this.setupEventListeners();
      } else {
        App.showToast('Access denied. Admin role required.', 'error');
      }
    } catch (error) {
      App.hideLoading();
      App.showToast('Login failed: ' + error.message, 'error');
    }
  },

  /**
   * Set up event listeners
   */
  setupEventListeners() {
    EventSystem.on(EventSystem.EVENTS.MENU_UPDATED, () => {
      if (this.currentTab === 'menu') {
        this.refreshMenuList();
      }
    });
  },

  /**
   * Render admin dashboard
   */
  render() {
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
                <h1 class="page-title" style="font-size: var(--font-size-lg); line-height: 1; color: var(--color-on-primary, white);">Admin Dashboard</h1>
                <p class="page-subtitle" style="font-size: 0.75rem; color: var(--color-on-primary, white); opacity: 0.8;">${AppState.restaurant?.name || 'Restaurant'} Management</p>
              </div>
            </div>
            <button class="btn btn-secondary btn-sm" onclick="AdminUI.logout()" style="background: rgba(255,255,255,0.1); color: var(--color-on-primary, white); border: 1px solid rgba(255,255,255,0.2);">
              Logout
            </button>
          </div>
        </div>

        <div class="container" style="margin-top: var(--space-6);">
          <!-- Tabs -->
          <div class="flex gap-2" style="margin-bottom: var(--space-6); border-bottom: 2px solid var(--color-gray-200); overflow-x: auto; padding-bottom: 2px;">
            <button class="category-tab active" id="tab-analytics" onclick="AdminUI.switchTab('analytics', this)">📊 Analytics</button>
            <button class="category-tab" id="tab-menu" onclick="AdminUI.switchTab('menu', this)">🍔 Menu Editor</button>
            <button class="category-tab" id="tab-settings" onclick="AdminUI.switchTab('settings', this)">⚙️ Settings</button>
          </div>

          <!-- Content -->
          <div id="adminContent">
            ${this.renderAnalytics()}
          </div>
        </div>
      </div>
    `;
  },

  /**
   * Switch tab - fixed version using passed element
   */
  async switchTab(tab, el) {
    this.currentTab = tab;

    // Update tab styles
    document.querySelectorAll('.category-tab').forEach(t => t.classList.remove('active'));
    if (el) el.classList.add('active');

    // Render content
    const content = document.getElementById('adminContent');

    if (tab === 'analytics') {
      content.innerHTML = this.renderAnalytics();

    } else if (tab === 'menu') {
      content.innerHTML = `
        <div class="text-center" style="padding: var(--space-12);">
          <div class="spinner"></div>
          <p style="color: var(--color-gray-600); margin-top: var(--space-4);">Loading menu items...</p>
        </div>
      `;
      if (AppState.user.restaurantSlug) {
        await AppState.loadMenu(AppState.user.restaurantSlug);
      }
      content.innerHTML = this.renderMenuEditor();

    } else if (tab === 'settings') {
      content.innerHTML = this.renderSettings();
    }
  },

  /**
   * Render analytics tab
   */
  renderAnalytics() {
    return `
      <div class="grid grid-cols-2" style="grid-template-columns: repeat(2, 1fr); gap: var(--space-4); margin-bottom: var(--space-8);">
        <div class="card" style="text-align: center; background: var(--color-primary-gradient); color: white;">
          <div class="card-body">
            <div style="font-size: var(--font-size-4xl); font-weight: var(--font-weight-bold);">
              ${AppState.menu.items.length}
            </div>
            <div style="font-size: var(--font-size-sm); opacity: 0.85; margin-top: var(--space-1);">
              Menu Items
            </div>
          </div>
        </div>
        <div class="card" style="text-align: center;">
          <div class="card-body">
            <div style="font-size: var(--font-size-4xl); font-weight: var(--font-weight-bold); color: var(--color-success);">
              0
            </div>
            <div style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">
              Orders Today
            </div>
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Quick Actions</h3>
        </div>
        <div class="card-body">
          <div class="grid" style="grid-template-columns: repeat(2, 1fr); gap: var(--space-4);">
            <button class="btn btn-primary btn-lg" onclick="AdminUI.switchTab('menu', document.getElementById('tab-menu'))">
              🍔 Manage Menu
            </button>
            <button class="btn btn-secondary btn-lg" onclick="AdminUI.switchTab('settings', document.getElementById('tab-settings'))">
              ⚙️ Settings
            </button>
          </div>
        </div>
      </div>
    `;
  },

  // ============================================================================
  // MENU EDITOR - Full CRUD with categories, availability, price editing
  // ============================================================================

  /**
   * Render the full menu editor
   */
  renderMenuEditor() {
    const items = AppState.menu.items;
    const categories = [...new Set(items.map(i => i.category))].filter(Boolean).sort();

    return `
      <!-- Menu Header -->
      <div class="flex justify-between items-center" style="margin-bottom: var(--space-6);">
        <div>
          <h2 style="font-size: var(--font-size-2xl); font-weight: var(--font-weight-bold); color: var(--color-gray-900);">Menu Editor</h2>
          <p style="color: var(--color-gray-600); font-size: var(--font-size-sm); margin-top: var(--space-1);">
            ${items.length} items across ${categories.length} categories
          </p>
        </div>
        <button class="btn btn-primary" onclick="AdminUI.showAddItemModal()">
          + Add Item
        </button>
      </div>

      <!-- Category Filter Tabs -->
      <div class="category-nav" style="top: 0; position: relative; border-radius: var(--radius-xl); margin-bottom: var(--space-6);">
        <button class="category-tab active" data-category="all" onclick="AdminUI.filterByCategory('all', this)">All (${items.length})</button>
        ${categories.map(cat => {
          const count = items.filter(i => i.category === cat).length;
          return `<button class="category-tab" data-category="${cat}" onclick="AdminUI.filterByCategory('${cat}', this)">${cat} (${count})</button>`;
        }).join('')}
      </div>

      <!-- Menu Items Grid -->
      <div id="menuItemsGrid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: var(--space-4);">
        ${items.map(item => this.renderMenuItemCard(item)).join('')}
      </div>

      ${items.length === 0 ? `
        <div style="text-align: center; padding: var(--space-16); color: var(--color-gray-500);">
          <div style="font-size: 4rem; margin-bottom: var(--space-4);">🍽️</div>
          <h3 style="font-size: var(--font-size-xl); margin-bottom: var(--space-2);">No menu items yet</h3>
          <p>Click "+ Add Item" to add your first menu item.</p>
        </div>
      ` : ''}
    `;
  },

  /**
   * Filter items by category
   */
  filterByCategory(category, el) {
    // Update tab active state
    document.querySelectorAll('[data-category]').forEach(t => t.classList.remove('active'));
    if (el) el.classList.add('active');

    const items = category === 'all'
      ? AppState.menu.items
      : AppState.menu.items.filter(i => i.category === category);

    const grid = document.getElementById('menuItemsGrid');
    if (grid) {
      grid.innerHTML = items.map(item => this.renderMenuItemCard(item)).join('');
    }
  },

  /**
   * Render a single menu item card with edit/delete/toggle actions
   */
  renderMenuItemCard(item) {
    const isAvailable = item.isAvailable !== undefined ? item.isAvailable : item.inStock;
    const imageUrl = item.imageUrl || item.image || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&q=80';
    const itemId = item.menuItemId || item.id;

    return `
      <div class="card" style="padding: 0; overflow: hidden; position: relative;" data-item-id="${itemId}">
        <!-- Availability Badge -->
        <div style="position: absolute; top: var(--space-3); right: var(--space-3); z-index: 1;">
          <span class="badge ${isAvailable ? 'badge-success' : 'badge-pending'}" 
                style="background: ${isAvailable ? 'var(--color-success)' : 'var(--color-error)'}; 
                       color: white; padding: var(--space-1) var(--space-3); 
                       border-radius: var(--radius-full); font-size: var(--font-size-xs); 
                       font-weight: var(--font-weight-semibold);">
            ${isAvailable ? '✓ Available' : '✗ Unavailable'}
          </span>
        </div>

        <!-- Item Image -->
        <img src="${imageUrl}" alt="${item.name}" 
             style="width: 100%; height: 180px; object-fit: cover;"
             onerror="this.src='https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&q=80'">

        <!-- Item Info -->
        <div style="padding: var(--space-4);">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: var(--space-2);">
            <h3 style="font-size: var(--font-size-lg); font-weight: var(--font-weight-semibold); color: var(--color-gray-900); flex: 1; margin-right: var(--space-2);">${item.name}</h3>
            <span style="font-size: var(--font-size-xl); font-weight: var(--font-weight-bold); color: var(--color-primary); white-space: nowrap;">
              ${item.price} EGP
            </span>
          </div>
          <p style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-bottom: var(--space-3); line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-clamp: 2;">
            ${item.description || 'No description'}
          </p>
          <span style="display: inline-block; padding: var(--space-1) var(--space-3); background: var(--color-gray-100); border-radius: var(--radius-full); font-size: var(--font-size-xs); color: var(--color-gray-600); margin-bottom: var(--space-4);">
            📂 ${item.category}
          </span>

          <!-- Action Buttons -->
          <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: var(--space-2);">
            <button class="btn btn-sm btn-outline" onclick="AdminUI.editItem('${itemId}')">
              ✏️ Edit
            </button>
            <button class="btn btn-sm" 
                    style="background: ${isAvailable ? 'var(--color-warning-light)' : 'var(--color-success-light)'}; color: ${isAvailable ? 'var(--color-warning)' : 'var(--color-success)'}; border: none;"
                    onclick="AdminUI.toggleAvailability('${itemId}')">
              ${isAvailable ? '🚫 Hide' : '✅ Show'}
            </button>
            <button class="btn btn-sm btn-danger" onclick="AdminUI.deleteItem('${itemId}')">
              🗑️ Del
            </button>
          </div>
        </div>
      </div>
    `;
  },

  // ============================================================================
  // MODAL FOR ADD / EDIT
  // ============================================================================

  /**
   * Show 'Add Item' modal
   */
  showAddItemModal() {
    this.editingItem = null;
    this.showItemModal();
  },

  /**
   * Edit item — find from state and open modal
   */
  editItem(menuItemId) {
    this.editingItem = AppState.menu.items.find(i => (i.menuItemId == menuItemId) || (i.id == menuItemId));
    this.showItemModal();
  },

  /**
   * Show item modal with all fields including category-change
   */
  showItemModal() {
    const item = this.editingItem;
    const isEdit = !!item;
    const existingCategories = [...new Set(AppState.menu.items.map(i => i.category))].filter(Boolean).sort();

    const imageUrl = item ? (item.imageUrl || item.image || '') : '';
    const isAvailable = item ? (item.isAvailable !== undefined ? item.isAvailable : item.inStock) : true;

    App.showModal(
      isEdit ? `Edit — ${item.name}` : 'Add New Menu Item',
      `
        <form id="itemForm" onsubmit="AdminUI.saveItem(event)">
          <!-- Name -->
          <div class="form-group">
            <label class="form-label">Item Name *</label>
            <input type="text" class="form-input" name="name" value="${item ? item.name : ''}" placeholder="e.g., Truffle Burger" required>
          </div>

          <!-- Description -->
          <div class="form-group">
            <label class="form-label">Description</label>
            <textarea class="form-textarea" name="description" placeholder="Describe this dish...">${item ? (item.description || '') : ''}</textarea>
          </div>

          <!-- Price & Category row -->
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-4);">
            <div class="form-group">
              <label class="form-label">Price (EGP) *</label>
              <input type="number" class="form-input" name="price" step="0.01" min="0" value="${item ? item.price : ''}" placeholder="0.00" required>
            </div>
            <div class="form-group">
              <label class="form-label">Category *</label>
              <input type="text" class="form-input" name="category" list="categoryOptions" value="${item ? item.category : ''}" placeholder="e.g., Burgers" required>
              <datalist id="categoryOptions">
                ${existingCategories.map(cat => `<option value="${cat}">`).join('')}
              </datalist>
              <p style="font-size: var(--font-size-xs); color: var(--color-gray-500); margin-top: 4px;">Type to create new or pick existing</p>
            </div>
          </div>

          <!-- Image URL -->
          <div class="form-group">
            <label class="form-label">Image URL</label>
            <input type="url" class="form-input" name="image" value="${imageUrl}" placeholder="https://...">
          </div>

          <!-- Prep time & Calories row -->
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-4);">
            <div class="form-group">
              <label class="form-label">Prep Time (mins)</label>
              <input type="number" class="form-input" name="preparationTime" min="0" value="${item && item.preparationTime ? item.preparationTime : ''}">
            </div>
            <div class="form-group">
              <label class="form-label">Calories</label>
              <input type="number" class="form-input" name="calories" min="0" value="${item && item.calories ? item.calories : ''}">
            </div>
          </div>

          <!-- Flags row -->
          <div style="display: flex; gap: var(--space-6);">
            <label style="display: flex; align-items: center; gap: var(--space-2); cursor: pointer;">
              <input type="checkbox" name="isVegetarian" ${item && item.isVegetarian ? 'checked' : ''} style="width: 18px; height: 18px;">
              <span class="form-label" style="margin: 0;">🌿 Vegetarian</span>
            </label>
            <label style="display: flex; align-items: center; gap: var(--space-2); cursor: pointer;">
              <input type="checkbox" name="isSpicy" ${item && item.isSpicy ? 'checked' : ''} style="width: 18px; height: 18px;">
              <span class="form-label" style="margin: 0;">🌶️ Spicy</span>
            </label>
            <label style="display: flex; align-items: center; gap: var(--space-2); cursor: pointer;">
              <input type="checkbox" name="isAvailable" ${isAvailable ? 'checked' : ''} style="width: 18px; height: 18px;">
              <span class="form-label" style="margin: 0;">✅ Available</span>
            </label>
          </div>
        </form>
      `,
      {
        buttons: [
          { text: 'Cancel', primary: false },
          { text: isEdit ? 'Save Changes' : 'Add Item', primary: true, onClick: 'document.getElementById("itemForm").requestSubmit()' }
        ]
      }
    );
  },

  /**
   * Save item (create or update) — hits real API
   */
  async saveItem(event) {
    event.preventDefault();
    const formData = new FormData(event.target);

    const itemData = {
      name:            formData.get('name'),
      description:     formData.get('description'),
      price:           parseFloat(formData.get('price')),
      category:        formData.get('category'),
      image:           formData.get('image') || null,   // key matches AppState mapping
      preparationTime: formData.get('preparationTime') ? parseInt(formData.get('preparationTime')) : null,
      calories:        formData.get('calories') ? parseInt(formData.get('calories')) : null,
      isVegetarian:    formData.get('isVegetarian') === 'on',
      isSpicy:         formData.get('isSpicy') === 'on',
      inStock:         formData.get('isAvailable') === 'on', // key matches AppState mapping
    };

    App.showLoading(this.editingItem ? 'Saving changes...' : 'Adding item...');

    try {
      if (this.editingItem) {
        const id = this.editingItem.menuItemId || this.editingItem.id;
        const success = await AppState.updateMenuItem(id, itemData);
        App.hideLoading();
        if (success) {
          App.showToast(`"${itemData.name}" updated!`, 'success');
          App.hideModal();
          await this.refreshMenuList();
        } else {
          App.showToast('Update failed', 'error');
        }
      } else {
        const newItem = await AppState.addMenuItem(itemData);
        App.hideLoading();
        if (newItem) {
          App.showToast(`"${itemData.name}" added to menu!`, 'success');
          App.hideModal();
          await this.refreshMenuList();
        } else {
          App.showToast('Failed to add item', 'error');
        }
      }
    } catch (error) {
      App.hideLoading();
      App.showToast('Error: ' + error.message, 'error');
    }
  },

  // ============================================================================
  // DELETE
  // ============================================================================

  /**
   * Confirm & delete item
   */
  deleteItem(menuItemId) {
    const item = AppState.menu.items.find(i => (i.menuItemId == menuItemId) || (i.id == menuItemId));
    if (!item) return;

    App.showModal(
      'Delete Menu Item',
      `
        <div style="text-align: center; padding: var(--space-4) 0;">
          <div style="font-size: 3rem; margin-bottom: var(--space-4);">🗑️</div>
          <p style="font-size: var(--font-size-lg);">Are you sure you want to delete</p>
          <p style="font-size: var(--font-size-xl); font-weight: var(--font-weight-bold); color: var(--color-error); margin: var(--space-2) 0;">"${item.name}"</p>
          <p style="color: var(--color-gray-600); font-size: var(--font-size-sm);">This action cannot be undone.</p>
        </div>
      `,
      {
        buttons: [
          { text: 'Cancel', primary: false },
          { text: 'Yes, Delete', primary: true, onClick: `AdminUI.confirmDeleteItem('${menuItemId}')` }
        ]
      }
    );
  },

  async confirmDeleteItem(menuItemId) {
    App.showLoading('Deleting...');
    try {
      const success = await AppState.deleteMenuItem(menuItemId);
      App.hideLoading();
      if (success) {
        App.showToast('Item deleted', 'success');
        App.hideModal();
        await this.refreshMenuList();
      } else {
        App.showToast('Failed to delete', 'error');
      }
    } catch (error) {
      App.hideLoading();
      App.showToast('Error: ' + error.message, 'error');
    }
  },

  // ============================================================================
  // TOGGLE AVAILABILITY
  // ============================================================================

  async toggleAvailability(menuItemId) {
    try {
      const result = await API.toggleAvailability(menuItemId);
      // Update local state
      const item = AppState.menu.items.find(i => (i.menuItemId == menuItemId) || (i.id == menuItemId));
      if (item) {
        item.isAvailable = !item.isAvailable;
        item.inStock = item.isAvailable;
      }
      App.showToast(result.message || 'Availability updated', 'success');
      await this.refreshMenuList();
    } catch (error) {
      App.showToast('Error: ' + error.message, 'error');
    }
  },

  // ============================================================================
  // REFRESH
  // ============================================================================

  async refreshMenuList() {
    if (AppState.user.restaurantSlug) {
      await AppState.loadMenu(AppState.user.restaurantSlug);
    }

    const content = document.getElementById('adminContent');
    if (content && this.currentTab === 'menu') {
      content.innerHTML = this.renderMenuEditor();
    }
  },

  // ============================================================================
  // SETTINGS
  // ============================================================================

  renderSettings() {
    return `
      <h2 style="font-size: var(--font-size-2xl); font-weight: var(--font-weight-bold); margin-bottom: var(--space-6);">
        Settings
      </h2>

      <div class="card" style="margin-bottom: var(--space-6);">
        <div class="card-header">
          <h3 class="card-title">Display Settings</h3>
        </div>
        <div class="card-body">
          <div class="form-group">
            <label style="display: flex; align-items: center; gap: var(--space-2); cursor: pointer;">
              <input type="checkbox" id="hideOutOfStock"
                     ${AppState.settings && AppState.settings.hideOutOfStock ? 'checked' : ''}
                     style="width: 20px; height: 20px;">
              <span class="form-label" style="margin: 0;">Hide Out of Stock items from customer menu</span>
            </label>
          </div>
          <button class="btn btn-primary" onclick="AdminUI.saveSettings()">Save Settings</button>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Restaurant Information</h3>
        </div>
        <div class="card-body">
          <p style="color: var(--color-gray-600);">
            Restaurant branding and configuration — coming soon.
          </p>
        </div>
      </div>
    `;
  },

  saveSettings() {
    const hideOutOfStock = document.getElementById('hideOutOfStock').checked;
    AppState.updateSettings && AppState.updateSettings({ hideOutOfStock });
    App.showToast('Settings saved', 'success');
  },

  // ============================================================================
  // LOGOUT
  // ============================================================================

  logout() {
    AppState.staffLogout();
    if (typeof SocketClient !== 'undefined') {
      SocketClient.disconnect();
    }
    this.showLogin();
  }
};

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = AdminUI;
}