import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { ActiveSession } from '../models/ActiveSession.js';
import { getOrLoadCachedValue, invalidateCachedValue } from '../../../utils/cache.js';
import { env } from '../../../config/env.js';
import { ApiError } from '../../../utils/ApiError.js';

export const signAccessToken = ({ sub, role, sid }) =>
  jwt.sign({ role, ...(sid ? { sid } : {}) }, env.jwtSecret, {
    subject: sub,
    expiresIn: env.jwtExpiresIn,
  });

const isAdminRole = (role) => ['admin', 'super-admin'].includes(String(role || '').toLowerCase());
const sessionKey = (role, sub) => `${String(role).toLowerCase()}:${sub}`;

let sessionReplacedListener = null;
// The socket server registers this so a replaced login's live connections are dropped too.
export const setSessionReplacedListener = (listener) => {
  sessionReplacedListener = listener;
};

/**
 * Token for a fresh login. Everyone except admins has a single live session:
 * issuing this token makes every older token of the same account invalid.
 */
export const signSessionToken = async ({ sub, role }) => {
  if (isAdminRole(role)) return signAccessToken({ sub, role });

  const sid = crypto.randomBytes(16).toString('hex');
  const key = sessionKey(role, sub);
  await ActiveSession.updateOne({ _id: key }, { $set: { sid } }, { upsert: true });
  await invalidateCachedValue(`session:${key}`);
  try {
    sessionReplacedListener?.(String(role).toLowerCase(), String(sub));
  } catch (error) {
    console.error('Failed to drop replaced sockets', error?.message);
  }
  return signAccessToken({ sub, role, sid });
};

/**
 * Rejects a token whose login has since been replaced by a newer one.
 * Tokens issued before this existed carry no sid and stay valid until the
 * account logs in again (only then does a session record exist).
 */
export const assertActiveSession = async (payload) => {
  if (!payload?.sub || isAdminRole(payload.role)) return;

  const key = sessionKey(payload.role, payload.sub);
  const currentSid = await getOrLoadCachedValue(`session:${key}`, {
    ttlMs: 30_000,
    load: async () => (await ActiveSession.findById(key).lean())?.sid || '',
  });

  if (currentSid && payload.sid !== currentSid) {
    throw new ApiError(401, 'Logged in on another device. Please log in again.');
  }
};

export const verifyAccessToken = (token) => {
  try {
    return jwt.verify(token, env.jwtSecret);
  } catch (error) {
    if (error?.name === 'TokenExpiredError') {
      throw new ApiError(401, 'jwt expired');
    }

    if (error?.name === 'JsonWebTokenError' || error?.name === 'NotBeforeError') {
      throw new ApiError(401, 'Invalid authorization token');
    }

    throw error;
  }
};
