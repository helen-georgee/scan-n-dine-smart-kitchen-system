import { Restaurant, User, Table, MenuItem, Order } from '../models/index.js';
import { catchAsync, AppError, ErrorTypes } from '../middleware/errorHandler.js';
import bcrypt from 'bcryptjs';

// ============================================
// RESTAURANT MANAGEMENT
// ============================================

/**
 * Get all restaurants
 * GET /api/superadmin/restaurants
 */
export const getAllRestaurants = catchAsync(async (req, res, next) => {
  const restaurants = await Restaurant.findAll({
    order: [['created_at', 'DESC']]
  });

  res.status(200).json({
    status: 'success',
    results: restaurants.length,
    data: {
      restaurants
    }
  });
});

/**
 * Create new restaurant
 * POST /api/superadmin/restaurants
 */
export const createRestaurant = catchAsync(async (req, res, next) => {
  const { name, primary_color, secondary_color, font_family, logo_url } = req.body;

  if (!name) {
    return next(ErrorTypes.BadRequest('Restaurant name is required'));
  }

  // Generate a basic slug if one isn't explicitly provided
  let slug = req.body.slug;
  if (!slug) {
    slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
  }

  // Check if slug is taken
  const existing = await Restaurant.findOne({ where: { slug } });
  if (existing) {
     // Append a random number or simple identifier
     slug = `${slug}-${Math.floor(Math.random() * 1000)}`;
  }

  const restaurant = await Restaurant.create({
    name,
    slug,
    primary_color: primary_color || '#000000',
    secondary_color: secondary_color || '#FFFFFF',
    font_family: font_family || 'Inter',
    logo_url,
    is_active: true
  });

  res.status(201).json({
    status: 'success',
    data: {
      restaurant
    }
  });
});

/**
 * Update restaurant
 * PATCH /api/superadmin/restaurants/:restaurantId
 */
export const updateRestaurant = catchAsync(async (req, res, next) => {
  const { restaurantId } = req.params;
  const updates = req.body;

  const restaurant = await Restaurant.findByPk(restaurantId);
  if (!restaurant) {
    return next(ErrorTypes.NotFound('Restaurant'));
  }

  await restaurant.update(updates);

  res.status(200).json({
    status: 'success',
    data: {
      restaurant
    }
  });
});

/**
 * Delete restaurant
 * DELETE /api/superadmin/restaurants/:restaurantId
 */
export const deleteRestaurant = catchAsync(async (req, res, next) => {
  const { restaurantId } = req.params;

  const restaurant = await Restaurant.findByPk(restaurantId);
  if (!restaurant) {
    return next(ErrorTypes.NotFound('Restaurant'));
  }

  await restaurant.destroy();

  res.status(204).json({
    status: 'success',
    data: null
  });
});

/**
 * Get detailed metrics and admins for a restaurant
 * GET /api/superadmin/restaurants/:restaurantId/details
 */
export const getRestaurantDetails = catchAsync(async (req, res, next) => {
  const { restaurantId } = req.params;

  const restaurant = await Restaurant.findByPk(restaurantId);
  if (!restaurant) {
    return next(ErrorTypes.NotFound('Restaurant'));
  }

  // Fetch metrics in parallel
  const [userCount, tableCount, itemCount, orderCount, admins] = await Promise.all([
    User.count({ where: { restaurant_id: restaurantId } }),
    Table.count({ where: { restaurant_id: restaurantId } }),
    MenuItem.count({ where: { restaurant_id: restaurantId } }),
    Order.count({ where: { restaurant_id: restaurantId } }),
    User.findAll({ 
      where: { restaurant_id: restaurantId },
      attributes: ['user_id', 'full_name', 'email', 'role', 'is_active', 'created_at'],
      order: [['created_at', 'DESC']]
    })
  ]);

  res.status(200).json({
    status: 'success',
    data: {
      restaurant,
      metrics: {
        users: userCount,
        tables: tableCount,
        menuItems: itemCount,
        orders: orderCount
      },
      admins
    }
  });
});

// ============================================
// USER MANAGEMENT
// ============================================

/**
 * Get all users
 * GET /api/superadmin/users
 */
export const getAllUsers = catchAsync(async (req, res, next) => {
  // Option to filter by restaurant 
  const { restaurant_id } = req.query;
  const where = {};
  if (restaurant_id) where.restaurant_id = restaurant_id;

  const users = await User.findAll({
    where,
    attributes: { exclude: ['password_hash'] },
    include: [{
      model: Restaurant,
      as: 'restaurant',
      attributes: ['name']
    }],
    order: [['created_at', 'DESC']]
  });

  res.status(200).json({
    status: 'success',
    results: users.length,
    data: {
      users
    }
  });
});

/**
 * Create User (typically Admin accounts for new restaurants)
 * POST /api/superadmin/users
 */
export const createUser = catchAsync(async (req, res, next) => {
  const { email, password, full_name, role, restaurant_id } = req.body;

  if (!email || !password || !full_name) {
    return next(ErrorTypes.BadRequest('Email, password, and full name are required'));
  }

  // Verify email uniqueness
  const existingUser = await User.findOne({ where: { email } });
  if (existingUser) {
    return next(ErrorTypes.BadRequest('Email is already in use'));
  }

  // Hash password
  const salt = await bcrypt.genSalt(10);
  const password_hash = await bcrypt.hash(password, salt);

  const newUser = await User.create({
    email,
    password_hash,
    full_name,
    role: role || 'admin',
    restaurant_id: restaurant_id || null
  });

  // Remove password from output
  const userOutput = newUser.toJSON();
  delete userOutput.password_hash;

  res.status(201).json({
    status: 'success',
    data: {
      user: userOutput
    }
  });
});
