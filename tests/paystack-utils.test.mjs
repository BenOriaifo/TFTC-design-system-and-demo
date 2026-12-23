import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import {
  matchesSuccessfulRegistrationPayment,
  verifyPaystackWebhookSignature
} from '../supabase/functions/_shared/paystack-utils.mjs';

const expected = {
  reference: 'TFTC-9ce61f13-2d0b-4c1a-94a9-6d3d5fa8ad10',
  email: 'singer@example.test',
  amount: 200000
};
const successful = {
  status: 'success',
  reference: expected.reference,
  amount: 200000,
  currency: 'NGN',
  customer: { email: expected.email }
};

test('accepts only a successful exact-amount NGN registration payment', () => {
  assert.equal(matchesSuccessfulRegistrationPayment(successful, expected), true);
  assert.equal(matchesSuccessfulRegistrationPayment(
    { ...successful, amount: 199999 }, expected
  ), false);
  assert.equal(matchesSuccessfulRegistrationPayment(
    { ...successful, reference: 'TFTC-different' }, expected
  ), false);
  assert.equal(matchesSuccessfulRegistrationPayment(
    { ...successful, currency: 'USD' }, expected
  ), false);
  assert.equal(matchesSuccessfulRegistrationPayment(
    { ...successful, customer: { email: 'other@example.test' } }, expected
  ), false);
  assert.equal(matchesSuccessfulRegistrationPayment(
    { ...successful, status: 'pending' }, expected
  ), false);
});

test('verifies Paystack webhook signatures against the raw body', async () => {
  const body = JSON.stringify({ event: 'charge.success', data: { reference: expected.reference } });
  const secret = 'test-secret';
  const signature = createHmac('sha512', secret).update(body).digest('hex');
  assert.equal(await verifyPaystackWebhookSignature(body, signature, secret), true);
  assert.equal(await verifyPaystackWebhookSignature(body + ' ', signature, secret), false);
  assert.equal(await verifyPaystackWebhookSignature(body, '', secret), false);
});
