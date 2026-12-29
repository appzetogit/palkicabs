// node scripts/testRazorpayWebhook.mjs  (no database or network needed)
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { isValidWebhookSignature, pickFlow } from '../src/modules/taxi/services/razorpayWebhook.js';
import { withPaymentLock } from '../src/modules/taxi/services/paymentLock.js';
import { createApp } from '../src/app.js';

const sig = crypto.createHmac('sha256', 's').update('{}').digest('hex');
assert.ok(isValidWebhookSignature('{}', sig, 's'));
assert.ok(!isValidWebhookSignature('{} ', sig, 's'));
assert.ok(!isValidWebhookSignature('{}', '', 's'));

const name = (notes) => pickFlow(notes)?.handler.name ?? null;
assert.equal(name({ userId: 'u', purpose: 'user_wallet_topup' }), 'verifyRazorpayWalletTopup');
assert.equal(name({ userId: 'u', purpose: 'rental_advance_payment' }), null);
assert.equal(name({ driverId: 'd' }), 'verifyDriverWalletTopup');
// ride orders also carry driverId and must never top up the driver wallet
assert.equal(name({ driverId: 'd', userId: 'u', rideId: 'r', source: 'rider_fare_online' }), 'verifyRazorpayRideFare');
assert.equal(name({ driverId: 'd', rideId: 'r', source: 'ride_completion', rating: '5' }), 'verifyRazorpayRideCompletion');
assert.equal(name({ driverId: 'd', rideId: 'r', source: 'ride_completion' }), null);
assert.equal(name({ driverId: 'd', rideId: 'r', kind: 'ride_tip' }), null);
assert.ok(pickFlow({ bookingId: 'b', stage: 'advance', userId: 'u' }));
assert.deepEqual(pickFlow({ routeId: 'x', seats: 'A1,A2', userId: 'u' }).body.selectedSeats, ['A1', 'A2']);

// the lock lets only one run at a time
const held = new Set();
mongoose.connection.collection = () => ({
  insertOne: async ({ _id }) => { if (held.has(_id)) throw Object.assign(new Error('dup'), { code: 11000 }); held.add(_id); },
  deleteOne: async ({ _id, expiresAt }) => { if (!expiresAt) held.delete(_id); },
});
const order = [];
const job = (tag) => withPaymentLock('pay_1', async () => { order.push(`${tag}+`); await new Promise((r) => setTimeout(r, 50)); order.push(`${tag}-`); });
await Promise.all([job('a'), job('b')]);
assert.deepEqual(order, ['a+', 'a-', 'b+', 'b-']);

// the route: unset secret, bad signature, good signature on an ignored event
const server = createApp().listen(0);
const post = (headers) => fetch(`http://127.0.0.1:${server.address().port}/api/v1/payments/razorpay/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: '{"event":"payment.failed"}' }).then((r) => r.status);
delete process.env.RAZORPAY_WEBHOOK_SECRET;
assert.equal(await post({}), 503);
process.env.RAZORPAY_WEBHOOK_SECRET = 's';
assert.equal(await post({ 'x-razorpay-signature': 'bad' }), 400);
assert.equal(await post({ 'x-razorpay-signature': crypto.createHmac('sha256', 's').update('{"event":"payment.failed"}').digest('hex') }), 200);
server.close();
console.log('ok');
process.exit(0);
