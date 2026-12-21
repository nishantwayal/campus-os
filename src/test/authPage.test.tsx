import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const { context } = vi.hoisted(() => ({
  context: {
    isDemoMode: false,
    isAuthReady: true,
    isPasswordRecovery: false,
    currentUser: null,
    state: { users: [], colleges: [], branches: [], semesters: [], divisions: [] },
    loginWithEmail: vi.fn(),
    loginWithGoogle: vi.fn(),
    resendEmailConfirmation: vi.fn(),
    sendPasswordReset: vi.fn(),
    updatePassword: vi.fn(),
    registerAccount: vi.fn(),
    switchDemoPersona: vi.fn(),
    pushToast: vi.fn(),
  },
}));

vi.mock('@/app/CampusContext', () => ({
  useCampus: () => context,
}));

import { AuthPage } from '@/pages/AuthPage';

describe('AuthPage email registration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('keeps the user on sign-in and offers confirmation resend when email signup needs confirmation', async () => {
    context.registerAccount.mockResolvedValue({ ok: true, requiresEmailConfirmation: true });
    context.resendEmailConfirmation.mockResolvedValue({ ok: true });

    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
    fireEvent.change(screen.getByRole('textbox', { name: /Full Name/i }), {
      target: { value: 'Nishant Wayal' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: /Student Roll Number/i }), {
      target: { value: 'NMIET-FE-2026-041' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: /Email Address/i }), {
      target: { value: 'nishaantwayal@gmail.com' },
    });
    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: { value: 'safe-password-123' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: 'Create Account' })[1]!);

    expect(context.registerAccount).toHaveBeenCalledWith(expect.objectContaining({
      fullName: 'Nishant Wayal',
      email: 'nishaantwayal@gmail.com',
      password: 'safe-password-123',
      requestedRole: 'student',
      enrollmentNo: 'NMIET-FE-2026-041',
      batch: '1',
    }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Confirm your email to finish creating your account.',
    );
    expect(screen.getByText('nishaantwayal@gmail.com')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Resend confirmation email/i }));
    await waitFor(() => {
      expect(context.resendEmailConfirmation).toHaveBeenCalledWith('nishaantwayal@gmail.com');
    });
  });
});
