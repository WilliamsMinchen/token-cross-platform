/**
 * Unit Tests for Encryption Module
 */

const { encrypt, decrypt, generateKey, hash } = require('../../src/security/encryption');

describe('Encryption Module', () => {
  describe('generateKey', () => {
    it('should generate a 32-byte key', () => {
      const key = generateKey();
      const decoded = Buffer.from(key, 'base64');
      expect(decoded.length).toBe(32);
    });

    it('should generate unique keys', () => {
      const key1 = generateKey();
      const key2 = generateKey();
      expect(key1).not.toBe(key2);
    });
  });

  describe('encrypt/decrypt', () => {
    let testKey;

    beforeAll(() => {
      testKey = generateKey();
    });

    it('should encrypt and decrypt successfully', () => {
      const originalText = 'Hello, World!';
      const encrypted = encrypt(originalText, testKey);
      const decrypted = decrypt(encrypted, testKey);
      
      expect(decrypted).toBe(originalText);
    });

    it('should produce different encrypted output for same input', () => {
      const text = 'Test message';
      const encrypted1 = encrypt(text, testKey);
      const encrypted2 = encrypt(text, testKey);
      
      expect(encrypted1).not.toBe(encrypted2);
      expect(decrypt(encrypted1, testKey)).toBe(text);
      expect(decrypt(encrypted2, testKey)).toBe(text);
    });

    it('should handle empty string', () => {
      const encrypted = encrypt('', testKey);
      const decrypted = decrypt(encrypted, testKey);
      expect(decrypted).toBe('');
    });

    it('should handle special characters', () => {
      const text = 'Special chars: !@#$%^&*()_+-=[]{}|;:\'",.<>?/\\';
      const encrypted = encrypt(text, testKey);
      const decrypted = decrypt(encrypted, testKey);
      expect(decrypted).toBe(text);
    });

    it('should throw error for invalid key length', () => {
      const shortKey = 'short';
      expect(() => encrypt('test', shortKey)).toThrow('Invalid key');
    });

    it('should throw error for empty text', () => {
      expect(() => encrypt('', testKey)).not.toThrow();
      expect(() => encrypt(null, testKey)).toThrow('Invalid input');
    });
  });

  describe('hash', () => {
    it('should generate consistent hash', () => {
      const data = 'test data';
      const hash1 = hash(data);
      const hash2 = hash(data);
      
      expect(hash1).toBe(hash2);
      expect(hash1.length).toBe(64); // SHA-256 produces 64 hex chars
    });

    it('should produce different hashes for different inputs', () => {
      const hash1 = hash('data1');
      const hash2 = hash('data2');
      
      expect(hash1).not.toBe(hash2);
    });

    it('should handle empty string', () => {
      const hashValue = hash('');
      expect(hashValue.length).toBe(64);
    });
  });
});
