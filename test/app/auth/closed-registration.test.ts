import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const removedAuthPaths = [
  'app/auth/sign-up/page.tsx',
  'app/auth/sign-up-success/page.tsx',
  'app/auth/confirm-email/page.tsx',
  'app/auth/confirm-email/auto-confirm-email.tsx',
  'app/auth/forgot-password/page.tsx',
  'app/auth/update-password/page.tsx',
  'app/auth/confirm/route.ts',
  'lib/auth/confirm/api.ts',
  'components/ui/forms/sign-up-form.tsx',
  'components/ui/forms/forgot-password-form.tsx',
  'components/ui/forms/update-password-form.tsx',
  'supabase/templates/confirmation.html',
] as const;

describe('login-only authentication', () => {
  it.each(removedAuthPaths)('does not expose %s', (relativePath) => {
    expect(existsSync(resolve(process.cwd(), relativePath))).toBe(false);
  });
});
