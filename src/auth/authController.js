/**
 * Authentication Controller
 * Handles user registration, login, logout, and 2FA
 */

const { UserModel, KYC_LEVEL, ACCOUNT_STATUS } = require('../models/User');
const { PasswordService } = require('./password');
const { JWTService } = require('./jwt');
const { TwoFactorAuth } = require('./twoFactor');

class AuthController {
  constructor(config, db) {
    this.userModel = new UserModel(db);
    this.passwordService = new PasswordService(config.passwordSaltRounds || 12);
    this.jwtService = new JWTService({
      jwtSecret: config.jwtSecret,
      expiresIn: config.jwtExpiresIn || '24h',
      refreshExpiresIn: config.jwtRefreshExpiresIn || '7d'
    });
    this.twoFactorAuth = new TwoFactorAuth({
      issuer: config.totpIssuer || 'TokenCross',
      digits: config.totpDigits || 6,
      period: config.totpPeriod || 30
    });
    this.maxLoginAttempts = config.maxLoginAttempts || 5;
    this.lockoutDuration = config.lockoutDuration || 900000; // 15 minutes
  }

  /**
   * Register new user
   * POST /api/v1/auth/register
   */
  async register(req, res) {
    try {
      const { email, password, phone } = req.body;

      // Validate input
      if (!email || !password) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'Email and password are required'
        });
      }

      // Validate password strength
      const passwordValidation = this.passwordService.validateStrength(password);
      if (!passwordValidation.valid) {
        return res.status(400).json({
          error: 'Bad Request',
          message: passwordValidation.errors
        });
      }

      // Check if user exists
      const existingUser = await this.userModel.findByEmail(email);
      if (existingUser) {
        return res.status(409).json({
          error: 'Conflict',
          message: 'Email already registered'
        });
      }

      // Hash password
      const passwordHash = await this.passwordService.hash(password);

      // Create user
      const user = await this.userModel.create({
        email,
        passwordHash,
        phone
      });

      // Generate tokens
      const accessToken = this.jwtService.generateAccessToken({
        userId: user.id,
        email: user.email,
        kycLevel: user.kyc_level
      });

      const refreshToken = this.jwtService.generateRefreshToken({
        userId: user.id,
        email: user.email
      });

      res.status(201).json({
        message: 'User registered successfully',
        user: {
          id: user.id,
          email: user.email,
          kycLevel: user.kyc_level
        },
        tokens: {
          accessToken: accessToken.token,
          refreshToken: refreshToken.token
        }
      });
    } catch (error) {
      console.error('Registration error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to register user'
      });
    }
  }

  /**
   * Login user
   * POST /api/v1/auth/login
   */
  async login(req, res) {
    try {
      const { email, password, totpCode } = req.body;

      // Validate input
      if (!email || !password) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'Email and password are required'
        });
      }

      // Find user
      const user = await this.userModel.findByEmail(email);
      if (!user) {
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'Invalid credentials'
        });
      }

      // Check if account is locked
      const isLocked = await this.userModel.isLocked(user.id);
      if (isLocked) {
        return res.status(423).json({
          error: 'Locked',
          message: 'Account is temporarily locked. Try again later'
        });
      }

      // Verify password
      const isValidPassword = await this.passwordService.verify(password, user.password_hash);
      if (!isValidPassword) {
        // Increment login attempts
        await this.userModel.update(user.id, {
          login_attempts: user.login_attempts + 1
        });
        
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'Invalid credentials'
        });
      }

      // Check if 2FA is enabled
      if (user.two_factor_enabled) {
        if (!totpCode) {
          return res.status(401).json({
            error: 'Unauthorized',
            message: '2FA code required',
            requires2FA: true
          });
        }

        const totpVerification = this.twoFactorAuth.verifyToken(totpCode, user.two_factor_secret);
        if (!totpVerification.valid) {
          return res.status(401).json({
            error: 'Unauthorized',
            message: 'Invalid 2FA code'
          });
        }
      }

      // Reset login attempts
      await this.userModel.update(user.id, {
        login_attempts: 0,
        last_login: new Date()
      });

      // Generate tokens
      const accessToken = this.jwtService.generateAccessToken({
        userId: user.id,
        email: user.email,
        kycLevel: user.kyc_level
      });

      const refreshToken = this.jwtService.generateRefreshToken({
        userId: user.id,
        email: user.email
      });

      res.json({
        message: 'Login successful',
        user: {
          id: user.id,
          email: user.email,
          kycLevel: user.kyc_level,
          twoFactorEnabled: user.two_factor_enabled
        },
        tokens: {
          accessToken: accessToken.token,
          refreshToken: refreshToken.token
        }
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to login'
      });
    }
  }

  /**
   * Enable 2FA
   * POST /api/v1/auth/2fa/enable
   */
  async enable2FA(req, res) {
    try {
      const userId = req.user.userId;
      const user = await this.userModel.findById(userId);

      if (!user) {
        return res.status(404).json({
          error: 'Not Found',
          message: 'User not found'
        });
      }

      // Generate secret
      const secret = this.twoFactorAuth.generateSecret(userId, user.email);
      
      // Generate QR code
      const qrCodeUrl = await this.twoFactorAuth.generateQRCode(secret.otpauth_url);

      // Generate backup codes
      const backupCodes = this.twoFactorAuth.generateBackupCodes(10);

      // Store secret (but don't enable yet - wait for verification)
      await this.userModel.update(userId, {
        two_factor_secret: secret.secret,
        backup_codes: backupCodes
      });

      res.json({
        message: '2FA setup initiated',
        secret: secret.base32,
        qrCode: qrCodeUrl,
        backupCodes,
        instructions: 'Scan the QR code with your authenticator app and verify with a code'
      });
    } catch (error) {
      console.error('2FA enable error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to setup 2FA'
      });
    }
  }

  /**
   * Verify and activate 2FA
   * POST /api/v1/auth/2fa/verify
   */
  async verify2FA(req, res) {
    try {
      const userId = req.user.userId;
      const { totpCode } = req.body;
      const user = await this.userModel.findById(userId);

      if (!user || !user.two_factor_secret) {
        return res.status(400).json({
          error: 'Bad Request',
          message: '2FA not initiated'
        });
      }

      const verification = this.twoFactorAuth.verifyToken(totpCode, user.two_factor_secret);
      if (!verification.valid) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid TOTP code'
        });
      }

      // Activate 2FA
      await this.userModel.update(userId, {
        two_factor_enabled: true
      });

      res.json({
        message: '2FA enabled successfully',
        twoFactorEnabled: true
      });
    } catch (error) {
      console.error('2FA verify error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to verify 2FA'
      });
    }
  }

  /**
   * Refresh access token
   * POST /api/v1/auth/refresh
   */
  async refreshToken(req, res) {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'Refresh token required'
        });
      }

      const result = this.jwtService.refreshAccessToken(refreshToken);
      
      if (!result.valid) {
        return res.status(401).json({
          error: 'Unauthorized',
          message: result.error
        });
      }

      res.json({
        accessToken: result.accessToken.token,
        expiresIn: result.accessToken.expiresIn
      });
    } catch (error) {
      console.error('Token refresh error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to refresh token'
      });
    }
  }
}

module.exports = {
  AuthController
};
