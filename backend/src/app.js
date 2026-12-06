// src/app.js
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

// Import middleware
import { errorHandler } from "./middleware/errorHandler.js";
import { logger } from "./middleware/logger.js";

// Import routes
import routes from "./routes/index.js";

dotenv.config();

const app = express();

// Enable CORS for frontend
app.use(cors({
  origin: true,
  credentials: true
}));

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ============================================
// VIEW ENGINE SETUP (EJS)
// ============================================

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ============================================
// LOGGING MIDDLEWARE
// ============================================

// Custom request logger
app.use(logger);

// ============================================
// BODY PARSING MIDDLEWARE
// ============================================

// Parse JSON bodies
app.use(express.json({ limit: '10mb' }));

// Parse URL-encoded bodies
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ============================================
// STATIC FILES
// ============================================

// Serve static files from public directory
app.use(express.static(path.join(__dirname, '../public')));

// Serve new modern frontend
app.use('/modern', express.static(path.join(__dirname, '../../frontend')));

// ============================================
// HOME PAGE ROUTE
// ============================================

app.get('/', (req, res) => {
  res.render('index', {
    title: 'Smart Restaurant System',
    apiUrl: process.env.API_URL || 'http://localhost:3000'
  });
});

// ============================================
// HEALTH CHECK ENDPOINT
// ============================================

app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Server is running',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});


// Page Routes (add after health check, before API routes)
app.get('/customer', (req, res) => {
  res.render('customer', {
    title: 'Menu - Restaurant',
    apiUrl: process.env.API_URL || 'http://localhost:3000'
  });
});

app.get('/admin', (req, res) => {
  res.render('admin', {
    title: 'Admin Dashboard',
    apiUrl: process.env.API_URL || 'http://localhost:3000'
  });
});

app.get('/cashier', (req, res) => {
  res.render('cashier', {
    title: 'Cashier Dashboard',
    apiUrl: process.env.API_URL || 'http://localhost:3000'
  });
});

app.get('/kitchen', (req, res) => {
  res.render('kitchen', {
    title: 'Kitchen Dashboard',
    apiUrl: process.env.API_URL || 'http://localhost:3000'
  });
});

app.get('/super-admin', (req, res) => {
  res.render('super-admin', {
    title: 'Super Admin Dashboard',
    apiUrl: process.env.API_URL || 'http://localhost:3000'
  });
});

// QR redirect route (customer scans QR code)
app.get('/r/:slug/table/:qrToken', (req, res) => {
  res.render('customer', {
    title: 'Welcome',
    apiUrl: process.env.API_URL || 'http://localhost:3000',
    qrToken: req.params.qrToken,
    restaurantSlug: req.params.slug
  });
});

// Short URL handler (e.g., http://localhost:3000/mcdonalds-cairo-downtown-T1-...)
app.get('/:qrToken', (req, res, next) => {
  const token = req.params.qrToken;
  console.log(`🔍 Short URL request: ${token}`);
  if (token) {
    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:8080').replace(/\/$/, '');
    if (token.startsWith('table-')) {
      return res.redirect(`${frontendUrl}/${token}`);
    }
    if (token.startsWith('kitchen-')) {
      return res.redirect(`${frontendUrl}/kitchen?token=${token}`);
    }
    if (token.startsWith('cashier-')) {
      return res.redirect(`${frontendUrl}/cashier?token=${token}`);
    }
    if (token.startsWith('admin-')) {
      return res.redirect(`${frontendUrl}/admin?token=${token}`);
    }
  }

  const tokenRegex = /^([a-z0-9-]+)-T\d+-[a-z0-9]+$/i;
  const match = token.match(tokenRegex);
  console.log(`🎯 Regex match: ${!!match}`);
  
  if (match) {
    const slug = match[1]; // Extract slug from the first capture group
    return res.render('customer', {
      title: 'Welcome',
      apiUrl: process.env.API_URL || 'http://localhost:3000',
      qrToken: token,
      restaurantSlug: slug
    });
  }
  
  // If no match, move to next route (e.g., 404)
  next();
});

// ============================================
// API ROUTES
// ============================================

// Mount all routes under /api
app.use('/api', routes);

// ============================================
// 404 HANDLER (catch-all - must be after all other routes)
// ============================================

app.use((req, res, next) => {
  res.status(404).json({
    status: 'error',
    message: `Route ${req.originalUrl} not found`
  });
});

// ============================================
// ERROR HANDLING MIDDLEWARE (must be last)
// ============================================

app.use(errorHandler);

export default app;