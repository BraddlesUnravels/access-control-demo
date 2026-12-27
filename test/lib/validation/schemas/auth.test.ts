import { describe, expect, it } from 'vitest';
import { LoginInputSchema } from '@/lib/validation/schemas/auth';
import { validateWithSchema } from '@/lib/validation/validate';

const EMAIL = 'student@example.com';

describe('auth validation schemas', () => {
  describe('LoginInputSchema', () => {
    it('should accept an existing password that does not meet the current creation policy', () => {
      const result = validateWithSchema(LoginInputSchema, {
        email: EMAIL,
        password: 'legacy',
      });

      expect(result).toEqual({
        success: true,
        data: {
          email: EMAIL,
          password: 'legacy',
        },
      });
    });

    it('should reject an empty password', () => {
      const result = validateWithSchema(LoginInputSchema, {
        email: EMAIL,
        password: '',
      });

      expect(result.success).toBe(false);

      if (result.success) return;

      expect(result.fieldErrors.password).toEqual(['Password is required']);
    });
  });

});
