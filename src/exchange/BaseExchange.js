/**
 * Base Exchange Class
 * Abstract base class for exchange integrations
 */

const axios = require('axios');
const crypto = require('crypto');

class BaseExchange {
  constructor(config) {
    this.name = config.name;
    this.baseUrl = config.baseUrl;
    this.apiKey = config.apiKey;
    this.apiSecret = config.apiSecret;
    this.testnet = config.testnet || false;
    this.rateLimitDelay = config.rateLimitDelay || 100; // ms between requests
    this.lastRequestTime = 0;
    
    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json'
      }
    });

    // Add request interceptor for rate limiting
    this.client.interceptors.request.use(async (config) => {
      await this.rateLimit();
      return config;
    });
  }

  /**
   * Rate limiting - wait if necessary
   */
  async rateLimit() {
    const now = Date.now();
    const elapsed = now - this.lastRequestTime;
    
    if (elapsed < this.rateLimitDelay) {
      await this.sleep(this.rateLimitDelay - elapsed);
    }
    
    this.lastRequestTime = Date.now();
  }

  /**
   * Sleep helper
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get ticker price
   * @param {string} symbol - Trading pair (e.g., 'BTCUSDT')
   * @returns {Promise<Object>} - { bid, ask, last, volume }
   */
  async getTicker(symbol) {
    throw new Error('getTicker must be implemented by subclass');
  }

  /**
   * Get order book
   * @param {string} symbol - Trading pair
   * @param {number} limit - Number of levels
   * @returns {Promise<Object>} - { bids, asks }
   */
  async getOrderBook(symbol, limit = 20) {
    throw new Error('getOrderBook must be implemented by subclass');
  }

  /**
   * Place order
   * @param {string} symbol - Trading pair
   * @param {string} side - 'buy' or 'sell'
   * @param {string} type - 'market' or 'limit'
   * @param {number} amount - Order amount
   * @param {number} [price] - Limit price (for limit orders)
   * @returns {Promise<Object>} - Order result
   */
  async placeOrder(symbol, side, type, amount, price) {
    throw new Error('placeOrder must be implemented by subclass');
  }

  /**
   * Cancel order
   * @param {string} symbol - Trading pair
   * @param {string} orderId - Order ID
   * @returns {Promise<Object>} - Cancellation result
   */
  async cancelOrder(symbol, orderId) {
    throw new Error('cancelOrder must be implemented by subclass');
  }

  /**
   * Get order status
   * @param {string} symbol - Trading pair
   * @param {string} orderId - Order ID
   * @returns {Promise<Object>} - Order status
   */
  async getOrderStatus(symbol, orderId) {
    throw new Error('getOrderStatus must be implemented by subclass');
  }

  /**
   * Get account balance
   * @returns {Promise<Object>} - Balance information
   */
  async getBalance() {
    throw new Error('getBalance must be implemented by subclass');
  }

  /**
   * Get available trading pairs
   * @returns {Promise<Array>} - List of trading pairs
   */
  async getSymbols() {
    throw new Error('getSymbols must be implemented by subclass');
  }

  /**
   * Generate signature for request
   * @param {Object} params - Request parameters
   * @returns {string} - Signature
   */
  generateSignature(params, secret) {
    const queryString = Object.keys(params)
      .sort()
      .map(key => `${key}=${params[key]}`)
      .join('&');
    
    return crypto
      .createHmac('sha256', secret)
      .update(queryString)
      .digest('hex');
  }

  /**
   * Handle API errors
   */
  handleError(error) {
    if (error.response) {
      return {
        success: false,
        error: {
          code: error.response.status,
          message: error.response.data?.message || error.response.statusText
        }
      };
    }
    
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: error.message
      }
    };
  }
}

module.exports = {
  BaseExchange
};
