// Custom Event System with Socket.io Integration
// Provides event-driven communication between components

const EventSystem = {
  // Event type constants
  EVENTS: {
    CART_UPDATED: 'cart-updated',
    ORDER_PLACED: 'order-placed',
    ORDER_STATUS_CHANGED: 'order-status-changed',
    PAYMENT_REQUESTED: 'payment-requested',
    PAYMENT_CONFIRMED: 'payment-confirmed',
    MENU_UPDATED: 'menu-updated',
    TABLE_JOINED: 'table-joined',
    SETTINGS_UPDATED: 'settings-updated'
  },

  // Event listeners registry
  listeners: {},

  /**
   * Subscribe to an event
   */
  on(eventType, callback) {
    if (!this.listeners[eventType]) {
      this.listeners[eventType] = [];
    }
    this.listeners[eventType].push(callback);

    // Return unsubscribe function
    return () => {
      this.listeners[eventType] = this.listeners[eventType].filter(cb => cb !== callback);
    };
  },

  /**
   * Emit an event
   */
  emit(eventType, data) {
    // Dispatch custom DOM event
    const event = new CustomEvent(eventType, { detail: data });
    window.dispatchEvent(event);

    // Call registered listeners
    if (this.listeners[eventType]) {
      this.listeners[eventType].forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`Error in event listener for ${eventType}:`, error);
        }
      });
    }

    // Socket.io integration (only log, actual Socket.io events are handled by SocketClient)
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      console.log('[EventSystem]', eventType, data);
    }
  },

  /**
   * Initialize cross-tab listener (kept for local state sync)
   */
  initCrossTabListener() {
    window.addEventListener('storage', (e) => {
      if (e.key === 'lastEvent' && e.newValue) {
        try {
          const message = JSON.parse(e.newValue);

          // Trigger event for this tab
          const event = new CustomEvent(message.type, { detail: message.data });
          window.dispatchEvent(event);

          // Call registered listeners
          if (this.listeners[message.type]) {
            this.listeners[message.type].forEach(callback => {
              try {
                callback(message.data);
              } catch (error) {
                console.error(`Error in cross-tab listener for ${message.type}:`, error);
              }
            });
          }
        } catch (error) {
          console.error('Error parsing cross-tab event:', error);
        }
      }
    });
  }
};

// Initialize cross-tab communication on load
if (typeof window !== 'undefined') {
  EventSystem.initCrossTabListener();
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = EventSystem;
}