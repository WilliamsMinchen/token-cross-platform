/**
 * JWT Authentication Module
 * Handles token generation, verification, and refresh
 */

const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');

class JWTService {
  constructor(config) {
    this.secret = config.jwtSecret;
    this.expiresIn = config.expiresIn || '24h';
    this.refreshExpiresIn = config.refreshExpiresIn || '7d';
    this.issuer = config.issuer || 'TokenCross';
  }

  /**
   * Generate access token
   * @param {Object} payload - User data to include in token
   * @returns {Object} - { token, expiresIn, tokenId }
   */
  generateAccessToken(payload) {
    const tokenId = uuidv4();
    
    const tokenPayload = {
      ...payload,
      jti: tokenId,
      type: 'access'
    };

    const token = jwt.sign(tokenPayload, this.secret, {
      expiresIn: this.expiresIn,
      issuer: this.issuer
    });

    return {
      token,
      expiresIn: this.expiresIn,
      tokenId
    };
  }

  /**
   * Generate refresh token
   * @param {Object} payload - User data
   * @returns {Object} - { token, expiresIn, tokenId }
   */
  generateRefreshToken(payload) {
    const tokenId = uuidv4();
    
    const tokenPayload = {
      ...payload,
      jti: tokenId,
      type: 'refresh'
    };

    const token = jwt.sign(tokenPayload, this.secret, {
      expiresIn: this.refreshExpiresIn,
      issuer: this.issuer
    });

    return {
      token,
      expiresIn: this.refreshExpiresIn,
      tokenId
    };
  }

  /**
   * Verify token
   * @param {string} token - JWT token
   * @returns {Object} - { valid: boolean, payload?: Object, error?: string }
   */
  verifyToken(token) {
    try {
      const payload = jwt.verify(token, this.secret, {
        issuer: this.issuer
      });
      
      return {
        valid: true,
        payload
      };
    } catch (error) {
      return {
        valid: false,
        error: error.message
      };
    }
  }

  /**
   * Decode token without verification
   * @param {string} token - JWT token
   * @returns {Object|null} - Decoded payload or null
   */
  decodeToken(token) {
    return jwt.decode(token);
  }

  /**
   * Refresh access token using refresh token
   * @param {string} refreshToken - Refresh token
   * @returns {Object} - { valid: boolean, accessToken?: Object, error?: string }
   */
  refreshAccessToken(refreshToken) {
    const verification = this.verifyToken(refreshToken);
    
    if (!verification.valid) {
      return {
        valid: false,
        error: verification.error
      };
    }

    const { payload } = verification;
    
    // Check if it's a refresh token
    if (payload.type !== 'refresh') {
      return {
        valid: false,
        error: 'Invalid token type'
      };
    }

    // Generate new access token
    const { userId, email, kycLevel } = payload;
    const accessToken = this.generateAccessToken({
      userId,
      email,
      kycLevel
    });

    return {
      valid: true,
      accessToken
    };
  }
}

/**
 * Express middleware for JWT authentication
 */
function jwtMiddleware(jwtService, options = {}) {
  const { excludePaths = [] } = options;

  return (req, res, next) => {
    // Skip authentication for excluded paths
    if (excludePaths.some(path => req.path.startsWith(path))) {
      return next();
    }

    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Missing or invalid authorization header'
      });
    }

    const token = authHeader.split(' ')[1];
    const verification = jwtService.verifyToken(token);

    if (!verification.valid) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: verification.error
      });
    }

    // Attach user info to request
    req.user = verification.payload;
    next();
  };
}

module.exports = {
  JWTService,
  jwtMiddleware
};
