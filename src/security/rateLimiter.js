/**
 * Rate Limiter Module
 * Implements sliding window rate limiting algorithm
 */

const Redis = require('redis');

class RateLimiter {
  constructor(options = {}) {
    this.redis = options.redisClient;
    this.points = options.points || 100; // Max requests per window
    this.duration = options.duration || 60; // Window duration in seconds
    this.prefix = options.prefix || 'ratelimit';
  }

  /**
   * Connect to Redis
   */
  async connect(redisUrl = 'redis://localhost:6379') {
    if (!this.redis) {
      this.redis = Redis.createClient({ url: redisUrl });
      await this.redis.connect();
    }
  }

  /**
   * Check rate limit using sliding window algorithm
   * @param {string} identifier - User ID, IP, or API key
   * @returns {Object} - { allowed: boolean, remaining: number, resetTime: number }
   */
  async checkLimit(identifier) {
    const key = `${this.prefix}:${identifier}`;
    const now = Date.now();
    const windowStart = now - (this.duration * 1000);

    try {
      // Use Redis pipeline for atomic operations
      const pipeline = this.redis.multi();
      
      // Remove old entries outside the window
      pipeline.zRemRangeByScore(key, 0, windowStart);
      
      // Count current requests in window
      pipeline.zCard(key);
      
      // Execute pipeline
      const results = await pipeline.exec();
      const currentCount = results[1][1];

      if (currentCount >= this.points) {
        // Rate limit exceeded
        const oldestEntry = await this.redis.zRange(key, 0, 0, 'WITHSCORES');
        const resetTime = oldestEntry.length > 0 
          ? Math.ceil((parseInt(oldestEntry[1]) + (this.duration * 1000) - now) / 1000)
          : this.duration;

        return {
          allowed: false,
          remaining: 0,
          resetTime,
          limit: this.points
        };
      }

      // Add current request
      await this.redis.zAdd(key, { score: now, value: `${now}-${Math.random()}` });
      await this.redis.expire(key, this.duration);

      return {
        allowed: true,
        remaining: this.points - currentCount - 1,
        resetTime: this.duration,
        limit: this.points
      };
    } catch (error) {
      // Fail open in case of Redis errors (log error in production)
      console.error('Rate limiter error:', error);
      return {
        allowed: true,
        remaining: this.points,
        resetTime: this.duration,
        limit: this.points
      };
    }
  }

  /**
   * Reset rate limit for an identifier
   */
  async reset(identifier) {
    const key = `${this.prefix}:${identifier}`;
    await this.redis.del(key);
  }

  /**
   * Get current usage for an identifier
   */
  async getUsage(identifier) {
    const key = `${this.prefix}:${identifier}`;
    const now = Date.now();
    const windowStart = now - (this.duration * 1000);

    await this.redis.zRemRangeByScore(key, 0, windowStart);
    const count = await this.redis.zCard(key);

    return {
      current: count,
      limit: this.points,
      remaining: Math.max(0, this.points - count),
      resetTime: this.duration
    };
  }

  /**
   * Close Redis connection
   */
  async disconnect() {
    if (this.redis) {
      await this.redis.quit();
    }
  }
}

/**
 * Express middleware for rate limiting
 */
function rateLimitMiddleware(limiter, keyGenerator = (req) => req.ip) {
  return async (req, res, next) => {
    const identifier = keyGenerator(req);
    const result = await limiter.checkLimit(identifier);

    // Set rate limit headers
    res.set('X-RateLimit-Limit', result.limit.toString());
    res.set('X-RateLimit-Remaining', result.remaining.toString());
    res.set('X-RateLimit-Reset', result.resetTime.toString());

    if (!result.allowed) {
      return res.status(429).json({
        error: 'Too many requests',
        message: `Rate limit exceeded. Try again in ${result.resetTime} seconds`,
        retryAfter: result.resetTime
      });
    }

    next();
  };
}

module.exports = {
  RateLimiter,
  rateLimitMiddleware
};
