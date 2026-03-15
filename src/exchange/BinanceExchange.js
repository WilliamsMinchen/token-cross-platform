/**
 * Binance Exchange Integration
 * Implements Binance API v3
 */

const BaseExchange = require('./BaseExchange').BaseExchange;
const crypto = require('crypto');

class BinanceExchange extends BaseExchange {
  constructor(config) {
    super({
      name: 'Binance',
      baseUrl: config.testnet 
        ? 'https://testnet.binance.vision' 
        : 'https://api.binance.com',
      ...config
    });
  }

  /**
   * Get ticker price
   */
  async getTicker(symbol) {
    try {
      const response = await this.client.get('/api/v3/ticker/24hr', {
        params: { symbol: symbol.toUpperCase() }
      });

      const data = response.data;
      return {
        success: true,
        data: {
          symbol: data.symbol,
          bid: parseFloat(data.bidPrice),
          ask: parseFloat(data.askPrice),
          last: parseFloat(data.lastPrice),
          volume: parseFloat(data.volume),
          high24h: parseFloat(data.highPrice),
          low24h: parseFloat(data.lowPrice),
          change24h: parseFloat(data.priceChangePercent)
        }
      };
    } catch (error) {
      return this.handleError(error);
    }
  }

  /**
   * Get order book
   */
  async getOrderBook(symbol, limit = 20) {
    try {
      const response = await this.client.get('/api/v3/depth', {
        params: {
          symbol: symbol.toUpperCase(),
          limit
        }
      });

      const data = response.data;
      return {
        success: true,
        data: {
          symbol: data.symbol,
          bids: data.bids.map(([price, quantity]) => ({
            price: parseFloat(price),
            quantity: parseFloat(quantity)
          })),
          asks: data.asks.map(([price, quantity]) => ({
            price: parseFloat(price),
            quantity: parseFloat(quantity)
          }))
        }
      };
    } catch (error) {
      return this.handleError(error);
    }
  }

  /**
   * Place order
   */
  async placeOrder(symbol, side, type, amount, price) {
    try {
      const params = {
        symbol: symbol.toUpperCase(),
        side: side.toUpperCase(),
        type: type.toUpperCase(),
        quantity: amount.toFixed(8),
        timestamp: Date.now()
      };

      if (type === 'limit' && price) {
        params.price = price.toFixed(8);
        params.timeInForce = 'GTC';
      }

      // Generate signature
      const queryString = Object.keys(params)
        .map(key => `${key}=${params[key]}`)
        .join('&');
      
      const signature = crypto
        .createHmac('sha256', this.apiSecret)
        .update(queryString)
        .digest('hex');

      const response = await this.client.post('/api/v3/order', null, {
        params: {
          ...params,
          signature
        },
        headers: {
          'X-MBX-APIKEY': this.apiKey
        }
      });

      const data = response.data;
      return {
        success: true,
        data: {
          orderId: data.orderId.toString(),
          symbol: data.symbol,
          side: data.side.toLowerCase(),
          type: data.type.toLowerCase(),
          amount: parseFloat(data.origQty),
          price: parseFloat(data.price),
          status: data.status,
          createdAt: data.transactTime
        }
      };
    } catch (error) {
      return this.handleError(error);
    }
  }

  /**
   * Cancel order
   */
  async cancelOrder(symbol, orderId) {
    try {
      const params = {
        symbol: symbol.toUpperCase(),
        orderId,
        timestamp: Date.now()
      };

      const queryString = Object.keys(params)
        .map(key => `${key}=${params[key]}`)
        .join('&');
      
      const signature = crypto
        .createHmac('sha256', this.apiSecret)
        .update(queryString)
        .digest('hex');

      const response = await this.client.delete('/api/v3/order', {
        params: {
          ...params,
          signature
        },
        headers: {
          'X-MBX-APIKEY': this.apiKey
        }
      });

      return {
        success: true,
        data: {
          orderId: response.data.orderId.toString(),
          symbol: response.data.symbol,
          status: 'CANCELED'
        }
      };
    } catch (error) {
      return this.handleError(error);
    }
  }

  /**
   * Get order status
   */
  async getOrderStatus(symbol, orderId) {
    try {
      const params = {
        symbol: symbol.toUpperCase(),
        orderId,
        timestamp: Date.now()
      };

      const queryString = Object.keys(params)
        .map(key => `${key}=${params[key]}`)
        .join('&');
      
      const signature = crypto
        .createHmac('sha256', this.apiSecret)
        .update(queryString)
        .digest('hex');

      const response = await this.client.get('/api/v3/order', {
        params: {
          ...params,
          signature
        },
        headers: {
          'X-MBX-APIKEY': this.apiKey
        }
      });

      const data = response.data;
      return {
        success: true,
        data: {
          orderId: data.orderId.toString(),
          symbol: data.symbol,
          side: data.side.toLowerCase(),
          type: data.type.toLowerCase(),
          amount: parseFloat(data.origQty),
          filledAmount: parseFloat(data.executedQty),
          price: parseFloat(data.price),
          status: data.status,
          createdAt: data.transactTime
        }
      };
    } catch (error) {
      return this.handleError(error);
    }
  }

  /**
   * Get account balance
   */
  async getBalance() {
    try {
      const params = {
        timestamp: Date.now()
      };

      const queryString = Object.keys(params)
        .map(key => `${key}=${params[key]}`)
        .join('&');
      
      const signature = crypto
        .createHmac('sha256', this.apiSecret)
        .update(queryString)
        .digest('hex');

      const response = await this.client.get('/api/v3/account', {
        params: {
          ...params,
          signature
        },
        headers: {
          'X-MBX-APIKEY': this.apiKey
        }
      });

      const balances = response.data.balances
        .filter(b => parseFloat(b.free) > 0 || parseFloat(b.locked) > 0)
        .map(b => ({
          asset: b.asset,
          free: parseFloat(b.free),
          locked: parseFloat(b.locked),
          total: parseFloat(b.free) + parseFloat(b.locked)
        }));

      return {
        success: true,
        data: {
          balances,
          makerCommission: response.data.makerCommission,
          takerCommission: response.data.takerCommission
        }
      };
    } catch (error) {
      return this.handleError(error);
    }
  }

  /**
   * Get available trading pairs
   */
  async getSymbols() {
    try {
      const response = await this.client.get('/api/v3/exchangeInfo');
      
      const symbols = response.data.symbols
        .filter(s => s.status === 'TRADING')
        .map(s => ({
          symbol: s.symbol,
          baseAsset: s.baseAsset,
          quoteAsset: s.quoteAsset,
          minQty: parseFloat(s.filters.find(f => f.filterType === 'LOT_SIZE')?.minQty || 0),
          maxQty: parseFloat(s.filters.find(f => f.filterType === 'LOT_SIZE')?.maxQty || 0),
          stepSize: parseFloat(s.filters.find(f => f.filterType === 'LOT_SIZE')?.stepSize || 0),
          minPrice: parseFloat(s.filters.find(f => f.filterType === 'PRICE_FILTER')?.minPrice || 0),
          maxPrice: parseFloat(s.filters.find(f => f.filterType === 'PRICE_FILTER')?.maxPrice || 0),
          tickSize: parseFloat(s.filters.find(f => f.filterType === 'PRICE_FILTER')?.tickSize || 0)
        }));

      return {
        success: true,
        data: symbols
      };
    } catch (error) {
      return this.handleError(error);
    }
  }
}

module.exports = {
  BinanceExchange
};
