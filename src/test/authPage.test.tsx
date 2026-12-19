import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthPage } from '@/pages/AuthPage';

const authMocks = vi.hoisted(() => ({
  loginWithEmail: vi.fn(),
  loginWithGoogle: vi.fn(),
  sendPhoneLoginCode: vi.fn(),
  verifyPhoneLoginCode: vi.fn(),
  registerAccount: vi.fn(),
  switchDemoPersona: vi.fn(),
  pushToast: vi.fn(),
}));

vi.mock('@/app/CampusContext', () => ({
  useCampus: () => ({
    isDemoMode: false,
    isAuthReady: false,
    currentUser: null,
    state: { users: [] },
    ...authMocks,
  }),
}));

const renderAuthPage = () =>
  render(
    <MemoryRouter>
      <AuthPage />
    </MemoryRouter>,
  );

describe('login form defaults', () => {
  it('starts with empty email and password fields', () => {
    renderAuthPage();

    expect(screen.getByLabelText('Email Address')).toHaveValue('');
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });
});

describe('mobile sign-in error handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMocks.sendPhoneLoginCode.mockResolvedValue({ ok: true });
    authMocks.loginWithGoogle.mockResolvedValue({ ok: true });
  });

  it('locks the number while the code is pending and unlocks it when changing numbers', async () => {
    renderAuthPage();
    fireEvent.click(screen.getByRole('button', { name: 'Mobile number' }));
    const phoneInput = screen.getByLabelText('Mobile Number') as HTMLInputElement;
    fireEvent.change(phoneInput, { target: { value: '+14155550123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send SMS Code' }));

    await waitFor(() => expect(phoneInput.readOnly).toBe(true));
    expect(screen.getByLabelText('SMS Verification Code')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Use a different number or request a new code' }));
    expect(phoneInput.readOnly).toBe(false);
    expect(screen.queryByLabelText('SMS Verification Code')).not.toBeInTheDocument();
  });

  it('shows a retry message when sending a phone code throws', async () => {
    authMocks.sendPhoneLoginCode.mockRejectedValueOnce(new Error('network failure'));
    renderAuthPage();
    fireEvent.click(screen.getByRole('button', { name: 'Mobile number' }));
    fireEvent.change(screen.getByLabelText('Mobile Number'), { target: { value: '+14155550123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send SMS Code' }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        "We couldn't complete your request. Check your connection and try again.",
      ),
    );
  });

  it('shows a retry message when Google sign-in throws', async () => {
    authMocks.loginWithGoogle.mockRejectedValueOnce(new Error('network failure'));
    renderAuthPage();
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Google sign-in could not connect. Check your connection and try again.',
      ),
    );
  });
});
