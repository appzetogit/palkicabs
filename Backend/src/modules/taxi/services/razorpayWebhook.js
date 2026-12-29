import crypto from 'node:crypto';
import { resolveConfiguredGatewayCredentials } from './paymentGatewayService.js';
import { withPaymentLock } from './paymentLock.js';
import { verifyRazorpayWalletTopup } from '../user/controllers/userController.js';
import { verifyDriverWalletTopup } from '../driver/controllers/driverController.js';
import { verifyRazorpayRideCompletion, verifyRazorpayRideFare, verifyRazorpayRideTip } from '../user/controllers/rideController.js';
import { verifyPoolingBookingPayment } from '../user/controllers/poolingController.js';
import { payVerify } from '../event/controllers/eventUserController.js';

const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');

export const isValidWebhookSignature = (rawBody, signature, secret) => {
  const given = Buffer.from(String(signature || ''));
  const expected = Buffer.from(hmac(secret, rawBody));
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
};

// The notes each order was created with say which app flow the payment belongs to.
// Returns the verify handler and the request the app itself would have sent to it.
export const pickFlow = (notes = {}) => {
  const { userId, driverId, rideId, source, kind, purpose, bookingId, stage, routeId } = notes;
  const rating = Number(notes.rating);
  const feedback = { rating, comment: notes.comment || '' };

  if (rideId && source === 'ride_completion') {
    return rating ? { handler: verifyRazorpayRideCompletion, sub: userId, params: { rideId }, body: { ...feedback, tipAmount: Number(notes.tipAmount || 0) } } : null;
  }
  if (rideId && source === 'rider_fare_online') {
    return { handler: verifyRazorpayRideFare, sub: userId, params: { rideId } };
  }
  if (rideId && kind === 'ride_tip') {
    return rating ? { handler: verifyRazorpayRideTip, sub: userId, params: { rideId }, body: { ...feedback, tipAmount: Number(notes.tipAmount) } } : null;
  }
  if (bookingId && stage) {
    return { handler: payVerify, sub: userId, params: { id: bookingId } };
  }
  if (routeId) {
    return {
      handler: verifyPoolingBookingPayment,
      sub: userId,
      body: {
        routeId,
        vehicleId: notes.vehicleId,
        scheduleId: notes.scheduleId,
        travelDate: notes.travelDate,
        selectedSeats: String(notes.seats || '').split(',').filter(Boolean),
        pickupStopId: notes.pickup,
        dropStopId: notes.drop,
      },
    };
  }
  if (driverId) return { handler: verifyDriverWalletTopup, sub: driverId };
  if (userId && purpose === 'user_wallet_topup') return { handler: verifyRazorpayWalletTopup, sub: userId };
  return null;
};

const applyCapturedPayment = async (payment) => {
  const { id: paymentId, order_id: orderId } = payment;
  if (!paymentId || !orderId) return;
  const { keyId, keySecret } = await resolveConfiguredGatewayCredentials('razor_pay');
  const get = async (path) => {
    const response = await fetch(`https://api.razorpay.com/v1${path}`, {
      headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}` },
    });
    if (!response.ok) throw new Error(`Razorpay fetch failed (${response.status})`);
    return response.json();
  };
  // A leaked webhook secret must not be enough to credit money: Razorpay itself has to agree.
  const confirmed = await get(`/payments/${encodeURIComponent(paymentId)}`);
  if (confirmed.status !== 'captured' || confirmed.order_id !== orderId) {
    console.warn('[razorpay-webhook] payment not confirmed by Razorpay:', paymentId);
    return;
  }
  const order = await get(`/orders/${encodeURIComponent(orderId)}`);

  // Payment-link payments carry the notes on the payment, checkout payments on the order.
  const flow = pickFlow({ ...confirmed.notes, ...order.notes });
  if (!flow?.sub) {
    console.warn('[razorpay-webhook] not handled, check by hand:', paymentId, orderId);
    return;
  }

  const req = {
    auth: { sub: String(flow.sub) },
    params: flow.params || {},
    query: {},
    body: {
      ...flow.body,
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: hmac(keySecret, `${orderId}|${paymentId}`),
    },
  };
  const res = { status: () => res, json: () => res };

  await withPaymentLock(paymentId, async () => {
    let failure;
    await flow.handler(req, res, (error) => { failure = error; });
    if (failure) throw failure;
  });
};

export const razorpayWebhook = async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return res.status(503).json({ success: false, message: 'Webhook is not configured' });
  if (!req.rawBody || !isValidWebhookSignature(req.rawBody, req.get('x-razorpay-signature'), secret)) {
    return res.status(400).json({ success: false, message: 'Invalid signature' });
  }

  try {
    if (req.body?.event === 'payment.captured') {
      await applyCapturedPayment(req.body.payload?.payment?.entity || {});
    }
  } catch (error) {
    const paymentId = req.body?.payload?.payment?.entity?.id;
    console.error('[razorpay-webhook]', paymentId, error?.message);
    // A rejected payment stays rejected, so only other failures ask Razorpay to retry.
    if (![400, 404, 409].includes(error?.statusCode)) return res.status(500).json({ success: false });
  }
  return res.json({ success: true });
};
