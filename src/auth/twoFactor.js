/**
 * Two-Factor Authentication Module
 * Implements TOTP (Time-based One-Time Password)
 */

const speakeasy = require('speakeasy');
const QRCode = require('qrcode');

class TwoFactorAuth {
  constructor(config) {
    this.issuer = config.issuer || 'TokenCross';
    this.digits = config.digits || 6;
    this.period = config.period || 30;
  }

  /**
   * Generate secret key for user
   * @param {string} userId - User identifier
   * @param {string} email - User email
   * @returns {Object} - { secret, base32, otpauth_url }
   */
  generateSecret(userId, email) {
    const secret = speakeasy.generateSecret({
      name: `${this.issuer}:${email}`,
      issuer: this.issuer,
      length: 32
    });

    return {
      secret: secret.base32,
      base32: secret.base32,
      otpauth_url: secret.otpauth_url,
      userId
    };
  }

  /**
   * Generate QR code for 2FA setup
   * @param {string} otpauth_url - OTP Auth URL
   * @returns {Promise<string>} - QR code as data URL
   */
  async generateQRCode(otpauth_url) {
    try {
      const qrCodeUrl = await QRCode.toDataURL(otpauth_url);
      return qrCodeUrl;
    } catch (error) {
      throw new Error(`Failed to generate QR code: ${error.message}`);
    }
  }

  /**
   * Verify TOTP token
   * @param {string} token - 6-digit TOTP code
   * @param {string} secret - User's secret key (base32)
   * @param {number} window - Window of counter values to test (default: 1)
   * @returns {Object} - { valid: boolean, error?: string }
   */
  verifyToken(token, secret, window = 1) {
    if (!token || !secret) {
      return {
        valid: false,
        error: 'Token and secret are required'
      };
    }

    try {
      const verified = speakeasy.totp.verify({
        secret,
        encoding: 'base32',
        token,
        window,
        digits: this.digits,
        period: this.period
      });

      return {
        valid: verified,
        error: verified ? null : 'Invalid TOTP token'
      };
    } catch (error) {
      return {
        valid: false,
        error: `Verification failed: ${error.message}`
      };
    }
  }

  /**
   * Generate backup codes
   * @param {number} count - Number of backup codes to generate
   * @returns {Array<string>} - Array of backup codes
   */
  generateBackupCodes(count = 10) {
    const codes = [];
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    
    for (let i = 0; i < count; i++) {
      let code = '';
      for (let j = 0; j < 8; j++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      // Format as XXXX-XXXX
      code = code.slice(0, 4) + '-' + code.slice(4);
      codes.push(code);
    }
    
    return codes;
  }

  /**
   * Verify backup code
   * @param {string} code - Backup code
   * @param {Array<string>} validCodes - List of valid backup codes
   * @returns {Object} - { valid: boolean, error?: string }
   */
  verifyBackupCode(code, validCodes) {
    if (!code || !validCodes || !Array.isArray(validCodes)) {
      return {
        valid: false,
        error: 'Invalid input'
      };
    }

    const normalizedCode = code.toUpperCase().trim();
    const isValid = validCodes.includes(normalizedCode);

    return {
      valid: isValid,
      error: isValid ? null : 'Invalid backup code'
    };
  }

  /**
   * Get current TOTP token (for testing)
   * @param {string} secret - Secret key
   * @returns {string} - Current TOTP token
   */
  getCurrentToken(secret) {
    return speakeasy.totp({
      secret,
      encoding: 'base32',
      digits: this.digits,
      period: this.period
    });
  }
}

module.exports = {
  TwoFactorAuth
};
