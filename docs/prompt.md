# Restaurant QR Ordering System - Complete Project Context

I'm working on a **full-stack restaurant ordering system** with QR code table ordering, real-time updates, and multi-user collaboration. Here's everything you need to know:

---

## 🎯 Project Overview

A tablet/phone/web ordering system where customers scan QR codes at restaurant tables to view menus and place orders. The system supports:
- **Multi-restaurant management** (multi-tenant architecture)
- **Real-time order tracking** via Socket.io
- **Bill splitting** (multiple guests per table)
- **Separate dashboards** for kitchen staff, cashiers, and admins
- **Guest collaboration** (multiple people ordering from same QR code)

---

## 🏗️ Tech Stack

- **Backend**: Node.js + Express.js (ES modules)
- **Database**: PostgreSQL with raw SQL queries + Sequelize ORM (mixed approach)
- **Frontend**: EJS templates + Vanilla JavaScript (SPA-style)
- **Real-time**: Socket.io for live order updates
- **Authentication**: JWT for staff, session tokens for guests
- **Styling**: Vanilla CSS with custom design system

---

## 📁 Project Structure

```
Restaurant-system/
└── backend/
    ├── public/                     # Frontend assets (served by Express)
    │   ├── css/
    │   │   └── styles.css          # Complete design system with variables
    │   └── js/
    │       ├── api.js              # API wrapper for all HTTP requests
    │       ├── app.js              # Main app orchestrator
    │       ├── data.js             # Static data (unused currently)
    │       ├── events.js           # Event system for pub/sub
    │       ├── socket-client.js    # Socket.io client wrapper
    │       ├── state.js            # Global state management (AppState)
    │       ├── ui-admin.js         # Admin dashboard UI
    │       ├── ui-cashier.js       # Cashier dashboard UI
    │       ├── ui-customer.js      # Customer ordering UI
    │       └── ui-kitchen.js       # Kitchen dashboard UI
    ├── src/
    │   ├── config/
    │   │   └── database.js         # PostgreSQL connection pool
    │   ├── controllers/
    │   │   ├── auth.controller.js  # Staff login/register
    │   │   ├── menu.controller.js  # Menu CRUD (raw SQL)
    │   │   ├── order.controller.js # Order management (Sequelize + raw SQL)
    │   │   └── table.controller.js # Table management (raw SQL)
    │   ├── middleware/
    │   │   ├── auth.js             # JWT verification & role restrictions
    │   │   ├── errorHandler.js     # AppError class & error handling
    │   │   └── logger.js           # Request logging
    │   ├── models/                 # Sequelize models
    │   │   ├── Customer.js
    │   │   ├── MenuItem.js
    │   │   ├── Order.js
    │   │   ├── OrderGuest.js       # For bill splitting
    │   │   ├── OrderItem.js        # Individual items in orders
    │   │   ├── Payment.js
    │   │   ├── QRScan.js
    │   │   ├── Restaurant.js
    │   │   ├── RestaurantConfig.js
    │   │   ├── Table.js
    │   │   ├── User.js             # Staff users
    │   │   └── index.js            # Model initialization & associations
    │   ├── routes/
    │   │   ├── auth.routes.js      # /api/auth/*
    │   │   ├── index.js            # Route aggregator
    │   │   ├── menu.routes.js      # /api/r/:slug/menu & /api/admin/menu
    │   │   ├── order.routes.js     # /api/orders/*
    │   │   └── table.routes.js     # /api/tables/* & /api/admin/tables/*
    │   ├── services/
    │   │   ├── auth.service.js     # JWT generation & validation
    │   │   ├── order.service.js    # Order calculations & bill splitting
    │   │   └── qr.service.js       # QR session management
    │   ├── socket/
    │   │   ├── index.js            # Socket.io server setup
    │   │   ├── kitchenHandlers.js  # Kitchen-specific socket events
    │   │   └── orderHandlers.js    # Order-related socket events
    │   ├── views/                  # EJS Templates
    │   │   ├── admin.ejs
    │   │   ├── cashier.ejs
    │   │   ├── customer.ejs
    │   │   └── kitchen.ejs
    │   └── app.js                  # Express app configuration
    ├── .env                        # Environment variables
    └── server.js                   # Server entry point
```

---

## 🎨 Color Palette (Current Design)

```css
Primary: #30364F (Dark Navy Blue)
Secondary: #ACBAC4 (Light Blue-Gray)
Accent: #E1D9BC (Beige)
Background: #F0F0DB (Cream)
Success: #10B981
Warning: #F59E0B
Error: #EF4444
```

---

## 🔄 Order Flow & User Journey

### **Customer Flow:**
1. **Scan QR Code** → Joins table as "Guest 1", "Guest 2", etc.
2. **Browse Menu** → Organized by categories (Burgers, Chicken, Desserts, etc.)
3. **Add to Cart** → Items are pending until submitted
4. **Place Order** → Items marked as `submitted` and sent to kitchen
5. **Track Order** → Real-time status updates (confirmed → preparing → ready → served)
6. **Payment** → Choose Card or Cash → Session ends → Thank you screen

### **Kitchen Flow:**
1. **New Order Arrives** → Appears in "New Orders" section
2. **Start Preparing** → Mark as `preparing`
3. **Mark Ready** → Status changes to `ready`
4. **Cashier Takes Over** → Order moves to cashier dashboard

### **Cashier Flow:**
1. **View Ready Orders** → Orders with status `ready`
2. **Mark as Served** → Customer can now pay
3. **Process Payment** → Order marked as `completed`

---

## 🗄️ Database Schema (Key Tables)

### **restaurants**
- Multi-tenant support
- Fields: `restaurant_id`, `name`, `slug`, `logo_url`, `tax_rate`, `service_charge_rate`

### **tables**
- Fields: `table_id`, `restaurant_id`, `table_number`, `qr_code` (unique token), `status`

### **menu_items**
- Fields: `menu_item_id`, `restaurant_id`, `name`, `description`, `category`, `price`, `image_url`, `is_available`

### **orders**
- Fields: `order_id`, `restaurant_id`, `table_id`, `order_number`, `status`, `total_amount`, `payment_status`
- Status ENUM: `pending`, `confirmed`, `preparing`, `ready`, `served`, `completed`, `cancelled`

### **order_guests** (Bill Splitting)
- Fields: `guest_id`, `order_id`, `guest_name`, `session_token` (unique per guest)
- Allows multiple people at same table to order separately

### **order_items**
- Fields: `order_item_id`, `order_id`, `menu_item_id`, `added_by_guest_id`, `quantity`, `unit_price`, `subtotal`, `item_status`
- **NEW**: `item_status` ENUM: `pending`, `submitted`, `cancelled`
- **Important**: Items are `pending` until guest submits, then become `submitted`

### **users** (Staff)
- Fields: `user_id`, `restaurant_id`, `email`, `password_hash`, `full_name`, `role`
- Role ENUM: `super_admin`, `admin`, `cashier`, `kitchen`, `waiter`

---

## 🔌 Real-Time Communication (Socket.io)

### **Socket Rooms:**
- `order-{orderId}` - All guests at a table
- `restaurant-{restaurantId}-kitchen` - Kitchen staff
- `restaurant-{restaurantId}-cashier` - Cashier staff

### **Key Events:**
- `guest-connected` - New guest joins table
- `item-added` - Item added to cart
- `order-submitted` - Order sent to kitchen
- `order-status-updated` - Status changed by kitchen/cashier
- `new-order` - Kitchen receives new order

---

## 🎯 Key Features & Requirements

### **Current Working Features:**
✅ QR code scanning and table joining
✅ Multi-guest support (Guest 1, Guest 2, etc.)
✅ Menu browsing with categories
✅ Cart management (add/remove/update quantities)
✅ Order submission to kitchen
✅ Real-time order tracking
✅ Kitchen dashboard with status updates
✅ Cashier dashboard for payments
✅ Item status tracking (pending vs submitted)
✅ Socket.io real-time updates

### **Key Behaviors:**
- **Cart Isolation**: Each guest only sees their own pending items in cart
- **Submitted Items**: Once submitted, items move to "Track Order" view
- **Multi-submission**: Multiple guests can submit separate orders to same table
- **Session Management**: Sessions persist until payment is completed
- **Fresh Start**: After payment, next QR scan starts as Guest 1 again

---

## 🔧 API Endpoints

### **Public (Customer):**
- `POST /api/orders/scan` - Join table via QR
- `GET /api/orders/session/:sessionToken` - Get order details
- `POST /api/orders/items` - Add item to cart
- `PATCH /api/orders/items/:itemId` - Update quantity
- `DELETE /api/orders/items/:itemId` - Remove item
- `POST /api/orders/:orderId/submit` - Submit order to kitchen
- `GET /api/r/:slug/menu` - Get restaurant menu
- `PATCH /api/orders/:orderId/complete` - Complete payment

### **Protected (Staff):**
- `POST /api/auth/login` - Staff login
- `GET /api/orders` - Get all orders (with filters)
- `PATCH /api/orders/:orderId/status` - Update order status
- `POST /api/admin/menu` - Create menu item
- `PUT /api/admin/menu/:itemId` - Update menu item
- `DELETE /api/admin/menu/:itemId` - Delete menu item

---

## 🐛 Common Issues & Solutions

### **1. Order Items Not Clearing After Submission**
**Problem**: Guest 2 sees Guest 1's items in cart
**Solution**: Filter items by `item_status = 'pending'` in `getCartItems()`

### **2. Real-Time Updates Not Working**
**Problem**: Customer doesn't see status changes automatically
**Solution**: Ensure `onOrderStatusUpdated` socket listener calls `AppState.loadOrder()` then refreshes view

### **3. Payment Button Not Appearing**
**Problem**: Order marked as `served` but button doesn't show
**Solution**: Check `order.status === 'served'` condition in `showOrderStatus()`

### **4. Kitchen/Cashier Loading Issues**
**Problem**: Dashboard stuck on "Loading orders..."
**Solution**: Check if `getAllOrders()` API correctly handles comma-separated status values with Sequelize `Op.in`

---

## 📝 Important Code Patterns

### **Frontend State Management:**
```javascript
// AppState.js - Single source of truth
AppState.currentOrder  // Full order object with items
AppState.getCartItems()  // Only pending items
AppState.getSubmittedItems()  // Only submitted items
AppState.hasSubmittedItems()  // Check if order has submitted items
```

### **Error Handling:**
```javascript
// All async routes wrapped in catchAsync()
export const someRoute = catchAsync(async (req, res, next) => {
  // throw new AppError('message', statusCode) for errors
  // or use ErrorTypes.NotFound('Resource')
});
```

### **Socket.io Pattern:**
```javascript
// Emit to specific room
io.to(`order-${orderId}`).emit('event-name', data);

// Emit to multiple rooms
io.to(`restaurant-${id}-kitchen`).emit('new-order', data);
```

---

## 🚀 Running the Project

```bash
# Install dependencies
npm install

# Set up environment variables (.env)
DATABASE_URL=postgresql://user:pass@localhost:5432/restaurant_db
JWT_SECRET=your-secret-key
PORT=3000

# Run migrations (if using)
npm run migrate

# Start server
npm start  # or node server.js

# Access interfaces:
# Customer: http://localhost:3000/?qrToken=YOUR_QR_TOKEN
# Kitchen: http://localhost:3000/kitchen
# Cashier: http://localhost:3000/cashier
# Admin: http://localhost:3000/admin
```

---

## 🎓 Testing Credentials

```javascript
// Kitchen Staff
Email: kitchen@mcdonalds-cairo.com
Password: password123

// Cashier Staff
Email: cashier@mcdonalds-cairo.com
Password: password123

// Admin
Email: admin@mcdonalds-cairo.com
Password: password123
```

---

## 💡 When Asking for Help:

Expected Flow:
Customer orders → Kitchen updates (confirmed → preparing → ready) → Cashier marks served → Customer sees payment button → Customer pays → Session ends
What I need help with:
Debugging why socket events aren't consistently triggering real-time UI updates on the customer tracking page, and ensuring the payment button appears immediately when order status changes to "served" without requiring page refresh.but even when i refresh the page after the cahier markes as served the order just dissapears even though the payment button should appear then, and after that the cashier processes the payment

---

Use this context when asking questions about the project. Feel free to ask about any specific feature, bug fix, or enhancement!