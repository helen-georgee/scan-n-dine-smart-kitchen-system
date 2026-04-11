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
    const storedToken = localStorage.getItem('token');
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
          this.showCreateRestaurantModal();
        } else if (this.currentView === 'users') {
          this.showCreateUserModal();
        }
      });
    }
  },

  async verifySession() {
    this.showLoading();
    try {
      const response = await fetch(`${window.API_URL}/api/auth/me`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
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
        localStorage.setItem('token', response.data.token);
        localStorage.setItem('user', JSON.stringify(response.data.user));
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
    localStorage.removeItem('token');
    localStorage.removeItem('user');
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
      const response = await fetch(`${window.API_URL}/api/superadmin/restaurants`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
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
        <tr>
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
  },

  async loadUsers() {
    this.els.contentArea.innerHTML = '<p>Loading users...</p>';
    try {
      const response = await fetch(`${window.API_URL}/api/superadmin/users`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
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

  showCreateRestaurantModal() {
    alert("This would open a modal to input Name, Colors, Logo URL, etc, and POST to /api/superadmin/restaurants.");
  },

  showCreateUserModal() {
    alert("This would open a modal to input Email, Name, Password, bind to a Restaurant ID, and POST to /api/superadmin/users.");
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
