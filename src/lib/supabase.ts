import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const supabaseAuthRedirectUrl = import.meta.env.VITE_SUPABASE_REDIRECT_URL as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    supabaseAnonKey.length > 20,
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export const paymentConfig = {
  provider: (import.meta.env.VITE_PAYMENT_PROVIDER as string | undefined) || 'disabled',
  razorpayKeyId: (import.meta.env.VITE_RAZORPAY_KEY_ID as string | undefined) || '',
  isOnlinePaymentReady:
    ((import.meta.env.VITE_PAYMENT_PROVIDER as string | undefined) || 'disabled') !== 'disabled' &&
    Boolean(import.meta.env.VITE_RAZORPAY_KEY_ID) &&
    isSupabaseConfigured,
};
