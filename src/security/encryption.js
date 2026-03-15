/**
 * Encryption Module - API Key and Sensitive Data Encryption
 * Implements AES-256-GCM encryption for secure storage
 */

const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;

/**
 * Encrypt sensitive data using AES-256-GCM
 * @param {string} text - Plain text to encrypt
 * @param {string} key - Encryption key (32 bytes)
 * @returns {string} - Encrypted data (IV + authTag + ciphertext, base64)
 */
function encrypt(text, key) {
  if (!text || typeof text !== 'string') {
    throw new Error('Invalid input: text must be a non-empty string');
  }
  
  if (!key || key.length !== 32) {
    throw new Error('Invalid key: must be 32 bytes');
  }

  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, Buffer.from(key), iv);
  
  let encrypted = cipher.update(text, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  
  const authTag = cipher.getAuthTag();
  
  // Combine IV + authTag + encrypted data
  const combined = Buffer.concat([iv, authTag, Buffer.from(encrypted, 'base64')]);
  return combined.toString('base64');
}

/**
 * Decrypt encrypted data
 * @param {string} encryptedData - Encrypted data (base64)
 * @param {string} key - Encryption key (32 bytes)
 * @returns {string} - Decrypted plain text
 */
function decrypt(encryptedData, key) {
  if (!encryptedData || typeof encryptedData !== 'string') {
    throw new Error('Invalid input: encryptedData must be a non-empty string');
  }
  
  if (!key || key.length !== 32) {
    throw new Error('Invalid key: must be 32 bytes');
  }

  const combined = Buffer.from(encryptedData, 'base64');
  
  // Extract IV, authTag, and encrypted data
  const iv = combined.slice(0, IV_LENGTH);
  const authTag = combined.slice(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const encrypted = combined.slice(IV_LENGTH + AUTH_TAG_LENGTH);
  
  const decipher = crypto.createDecipheriv(ALGORITHM, Buffer.from(key), iv);
  decipher.setAuthTag(authTag);
  
  let decrypted = decipher.update(encrypted, null, 'utf8');
  decrypted += decipher.final('utf8');
  
  return decrypted;
}

/**
 * Generate a secure random key for encryption
 * @returns {string} - 32-byte random key (base64)
 */
function generateKey() {
  return crypto.randomBytes(32).toString('base64');
}

/**
 * Hash data using SHA-256
 * @param {string} data - Data to hash
 * @returns {string} - Hashed data (hex)
 */
function hash(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

module.exports = {
  encrypt,
  decrypt,
  generateKey,
  hash
};
