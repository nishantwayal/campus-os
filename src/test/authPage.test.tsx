import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const { context } = vi.hoisted(() => ({
  context: {
    isDemoMode: false,
    isAuthReady: true,
    isPasswordRecovery: false,
    currentUser: null,
    state: {
      users: [],
      colleges: [{ slug: 'nmiet', shortName: 'NMIET', name: 'NMIET' }],
      branches: [{ id: 'br_fe', collegeId: 'col_nmiet', code: 'FE', name: 'First Year Engineering' }],
      semesters: [{ id: 'sem_1', collegeId: 'col_nmiet', number: 1, label: 'Semester 1' }],
      divisions: [{ id: 'div_fe_a', collegeId: 'col_nmiet', branchId: 'br_fe', semesterId: 'sem_1', name: 'A' }],
    },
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
    context.isDemoMode = false;
  });

  it('allows a pre-authorized Super Admin to sign in without selecting a college', async () => {
    context.loginWithEmail.mockResolvedValue({ ok: true });

    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByRole('textbox', { name: /Email Address/i }), {
      target: { value: 'admin@campus.example' },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: 'safe-password-123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign In to Campus OS/i }));

    await waitFor(() => {
      expect(context.loginWithEmail).toHaveBeenCalledWith(
        'admin@campus.example',
        'safe-password-123',
        '',
      );
    });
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
    expect(screen.queryByLabelText(/Full Name/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Academic Year/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue as Student/i }));
    expect(screen.getByLabelText(/Academic Year/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Semester/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Batch/i)).toBeInTheDocument();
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
      academicYear: 1,
      batch: '2',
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

  it('shows faculty-specific fields without student academic fields', async () => {
    context.registerAccount.mockResolvedValue({ ok: true, requiresEmailConfirmation: true });

    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
    fireEvent.change(screen.getByLabelText(/Choose your campus role/i), {
      target: { value: 'faculty' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continue as Faculty/i }));

    expect(screen.getByLabelText(/Department/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Faculty \/ Staff ID/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Appointment proof reference/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Academic Year/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Student Roll Number/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Semester$/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Batch$/i)).not.toBeInTheDocument();
  });

  it('switches between business and principal-specific signup fields', () => {
    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
    fireEvent.change(screen.getByLabelText(/Choose your campus role/i), {
      target: { value: 'canteen_owner' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continue as Canteen Owner/i }));

    expect(screen.getByLabelText(/Business \/ canteen name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Business license \/ registration/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Administrative title/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Change role/i }));
    fireEvent.change(screen.getByLabelText(/Choose your campus role/i), {
      target: { value: 'principal' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continue as Principal/i }));

    expect(screen.getByLabelText(/Administrative title/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Administrative office \/ institution/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Business \/ canteen name/i)).not.toBeInTheDocument();
  });
});
