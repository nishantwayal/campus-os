import type { SupabaseClient } from '@supabase/supabase-js';

export type LoginAccessResult =
  | { ok: true; isSuperAdmin: boolean }
  | { ok: false; error: string };

export const validateLoginAccess = async (
  client: SupabaseClient,
  userId: string,
  collegeId: string | null,
  platformAdminLogin: boolean,
): Promise<LoginAccessResult> => {
  const { data: roleRows, error: roleError } = await client
    .from('user_roles')
    .select('role_key')
    .eq('user_id', userId);

  if (roleError) {
    return { ok: false, error: 'Could not verify your account roles. Please try signing in again.' };
  }

  const isSuperAdmin = (roleRows ?? []).some((row) => row.role_key === 'super_admin');
  if (platformAdminLogin && !isSuperAdmin) {
    return {
      ok: false,
      error: 'This sign-in option is for an account that has already been granted the Super Admin role.',
    };
  }
  if (isSuperAdmin) return { ok: true, isSuperAdmin: true };
  if (!collegeId) {
    return {
      ok: false,
      error: 'Choose your college to sign in. Leaving it blank is reserved for a pre-authorized Super Admin account.',
    };
  }

  const [{ data: membership, error: membershipError }, { data: college, error: collegeError }] = await Promise.all([
    client
      .from('college_memberships')
      .select('college_id')
      .eq('user_id', userId)
      .eq('college_id', collegeId)
      .maybeSingle(),
    client
      .from('colleges')
      .select('id')
      .eq('id', collegeId)
      .eq('is_active', true)
      .maybeSingle(),
  ]);

  if (membershipError || !membership) {
    return {
      ok: false,
      error: 'This account is not registered with the selected college. Choose the college linked to your account.',
    };
  }
  if (collegeError || !college) {
    return { ok: false, error: 'This college is not currently available for sign-in.' };
  }

  return { ok: true, isSuperAdmin: false };
};
