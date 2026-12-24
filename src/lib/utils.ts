import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { UserProfile, UserRole } from '@/types/campus';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRoleLabel(role: UserRole): string {
  const labels: Record<UserRole, string> = {
    student: 'Student',
    senior: 'Verified Senior',
    faculty: 'Faculty',
    class_representative: 'Class Representative',
    club_coordinator: 'Club Coordinator',
    canteen_owner: 'Canteen Owner',
    canteen_employee: 'Canteen Staff',
    delivery_employee: 'Delivery Staff',
    moderator: 'Moderator',
    hod: 'Head of Department',
    principal: 'Principal',
    super_admin: 'Super Admin',
  };
  return labels[role];
}

export function hasAnyRole(userRoles: UserRole[], allowed: UserRole[]): boolean {
  return userRoles.some((role) => allowed.includes(role));
}

export function hasCampusAccess(
  user: Pick<UserProfile, 'collegeId' | 'roles' | 'verificationStatus'> | null | undefined,
): boolean {
  if (!user) return false;
  if (user.verificationStatus === 'suspended') return false;
  if (user.verificationStatus === 'verified') return true;
  return (
    user.roles.includes('student') &&
    Boolean(user.collegeId)
  );
}

export function formatCurrencyInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatShortDate(isoOrDate: string): string {
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function validateUploadFile(
  file: File,
  options: { maxMb?: number; allowedTypes?: string[] } = {},
): { valid: boolean; error?: string } {
  const maxMb = options.maxMb ?? 10;
  if (file.size > maxMb * 1024 * 1024) {
    return { valid: false, error: `File exceeds maximum size of ${maxMb} MB.` };
  }
  if (options.allowedTypes && options.allowedTypes.length > 0) {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const ok = options.allowedTypes.some(
      (t) => file.type.includes(t) || ext === t.replace('.', ''),
    );
    if (!ok) {
      return {
        valid: false,
        error: `Unsupported file type. Allowed: ${options.allowedTypes.join(', ')}`,
      };
    }
  }
  return { valid: true };
}
