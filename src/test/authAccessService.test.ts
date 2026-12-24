import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { validateLoginAccess } from '@/services/authAccessService';

type QueryResult = { data: unknown; error: null };

const makeBuilder = (result: QueryResult) => {
  const promise = Promise.resolve(result);
  const builder = Object.assign(promise, {
    select: vi.fn(),
    eq: vi.fn(),
    maybeSingle: vi.fn().mockResolvedValue(result),
  });
  builder.select.mockReturnValue(builder);
  builder.eq.mockReturnValue(builder);
  return builder;
};

const makeClient = (roleRows: Array<{ role_key: string }>, membership: unknown = null) => {
  const builders = {
    user_roles: makeBuilder({ data: roleRows, error: null }),
    college_memberships: makeBuilder({ data: membership, error: null }),
    colleges: makeBuilder({ data: { id: 'college-1' }, error: null }),
  };
  const from = vi.fn((table: keyof typeof builders) => builders[table]);
  return { client: { from } as unknown as SupabaseClient, from };
};

describe('validateLoginAccess', () => {
  it('allows a pre-authorized Super Admin to sign in without a college membership', async () => {
    const { client, from } = makeClient([{ role_key: 'super_admin' }]);

    await expect(validateLoginAccess(client, 'admin-user', null, true)).resolves.toEqual({
      ok: true,
      isSuperAdmin: true,
    });
    expect(from).toHaveBeenCalledTimes(1);
  });

  it('does not allow a non-admin to use the platform-wide sign-in path', async () => {
    const { client } = makeClient([{ role_key: 'faculty' }]);

    await expect(validateLoginAccess(client, 'faculty-user', null, true)).resolves.toMatchObject({
      ok: false,
      error: expect.stringContaining('already been granted the Super Admin role'),
    });
  });

  it('continues to require a matching college membership for campus accounts', async () => {
    const { client } = makeClient([{ role_key: 'faculty' }], { college_id: 'college-1' });

    await expect(validateLoginAccess(client, 'faculty-user', 'college-1', false)).resolves.toEqual({
      ok: true,
      isSuperAdmin: false,
    });
  });
});
