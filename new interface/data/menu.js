const menuItems = [
  // Appetizers
  {
    id: 1,
    name: 'Crispy Falafel Bites',
    description: 'Golden-fried chickpea patties served with tahini dip and fresh herbs',
    category: 'Appetizers',
    price: 45.00,
    image: 'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=400&h=300&fit=crop',
    isAvailable: true,
    prepTime: 10,
    isVegetarian: true,
    isSpicy: false
  },
  {
    id: 2,
    name: 'Hummus Trio',
    description: 'Classic, roasted red pepper, and garlic hummus with warm pita bread',
    category: 'Appetizers',
    price: 55.00,
    image: 'https://images.unsplash.com/photo-1577805947697-89e18249d767?w=400&h=300&fit=crop',
    isAvailable: true,
    prepTime: 5,
    isVegetarian: true,
    isSpicy: false
  },
  // Main Course
  {
    id: 3,
    name: 'Grilled Chicken Shawarma',
    description: 'Marinated chicken thighs, slow-grilled and served with garlic sauce and pickles',
    category: 'Main Course',
    price: 95.00,
    image: 'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?w=400&h=300&fit=crop',
    isAvailable: true,
    prepTime: 20,
    isVegetarian: false,
    isSpicy: false
  },
  {
    id: 4,
    name: 'Spicy Kofta Plate',
    description: 'Hand-seasoned beef kofta with basmati rice, grilled vegetables, and chili sauce',
    category: 'Main Course',
    price: 110.00,
    image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=400&h=300&fit=crop',
    isAvailable: true,
    prepTime: 25,
    isVegetarian: false,
    isSpicy: true
  },
  {
    id: 5,
    name: 'Mixed Grill Feast',
    description: 'An assortment of grilled lamb, chicken, and kofta with tahini and fresh salads',
    category: 'Main Course',
    price: 165.00,
    image: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=400&h=300&fit=crop',
    isAvailable: true,
    prepTime: 30,
    isVegetarian: false,
    isSpicy: false
  },
  {
    id: 6,
    name: 'Grilled Salmon Fillet',
    description: 'Fresh Atlantic salmon with lemon butter, roasted potatoes, and seasonal greens',
    category: 'Main Course',
    price: 150.00,
    image: 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?w=400&h=300&fit=crop',
    isAvailable: true,
    prepTime: 20,
    isVegetarian: false,
    isSpicy: false
  },
  // Desserts
  {
    id: 7,
    name: 'Kunafa with Cream',
    description: 'Warm, crispy shredded phyllo filled with sweet cream cheese and rose syrup',
    category: 'Desserts',
    price: 65.00,
    image: 'https://images.unsplash.com/photo-1579888944880-d98341245702?w=400&h=300&fit=crop',
    isAvailable: true,
    prepTime: 15,
    isVegetarian: true,
    isSpicy: false
  },
  {
    id: 8,
    name: 'Chocolate Lava Cake',
    description: 'Rich dark chocolate cake with a molten center, served with vanilla ice cream',
    category: 'Desserts',
    price: 75.00,
    image: 'https://images.unsplash.com/photo-1624353365286-3f8d62daad51?w=400&h=300&fit=crop',
    isAvailable: true,
    prepTime: 12,
    isVegetarian: true,
    isSpicy: false
  },
  // Beverages
  {
    id: 9,
    name: 'Fresh Mango Juice',
    description: 'Freshly squeezed Egyptian mango, served chilled',
    category: 'Beverages',
    price: 35.00,
    image: 'https://images.unsplash.com/photo-1546173159-315724a31696?w=400&h=300&fit=crop',
    isAvailable: true,
    prepTime: 3,
    isVegetarian: true,
    isSpicy: false
  },
  {
    id: 10,
    name: 'Turkish Coffee',
    description: 'Traditional strong coffee, brewed in a cezve, served with cardamom',
    category: 'Beverages',
    price: 30.00,
    image: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefda?w=400&h=300&fit=crop',
    isAvailable: true,
    prepTime: 5,
    isVegetarian: true,
    isSpicy: false
  }
];

const categories = ['All', 'Appetizers', 'Main Course', 'Desserts', 'Beverages'];

const TAX_RATE = 0.14;
const SERVICE_CHARGE_RATE = 0.12;

module.exports = { menuItems, categories, TAX_RATE, SERVICE_CHARGE_RATE };
