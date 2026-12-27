import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

vi.mock('@/app/auth/actions', () => ({
  signInAction: vi.fn(async () => ({})),
}));

test('should follow the intended login keyboard focus order', async () => {
  const { LoginForm } = await import('@/components/ui/forms/login-form');

  const screen = await render(<LoginForm />);

  const emailInput = screen.getByLabelText('Email', {
    exact: true,
  });

  const passwordInput = screen.getByLabelText('Password', {
    exact: true,
  });

  const showPasswordButton = screen.getByRole('button', {
    name: 'Show password',
    exact: true,
  });

  const signInButton = screen.getByRole('button', {
    name: 'Sign in',
    exact: true,
  });

  await expect
    .element(screen.getByRole('link', { name: 'Sign up' }))
    .not.toBeInTheDocument();

  await expect
    .element(screen.getByRole('link', { name: 'Forgot password?' }))
    .not.toBeInTheDocument();

  await emailInput.click();

  await expect.element(emailInput).toHaveFocus();

  await userEvent.tab();

  await expect.element(passwordInput).toHaveFocus();

  await userEvent.tab();

  await expect.element(showPasswordButton).toHaveFocus();

  await userEvent.tab();

  await expect.element(signInButton).toHaveFocus();
});
