/**
 * Unit Tests for Password Module
 */

const { PasswordService } = require('../../src/auth/password');

describe('PasswordService', () => {
  let passwordService;

  beforeAll(() => {
    passwordService = new PasswordService(12);
  });

  describe('hash', () => {
    it('should hash password successfully', async () => {
      const password = 'TestPassword123!';
      const hash = await passwordService.hash(password);
      
      expect(hash).toBeDefined();
      expect(hash.length).toBeGreaterThan(0);
      expect(hash).not.toBe(password);
    });

    it('should generate different hashes for same password', async () => {
      const password = 'TestPassword123!';
      const hash1 = await passwordService.hash(password);
      const hash2 = await passwordService.hash(password);
      
      expect(hash1).not.toBe(hash2);
    });

    it('should throw error for short password', async () => {
      await expect(passwordService.hash('short')).rejects.toThrow('at least 8 characters');
    });

    it('should throw error for empty password', async () => {
      await expect(passwordService.hash('')).rejects.toThrow('at least 8 characters');
    });
  });

  describe('verify', () => {
    it('should verify correct password', async () => {
      const password = 'TestPassword123!';
      const hash = await passwordService.hash(password);
      
      const isValid = await passwordService.verify(password, hash);
      expect(isValid).toBe(true);
    });

    it('should reject incorrect password', async () => {
      const password = 'TestPassword123!';
      const hash = await passwordService.hash(password);
      
      const isValid = await passwordService.verify('WrongPassword', hash);
      expect(isValid).toBe(false);
    });

    it('should return false for empty inputs', async () => {
      const result1 = await passwordService.verify('', 'somehash');
      const result2 = await passwordService.verify('password', '');
      
      expect(result1).toBe(false);
      expect(result2).toBe(false);
    });
  });

  describe('validateStrength', () => {
    it('should accept strong password', () => {
      const result = passwordService.validateStrength('StrongPass123!');
      
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject password without uppercase', () => {
      const result = passwordService.validateStrength('lowercase123!');
      
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one uppercase letter');
    });

    it('should reject password without lowercase', () => {
      const result = passwordService.validateStrength('UPPERCASE123!');
      
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one lowercase letter');
    });

    it('should reject password without number', () => {
      const result = passwordService.validateStrength('NoNumbersHere!');
      
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one number');
    });

    it('should reject password without special character', () => {
      const result = passwordService.validateStrength('NoSpecial123');
      
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one special character');
    });

    it('should reject short password', () => {
      const result = passwordService.validateStrength('Short1!');
      
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must be at least 8 characters');
    });

    it('should reject very long password', () => {
      const longPassword = 'A'.repeat(130) + '1!';
      const result = passwordService.validateStrength(longPassword);
      
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must not exceed 128 characters');
    });
  });

  describe('needsRehash', () => {
    it('should not need rehash for current salt rounds', async () => {
      const password = 'TestPassword123!';
      const hash = await passwordService.hash(password);
      
      const needsRehash = await passwordService.needsRehash(hash);
      expect(needsRehash).toBe(false);
    });

    it('should need rehash for lower salt rounds', async () => {
      // Create a hash with lower salt rounds
      const oldService = new PasswordService(8);
      const hash = await oldService.hash('TestPassword123!');
      
      const needsRehash = await passwordService.needsRehash(hash);
      expect(needsRehash).toBe(true);
    });
  });
});
