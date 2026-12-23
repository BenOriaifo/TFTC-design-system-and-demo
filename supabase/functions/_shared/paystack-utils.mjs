export function matchesSuccessfulRegistrationPayment(transaction, expected) {
  return transaction !== null &&
    typeof transaction === 'object' &&
    transaction.status === 'success' &&
    transaction.reference === expected.reference &&
    transaction.amount === 200000 &&
    transaction.amount === expected.amount &&
    transaction.currency === 'NGN' &&
    typeof transaction.customer?.email === 'string' &&
    transaction.customer.email.toLowerCase() === expected.email.toLowerCase();
}

export async function verifyPaystackWebhookSignature(rawBody, signature, secret) {
  if (!signature || !secret) return false;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign']
  );
  const digest = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody))
  );
  const expected = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
  if (signature.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= expected.charCodeAt(index) ^ signature.charCodeAt(index);
  }
  return difference === 0;
}
