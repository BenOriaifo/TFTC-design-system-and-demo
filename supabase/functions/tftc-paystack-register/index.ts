import {
  matchesSuccessfulRegistrationPayment,
  verifyPaystackWebhookSignature
} from '../_shared/paystack-utils.mjs';

const origins = [
  /^https:\/\/tftc-platform-dev\.vercel\.app$/,
  /^https:\/\/tftc-platform-[a-z0-9-]+\.vercel\.app$/,
  /^https:\/\/tftc-platform-[a-z0-9-]+-koriai\.vercel\.app$/,
  /^http:\/\/localhost:3000$/,
  /^http:\/\/127\.0\.0\.1:3000$/
];
const allowed = (origin: string | null) => !origin || origins.some(pattern => pattern.test(origin));
const headersFor = (origin: string | null) => ({
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': origin && allowed(origin)
    ? origin
    : 'https://tftc-platform-dev.vercel.app',
  'Access-Control-Allow-Methods': 'POST,OPTIONS',
  'Access-Control-Allow-Headers': 'apikey,content-type',
  Vary: 'Origin'
});
const respond = (data: unknown, status: number, origin: string | null) =>
  new Response(JSON.stringify(data), { status, headers: headersFor(origin) });
const validReference = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^TFTC-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
const validUuid = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
const validEmail = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length < 255 &&
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(value);
const validBirthDate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00.000Z');
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return false;
  const now = new Date();
  let age = now.getUTCFullYear() - date.getUTCFullYear();
  if (now.getUTCMonth() < date.getUTCMonth() ||
      (now.getUTCMonth() === date.getUTCMonth() && now.getUTCDate() < date.getUTCDate())) age -= 1;
  return age >= 18 && age <= 110;
};
const validPassword = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length >= 12 &&
  value.length <= 72 &&
  /[A-Za-z]/.test(value) &&
  /[0-9]/.test(value);
const sha = async (value: string) =>
  Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))),
    byte => byte.toString(16).padStart(2, '0')
  ).join('');

Deno.serve(async req => {
  const origin = req.headers.get('origin');
  if (!allowed(origin)) return respond({ error: 'Origin not permitted.' }, 403, null);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: headersFor(origin) });
  if (req.method !== 'POST') return respond({ error: 'POST only.' }, 405, origin);

  const secret = Deno.env.get('PAYSTACK_SECRET_KEY') || '';
  if (!secret.startsWith('sk_test_')) {
    return respond({ error: 'Paystack live mode is disabled. Configure a test secret key.' }, 503, origin);
  }

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  let publishable = '';
  try {
    publishable = JSON.parse(Deno.env.get('TFTC_PUBLISHABLE_KEYS') || '{}').default || '';
  } catch {
    return respond({ error: 'Registration service is not configured.' }, 503, origin);
  }
  if (!url || !serviceKey || !publishable) {
    return respond({ error: 'Registration service is not configured.' }, 503, origin);
  }

  const isWebhook = req.headers.has('x-paystack-signature');
  if (isWebhook) {
    const rawBody = await req.text();
    if (rawBody.length > 16384) return respond({ error: 'Webhook payload too large.' }, 413, origin);
    if (!await verifyPaystackWebhookSignature(
      rawBody,
      req.headers.get('x-paystack-signature') || '',
      secret
    )) {
      return respond({ error: 'Invalid webhook signature.' }, 401, origin);
    }
    let event: Record<string, unknown>;
    try {
      event = JSON.parse(rawBody);
    } catch {
      return respond({ error: 'Invalid webhook JSON.' }, 400, origin);
    }
    if (event.event !== 'charge.success') return respond({ received: true }, 200, origin);
    const data = event.data as Record<string, unknown> | undefined;
    const reference = data?.reference;
    if (!validReference(reference)) return respond({ received: true }, 200, origin);
    try {
      const payment = await serviceRpc(url, serviceKey, 'get_paystack_registration_payment', {
        p_reference: reference
      });
      if (!validEmail(payment.email)) return respond({ received: true }, 200, origin);
      const transaction = await verifyTransaction(secret, reference);
      if (!matchesSuccessfulRegistrationPayment(transaction, {
        reference,
        email: payment.email,
        amount: payment.amount_kobo
      })) {
        return respond({ error: 'Payment verification did not match the registration.' }, 400, origin);
      }
      await serviceRpc(url, serviceKey, 'mark_paystack_registration_paid', {
        p_reference: reference,
        p_email: payment.email,
        p_amount_kobo: transaction.amount,
        p_currency: transaction.currency,
        p_transaction_id: transaction.id
      });
      return respond({ received: true }, 200, origin);
    } catch {
      return respond({ error: 'Payment event could not be reconciled yet.' }, 503, origin);
    }
  }

  if (req.headers.get('apikey') !== publishable) {
    return respond({ error: 'Invalid application key.' }, 401, origin);
  }
  if (!origin) return respond({ error: 'A browser origin is required.' }, 400, origin);

  let input: Record<string, unknown>;
  try {
    if (Number(req.headers.get('content-length') || '0') > 8192) {
      return respond({ error: 'Request too large.' }, 413, origin);
    }
    input = await req.json();
  } catch {
    return respond({ error: 'Invalid JSON.' }, 400, origin);
  }

  const ip = (req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-real-ip') ||
    (req.headers.get('x-forwarded-for') || '').split(',')[0] ||
    'unidentified').trim().slice(0, 64);
  const fingerprint = await sha(serviceKey.slice(0, 32) + ':' + ip);

  if (input.action === 'initialize') {
    if (!validEmail(input.email)) {
      return respond({ error: 'Enter a valid email address for the registration.' }, 400, origin);
    }
    const reference = 'TFTC-' + crypto.randomUUID();
    try {
      await serviceRpc(url, serviceKey, 'init_paystack_registration', {
        p_reference: reference,
        p_email: input.email.trim().toLowerCase(),
        p_fingerprint_hash: fingerprint
      });
      const callbackUrl = new URL('/paystack/return', origin).toString();
      const initialized = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + secret,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: input.email.trim().toLowerCase(),
          amount: 200000,
          currency: 'NGN',
          reference,
          callback_url: callbackUrl,
          metadata: { purpose: 'tftc_test_registration' }
        }),
        signal: AbortSignal.timeout(15000)
      });
      const result = await initialized.json();
      const authorizationUrl = result?.data?.authorization_url;
      if (!initialized.ok || result?.status !== true ||
          typeof authorizationUrl !== 'string' ||
          new URL(authorizationUrl).hostname !== 'checkout.paystack.com') {
        return respond({ error: 'Paystack test checkout could not be started.' }, 502, origin);
      }
      return respond({ reference, authorization_url: authorizationUrl, amount_naira: 2000 }, 200, origin);
    } catch {
      return respond({ error: 'Paystack test checkout is temporarily unavailable.' }, 503, origin);
    }
  }

  if (input.action !== 'complete') return respond({ error: 'Unknown payment action.' }, 400, origin);
  if (!validReference(input.reference) || !validEmail(input.email) ||
      !validPassword(input.password) ||
      typeof input.legal_name !== 'string' || input.legal_name.trim().length < 2 ||
      input.legal_name.length > 120 || /[\u0000-\u001f<>]/.test(input.legal_name) ||
      !validBirthDate(input.date_of_birth) ||
      typeof input.phone !== 'string' || !/^\+?[0-9][0-9 ()-]{6,23}$/.test(input.phone.trim()) ||
      typeof input.stage_name !== 'string' || input.stage_name.length < 2 || input.stage_name.length > 64 ||
      typeof input.city !== 'string' || input.city.length < 2 || input.city.length > 60 ||
      typeof input.state !== 'string' || input.state.length < 2 || input.state.length > 60 ||
      typeof input.category !== 'string' || input.category.length > 60 ||
      typeof input.bio !== 'string' || input.bio.length > 280 ||
      input.consent_agreed !== true || input.consent_version !== 'TFTC-2027-v3') {
    return respond({ error: 'Complete the required registration fields and accept the agreement.' }, 400, origin);
  }

  const email = input.email.trim().toLowerCase();
  try {
    const payment = await serviceRpc(url, serviceKey, 'get_paystack_registration_payment', {
      p_reference: input.reference
    });
    if (payment.email !== email) return respond({ error: 'This payment reference belongs to a different email.' }, 400, origin);
    if (payment.status === 'registered') {
      return respond({
        code: payment.code,
        status: 'paystack_test_success',
        reference: payment.reference,
        replayed: true
      }, 200, origin);
    }
    const transaction = await verifyTransaction(secret, input.reference);
    if (!matchesSuccessfulRegistrationPayment(transaction, {
      reference: input.reference,
      email,
      amount: payment.amount_kobo
    })) {
      return respond({ error: 'Paystack has not verified a successful ₦2,000 test payment.' }, 402, origin);
    }
    await serviceRpc(url, serviceKey, 'mark_paystack_registration_paid', {
      p_reference: input.reference,
      p_email: email,
      p_amount_kobo: transaction.amount,
      p_currency: transaction.currency,
      p_transaction_id: transaction.id
    });

    const ownerId = await createOrVerifyTestUser(url, serviceKey, publishable, email, input.password);
    const result = await serviceRpc(url, serviceKey, 'register_paystack_test_contestant', {
      p_reference: input.reference,
      p_owner_user_id: ownerId,
      p_legal_name: input.legal_name.trim(),
      p_date_of_birth: input.date_of_birth,
      p_phone: input.phone.trim(),
      p_name: input.stage_name.trim(),
      p_city: input.city.trim(),
      p_state: input.state.trim(),
      p_category: input.category,
      p_bio: input.bio.trim(),
      p_consent_version: input.consent_version,
      p_fingerprint_hash: fingerprint
    });
    return respond({ ...result, email_login: true }, 200, origin);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const known = [
      'Registration payment not found',
      'Registration is paused',
      'Registration attempt limit reached',
      'Registration capacity has been reached',
      'Invalid registration details',
      'This email already owns a contestant account',
      'Payment email must match the contestant account',
      'Registration payment is already linked to another account',
      'Paystack test authentication failed'
    ];
    const safe = known.find(item => message.includes(item));
    return respond({ error: safe || 'The verified registration could not be completed. Retry with the same payment reference.' },
      safe ? 400 : 503, origin);
  }
});

async function serviceRpc(
  url: string,
  serviceKey: string,
  name: string,
  payload: Record<string, unknown>
) {
  const response = await fetch(url + '/rest/v1/rpc/' + name, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: serviceKey,
      Authorization: 'Bearer ' + serviceKey
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error((await response.text()).slice(0, 500));
  return await response.json();
}

async function verifyTransaction(secret: string, reference: string) {
  const response = await fetch(
    'https://api.paystack.co/transaction/verify/' + encodeURIComponent(reference),
    { headers: { Authorization: 'Bearer ' + secret }, signal: AbortSignal.timeout(15000) }
  );
  const result = await response.json();
  if (!response.ok || result?.status !== true || !result?.data) {
    throw new Error('Paystack transaction verification failed');
  }
  return result.data;
}

async function createOrVerifyTestUser(
  url: string,
  serviceKey: string,
  publishable: string,
  email: string,
  password: string
) {
  const created = await fetch(url + '/auth/v1/admin/users', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: serviceKey,
      Authorization: 'Bearer ' + serviceKey
    },
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      app_metadata: { tftc_demo: true, tftc_registration_mode: 'paystack_test' }
    }),
    signal: AbortSignal.timeout(15000)
  });
  if (created.ok) {
    const user = await created.json();
    if (!validUuid(user?.id)) throw new Error('Supabase Auth returned an invalid user');
    return user.id;
  }
  if (created.status !== 422) throw new Error('Paystack test authentication failed');

  const existing = await fetch(url + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: publishable },
    body: JSON.stringify({ email, password }),
    signal: AbortSignal.timeout(15000)
  });
  const session = await existing.json();
  if (!existing.ok || session?.user?.app_metadata?.tftc_demo !== true ||
      !validUuid(session?.user?.id)) {
    throw new Error('Paystack test authentication failed');
  }
  return session.user.id;
}
