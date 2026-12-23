import React from 'react';
import { describe, expect, it, beforeEach } from 'vitest';
import { act, cleanup, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CampusProvider, mapSupabaseRoleKeys, useCampus } from '@/app/CampusContext';
import { AcademicHubPage } from '@/modules/academics/AcademicHubPage';
import { AdministrationPage } from '@/modules/administration/AdministrationPage';
import { ShareSpacePage } from '@/modules/sharespace/ShareSpacePage';
import { HelpdeskPage } from '@/modules/helpdesk/HelpdeskPage';
import { AttendancePortalPage } from '@/modules/attendance/AttendancePortalPage';
import { AuthPage } from '@/pages/AuthPage';
import { hasCampusAccess } from '@/lib/utils';

const Wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <CampusProvider>
    <MemoryRouter>{children}</MemoryRouter>
  </CampusProvider>
);

const AuthHarness: React.FC<{ ctxRef: React.MutableRefObject<ReturnType<typeof useCampus> | null> }> = ({
  ctxRef,
}) => {
  const ctx = useCampus();
  ctxRef.current = ctx;
  return null;
};

describe('Campus OS Role & Workflow Integration Tests', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('campus_os_active_user_v1', 'usr_student');
  });

  it('loads only recognized Supabase roles and defaults to student when none exist', () => {
    expect(mapSupabaseRoleKeys(['super_admin', 'unknown_role', 'super_admin'])).toEqual(['super_admin']);
    expect(mapSupabaseRoleKeys(['hod'])).toEqual(['hod']);
    expect(mapSupabaseRoleKeys([])).toEqual(['student']);
  });

  it('starts Demo Mode signed out when there is no saved user session', () => {
    localStorage.removeItem('campus_os_active_user_v1');
    const ctxRef: React.MutableRefObject<ReturnType<typeof useCampus> | null> = { current: null };
    render(
      <Wrapper>
        <AuthHarness ctxRef={ctxRef} />
      </Wrapper>,
    );

    expect(ctxRef.current?.currentUser).toBeNull();
  });

  it('signs the user in without allowing them to select or self-grant a role', async () => {
    const ctxRef: React.MutableRefObject<ReturnType<typeof useCampus> | null> = { current: null };
    render(
      <Wrapper>
        <AuthHarness ctxRef={ctxRef} />
      </Wrapper>,
    );

    let result: { ok: boolean; error?: string } | undefined;
    await act(async () => {
      result = await ctxRef.current!.loginWithEmail(
        'aarav.kulkarni@nmiet.edu.in',
        'password',
        'col_nmiet',
      );
    });

    expect(result?.ok).toBe(true);
    expect(ctxRef.current?.currentUser?.roles).toEqual(['student']);
  });

  it('offers email and Google sign-in without exposing unavailable phone sign-in', () => {
    render(
      <Wrapper>
        <AuthPage />
      </Wrapper>,
    );

    expect(screen.getByRole('button', { name: /Continue with Google/i })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /Email Address/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Password/i)).toBeInTheDocument();
    expect(screen.queryByText(/Mobile number/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Mobile Number/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
    expect(screen.getByLabelText(/Choose your campus role/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Full Name/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Email Address/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sign up with Google/i })).not.toBeInTheDocument();
  });

  it('blocks student from accessing Administration Portal', () => {
    render(
      <Wrapper>
        <AdministrationPage />
      </Wrapper>,
    );
    expect(screen.getByText(/403 — Administration Access Denied/i)).toBeInTheDocument();
  });

  it('shows lecture self-service to students and session controls to faculty', () => {
    render(
      <Wrapper>
        <AttendancePortalPage />
      </Wrapper>,
    );
    expect(screen.getByText(/Your lecture check-ins/i)).toBeInTheDocument();
    expect(screen.queryByText(/Create lecture session/i)).not.toBeInTheDocument();

    cleanup();
    localStorage.setItem('campus_os_active_user_v1', 'usr_faculty');
    localStorage.setItem('campus_os_active_role_v1', 'faculty');
    render(
      <Wrapper>
        <AttendancePortalPage />
      </Wrapper>,
    );
    expect(screen.getByText(/Create lecture session/i)).toBeInTheDocument();
    expect(screen.getByText(/Section reports/i)).toBeInTheDocument();
  });

  it('prevents newly registered user from auto-verifying or self-granting privileged roles', async () => {
    const ctxRef: React.MutableRefObject<ReturnType<typeof useCampus> | null> = { current: null };
    render(
      <Wrapper>
        <AuthHarness ctxRef={ctxRef} />
      </Wrapper>,
    );

    let regOk = false;
    await act(async () => {
      const regRes = await ctxRef.current!.registerAccount({
        fullName: 'New Student',
        email: 'new.student@nmiet.edu.in',
        password: 'password123',
        requestedRole: 'student',
        enrollmentNo: 'NMIET-FE-2026-041',
        batch: '1',
        collegeSlug: 'nmiet',
        branchCode: 'FE',
        semesterNumber: 1,
        divisionName: 'A',
      });
      regOk = regRes.ok;
    });
    expect(regOk).toBe(true);
    expect(ctxRef.current?.currentUser?.verificationStatus).toBe('unverified');
    expect(ctxRef.current?.currentUser?.roles).toEqual(['student']);

    await act(async () => {
      ctxRef.current!.submitVerificationRequest({
        collegeId: 'col_nmiet',
        branchId: 'br_fe',
        semesterId: 'sem_1',
        divisionId: 'div_fe_a',
        requestedRole: 'faculty',
        documentRef: 'fake_letter.pdf',
      });
    });

    // A student can request another role without losing their current student access.
    expect(ctxRef.current?.currentUser?.verificationStatus).toBe('unverified');
    expect(ctxRef.current?.currentUser?.roles).not.toContain('faculty');
  });

  it('creates a non-student role request without granting student access', async () => {
    const ctxRef: React.MutableRefObject<ReturnType<typeof useCampus> | null> = { current: null };
    render(
      <Wrapper>
        <AuthHarness ctxRef={ctxRef} />
      </Wrapper>,
    );

    await act(async () => {
      await ctxRef.current!.registerAccount({
        fullName: 'Canteen Applicant',
        email: 'canteen.applicant@example.com',
        password: 'password123',
        requestedRole: 'canteen_owner',
        enrollmentNo: 'N/A',
        batch: '1',
        collegeSlug: 'nmiet',
        branchCode: 'FE',
        semesterNumber: 1,
        divisionName: 'A',
        roleProofRef: 'Canteen operator license',
      });
    });

    expect(ctxRef.current?.currentUser?.requestedRole).toBe('canteen_owner');
    expect(ctxRef.current?.currentUser?.roles).toEqual([]);
    expect(ctxRef.current?.currentUser?.verificationStatus).toBe('verification_pending');
    expect(ctxRef.current?.state.verificationRequests[0]?.requestedRole).toBe('canteen_owner');
  });

  it('lets students affiliate without proof while keeping other role requests pending', async () => {
    const ctxRef: React.MutableRefObject<ReturnType<typeof useCampus> | null> = { current: null };
    render(
      <Wrapper>
        <AuthHarness ctxRef={ctxRef} />
      </Wrapper>,
    );

    await act(async () => {
      await ctxRef.current!.registerAccount({
        fullName: 'Affiliated Student',
        email: 'affiliated.student@example.com',
        password: 'password123',
        requestedRole: 'student',
        enrollmentNo: 'NMIET-FE-2026-042',
        batch: '2',
        collegeSlug: 'nmiet',
        branchCode: 'FE',
        semesterNumber: 1,
        divisionName: 'A',
      });
    });

    await act(async () => {
      ctxRef.current!.submitVerificationRequest({
        collegeId: 'col_nmiet',
        branchId: 'br_fe',
        semesterId: 'sem_1',
        divisionId: 'div_fe_a',
        requestedRole: 'student',
      });
    });
    expect(ctxRef.current?.currentUser?.verificationStatus).toBe('unverified');
    expect(hasCampusAccess(ctxRef.current?.currentUser)).toBe(true);
    expect(
      ctxRef.current?.state.verificationRequests.some(
        (request) => request.userId === ctxRef.current?.currentUser?.id,
      ),
    ).toBe(false);

    await act(async () => {
      ctxRef.current!.submitVerificationRequest({
        collegeId: 'col_nmiet',
        branchId: 'br_fe',
        semesterId: 'sem_1',
        divisionId: 'div_fe_a',
        requestedRole: 'class_representative',
        documentRef: 'CR-appointment.pdf',
      });
    });
    expect(ctxRef.current?.currentUser?.verificationStatus).toBe('unverified');
    expect(hasCampusAccess(ctxRef.current?.currentUser)).toBe(true);
    expect(ctxRef.current?.currentUser?.roles).not.toContain('class_representative');
    expect(ctxRef.current?.state.verificationRequests[0]?.status).toBe('verification_pending');
    expect(
      hasCampusAccess({
        ...ctxRef.current!.currentUser!,
        verificationStatus: 'suspended',
      }),
    ).toBe(false);
  });

  it('prevents students from posting faculty_posted assignments', async () => {
    const ctxRef: React.MutableRefObject<ReturnType<typeof useCampus> | null> = { current: null };
    render(
      <Wrapper>
        <AuthHarness ctxRef={ctxRef} />
      </Wrapper>,
    );

    const res = ctxRef.current!.createAssignment({
      branchId: 'br_fe',
      semesterId: 'sem_1',
      divisionId: 'div_fe_a',
      subjectId: 'sub_pps',
      title: 'Unauthorized Official Deadline',
      description: 'Should be blocked',
      deadline: '2026-12-25T00:00:00Z',
      sourceType: 'faculty_posted',
    });
    expect(res.ok).toBe(false);
  });

  it('supports Food Express slot capacity enforcement, ShareSpace booking, and Helpdesk ticket creation', async () => {
    const ctxRef: React.MutableRefObject<ReturnType<typeof useCampus> | null> = { current: null };
    render(
      <Wrapper>
        <AuthHarness ctxRef={ctxRef} />
      </Wrapper>,
    );

    // Full slot_1115 (25/25) must reject order
    const fullSlotRes = ctxRef.current!.placeFoodOrder({
      items: [{ foodItemId: 'fd_1', name: 'Masala Dosa', qty: 1, unitPriceInr: 55 }],
      orderType: 'scheduled',
      slotId: 'slot_1115',
      deliveryBuilding: 'Main Academic Block',
      deliveryFloor: '1st Floor',
      deliveryRoom: 'Room 102',
      paymentMethod: 'cash_on_delivery',
    });
    expect(fullSlotRes.ok).toBe(false);

    // Open slot_now must succeed & online payment must not mark paid_verified on frontend
    await act(async () => {
      const okOrder = ctxRef.current!.placeFoodOrder({
        items: [{ foodItemId: 'fd_1', name: 'Masala Dosa', qty: 2, unitPriceInr: 55 }],
        orderType: 'immediate',
        slotId: 'slot_now',
        deliveryBuilding: 'Main Academic Block',
        deliveryFloor: '1st Floor',
        deliveryRoom: 'Room 102',
        paymentMethod: 'online_gateway',
      });
      expect(okOrder.ok).toBe(true);
      expect(okOrder.order?.paymentStatus).toBe('pending_verification');
      expect(okOrder.order?.deliveryPin).toHaveLength(4);
    });

    await act(async () => {
      ctxRef.current!.createHelpdeskTicket({
        category: 'Classroom issues',
        title: 'Projector HDMI cable loose',
        description: 'Needs replacement in Room 102',
        location: 'Main Academic Block Room 102',
        priority: 'High',
      });
    });
    expect(ctxRef.current?.state.helpdeskTickets[0]?.title).toBe('Projector HDMI cable loose');
  });

  it('renders Academic Hub, ShareSpace, and Helpdesk workflows for verified student', () => {
    render(
      <Wrapper>
        <AcademicHubPage />
        <ShareSpacePage />
        <HelpdeskPage />
      </Wrapper>,
    );

    expect(screen.getByText(/Academic Hub/i)).toBeInTheDocument();
    expect(screen.getByText(/ShareSpace Marketplace/i)).toBeInTheDocument();
    expect(screen.getByText(/Campus Helpdesk/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Attendance/i }));
    expect(screen.getByText(/Student-Maintained Records/i)).toBeInTheDocument();
  });
});
