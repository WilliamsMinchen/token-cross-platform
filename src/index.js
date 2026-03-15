/**
 * Token Cross-Border Trading Platform
 * Main Application Entry Point
 */

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { Pool } = require('pg');
const winston = require('winston');
const config = require('./config');
const { setupRoutes } = require('./api/routes');
const { ExchangeManager } = require('./exchange/ExchangeManager');
const { RateLimiter, rateLimitMiddleware } = require('./security/rateLimiter');

// Initialize logger
const logger = winston.createLogger({
  level: config.logging.level,
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: config.logging.file })
  ]
});

class Application {
  constructor() {
    this.app = express();
    this.db = null;
    this.exchangeManager = null;
    this.rateLimiter = null;
  }

  /**
   * Initialize database connection
   */
  async initializeDatabase() {
    this.db = new Pool({
      host: config.database.host,
      port: config.database.port,
      database: config.database.name,
      user: config.database.user,
      password: config.database.password,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000
    });

    // Test connection
    try {
      await this.db.query('SELECT NOW()');
      logger.info('Database connection established');
    } catch (error) {
      logger.error('Database connection failed:', error.message);
      // Continue anyway for development (will fail on first DB operation)
    }

    // Create tables
    try {
      const { UserModel } = require('./models/User');
      const userModel = new UserModel(this.db);
      await userModel.createTable();
      logger.info('Database tables created');
    } catch (error) {
      logger.error('Failed to create tables:', error.message);
    }
  }

  /**
   * Initialize Redis for rate limiting and caching
   */
  async initializeRedis() {
    try {
      this.rateLimiter = new RateLimiter({
        points: config.rateLimit.points,
        duration: config.rateLimit.duration,
        prefix: 'token_cross'
      });

      const redisUrl = `redis://${config.redis.host}:${config.redis.port}`;
      await this.rateLimiter.connect(redisUrl);
      logger.info('Redis connection established');
    } catch (error) {
      logger.error('Redis connection failed:', error.message);
      // Continue without Redis (rate limiting will fail open)
    }
  }

  /**
   * Initialize exchange connections
   */
  async initializeExchanges() {
    this.exchangeManager = new ExchangeManager(config.exchanges);
    await this.exchangeManager.initialize();
    logger.info('Exchange manager initialized');
  }

  /**
   * Setup middleware
   */
  setupMiddleware() {
    // Security headers
    this.app.use(helmet());

    // CORS
    this.app.use(cors({
      origin: process.env.CORS_ORIGIN || '*',
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key', 'X-API-Signature', 'X-API-Timestamp']
    }));

    // Body parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true }));

    // Request logging
    this.app.use((req, res, next) => {
      const start = Date.now();
      res.on('finish', () => {
        const duration = Date.now() - start;
        logger.info(`${req.method} ${req.path} ${res.statusCode} ${duration}ms`);
      });
      next();
    });

    // Rate limiting
    if (this.rateLimiter) {
      this.app.use(rateLimitMiddleware(this.rateLimiter));
    }
  }

  /**
   * Setup routes
   */
  setupRoutes() {
    setupRoutes(this.app, config, this.db, this.exchangeManager);

    // Root endpoint
    this.app.get('/', (req, res) => {
      res.json({
        name: 'Token Cross-Border Trading Platform',
        version: '1.0.0',
        status: 'running',
        timestamp: new Date().toISOString()
      });
    });
  }

  /**
   * Setup error handling
   */
  setupErrorHandling() {
    // 404 handler
    this.app.use((req, res) => {
      res.status(404).json({
        error: 'Not Found',
        message: `Route ${req.path} not found`
      });
    });

    // Global error handler
    this.app.use((err, req, res, next) => {
      logger.error('Unhandled error:', err);
      
      res.status(err.status || 500).json({
        error: err.name || 'Internal Server Error',
        message: config.nodeEnv === 'development' ? err.message : 'An error occurred',
        ...(config.nodeEnv === 'development' && { stack: err.stack })
      });
    });
  }

  /**
   * Start the application
   */
  async start() {
    try {
      logger.info('Starting Token Cross-Border Trading Platform...');

      // Initialize components
      await this.initializeDatabase();
      await this.initializeRedis();
      await this.initializeExchanges();

      // Setup Express
      this.setupMiddleware();
      this.setupRoutes();
      this.setupErrorHandling();

      // Start server
      this.app.listen(config.port, () => {
        logger.info(`Server running on port ${config.port} in ${config.nodeEnv} mode`);
        logger.info(`API Version: ${config.apiVersion}`);
      });

      // Graceful shutdown
      process.on('SIGTERM', () => this.shutdown());
      process.on('SIGINT', () => this.shutdown());

    } catch (error) {
      logger.error('Failed to start application:', error);
      process.exit(1);
    }
  }

  /**
   * Graceful shutdown
   */
  async shutdown() {
    logger.info('Shutting down application...');

    try {
      // Close database connections
      if (this.db) {
        await this.db.end();
        logger.info('Database connections closed');
      }

      // Close Redis connection
      if (this.rateLimiter) {
        await this.rateLimiter.disconnect();
        logger.info('Redis connection closed');
      }

      // Shutdown exchange manager
      if (this.exchangeManager) {
        await this.exchangeManager.shutdown();
        logger.info('Exchange manager shutdown complete');
      }

      logger.info('Application shutdown complete');
      process.exit(0);
    } catch (error) {
      logger.error('Error during shutdown:', error);
      process.exit(1);
    }
  }
}

// Start application
const app = new Application();
app.start();

module.exports = app;
