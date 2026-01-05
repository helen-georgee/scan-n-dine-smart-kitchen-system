// Admin Dashboard UI Module
// Handles admin-specific interface and operations

const AdminUI = {
  currentTab: 'menu',
  editingItem: null,

  /**
   * Initialize admin UI
   */
  init() {
    console.log('[AdminUI] Initializing...');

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
            <h2 class="card-title">Admin Login</h2>
          </div>
          <div class="card-body">
            <form onsubmit="AdminUI.handleLogin(event)">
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

      if (user && (user.role === 'admin' || user.role === 'super_admin')) {
        App.showToast('Login successful', 'success');
        
        // Load restaurant slug for menu management
        const userInfo = JSON.parse(localStorage.getItem('user'));
        if (userInfo && userInfo.restaurantSlug) {
          AppState.user.restaurantSlug = userInfo.restaurantSlug;
        }

        this.render();
        this.setupEventListeners();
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
          <h1 class="page-title">Admin Dashboard</h1>
          <p class="page-subtitle">Manage restaurant operations</p>
          <button class="btn btn-secondary" onclick="AdminUI.logout()" style="position: absolute; right: 20px; top: 20px;">
            Logout
          </button>
        </div>

        <div class="container" style="margin-top: var(--space-6);">
          <!-- Tabs -->
          <div class="flex gap-2" style="margin-bottom: var(--space-6); border-bottom: 2px solid var(--color-gray-200); overflow-x: auto;">
            <button class="category-tab active" onclick="AdminUI.switchTab('analytics')">Analytics</button>
            <button class="category-tab" onclick="AdminUI.switchTab('menu')">Menu</button>
            <button class="category-tab" onclick="AdminUI.switchTab('settings')">Settings</button>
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
   * Switch tab
   */
  async switchTab(tab) {
    this.currentTab = tab;

    // Update tab styles
    document.querySelectorAll('.category-tab').forEach(t => t.classList.remove('active'));
    event.target.classList.add('active');

    // Render content
    const content = document.getElementById('adminContent');
    if (tab === 'analytics') {
      content.innerHTML = this.renderAnalytics();
    } else if (tab === 'menu') {
      // Load menu first if not loaded
      if (AppState.menu.items.length === 0 && AppState.user.restaurantSlug) {
        content.innerHTML = `
          <div class="text-center" style="padding: var(--space-12);">
            <div class="spinner"></div>
            <p class="text-gray" style="margin-top: var(--space-4);">Loading menu...</p>
          </div>
        `;
        await AppState.loadMenu(AppState.user.restaurantSlug);
      }
      content.innerHTML = this.renderMenu();
    } else if (tab === 'settings') {
      content.innerHTML = this.renderSettings();
    }
  },

  /**
   * Render analytics
   */
  renderAnalytics() {
    // Mock analytics for now - you can enhance this with real data
    return `
      <!-- Stats Cards -->
      <div class="grid grid-cols-2 grid-cols-md-4 gap-4" style="margin-bottom: var(--space-8);">
        <div class="card">
          <div class="card-body text-center">
            <div style="font-size: var(--font-size-3xl); font-weight: var(--font-weight-bold); color: var(--color-success);">
              $0.00
            </div>
            <div style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">
              Today's Revenue
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-body text-center">
            <div style="font-size: var(--font-size-3xl); font-weight: var(--font-weight-bold); color: var(--color-primary);">
              0
            </div>
            <div style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">
              Orders Today
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-body text-center">
            <div style="font-size: var(--font-size-3xl); font-weight: var(--font-weight-bold); color: var(--color-info);">
              $0.00
            </div>
            <div style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">
              Avg Order Value
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-body text-center">
            <div style="font-size: var(--font-size-3xl); font-weight: var(--font-weight-bold); color: var(--color-secondary);">
              ${AppState.menu.items.length}
            </div>
            <div style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-top: var(--space-1);">
              Menu Items
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Quick Actions</h3>
        </div>
        <div class="card-body">
          <div class="grid grid-cols-2 gap-4">
            <button class="btn btn-primary btn-lg" onclick="AdminUI.switchTab('menu')">
              📋 Manage Menu
            </button>
            <button class="btn btn-secondary btn-lg" onclick="AdminUI.switchTab('settings')">
              ⚙️ Settings
            </button>
          </div>
        </div>
      </div>
    `;
  },

  /**
   * Render menu management
   */
  renderMenu() {
    return `
      <div class="flex justify-between items-center mb-6">
        <h2 style="font-size: var(--font-size-2xl); font-weight: var(--font-weight-bold);">Menu Items</h2>
        <button class="btn btn-primary" onclick="AdminUI.showAddItemModal()">+ Add Item</button>
      </div>

      <div class="grid grid-cols-md-2 grid-cols-lg-3 gap-4" id="menuList">
        ${AppState.menu.items.map(item => this.renderMenuItemCard(item)).join('')}
      </div>
    `;
  },

  /**
   * Render menu item card
   */
  renderMenuItemCard(item) {
    return `
      <div class="card">
        <img src="${item.image}" alt="${item.name}" style="width: 100%; height: 150px; object-fit: cover; border-radius: var(--radius-xl) var(--radius-xl) 0 0;"
             onerror="this.src='https://via.placeholder.com/400x300?text=Food'">
        <div class="card-body">
          <div class="flex justify-between items-start mb-2">
            <h3 class="card-title">${item.name}</h3>
            <span class="badge ${item.inStock ? 'badge-success' : 'badge-pending'}">
              ${item.inStock ? 'In Stock' : 'Out of Stock'}
            </span>
          </div>
          <p style="font-size: var(--font-size-sm); color: var(--color-gray-600); margin-bottom: var(--space-2);">
            ${item.description}
          </p>
          <p style="font-size: var(--font-size-xs); color: var(--color-gray-500); margin-bottom: var(--space-3);">
            Category: <strong>${item.category}</strong>
          </p>
          <div class="flex justify-between items-center">
            <span class="text-primary font-bold" style="font-size: var(--font-size-lg);">
              ${App.formatCurrency(item.price)}
            </span>
            <div class="flex gap-2">
              <button class="btn btn-sm btn-secondary" onclick="AdminUI.editItem('${item.menuItemId}')">Edit</button>
              <button class="btn btn-sm btn-danger" onclick="AdminUI.deleteItem('${item.menuItemId}')">Delete</button>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  /**
   * Show add item modal
   */
  showAddItemModal() {
    this.editingItem = null;
    this.showItemModal();
  },

  /**
   * Edit item
   */
  editItem(menuItemId) {
    this.editingItem = AppState.menu.items.find(i => i.menuItemId == menuItemId || i.id == menuItemId);
    this.showItemModal();
  },

  /**
   * Show item modal - DYNAMIC CATEGORIES FROM DATABASE
   */
  showItemModal() {
    const item = this.editingItem;
    const isEdit = !!item;

    // Get unique categories from existing menu items (dynamic from database)
    const existingCategories = [...new Set(AppState.menu.items.map(i => i.category))].filter(Boolean);
    
    App.showModal(
      isEdit ? 'Edit Menu Item' : 'Add Menu Item',
      `
        <form id="itemForm" onsubmit="AdminUI.saveItem(event)">
          <div class="form-group">
            <label class="form-label">Name</label>
            <input type="text" class="form-input" name="name" value="${item ? item.name : ''}" required>
          </div>
          
          <div class="form-group">
            <label class="form-label">Description</label>
            <textarea class="form-textarea" name="description" required>${item ? item.description : ''}</textarea>
          </div>
          
          <div class="form-group">
            <label class="form-label">Price ($)</label>
            <input type="number" class="form-input" name="price" step="0.01" value="${item ? item.price : ''}" required>
          </div>
          
          <div class="form-group">
            <label class="form-label">Category</label>
            <input type="text" class="form-input" name="category" list="categoryList" value="${item ? item.category : ''}" 
                   placeholder="Enter category name" required>
            <datalist id="categoryList">
              ${existingCategories.map(cat => `<option value="${cat}">`).join('')}
            </datalist>
            <p style="font-size: var(--font-size-xs); color: var(--color-gray-600); margin-top: var(--space-1);">
              Type to create new category or select existing
            </p>
          </div>
          
          <div class="form-group">
            <label class="form-label">Image URL</label>
            <input type="url" class="form-input" name="image" value="${item ? item.image : ''}" required>
          </div>
          
          <div class="form-group">
            <label class="flex items-center gap-2" style="cursor: pointer;">
              <input type="checkbox" name="inStock" ${!item || item.inStock ? 'checked' : ''} style="width: 20px; height: 20px;">
              <span class="form-label" style="margin: 0;">In Stock</span>
            </label>
          </div>
        </form>
      `,
      {
        buttons: [
          { text: 'Cancel', primary: false },
          { text: isEdit ? 'Update' : 'Add', primary: true, onClick: 'document.getElementById("itemForm").requestSubmit()' }
        ]
      }
    );
  },

  /**
   * Save item
   */
  async saveItem(event) {
    event.preventDefault();
    const formData = new FormData(event.target);

    const itemData = {
      name: formData.get('name'),
      description: formData.get('description'),
      price: parseFloat(formData.get('price')),
      category: formData.get('category'), // Dynamic category
      image: formData.get('image'),
      inStock: formData.get('inStock') === 'on'
    };

    App.showLoading(this.editingItem ? 'Updating item...' : 'Adding item...');

    try {
      if (this.editingItem) {
        const success = await AppState.updateMenuItem(this.editingItem.menuItemId, itemData);
        App.hideLoading();
        if (success) {
          App.showToast('Item updated successfully', 'success');
          App.hideModal();
          this.refreshMenuList();
        } else {
          App.showToast('Failed to update item', 'error');
        }
      } else {
        const newItem = await AppState.addMenuItem(itemData);
        App.hideLoading();
        if (newItem) {
          App.showToast('Item added successfully', 'success');
          App.hideModal();
          this.refreshMenuList();
        } else {
          App.showToast('Failed to add item', 'error');
        }
      }
    } catch (error) {
      App.hideLoading();
      App.showToast('Failed to save item', 'error');
    }
  },

  /**
   * Delete item
   */
  deleteItem(menuItemId) {
    const item = AppState.menu.items.find(i => i.menuItemId == menuItemId || i.id == menuItemId);

    App.showModal(
      'Delete Item',
      `<p>Are you sure you want to delete <strong>${item.name}</strong>?</p>`,
      {
        buttons: [
          { text: 'Cancel', primary: false },
          { text: 'Delete', primary: true, onClick: `AdminUI.confirmDeleteItem('${menuItemId}')` }
        ]
      }
    );
  },

  /**
   * Confirm delete item
   */
  async confirmDeleteItem(menuItemId) {
    App.showLoading('Deleting item...');

    try {
      const success = await AppState.deleteMenuItem(menuItemId);
      App.hideLoading();
      
      if (success) {
        App.showToast('Item deleted', 'success');
        App.hideModal();
        this.refreshMenuList();
      } else {
        App.showToast('Failed to delete item', 'error');
      }
    } catch (error) {
      App.hideLoading();
      App.showToast('Failed to delete item', 'error');
    }
  },

  /**
   * Refresh menu list
   */
  async refreshMenuList() {
    // Reload menu from backend
    if (AppState.user.restaurantSlug) {
      await AppState.loadMenu(AppState.user.restaurantSlug);
    }

    const menuList = document.getElementById('menuList');
    if (menuList) {
      menuList.innerHTML = AppState.menu.items.map(item => this.renderMenuItemCard(item)).join('');
    }
  },

  /**
   * Render settings
   */
  renderSettings() {
    return `
      <h2 style="font-size: var(--font-size-2xl); font-weight: var(--font-weight-bold); margin-bottom: var(--space-6);">
        System Settings
      </h2>

      <div class="card mb-6">
        <div class="card-header">
          <h3 class="card-title">Display Settings</h3>
        </div>
        <div class="card-body">
          <div class="form-group">
            <label class="flex items-center gap-2" style="cursor: pointer;">
              <input type="checkbox" id="hideOutOfStock" 
                     ${AppState.settings.hideOutOfStock ? 'checked' : ''} 
                     style="width: 20px; height: 20px;">
              <span class="form-label" style="margin: 0;">Hide Out of Stock Items from Customer Menu</span>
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
            Restaurant management features coming soon...
          </p>
        </div>
      </div>
    `;
  },

  /**
   * Save settings
   */
  saveSettings() {
    const hideOutOfStock = document.getElementById('hideOutOfStock').checked;

    AppState.updateSettings({
      hideOutOfStock: hideOutOfStock
    });

    App.showToast('Settings saved', 'success');
  },

  /**
   * Logout
   */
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