// Main Application Orchestrator
// Initializes the app, provides utility functions, and coordinates modules

const App = {
  // Toast notification queue
  toastQueue: [],
  isShowingToast: false,

  /**
   * Initialize the application
   */
  init() {
    // Initialize state
    AppState.init();

    // Apply branding (if available)
    this.applyBranding();

    // Detect current page and set user role
    this.detectRole();

    // Check if we are on a customer page and need to switch restaurants
    this.checkRestaurantSwitch();

    // Initialize UI based on page
    this.initializeUI();

    // Set up global event listeners
    this.setupGlobalListeners();

    console.log('[App] Initialized with role:', AppState.user.role);
  },

  /**
   * Detect user role based on current page
   */
  detectRole() {
    const path = window.location.pathname;

    if (path.includes('admin')) {
      AppState.user.role = 'admin';
    } else if (path.includes('cashier')) {
      AppState.user.role = 'cashier';
    } else if (path.includes('kitchen')) {
      AppState.user.role = 'kitchen';
    } else {
      AppState.user.role = 'customer';
    }

    AppState.save();
  },

  /**
   * Initialize UI based on current page
   */
  initializeUI() {
    const role = AppState.user.role;

    if (role === 'customer' && typeof CustomerUI !== 'undefined') {
      CustomerUI.init();
    } else if (role === 'admin' && typeof AdminUI !== 'undefined') {
      AdminUI.init();
    } else if (role === 'cashier' && typeof CashierUI !== 'undefined') {
      CashierUI.init();
    } else if (role === 'kitchen' && typeof KitchenUI !== 'undefined') {
      KitchenUI.init();
    }
    
    // Always re-apply branding after UI initialization to catch everything
    this.applyBranding();
  },

  /**
   * Check if we need to clear state due to restaurant mismatch in URL
   */
  checkRestaurantSwitch() {
    const metaSlug = document.querySelector('meta[name="restaurant-slug"]')?.content;
    
    if (metaSlug && AppState.user.restaurantSlug && metaSlug !== AppState.user.restaurantSlug) {
      console.log('[App] Restaurant switch detected! Clearing state for new restaurant:', metaSlug);
      // Keep guest name if possible, but clear other session data
      const guestName = AppState.user.guestName;
      AppState.clear();
      AppState.user.guestName = guestName;
      AppState.save();
    }
  },

  /**
   * Set up global event listeners
   */
  setupGlobalListeners() {
    // Listen for state changes
    EventSystem.on(EventSystem.EVENTS.CART_UPDATED, (data) => {
      console.log('[App] Cart updated:', data);
    });

    EventSystem.on(EventSystem.EVENTS.ORDER_PLACED, (data) => {
      console.log('[App] Order placed:', data);
    });

    EventSystem.on(EventSystem.EVENTS.ORDER_STATUS_CHANGED, (data) => {
      console.log('[App] Order status changed:', data);
    });
  },

  /**
   * Apply restaurant branding to CSS variables
   */
  applyBranding() {
    if (!AppState.restaurant) {
      // Remove branding classes if no restaurant is loaded (e.g. login page)
      document.body.removeAttribute('data-branded');
      return;
    }
    
    const branding = AppState.restaurant;
    console.log('[App] Applying branding:', branding);

    // Set a flag on body to enable/disable branded CSS rules
    document.body.setAttribute('data-branded', 'true');

    const primary = branding.primary_color || branding.primaryColor;
    const secondary = branding.secondary_color || branding.secondaryColor;
    const font = branding.font_family || branding.fontFamily;

    if (primary) {
      document.documentElement.style.setProperty('--color-primary', primary);
      
      // Calculate and set contrast color for text on primary background
      const onPrimary = this.getContrastColor(primary);
      document.documentElement.style.setProperty('--color-on-primary', onPrimary);
    }
    
    if (secondary) {
      document.documentElement.style.setProperty('--color-secondary', secondary);
    }
    
    if (font) {
      document.documentElement.style.setProperty('--font-family', `"${font}", -apple-system, system-ui, sans-serif`);
    }
  },

  /**
   * Helper to get best contrast color (black or white) for a hex color
   */
  getContrastColor(hexColor) {
    if (!hexColor || hexColor === 'transparent') return '#FFFFFF';
    const hex = hexColor.replace('#', '');
    if (hex.length !== 6 && hex.length !== 3) return '#FFFFFF';
    
    const r = parseInt(hex.length === 3 ? hex[0]+hex[0] : hex.substr(0, 2), 16);
    const g = parseInt(hex.length === 3 ? hex[1]+hex[1] : hex.substr(2, 2), 16);
    const b = parseInt(hex.length === 3 ? hex[2]+hex[2] : hex.substr(4, 2), 16);
    
    const brightness = (r * 299 + g * 587 + b * 114) / 1000;
    return brightness > 155 ? '#000000' : '#FFFFFF';
  },

  /**
   * Show toast notification
   */
  showToast(message, type = 'info', duration = 3000) {
    this.toastQueue.push({ message, type, duration });
    if (!this.isShowingToast) {
      this.processToastQueue();
    }
  },

  /**
   * Process toast queue
   */
  processToastQueue() {
    if (this.toastQueue.length === 0) {
      this.isShowingToast = false;
      return;
    }

    this.isShowingToast = true;
    const { message, type, duration } = this.toastQueue.shift();

    // Create toast element
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <div class="toast-content">
        <span class="toast-icon">${this.getToastIcon(type)}</span>
        <span class="toast-message">${message}</span>
      </div>
    `;

    // Add to DOM
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    container.appendChild(toast);

    // Animate in
    setTimeout(() => toast.classList.add('show'), 10);

    // Remove after duration
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => {
        toast.remove();
        this.processToastQueue();
      }, 300);
    }, duration);
  },

  /**
   * Get icon for toast type
   */
  getToastIcon(type) {
    const icons = {
      success: '✓',
      error: '✕',
      warning: '⚠',
      info: 'ℹ'
    };
    return icons[type] || icons.info;
  },

  /**
   * Show modal
   */
  showModal(title, content, options = {}) {
    // Remove existing modal
    this.hideModal();

    // Create modal
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <h3 class="modal-title">${title}</h3>
          <button class="modal-close" onclick="App.hideModal()">✕</button>
        </div>
        <div class="modal-body">
          ${content}
        </div>
        <div class="modal-footer" style="${options.hideFooter ? 'display: none !important;' : ''}">
          ${this.renderModalButtons(options.buttons || [])}
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    setTimeout(() => modal.classList.add('show'), 10);

    // Close on overlay click
    if (options.closeOnOverlay !== false) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          this.hideModal();
          if (options.onClose) options.onClose();
        }
      });
    }

    return modal;
  },

  /**
   * Render modal buttons
   */
  renderModalButtons(buttons) {
    if (buttons.length === 0) {
      return '<button class="btn btn-secondary" onclick="App.hideModal()">Close</button>';
    }

    return buttons.map(btn => {
      const className = btn.primary ? 'btn btn-primary' : 'btn btn-secondary';
      const onClick = btn.onClick ? `onclick="${btn.onClick}"` : 'onclick="App.hideModal()"';
      return `<button class="${className}" ${onClick}>${btn.text}</button>`;
    }).join('');
  },

  /**
   * Hide modal
   */
  hideModal() {
    const modal = document.querySelector('.modal-overlay');
    if (modal) {
      modal.classList.remove('show');
      setTimeout(() => modal.remove(), 300);
    }
  },

  /**
   * Show loading overlay
   */
  showLoading(message = 'Loading...') {
    this.hideLoading();

    const loading = document.createElement('div');
    loading.className = 'loading-overlay';
    loading.innerHTML = `
      <div class="loading-spinner">
        <div class="spinner"></div>
        <p class="loading-message">${message}</p>
      </div>
    `;

    document.body.appendChild(loading);
    setTimeout(() => loading.classList.add('show'), 10);
  },

  /**
   * Hide loading overlay
   */
  hideLoading() {
    const loading = document.querySelector('.loading-overlay');
    if (loading) {
      loading.classList.remove('show');
      setTimeout(() => loading.remove(), 300);
    }
  },

  /**
   * Format currency
   */
  formatCurrency(amount) {
    return '$' + parseFloat(amount).toFixed(2);
  },

  /**
   * Format time
   */
  formatTime(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  },

  /**
   * Format date
   */
  formatDate(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  },

  /**
   * Generate unique ID
   */
  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  },

  /**
   * Smooth scroll to element
   */
  scrollTo(selector) {
    const element = document.querySelector(selector);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
};

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => App.init());
} else {
  App.init();
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = App;
}