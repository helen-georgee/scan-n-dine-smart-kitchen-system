// server.js
import http from "http";
import dotenv from "dotenv";
import app from "./src/app.js";
import { initializeSocket } from "./src/socket/index.js";
import pool from "./src/config/database.js";
import { query } from './src/config/database.js';
dotenv.config();

const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Create HTTP server
const server = http.createServer(app);

// Initialize Socket.io
const io = initializeSocket(server);

// Make io available to routes via app.locals
app.set('io', io);

// ============================================
// DATABASE CONNECTION TEST
// ============================================

const testDatabaseConnection = async () => {
  try {
    const result = await pool.query('SELECT NOW()');
    console.log('✅ Database connection successful');
    console.log('📅 Database time:', result.rows[0].now);
    return true;
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    return false;
  }
};

async function cleanupOnRestart() {
  try {
    console.log('🧹 Cleaning up incomplete orders from previous session...');

    // Ensure clear_reason / cleared_by columns exist
    await query(`
      ALTER TABLE orders
      ADD COLUMN IF NOT EXISTS clear_reason VARCHAR(100),
      ADD COLUMN IF NOT EXISTS cleared_by VARCHAR(100)
    `);
    
    // 1. Any order that was paid gets finalized as completed so it stays in history
    await query(`
      UPDATE orders 
      SET status = 'completed', completed_at = COALESCE(completed_at, NOW()) 
      WHERE payment_status = 'completed' AND status != 'completed'
    `);

    // 2. Delete only unpaid / unfinalized active orders (preserve completed & cancelled audit history)
    const result = await query(`
      DELETE FROM orders 
      WHERE status NOT IN ('completed', 'cancelled')
      RETURNING order_id
    `);
    
    // 3. Reset all tables to available
    await query(`
      UPDATE tables 
      SET status = 'available'
    `);
    
    console.log(`✅ Cleaned up ${result.rows.length} incomplete orders (completed/cancelled history preserved)`);
    console.log('✅ All tables reset to available');
  } catch (error) {
    console.error('❌ Error during cleanup:', error.message);
  }
}

// ============================================
// START SERVER
// ============================================

const startServer = async () => {
  try {
    // Test database connection before starting server
    const dbConnected = await testDatabaseConnection();
    
    if (!dbConnected) {
      console.error('⚠️ Server starting without database connection');
    }

    // Start listening
    server.listen(PORT, () => {
      console.log('\n' + '='.repeat(50));
      console.log('🚀 Restaurant Ordering System - Server Started');
      console.log('='.repeat(50));
      console.log(`📡 Server running on port: ${PORT}`);
      console.log(`🌍 Environment: ${NODE_ENV}`);
      console.log(`🔗 Health check: http://localhost:${PORT}/health`);
      console.log(`🔗 API base: http://localhost:${PORT}/api`);
      console.log('='.repeat(50) + '\n');
    });

    await cleanupOnRestart(); // Cleans incomplete/unpaid orders on boot; keeps completed history intact

  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

// ============================================
// GRACEFUL SHUTDOWN
// ============================================

const gracefulShutdown = async (signal) => {
  console.log(`\n🛑 ${signal} received, shutting down gracefully...`);
  
  // Stop accepting new connections
  server.close(async () => {
    console.log('✅ HTTP server closed');
    
    try {
      // Close Socket.io connections
      io.close(() => {
        console.log('✅ Socket.io connections closed');
      });
      
      // Close database pool
      await pool.end();
      console.log('✅ Database pool closed');
      
      console.log('👋 Server shutdown complete');
      process.exit(0);
    } catch (error) {
      console.error('❌ Error during shutdown:', error);
      process.exit(1);
    }
  });

  // Force shutdown after 10 seconds if graceful shutdown fails
  setTimeout(() => {
    console.error('⚠️ Forcing shutdown after timeout');
    process.exit(1);
  }, 10000);
};

// Handle shutdown signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
  gracefulShutdown('uncaughtException');
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
  gracefulShutdown('unhandledRejection');
});

// Start the server
startServer();