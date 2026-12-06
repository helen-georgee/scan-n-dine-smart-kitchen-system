import { query } from '../config/database.js';
import { catchAsync, AppError } from '../middleware/errorHandler.js';

/**
 * Validate staff token for kitchen / cashier / admin
 * GET /api/staff/validate/:token
 */
export const validateStaffToken = catchAsync(async (req, res, next) => {
  const { token } = req.params;

  if (!token) {
    return next(new AppError('Staff token is required', 400));
  }

  // Look up restaurant matching kitchen_token, cashier_token, or admin_token
  const result = await query(
    `SELECT restaurant_id, name, slug, logo_url, primary_color, secondary_color,
            kitchen_token, cashier_token, admin_token, is_active
     FROM restaurants
     WHERE (kitchen_token = $1 OR cashier_token = $1 OR admin_token = $1)
       AND is_active = true
     LIMIT 1`,
    [token]
  );

  if (result.rows.length === 0) {
    return res.status(403).json({
      status: 'error',
      message: 'Invalid or unauthorized staff access link'
    });
  }

  const r = result.rows[0];

  let role = 'staff';
  if (token === r.admin_token) role = 'admin';
  else if (token === r.cashier_token) role = 'cashier';
  else if (token === r.kitchen_token) role = 'kitchen';

  res.status(200).json({
    status: 'success',
    data: {
      restaurantId: r.restaurant_id,
      name: r.name,
      slug: r.slug,
      logoUrl: r.logo_url,
      primaryColor: r.primary_color,
      secondaryColor: r.secondary_color,
      role,
      token,
      tokens: {
        kitchen: r.kitchen_token,
        cashier: r.cashier_token,
        admin: r.admin_token
      }
    }
  });
});
