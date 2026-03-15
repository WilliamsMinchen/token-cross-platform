/**
 * Application Configuration
 */

require('dotenv').config();

const config = {
  // Server
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 3000,
  apiVersion: process.env.API_VERSION || 'v1',

  // Database
  database: {
    host: process.env.DATABASE_HOST || 'localhost',
    port: parseInt(process.env.DATABASE_PORT, 10) || 5432,
    name: process.env.DATABASE_NAME || 'token_cross',
    user: process.env.DATABASE_USER || 'postgres',
    password: process.env.DATABASE_PASSWORD || ''
  },

  // Redis
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT, 10) || 6379,
    password: process.env.REDIS_PASSWORD || ''
  },

  // Kafka
  kafka: {
    brokers: process.env.KAFKA_BROKERS?.split(',') || ['localhost:9092'],
    topics: {
      orders: process.env.KAFKA_TOPIC_ORDERS || 'orders',
      trades: process.env.KAFKA_TOPIC_TRADES || 'trades'
    }
  },

  // JWT
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',

  // API Security
  apiKeyEncryptionKey: process.env.API_KEY_ENCRYPTION_KEY || '',
  hmacSecret: process.env.HMAC_SECRET || '',
  requestTimestampWindow: parseInt(process.env.REQUEST_TIMESTAMP_WINDOW, 10) || 300000,

  // Rate Limiting
  rateLimit: {
    points: parseInt(process.env.RATE_LIMIT_POINTS, 10) || 100,
    duration: parseInt(process.env.RATE_LIMIT_DURATION, 10) || 60
  },

  // 2FA
  totpIssuer: process.env.TOTP_ISSUER || 'TokenCross',
  totpDigits: parseInt(process.env.TOTP_DIGITS, 10) || 6,
  totpPeriod: parseInt(process.env.TOTP_PERIOD, 10) || 30,

  // Exchange API Keys
  exchanges: {
    binance: {
      apiKey: process.env.BINANCE_API_KEY || '',
      apiSecret: process.env.BINANCE_API_SECRET || '',
      testnet: process.env.BINANCE_TESTNET === 'true'
    }
  },

  // Security
  passwordSaltRounds: parseInt(process.env.PASSWORD_SALT_ROUNDS, 10) || 12,
  sessionTimeout: parseInt(process.env.SESSION_TIMEOUT, 10) || 3600000,
  maxLoginAttempts: parseInt(process.env.MAX_LOGIN_ATTEMPTS, 10) || 5,
  lockoutDuration: parseInt(process.env.LOCKOUT_DURATION, 10) || 900000,

  // Wallet
  wallet: {
    hotWalletThreshold: parseFloat(process.env.HOT_WALLET_THRESHOLD) || 0.05,
    coldWalletAddress: process.env.COLD_WALLET_ADDRESS || '',
    multisigRequired: process.env.MULTISIG_REQUIRED === 'true',
    multisigConfirmations: parseInt(process.env.MULTISIG_CONFIRMATIONS, 10) || 3
  },

  // Compliance
  compliance: {
    kycLevel1Limit: parseFloat(process.env.KYC_LEVEL_1_LIMIT) || 1000,
    kycLevel2Limit: parseFloat(process.env.KYC_LEVEL_2_LIMIT) || 50000,
    kycLevel3Limit: parseFloat(process.env.KYC_LEVEL_3_LIMIT) || 999999999,
    amlLargeTransactionThreshold: parseFloat(process.env.AML_LARGE_TRANSACTION_THRESHOLD) || 10000
  },

  // Logging
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    file: process.env.LOG_FILE || 'logs/app.log'
  },

  // Monitoring
  monitoring: {
    healthCheckInterval: parseInt(process.env.HEALTH_CHECK_INTERVAL, 10) || 30000,
    metricsEnabled: process.env.METRICS_ENABLED === 'true'
  }
};

// Validate required configuration in production
if (config.nodeEnv === 'production') {
  const required = ['JWT_SECRET', 'DATABASE_PASSWORD', 'API_KEY_ENCRYPTION_KEY'];
  const missing = required.filter(key => !process.env[key]);
  
  if (missing.length > 0) {
    console.error(`Missing required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }
}

module.exports = config;
