// NO MOCK DATA - All data comes from API

// This file is now mostly empty since all data comes from the backend
// We keep it for backwards compatibility in case any code references it

const MOCK_DATA = {
  // Empty - data now comes from API
  categories: [],
  menuItems: [],
  orders: [],
  tables: []
};

// Export for compatibility
if (typeof module !== 'undefined' && module.exports) {
  module.exports = MOCK_DATA;
}