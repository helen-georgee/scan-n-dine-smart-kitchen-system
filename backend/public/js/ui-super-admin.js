/**
 * Super Admin UI logic
 */
const SuperAdminUI = {
  currentView: 'restaurants',
  restaurants: [],
  users: [],
  
  // Elements placeholder
  els: {},

  async init() {
    console.log('[SuperAdminUI] Initializing...');
    this.cacheElements();
    this.bindEvents();

    // Check for tokens
    const storedToken = sessionStorage.getItem('token') || sessionStorage.getItem('authToken');
    if (storedToken) {
      if (typeof API !== 'undefined') {
        // Use global API object
        await this.verifySession();
      }
    } else {
      this.showLogin();
    }
  },

  cacheElements() {
    this.els = {
      loading: document.getElementById('loading'),
      loginView: document.getElementById('loginView'),
      appView: document.getElementById('app'),
      loginForm: document.getElementById('loginForm'),
      loginError: document.getElementById('loginError'),
      navItems: document.querySelectorAll('.nav-item[data-view]'),
      pageTitle: document.getElementById('pageTitle'),
      pageSubtitle: document.getElementById('pageSubtitle'),
      primaryActionBtn: document.getElementById('primaryActionBtn'),
      contentArea: document.getElementById('contentArea'),
      logoutBtn: document.getElementById('logoutBtn')
    };
  },

  bindEvents() {
    if (this.els.loginForm) {
      this.els.loginForm.addEventListener('submit', (e) => this.handleLogin(e));
    }
    
    if (this.els.logoutBtn) {
      this.els.logoutBtn.addEventListener('click', () => this.handleLogout());
    }

    this.els.navItems.forEach(item => {
      item.addEventListener('click', (e) => {
        const view = e.currentTarget.dataset.view;
        this.switchView(view);
      });
    });
    
    if (this.els.primaryActionBtn) {
      this.els.primaryActionBtn.addEventListener('click', () => {
        if (this.currentView === 'restaurants') {
          this.openModal('restaurantModal');
        } else if (this.currentView === 'users') {
          this.openModal('userModal');
        }
      });
    }

    // Modal close events
    document.querySelectorAll('.close-modal, .close-modal-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const modal = e.target.closest('.sa-modal-overlay');
        if (modal) modal.style.display = 'none';
      });
    });

    // Form Submissions
    document.getElementById('restaurantForm')?.addEventListener('submit', (e) => this.handleCreateRestaurant(e));
    document.getElementById('userForm')?.addEventListener('submit', (e) => this.handleCreateUser(e));
  },

  openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.style.display = 'flex';
      // Reset forms/errors
      const form = modal.querySelector('form');
      if (form) form.reset();
      const error = modal.querySelector('.alert-error');
      if (error) error.style.display = 'none';

      // Special handling for user modal: populate restaurants
      if (modalId === 'userModal') {
        this.populateRestaurantSelect();
      }
    }
  },

  populateRestaurantSelect() {
    const select = document.getElementById('restaurantSelect');
    if (!select) return;

    select.innerHTML = '<option value="">-- Choose Restaurant --</option>';
    this.restaurants.forEach(r => {
      const opt = document.createElement('option');
      opt.value = r.restaurant_id;
      opt.textContent = r.name;
      select.appendChild(opt);
    });
  },

  async handleCreateRestaurant(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData.entries());
    const errorEl = document.getElementById('restaurantError');

    this.showLoading();
    try {
      const response = await fetch(`${window.API_URL}/api/superadmin/restaurants`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${sessionStorage.getItem('token') || sessionStorage.getItem('authToken')}`
        },
        body: JSON.stringify(data)
      });
      const result = await response.json();
      this.hideLoading();

      if (response.ok) {
        document.getElementById('restaurantModal').style.display = 'none';
        this.loadRestaurants();
      } else {
        errorEl.textContent = result.message || 'Failed to create restaurant';
        errorEl.style.display = 'block';
      }
    } catch (err) {
      this.hideLoading();
      errorEl.textContent = err.message;
      errorEl.style.display = 'block';
    }
  },

  async handleCreateUser(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData.entries());
    const errorEl = document.getElementById('userError');

    this.showLoading();
    try {
      const response = await fetch(`${window.API_URL}/api/superadmin/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${sessionStorage.getItem('token') || sessionStorage.getItem('authToken')}`
        },
        body: JSON.stringify(data)
      });
      const result = await response.json();
      this.hideLoading();

      if (response.ok) {
        document.getElementById('userModal').style.display = 'none';
        this.loadUsers();
      } else {
        errorEl.textContent = result.message || 'Failed to create user';
        errorEl.style.display = 'block';
      }
    } catch (err) {
      this.hideLoading();
      errorEl.textContent = err.message;
      errorEl.style.display = 'block';
    }
  },

  async verifySession() {
    this.showLoading();
    try {
      const token = sessionStorage.getItem('token') || sessionStorage.getItem('authToken');
      const response = await fetch(`${window.API_URL}/api/auth/me`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const result = await response.json();
      
      this.hideLoading();

      if (response.ok && result.data && result.data.user.role === 'super_admin') {
        this.showApp();
      } else {
        localStorage.removeItem('token');
        this.showLogin();
      }
    } catch (e) {
      console.error('Session verify error:', e);
      localStorage.removeItem('token');
      this.hideLoading();
      this.showLogin();
    }
  },

  async handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    this.showLoading();
    this.els.loginError.style.display = 'none';

    try {
      const response = await API.login(email, password);
      this.hideLoading();

      if (response.status === 'success' && response.data.user.role === 'super_admin') {
        sessionStorage.setItem('token', response.data.token);
        sessionStorage.setItem('user', JSON.stringify(response.data.user));
        this.showApp();
      } else {
        this.els.loginError.textContent = 'Unauthorized. Super Admin access required.';
        this.els.loginError.style.display = 'block';
      }
    } catch (error) {
      this.hideLoading();
      this.els.loginError.textContent = error.message || 'Login failed';
      this.els.loginError.style.display = 'block';
    }
  },

  handleLogout() {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('authToken');
    sessionStorage.removeItem('user');
    location.reload();
  },

  switchView(view) {
    this.currentView = view;
    
    // Update nav active state
    this.els.navItems.forEach(item => {
      if (item.dataset.view === view) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });

    if (view === 'restaurants') {
      this.els.pageTitle.textContent = 'Restaurants';
      this.els.pageSubtitle.textContent = 'Manage onboarded restaurants across the platform';
      this.els.primaryActionBtn.textContent = '+ Onboard Restaurant';
      this.loadRestaurants();
    } else if (view === 'users') {
      this.els.pageTitle.textContent = 'Users';
      this.els.pageSubtitle.textContent = 'Manage admin accounts across all restaurants';
      this.els.primaryActionBtn.textContent = '+ Create Admin User';
      this.loadUsers();
    }
  },

  async loadRestaurants() {
    this.els.contentArea.innerHTML = '<p>Loading restaurants...</p>';
    try {
      const token = sessionStorage.getItem('token') || sessionStorage.getItem('authToken');
      const response = await fetch(`${window.API_URL}/api/superadmin/restaurants`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      
      if (data.status === 'success') {
        this.restaurants = data.data.restaurants;
        this.renderRestaurants();
      }
    } catch (e) {
      this.els.contentArea.innerHTML = `<div class="alert alert-error">Failed to load restaurants: ${e.message}</div>`;
    }
  },

  renderRestaurants() {
    if (this.restaurants.length === 0) {
      this.els.contentArea.innerHTML = `
        <div class="empty-state">
          <h3>No restaurants found</h3>
          <p>Click the button above to onboard your first restaurant.</p>
        </div>
      `;
      return;
    }

    let html = `
      <table class="data-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Slug</th>
            <th>Primary Color</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
    `;

    this.restaurants.forEach(rest => {
      html += `
        <tr class="clickable-row" data-id="${rest.restaurant_id}">
          <td>#${rest.restaurant_id}</td>
          <td style="font-weight: 600;">${rest.name}</td>
          <td><code>${rest.slug}</code></td>
          <td>
            <div style="display: flex; align-items: center; gap: 8px;">
              <div style="width: 16px; height: 16px; border-radius: 4px; background-color: ${rest.primary_color || '#000'}; border: 1px solid #ccc;"></div>
              ${rest.primary_color}
            </div>
          </td>
          <td>
            <span class="status-badge ${rest.is_active ? 'active' : 'inactive'}">
              ${rest.is_active ? 'Active' : 'Inactive'}
            </span>
          </td>
        </tr>
      `;
    });

    html += `</tbody></table>`;
    this.els.contentArea.innerHTML = html;

    // Attach listeners
    this.els.contentArea.querySelectorAll('.clickable-row').forEach(row => {
      row.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        this.handleViewDetails(id);
      });
    });
  },

  async handleViewDetails(restaurantId) {
    this.showLoading();
    try {
      const token = sessionStorage.getItem('token') || sessionStorage.getItem('authToken');
      const response = await fetch(`${window.API_URL}/api/superadmin/restaurants/${restaurantId}/details`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      this.hideLoading();

      if (data.status === 'success') {
        this.renderRestaurantDetails(data.data);
        this.openModal('restaurantDetailsModal');
      }
    } catch (e) {
      this.hideLoading();
      alert('Failed to load restaurant details: ' + e.message);
    }
  },

  renderRestaurantDetails(data) {
    const { restaurant, metrics, admins } = data;
    const modalTitle = document.getElementById('detailsModalTitle');
    const modalBody = document.getElementById('detailsModalBody');

    modalTitle.textContent = `${restaurant.name} - Dashboard`;
    
    let html = `
      <div class="metrics-grid">
        <div class="metric-card">
          <span class="metric-value">${metrics.users}</span>
          <span class="metric-label">Admins</span>
        </div>
        <div class="metric-card">
          <span class="metric-value">${metrics.tables}</span>
          <span class="metric-label">Tables</span>
        </div>
        <div class="metric-card">
          <span class="metric-value">${metrics.menuItems}</span>
          <span class="metric-label">Menu Items</span>
        </div>
        <div class="metric-card">
          <span class="metric-value">${metrics.orders}</span>
          <span class="metric-label">Total Orders</span>
        </div>
      </div>

      <div class="details-section">
        <h4 class="details-section-title">Associated Administrators</h4>
        ${admins.length === 0 ? '<p style="color:var(--color-gray-400)">No admins found for this restaurant.</p>' : `
          <table class="data-table compact">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${admins.map(u => `
                <tr>
                  <td><strong>${u.full_name}</strong></td>
                  <td>${u.email}</td>
                  <td style="text-transform: capitalize;">${u.role}</td>
                  <td><span class="status-badge ${u.is_active ? 'active' : 'inactive'}">${u.is_active ? 'Active' : 'Inactive'}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `}
      </div>

      <div class="details-section" style="margin-top: 2rem;">
        <h4 class="details-section-title">Platform Information</h4>
        <div style="background: var(--color-gray-50); padding: 1rem; border-radius: 12px; font-size: 0.9rem;">
          <p><strong>Slug:</strong> <code>${restaurant.slug}</code></p>
          <p><strong>App URL:</strong> <a href="/${restaurant.slug}/menu" target="_blank" style="color: var(--color-secondary); text-decoration: underline;">/${restaurant.slug}/menu</a></p>
          <p><strong>Onboarded At:</strong> ${new Date(restaurant.created_at).toLocaleDateString()}</p>
        </div>
      </div>
    `;

    modalBody.innerHTML = html;
  },

  async loadUsers() {
    this.els.contentArea.innerHTML = '<p>Loading users...</p>';
    try {
      const token = sessionStorage.getItem('token') || sessionStorage.getItem('authToken');
      const response = await fetch(`${window.API_URL}/api/superadmin/users`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      
      if (data.status === 'success') {
        this.users = data.data.users;
        this.renderUsers();
      }
    } catch (e) {
      this.els.contentArea.innerHTML = `<div class="alert alert-error">Failed to load users: ${e.message}</div>`;
    }
  },

  renderUsers() {
    if (this.users.length === 0) {
      this.els.contentArea.innerHTML = `
        <div class="empty-state">
          <h3>No users found</h3>
          <p>Click the button above to create a restaurant admin.</p>
        </div>
      `;
      return;
    }

    let html = `
      <table class="data-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Email</th>
            <th>Role</th>
            <th>Restaurant</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
    `;

    this.users.forEach(u => {
      html += `
        <tr>
          <td>#${u.user_id}</td>
          <td style="font-weight: 600;">${u.full_name}</td>
          <td>${u.email}</td>
          <td><span style="padding: 2px 6px; background: #e2e8f0; border-radius: 4px; font-size: 0.8rem; text-transform: uppercase;">${u.role}</span></td>
          <td>${u.restaurant ? u.restaurant.name : '<span style="color:var(--color-gray-400)">System (Omni)</span>'}</td>
          <td>
            <span class="status-badge ${u.is_active ? 'active' : 'inactive'}">
              ${u.is_active ? 'Active' : 'Inactive'}
            </span>
          </td>
        </tr>
      `;
    });

    html += `</tbody></table>`;
    this.els.contentArea.innerHTML = html;
  },

  showLoading() { this.els.loading.style.display = 'flex'; },
  hideLoading() { this.els.loading.style.display = 'none'; },
  showLogin() {
    this.els.loginView.style.display = 'block';
    this.els.appView.style.display = 'none';
  },
  showApp() {
    this.els.loginView.style.display = 'none';
    this.els.appView.style.display = 'block';
    this.switchView('restaurants'); // default
  }
};

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  SuperAdminUI.init();
});
