// Supabase Edge Function: verify-payment
// Verifies online gateway signatures server-side using RAZORPAY_KEY_SECRET.
// Never trust frontend payment success flags directly.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function computeHmacSha256Hex(secret: string, payload: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const razorpaySecret = Deno.env.get('RAZORPAY_KEY_SECRET');

    if (!supabaseUrl || !serviceRoleKey || !razorpaySecret) {
      return new Response(
        JSON.stringify({
          verified: false,
          error: 'Online payment verification is not configured on the server.',
        }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const { orderId, gatewayOrderId, gatewayPaymentId, gatewaySignature } = await req.json();
    if (!orderId || !gatewayOrderId || !gatewayPaymentId || !gatewaySignature) {
      return new Response(
        JSON.stringify({ verified: false, error: 'Missing required payment verification fields.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const expectedSignature = await computeHmacSha256Hex(
      razorpaySecret,
      `${gatewayOrderId}|${gatewayPaymentId}`,
    );

    if (expectedSignature !== gatewaySignature) {
      return new Response(
        JSON.stringify({ verified: false, error: 'Invalid payment signature.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { error } = await adminClient
      .from('payments')
      .update({
        payment_status: 'paid_verified',
        gateway_order_id: gatewayOrderId,
        gateway_payment_id: gatewayPaymentId,
        verified_server_side: true,
        updated_at: new Date().toISOString(),
      })
      .eq('order_id', orderId);

    if (error) {
      throw error;
    }

    return new Response(JSON.stringify({ verified: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ verified: false, error: err instanceof Error ? err.message : 'Server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
