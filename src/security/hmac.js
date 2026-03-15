/**
 * HMAC Request Signing Module
 * Implements HMAC-SHA256 for API request authentication
 */

const crypto = require('crypto');

/**
 * Generate HMAC signature for request
 * @param {Object} params - Request parameters
 * @param {string} params.method - HTTP method (GET, POST, etc.)
 * @param {string} params.path - Request path
 * @param {string} params.body - Request body (JSON string)
 * @param {number} params.timestamp - Unix timestamp in milliseconds
 * @param {string} secret - HMAC secret key
 * @returns {string} - Base64 encoded signature
 */
function signRequest({ method, path, body = '', timestamp }, secret) {
  if (!method || !path || !timestamp || !secret) {
    throw new Error('Missing required parameters for signing');
  }

  // Normalize body (empty string if null/undefined)
  const normalizedBody = body || '';
  
  // Create signature string
  const signatureString = `${method.toUpperCase()}\n${path}\n${normalizedBody}\n${timestamp}`;
  
  // Generate HMAC-SHA256 signature
  const signature = crypto
    .createHmac('sha256', secret)
    .update(signatureString)
    .digest('base64');
  
  return signature;
}

/**
 * Verify HMAC signature
 * @param {Object} params - Request parameters
 * @param {string} signature - Signature to verify
 * @param {string} secret - HMAC secret key
 * @param {number} timestampWindow - Allowed timestamp window in ms (default: 5 minutes)
 * @returns {Object} - { valid: boolean, error?: string }
 */
function verifySignature(params, signature, secret, timestampWindow = 300000) {
  try {
    const { timestamp } = params;
    
    // Check timestamp validity (prevent replay attacks)
    const now = Date.now();
    const timeDiff = Math.abs(now - timestamp);
    
    if (timeDiff > timestampWindow) {
      return {
        valid: false,
        error: 'Request timestamp expired'
      };
    }
    
    // Generate expected signature
    const expectedSignature = signRequest(params, secret);
    
    // Constant-time comparison to prevent timing attacks
    const actualSigBuffer = Buffer.from(signature, 'base64');
    const expectedSigBuffer = Buffer.from(expectedSignature, 'base64');
    
    if (actualSigBuffer.length !== expectedSigBuffer.length) {
      return { valid: false, error: 'Invalid signature' };
    }
    
    let result = 0;
    for (let i = 0; i < actualSigBuffer.length; i++) {
      result |= actualSigBuffer[i] ^ expectedSigBuffer[i];
    }
    
    return {
      valid: result === 0,
      error: result === 0 ? null : 'Invalid signature'
    };
  } catch (error) {
    return {
      valid: false,
      error: `Signature verification failed: ${error.message}`
    };
  }
}

/**
 * Generate authorization header
 * @param {string} apiKey - API key
 * @param {Object} requestParams - Request parameters
 * @param {string} secret - HMAC secret
 * @returns {Object} - Authorization headers
 */
function generateAuthHeaders(apiKey, requestParams, secret) {
  const signature = signRequest(requestParams, secret);
  
  return {
    'X-API-Key': apiKey,
    'X-API-Signature': signature,
    'X-API-Timestamp': requestParams.timestamp.toString()
  };
}

module.exports = {
  signRequest,
  verifySignature,
  generateAuthHeaders
};
