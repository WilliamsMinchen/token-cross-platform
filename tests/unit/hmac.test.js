/**
 * Unit Tests for HMAC Module
 */

const { signRequest, verifySignature, generateAuthHeaders } = require('../../src/security/hmac');
const crypto = require('crypto');

describe('HMAC Module', () => {
  const testSecret = 'test-secret-key-for-hmac-signing';

  describe('signRequest', () => {
    it('should generate signature successfully', () => {
      const params = {
        method: 'POST',
        path: '/api/v1/trade/order',
        body: JSON.stringify({ symbol: 'BTCUSDT', amount: 0.1 }),
        timestamp: Date.now()
      };

      const signature = signRequest(params, testSecret);
      
      expect(signature).toBeDefined();
      expect(typeof signature).toBe('string');
      expect(signature.length).toBeGreaterThan(0);
    });

    it('should generate same signature for same input', () => {
      const timestamp = 1234567890;
      const params = {
        method: 'GET',
        path: '/api/v1/market/ticker',
        body: '',
        timestamp
      };

      const sig1 = signRequest(params, testSecret);
      const sig2 = signRequest(params, testSecret);

      expect(sig1).toBe(sig2);
    });

    it('should generate different signature for different timestamp', () => {
      const params1 = {
        method: 'GET',
        path: '/api/v1/market/ticker',
        body: '',
        timestamp: 1234567890
      };

      const params2 = {
        method: 'GET',
        path: '/api/v1/market/ticker',
        body: '',
        timestamp: 1234567891
      };

      const sig1 = signRequest(params1, testSecret);
      const sig2 = signRequest(params2, testSecret);

      expect(sig1).not.toBe(sig2);
    });

    it('should throw error for missing parameters', () => {
      expect(() => signRequest({}, testSecret)).toThrow('Missing required parameters');
      expect(() => signRequest({ method: 'GET' }, testSecret)).toThrow('Missing required parameters');
    });
  });

  describe('verifySignature', () => {
    it('should verify valid signature', () => {
      const timestamp = Date.now();
      const params = {
        method: 'POST',
        path: '/api/v1/trade/order',
        body: JSON.stringify({ symbol: 'BTCUSDT' }),
        timestamp
      };

      const signature = signRequest(params, testSecret);
      const result = verifySignature(params, signature, testSecret);

      expect(result.valid).toBe(true);
      expect(result.error).toBeNull();
    });

    it('should reject invalid signature', () => {
      const params = {
        method: 'POST',
        path: '/api/v1/trade/order',
        body: '',
        timestamp: Date.now()
      };

      const result = verifySignature(params, 'invalid-signature', testSecret);

      expect(result.valid).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should reject expired timestamp', () => {
      const oldTimestamp = Date.now() - (10 * 60 * 1000); // 10 minutes ago
      const params = {
        method: 'GET',
        path: '/api/v1/market/ticker',
        body: '',
        timestamp: oldTimestamp
      };

      const signature = signRequest(params, testSecret);
      const result = verifySignature(params, signature, testSecret, 300000); // 5 min window

      expect(result.valid).toBe(false);
      expect(result.error).toContain('expired');
    });

    it('should accept timestamp within window', () => {
      const timestamp = Date.now() - (2 * 60 * 1000); // 2 minutes ago
      const params = {
        method: 'GET',
        path: '/api/v1/market/ticker',
        body: '',
        timestamp
      };

      const signature = signRequest(params, testSecret);
      const result = verifySignature(params, signature, testSecret, 300000); // 5 min window

      expect(result.valid).toBe(true);
    });

    it('should reject wrong secret', () => {
      const params = {
        method: 'GET',
        path: '/api/v1/market/ticker',
        body: '',
        timestamp: Date.now()
      };

      const signature = signRequest(params, testSecret);
      const result = verifySignature(params, signature, 'wrong-secret');

      expect(result.valid).toBe(false);
    });
  });

  describe('generateAuthHeaders', () => {
    it('should generate complete auth headers', () => {
      const params = {
        method: 'POST',
        path: '/api/v1/trade/order',
        body: '',
        timestamp: Date.now()
      };

      const apiKey = 'test-api-key';
      const headers = generateAuthHeaders(apiKey, params, testSecret);

      expect(headers).toHaveProperty('X-API-Key', apiKey);
      expect(headers).toHaveProperty('X-API-Signature');
      expect(headers).toHaveProperty('X-API-Timestamp');
      expect(headers['X-API-Timestamp']).toBe(params.timestamp.toString());
    });
  });
});
