import { beforeEach, describe, expect, it, vi } from 'vitest';
import { redirect } from 'next/navigation';
import * as authActions from '@/app/auth/actions';
import { hasValidAccessGateSession } from '@/lib/access-gate/require-session';
import { serverActionClient } from '@/lib/supabase/server';

const { signInAction, signOutAction } = authActions;

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  serverActionClient: vi.fn(),
}));

vi.mock('@/lib/access-gate/require-session', () => ({
  hasValidAccessGateSession: vi.fn(),
}));

type AuthClientMocks = {
  signInWithPassword: ReturnType<typeof vi.fn>;
  signOut: ReturnType<typeof vi.fn>;
};

const setupServerActionClientMock = (): AuthClientMocks => {
  const signInWithPassword = vi.fn().mockResolvedValue({
    error: null,
  });

  const signOut = vi.fn().mockResolvedValue({
    error: null,
  });

  vi.mocked(serverActionClient).mockResolvedValue({
    auth: {
      signInWithPassword,
      signOut,
    },
  } as never);

  return {
    signInWithPassword,
    signOut,
  };
};

const buildLoginFormData = (email: string, password: string): FormData => {
  const formData = new FormData();

  formData.set('email', email);
  formData.set('password', password);

  return formData;
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(hasValidAccessGateSession).mockResolvedValue(true);
});

describe('app/auth/actions', () => {
  it('does not expose public registration or credential-management actions', () => {
    expect(authActions).not.toHaveProperty('signUpAction');
    expect(authActions).not.toHaveProperty('requestPasswordResetAction');
    expect(authActions).not.toHaveProperty('updatePasswordAction');
  });

  describe('signInAction', () => {
    it('rejects invalid login input before creating a Supabase client', async () => {
      const result = await signInAction(
        {},
        buildLoginFormData('not-an-email', 'password'),
      );

      expect(result).toEqual({
        error: 'Please enter a valid email address',
      });

      expect(serverActionClient).not.toHaveBeenCalled();
      expect(redirect).not.toHaveBeenCalled();
    });

    it('signs in with validated credentials and redirects to the protected area', async () => {
      const { signInWithPassword } = setupServerActionClientMock();

      await signInAction(
        {},
        buildLoginFormData('  student@example.com  ', 'TestPassword1!'),
      );

      expect(signInWithPassword).toHaveBeenCalledWith({
        email: 'student@example.com',
        password: 'TestPassword1!',
      });

      expect(redirect).toHaveBeenCalledWith('/protected');
    });

    it('passes legacy-format passwords through to Supabase authentication', async () => {
      const { signInWithPassword } = setupServerActionClientMock();

      signInWithPassword.mockResolvedValue({
        error: {
          message: 'Invalid login credentials',
        },
      });

      const result = await signInAction(
        {},
        buildLoginFormData('student@example.com', 'legacy'),
      );

      expect(signInWithPassword).toHaveBeenCalledWith({
        email: 'student@example.com',
        password: 'legacy',
      });

      expect(result).toEqual({
        error: 'Invalid login credentials',
      });

      expect(redirect).not.toHaveBeenCalled();
    });
  });

  describe('signOutAction', () => {
    it('signs out and redirects to the login page', async () => {
      const { signOut } = setupServerActionClientMock();

      await signOutAction();

      expect(signOut).toHaveBeenCalledOnce();
      expect(redirect).toHaveBeenCalledWith('/auth/login');
    });

    it('does not redirect when sign out fails', async () => {
      const { signOut } = setupServerActionClientMock();

      const signOutError = new Error('Failed to sign out');

      signOut.mockResolvedValue({
        error: signOutError,
      });

      await expect(signOutAction()).rejects.toThrow('Failed to sign out');

      expect(redirect).not.toHaveBeenCalled();
    });
  });

  it('redirects sign in to the access gate when the session is invalid', async () => {
    vi.mocked(hasValidAccessGateSession).mockResolvedValue(false);
    vi.mocked(redirect).mockImplementationOnce(() => {
      throw new Error('REDIRECT');
    });

    await expect(
      signInAction(
        {},
        buildLoginFormData('student@example.com', 'TestPassword1!'),
      ),
    ).rejects.toThrow('REDIRECT');

    expect(redirect).toHaveBeenCalledWith('/');
    expect(serverActionClient).not.toHaveBeenCalled();
  });
});
