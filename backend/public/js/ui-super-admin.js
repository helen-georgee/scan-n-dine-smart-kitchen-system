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

  /**
   * Extract a brand name from a restaurant name.
   * e.g. "McDonald's Cairo Downtown" → "McDonald's"
   *      "Pizza Hut Alexandria"      → "Pizza Hut"
   *      "Solo Restaurant"           → "Solo Restaurant" (kept as-is if unique)
   *
   * Strategy: group by every unique prefix that more than one restaurant shares.
   * If no shared prefix exists the restaurant is its own brand.
   */
  extractBrandGroups(restaurants) {
    // Build a map of name → [restaurants]
    // Try progressively shorter prefixes (word-by-word from left) to find shared ones
    const groups = {};

    restaurants.forEach(r => {
      const words = r.name.trim().split(/\s+/);
      let bestBrand = r.name; // fallback: full name

      // Try longest prefix first (all words minus last), then shorter
      for (let len = words.length - 1; len >= 1; len--) {
        const prefix = words.slice(0, len).join(' ');
        // Check if any OTHER restaurant shares this prefix
        const matches = restaurants.filter(other =>
          other.restaurant_id !== r.restaurant_id &&
          other.name.trim().startsWith(prefix)
        );
        if (matches.length > 0) {
          bestBrand = prefix;
          break;
        }
      }

      if (!groups[bestBrand]) {
        groups[bestBrand] = [];
      }
      groups[bestBrand].push(r);
    });

    return groups;
  },

  renderRestaurants() {
    if (this.restaurants.length === 0) {
      this.els.contentArea.innerHTML = `
        <div class="empty-state" style="text-align:center; padding: 4rem 2rem;">
          <div style="font-size: 3rem; margin-bottom: 1rem;">🏢</div>
          <h3 style="margin-bottom: 0.5rem;">No restaurants found</h3>
          <p style="color: var(--color-gray-500);">Click the button above to onboard your first restaurant.</p>
        </div>
      `;
      return;
    }

    const brandGroups = this.extractBrandGroups(this.restaurants);
    const brandNames = Object.keys(brandGroups).sort();

    // Color palette for brand icons
    const palette = ['#1e1e2f','#2563eb','#7c3aed','#059669','#d97706','#dc2626','#0891b2','#be185d'];

    let html = '';
    brandNames.forEach((brand, idx) => {
      const branches = brandGroups[brand];
      const color = branches[0]?.primary_color || palette[idx % palette.length];
      const initial = brand.charAt(0).toUpperCase();
      const accordionId = `brand-${idx}`;
      const branchLabel = branches.length === 1 ? '1 branch' : `${branches.length} branches`;

      html += `
        <div class="accordion-group">
          <div class="accordion-header" onclick="SuperAdminUI.toggleAccordion('${accordionId}')">
            <div class="accordion-header-left">
              <div class="accordion-brand-icon" style="background: ${color};">${initial}</div>
              <div>
                <div class="accordion-brand-name">${brand}</div>
                <div class="accordion-brand-count">${branchLabel}</div>
              </div>
            </div>
            <span class="accordion-chevron" id="chevron-${accordionId}">▼</span>
          </div>
          <div class="accordion-body" id="body-${accordionId}">
            <div class="accordion-body-inner">
              ${branches.map(r => `
                <div class="branch-card" onclick="SuperAdminUI.handleViewDetails(${r.restaurant_id})">
                  <div class="branch-info">
                    <div class="branch-color-dot" style="background: ${r.primary_color || '#000'};"></div>
                    <div>
                      <div class="branch-name">${r.name}</div>
                      <div class="branch-slug">${r.slug}</div>
                    </div>
                  </div>
                  <div class="branch-actions">
                    <span class="status-badge ${r.is_active ? 'active' : 'inactive'}">
                      ${r.is_active ? 'Active' : 'Inactive'}
                    </span>
                    <button class="btn-delete" onclick="event.stopPropagation(); SuperAdminUI.deleteRestaurant(${r.restaurant_id}, '${r.name.replace(/'/g, "\\'")}')">🗑️ Delete</button>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    });

    this.els.contentArea.innerHTML = html;
  },

  toggleAccordion(id) {
    const body = document.getElementById(`body-${id}`);
    const chevron = document.getElementById(`chevron-${id}`);
    if (!body) return;

    body.classList.toggle('open');
    if (chevron) chevron.classList.toggle('open');
  },

  async deleteRestaurant(restaurantId, name) {
    // Show confirmation
    const overlay = document.createElement('div');
    overlay.className = 'confirm-overlay';
    overlay.innerHTML = `
      <div class="confirm-card">
        <div style="font-size: 3rem; margin-bottom: 1rem;">⚠️</div>
        <h3 style="margin-bottom: 0.5rem;">Delete Restaurant</h3>
        <p style="color: var(--color-gray-600); margin-bottom: 1.5rem;">
          Are you sure you want to delete <strong>${name}</strong>?<br>
          <span style="font-size: 0.85rem; color: var(--color-gray-400);">This will remove all tables, menu items, orders, and staff associated with it. This action cannot be undone.</span>
        </p>
        <div style="display: flex; gap: 0.75rem; justify-content: center;">
          <button class="btn btn-secondary" id="confirmCancel" style="padding: 10px 24px; border-radius: 10px;">Cancel</button>
          <button class="btn" id="confirmDelete" style="padding: 10px 24px; border-radius: 10px; background: #ef4444; color: white; border: none; cursor: pointer; font-weight: 600;">Delete</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    // Wait for user action
    return new Promise((resolve) => {
      overlay.querySelector('#confirmCancel').addEventListener('click', () => {
        overlay.remove();
        resolve(false);
      });
      overlay.querySelector('#confirmDelete').addEventListener('click', async () => {
        overlay.remove();
        this.showLoading();
        try {
          const token = sessionStorage.getItem('token') || sessionStorage.getItem('authToken');
          const response = await fetch(`${window.API_URL}/api/superadmin/restaurants/${restaurantId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
          });

          this.hideLoading();

          if (response.ok || response.status === 204) {
            // Remove from local array
            this.restaurants = this.restaurants.filter(r => r.restaurant_id !== restaurantId);
            this.renderRestaurants();
          } else {
            const data = await response.json().catch(() => ({}));
            alert('Failed to delete: ' + (data.message || 'Unknown error'));
          }
        } catch (err) {
          this.hideLoading();
          alert('Failed to delete: ' + err.message);
        }
        resolve(true);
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
        <div class="empty-state" style="text-align:center; padding: 4rem 2rem;">
          <div style="font-size: 3rem; margin-bottom: 1rem;">👥</div>
          <h3 style="margin-bottom: 0.5rem;">No users found</h3>
          <p style="color: var(--color-gray-500);">Click the button above to create a restaurant admin.</p>
        </div>
      `;
      return;
    }

    // Group users by restaurant name
    const groups = {};
    this.users.forEach(u => {
      const groupName = u.restaurant ? u.restaurant.name : '🌐 Platform (System)';
      if (!groups[groupName]) {
        groups[groupName] = [];
      }
      groups[groupName].push(u);
    });

    // Sort: Platform last, then alphabetical
    const groupNames = Object.keys(groups).sort((a, b) => {
      if (a.startsWith('🌐')) return 1;
      if (b.startsWith('🌐')) return -1;
      return a.localeCompare(b);
    });

    const palette = ['#1e1e2f','#2563eb','#7c3aed','#059669','#d97706','#dc2626','#0891b2','#be185d'];
    const roleColors = {
      admin: '#2563eb',
      super_admin: '#7c3aed',
      kitchen: '#d97706',
      cashier: '#059669'
    };

    let html = '';
    groupNames.forEach((groupName, idx) => {
      const users = groups[groupName];
      const color = palette[idx % palette.length];
      const initial = groupName.startsWith('🌐') ? '⚙' : groupName.charAt(0).toUpperCase();
      const accordionId = `users-${idx}`;
      const userLabel = users.length === 1 ? '1 member' : `${users.length} members`;

      html += `
        <div class="accordion-group">
          <div class="accordion-header" onclick="SuperAdminUI.toggleAccordion('${accordionId}')">
            <div class="accordion-header-left">
              <div class="accordion-brand-icon" style="background: ${color};">${initial}</div>
              <div>
                <div class="accordion-brand-name">${groupName}</div>
                <div class="accordion-brand-count">${userLabel}</div>
              </div>
            </div>
            <span class="accordion-chevron" id="chevron-${accordionId}">▼</span>
          </div>
          <div class="accordion-body" id="body-${accordionId}">
            <div class="accordion-body-inner">
              ${users.map(u => {
                const avatarColor = roleColors[u.role] || '#1e1e2f';
                const initials = u.full_name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
                return `
                  <div class="user-row">
                    <div class="user-avatar" style="background: ${avatarColor};">${initials}</div>
                    <div class="user-details">
                      <div class="user-name">${u.full_name}</div>
                      <div class="user-email">${u.email}</div>
                    </div>
                    <span class="role-pill">${u.role}</span>
                    <span class="status-badge ${u.is_active ? 'active' : 'inactive'}" style="margin-left: 8px;">
                      ${u.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      `;
    });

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
