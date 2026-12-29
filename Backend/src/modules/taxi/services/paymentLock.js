import mongoose from 'mongoose';
import { ApiError } from '../../../utils/ApiError.js';

const LOCK_MS = 60_000;

// The app's verify call and the Razorpay webhook can arrive together, on different
// server instances; one payment must only be applied by one of them at a time.
export const withPaymentLock = async (paymentId, run) => {
  const id = String(paymentId || '').trim();
  if (!id) return run();
  const locks = mongoose.connection.collection('paymentlocks');
  for (let attempt = 0; ; attempt += 1) {
    try {
      await locks.insertOne({ _id: id, expiresAt: new Date(Date.now() + LOCK_MS) });
      break;
    } catch (error) {
      if (error?.code !== 11000) throw error;
      if (attempt >= 40) throw new ApiError(503, 'This payment is still being processed. Please check again in a minute.');
      await locks.deleteOne({ _id: id, expiresAt: { $lt: new Date() } });
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  try {
    return await run();
  } finally {
    await locks.deleteOne({ _id: id }).catch(() => {});
  }
};

export const paymentLocked = (handler) => (req, res, next) =>
  withPaymentLock(req.body?.razorpay_payment_id || req.query?.razorpay_payment_id, () => handler(req, res, next));
