/**
 * Exchange Manager
 * Manages multiple exchange connections and provides unified interface
 */

const { BinanceExchange } = require('./BinanceExchange');

class ExchangeManager {
  constructor(config) {
    this.exchanges = new Map();
    this.config = config || {};
    this.initialized = false;
  }

  /**
   * Initialize exchange connections
   */
  async initialize() {
    if (this.initialized) {
      return;
    }

    // Initialize Binance
    if (this.config.binance) {
      const binance = new BinanceExchange(this.config.binance);
      this.exchanges.set('binance', binance);
    }

    // Add more exchanges here as they are implemented
    // if (this.config.okx) { ... }
    // if (this.config.huobi) { ... }

    this.initialized = true;
    console.log(`Exchange Manager initialized with ${this.exchanges.size} exchange(s)`);
  }

  /**
   * Get exchange by name
   */
  getExchange(name) {
    return this.exchanges.get(name);
  }

  /**
   * Get best price across exchanges
   * @param {string} symbol - Trading pair
   * @param {string} side - 'buy' or 'sell'
   * @returns {Promise<Object>} - Best price and exchange
   */
  async getBestPrice(symbol, side) {
    const prices = [];

    for (const [name, exchange] of this.exchanges) {
      try {
        const ticker = await exchange.getTicker(symbol);
        if (ticker.success) {
          prices.push({
            exchange: name,
            price: side === 'buy' ? ticker.data.ask : ticker.data.bid,
            data: ticker.data
          });
        }
      } catch (error) {
        console.error(`Error getting price from ${name}:`, error.message);
      }
    }

    if (prices.length === 0) {
      return {
        success: false,
        error: 'No prices available'
      };
    }

    // Sort by price (lowest for buy, highest for sell)
    prices.sort((a, b) => {
      return side === 'buy' ? a.price - b.price : b.price - a.price;
    });

    return {
      success: true,
      data: {
        bestExchange: prices[0].exchange,
        bestPrice: prices[0].price,
        allPrices: prices
      }
    };
  }

  /**
   * Place order on best exchange
   */
  async placeBestOrder(symbol, side, type, amount, price) {
    const bestPrice = await this.getBestPrice(symbol, side);
    
    if (!bestPrice.success) {
      return bestPrice;
    }

    const exchange = this.getExchange(bestPrice.data.bestExchange);
    if (!exchange) {
      return {
        success: false,
        error: 'Exchange not found'
      };
    }

    return exchange.placeOrder(symbol, side, type, amount, price);
  }

  /**
   * Get aggregated order book
   */
  async getAggregatedOrderBook(symbol, depth = 20) {
    const orderBooks = [];

    for (const [name, exchange] of this.exchanges) {
      try {
        const book = await exchange.getOrderBook(symbol, depth);
        if (book.success) {
          orderBooks.push({
            exchange: name,
            bids: book.data.bids,
            asks: book.data.asks
          });
        }
      } catch (error) {
        console.error(`Error getting order book from ${name}:`, error.message);
      }
    }

    // Aggregate order books
    const aggregatedBids = this.aggregateOrderLevels(orderBooks.flatMap(ob => 
      ob.bids.map(b => ({ ...b, exchange: ob.exchange }))
    ));

    const aggregatedAsks = this.aggregateOrderLevels(orderBooks.flatMap(ob => 
      ob.asks.map(a => ({ ...a, exchange: ob.exchange }))
    ));

    return {
      success: true,
      data: {
        symbol,
        bids: aggregatedBids.slice(0, depth),
        asks: aggregatedAsks.slice(0, depth),
        exchanges: orderBooks.map(ob => ob.exchange)
      }
    };
  }

  /**
   * Aggregate order levels by price
   */
  aggregateOrderLevels(levels) {
    const priceMap = new Map();

    for (const level of levels) {
      const existing = priceMap.get(level.price) || { price: level.price, quantity: 0, exchanges: [] };
      existing.quantity += level.quantity;
      if (!existing.exchanges.includes(level.exchange)) {
        existing.exchanges.push(level.exchange);
      }
      priceMap.set(level.price, existing);
    }

    return Array.from(priceMap.values())
      .sort((a, b) => b.price - a.price);
  }

  /**
   * Get balance across all exchanges
   */
  async getAllBalances() {
    const balances = {};

    for (const [name, exchange] of this.exchanges) {
      try {
        const result = await exchange.getBalance();
        if (result.success) {
          balances[name] = result.data.balances;
        }
      } catch (error) {
        console.error(`Error getting balance from ${name}:`, error.message);
        balances[name] = { error: error.message };
      }
    }

    return {
      success: true,
      data: balances
    };
  }

  /**
   * Health check for all exchanges
   */
  async healthCheck() {
    const results = {};

    for (const [name, exchange] of this.exchanges) {
      try {
        const start = Date.now();
        await exchange.getTicker('BTCUSDT');
        const latency = Date.now() - start;
        
        results[name] = {
          status: 'healthy',
          latency
        };
      } catch (error) {
        results[name] = {
          status: 'unhealthy',
          error: error.message
        };
      }
    }

    return results;
  }

  /**
   * Close all connections
   */
  async shutdown() {
    this.exchanges.clear();
    this.initialized = false;
    console.log('Exchange Manager shutdown complete');
  }
}

module.exports = {
  ExchangeManager
};
