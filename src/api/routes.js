/**
 * API Routes Configuration
 */

const express = require('express');
const { AuthController } = require('../auth/authController');
const { jwtMiddleware } = require('../auth/jwt');

function setupRoutes(app, config, db, exchangeManager) {
  const router = express.Router();
  const authController = new AuthController(config, db);

  // Health check
  router.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: '1.0.0'
    });
  });

  // Public routes
  const publicRouter = express.Router();
  
  // Authentication routes
  publicRouter.post('/auth/register', (req, res) => authController.register(req, res));
  publicRouter.post('/auth/login', (req, res) => authController.login(req, res));
  publicRouter.post('/auth/refresh', (req, res) => authController.refreshToken(req, res));
  
  // Market data routes (public)
  publicRouter.get('/market/ticker/:symbol', async (req, res) => {
    try {
      const { symbol } = req.params;
      const result = await exchangeManager.getBestPrice(symbol.toUpperCase(), 'buy');
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  publicRouter.get('/market/orderbook/:symbol', async (req, res) => {
    try {
      const { symbol } = req.params;
      const result = await exchangeManager.getAggregatedOrderBook(symbol.toUpperCase());
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Protected routes (require authentication)
  const protectedRouter = express.Router();
  protectedRouter.use(jwtMiddleware(authController.jwtService));

  // 2FA routes
  protectedRouter.post('/auth/2fa/enable', (req, res) => authController.enable2FA(req, res));
  protectedRouter.post('/auth/2fa/verify', (req, res) => authController.verify2FA(req, res));

  // User routes
  protectedRouter.get('/user/profile', async (req, res) => {
    try {
      const user = await db.query('SELECT id, email, kyc_level, two_factor_enabled FROM users WHERE id = $1', [req.user.userId]);
      if (user.rows.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }
      res.json({ user: user.rows[0] });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Trading routes
  protectedRouter.post('/trade/order', async (req, res) => {
    try {
      const { symbol, side, type, amount, price } = req.body;
      
      if (!symbol || !side || !type || !amount) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'Missing required fields: symbol, side, type, amount'
        });
      }

      const result = await exchangeManager.placeBestOrder(symbol, side, type, parseFloat(amount), price ? parseFloat(price) : undefined);
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  protectedRouter.get('/trade/balance', async (req, res) => {
    try {
      const result = await exchangeManager.getAllBalances();
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Mount routers
  app.use('/api/v1', publicRouter);
  app.use('/api/v1', protectedRouter);

  // 404 handler
  app.use('/api/*', (req, res) => {
    res.status(404).json({
      error: 'Not Found',
      message: `Route ${req.path} not found`
    });
  });
}

module.exports = {
  setupRoutes
};
