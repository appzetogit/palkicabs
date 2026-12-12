import crypto from 'node:crypto';
import { PoolingVehicle } from '../admin/models/PoolingVehicle.js';
import { PoolingRoute } from '../admin/models/PoolingRoute.js';
import { PoolingBooking } from '../admin/models/PoolingBooking.js';
import { PoolingSeatReservation } from '../admin/models/PoolingSeatReservation.js';
import { UserWallet } from '../user/models/UserWallet.js';
import { ApiError } from '../../../utils/ApiError.js';
import { sendPushNotificationToEntities } from './pushNotificationService.js';

const POOLING_VEHICLE_TYPES = new Set(['bike', 'sedan', 'hatchback', 'suv', 'van', 'luxury']);

export const mapToPoolingVehicleType = (rawType = '') => {
  const normalized = String(rawType || '').trim().toLowerCase();
  if (POOLING_VEHICLE_TYPES.has(normalized)) return normalized;
  if (normalized.includes('bike') || normalized.includes('scooty') || normalized.includes('moto')) return 'bike';
  if (normalized.includes('suv') || normalized.includes('xl')) return 'suv';
  if (normalized.includes('hatch')) return 'hatchback';
  if (normalized.includes('van') || normalized.includes('tempo')) return 'van';
  if (normalized.includes('lux') || normalized.includes('prem')) return 'luxury';
  return 'sedan';
};

export const buildSeatBlueprint = (rawCapacity = 4) => {
  const capacity = Math.max(1, Math.min(12, Number(rawCapacity) || 4));
  if (capacity === 1) {
    return {
      rows: 2,
      cols: 1,
      layout: [
        { r: 0, c: 0, type: 'driver' },
        { r: 1, c: 0, type: 'seat' },
      ],
    };
  }

  const cols = capacity <= 4 ? 2 : 3;
  const layout = [];
  // Front row: seat(s) + driver on the right
  for (let c = 0; c < cols - 1; c += 1) {
    layout.push({ r: 0, c, type: c === 0 && capacity >= 3 ? 'seat' : 'empty' });
  }
  layout.push({ r: 0, c: cols - 1, type: 'driver' });

  let placed = layout.filter((item) => item.type === 'seat').length;
  let r = 1;
  while (placed < capacity) {
    for (let c = 0; c < cols; c += 1) {
      if (placed < capacity) {
        layout.push({ r, c, type: 'seat' });
        placed += 1;
      } else {
        layout.push({ r, c, type: 'empty' });
      }
    }
    r += 1;
  }

  return { rows: r, cols, layout };
};

export const findPoolingVehicleForDriver = async (driver) => {
  if (!driver?._id) return null;
  const clauses = [{ driverId: driver._id }];
  if (driver.phone) {
    clauses.push({ driverPhone: String(driver.phone).trim(), userId: null });
  }
  const vehicle = await PoolingVehicle.findOne({ $or: clauses });
  if (vehicle && !vehicle.driverId) {
    vehicle.driverId = driver._id;
    await vehicle.save();
  }
  return vehicle;
};

export const ensurePoolingVehicleForDriver = async (driver, overrides = {}) => {
  const existing = await findPoolingVehicleForDriver(driver);
  const capacity = Math.max(1, Math.min(12, Number(overrides.capacity || existing?.capacity || 4)));

  if (existing) {
    let dirty = false;
    if (!existing.driverId) {
      existing.driverId = driver._id;
      dirty = true;
    }
    if (overrides.capacity && Number(existing.capacity) !== capacity) {
      existing.capacity = capacity;
      existing.blueprint = buildSeatBlueprint(capacity);
      dirty = true;
    }
    if (!existing.poolingEnabled) {
      existing.poolingEnabled = true;
      dirty = true;
    }
    if (dirty) await existing.save();
    return existing;
  }

  const rawNumber = String(overrides.vehicleNumber || driver.vehicleNumber || '').trim().toUpperCase();
  const vehicleNumber = rawNumber || `DRV-${String(driver._id).slice(-6).toUpperCase()}`;

  const byPlate = await PoolingVehicle.findOne({ vehicleNumber });
  if (byPlate) {
    if (!byPlate.driverId && (!byPlate.driverPhone || byPlate.driverPhone === driver.phone)) {
      byPlate.driverId = driver._id;
      byPlate.driverName = driver.name || byPlate.driverName;
      byPlate.driverPhone = driver.phone || byPlate.driverPhone;
      byPlate.poolingEnabled = true;
      await byPlate.save();
      return byPlate;
    }
    throw new ApiError(409, `Vehicle number ${vehicleNumber} is already registered for pooling`);
  }

  const vehicleName =
    String(overrides.name || `${driver.vehicleMake || ''} ${driver.vehicleModel || ''}`).trim() ||
    `${driver.name || 'Driver'} Pooling Car`;

  return PoolingVehicle.create({
    ownerId: driver.owner_id || null,
    driverId: driver._id,
    name: vehicleName,
    vehicleModel: String(overrides.vehicleModel || driver.vehicleModel || vehicleName).trim(),
    vehicleNumber,
    driverName: String(driver.name || '').trim(),
    driverPhone: String(driver.phone || '').trim(),
    approve: driver.approve !== false,
    color: String(overrides.color || driver.vehicleColor || '').trim(),
    capacity,
    vehicleType: mapToPoolingVehicleType(overrides.vehicleType || driver.vehicleType),
    blueprint: buildSeatBlueprint(capacity),
    images: driver.vehicleImage ? [driver.vehicleImage] : [],
    status: driver.approve !== false ? 'active' : 'pending',
    poolingEnabled: true,
  });
};

// Fields that change what the vehicle is. Editing one of these on an approved
// vehicle sends it back for review; colour and photos do not.
const CRITICAL_VEHICLE_FIELDS = ['vehicleNumber', 'vehicleType', 'capacity'];

const cleanUrl = (v) => String(v || '').trim();
const cleanDocuments = (input = {}, current = {}) => ({
  rcImage: cleanUrl(input.rcImage ?? current.rcImage),
  licenseImage: cleanUrl(input.licenseImage ?? current.licenseImage),
  insuranceImage: cleanUrl(input.insuranceImage ?? current.insuranceImage),
  vehicleImages: (Array.isArray(input.vehicleImages) ? input.vehicleImages : current.vehicleImages || [])
    .map(cleanUrl).filter(Boolean).slice(0, 6),
});

export const isHostVehicleApproved = (vehicle) =>
  Boolean(vehicle) &&
  (vehicle.approvalStatus || 'approved') === 'approved' &&
  vehicle.approve !== false &&
  vehicle.status === 'active' &&
  vehicle.poolingEnabled !== false;

const notifyHost = (userId, title, body) =>
  sendPushNotificationToEntities({ userIds: [String(userId)], title, body, data: { type: 'pooling_vehicle' } }).catch(() => {});

/**
 * A user's own vehicle, submitted for admin review. Never creates an offer and
 * never approves: only the admin approve action can do that.
 */
export const submitPoolingVehicleForUser = async (user, details = {}) => {
  const rawNumber = String(details.vehicleNumber || '').trim().toUpperCase();
  const existing = await PoolingVehicle.findOne({ userId: user._id });
  const vehicleNumber = rawNumber || existing?.vehicleNumber || '';
  if (!vehicleNumber) throw new ApiError(400, 'Vehicle number is required');

  const taken = await PoolingVehicle.findOne({ vehicleNumber, _id: { $ne: existing?._id } }).select('_id').lean();
  if (taken) throw new ApiError(409, `Vehicle number ${vehicleNumber} is already registered`);

  const capacity = Math.max(1, Math.min(8, Number(details.capacity || details.seats || existing?.capacity || 3)));
  const vehicleName = String(details.vehicleName || details.vehicleModel || existing?.name || `${user.name || 'Rider'}'s Car`).trim();
  const vehicleModel = String(details.vehicleModel || vehicleName).trim();
  const vehicleType = mapToPoolingVehicleType(details.vehicleType || existing?.vehicleType);
  const documents = cleanDocuments(details.documents || details, existing?.documents || {});
  if (!documents.rcImage || !documents.licenseImage) {
    throw new ApiError(400, 'RC and driving licence photos are required');
  }

  if (!existing) {
    return PoolingVehicle.create({
      userId: user._id,
      name: vehicleName,
      vehicleModel,
      vehicleNumber,
      driverName: String(user.name || '').trim(),
      driverPhone: String(user.phone || '').trim(),
      color: String(details.color || '').trim(),
      capacity,
      vehicleType,
      blueprint: buildSeatBlueprint(capacity),
      images: documents.vehicleImages,
      documents,
      approvalStatus: 'pending',
      approve: false,
      status: 'pending',
      poolingEnabled: false,
    });
  }

  const wasApproved = isHostVehicleApproved(existing);
  const critical = vehicleNumber !== existing.vehicleNumber || vehicleType !== existing.vehicleType || capacity !== Number(existing.capacity);
  existing.name = vehicleName;
  existing.vehicleModel = vehicleModel;
  existing.vehicleNumber = vehicleNumber;
  existing.color = String(details.color ?? existing.color ?? '').trim();
  existing.capacity = capacity;
  existing.blueprint = buildSeatBlueprint(capacity);
  existing.vehicleType = vehicleType;
  existing.driverName = String(user.name || existing.driverName || '').trim();
  existing.driverPhone = String(user.phone || existing.driverPhone || '').trim();
  existing.documents = documents;
  existing.images = documents.vehicleImages;

  // Approved + minor edit: stays approved. Anything else goes back to review,
  // but a block (inactive) is never lifted by an edit.
  const needsReview = existing.approvalStatus === 'rejected' || existing.approvalStatus === 'pending' || (wasApproved && critical);
  const blocked = existing.status === 'inactive' && existing.approvalStatus !== 'rejected';
  if (needsReview && !blocked) {
    existing.approvalStatus = 'pending';
    existing.approve = false;
    existing.status = 'pending';
    existing.poolingEnabled = false;
    existing.rejectionReason = '';
  }
  await existing.save();
  if (wasApproved && needsReview) await pauseUserRoutesAndRefund(user._id, 'pool-veh-edit');
  return existing;
};

export const createPoolingOfferRoute = async ({
  createdByRole,
  createdByUserId = null,
  createdByDriverId = null,
  vehicle,
  payload = {},
}) => {
  const originLabel = String(payload.originLabel || payload.from || '').trim();
  const destinationLabel = String(payload.destinationLabel || payload.to || '').trim();
  const farePerSeat = Number(payload.farePerSeat || payload.pricePerSeat || 0);
  const departureTime = String(payload.departureTime || '').trim();
  const arrivalTime = String(payload.arrivalTime || '').trim();
  const travelDate = String(payload.travelDate || payload.date || '').trim();
  const description = String(payload.description || '').trim();
  const routeDistanceKm = Math.max(0, Number(payload.routeDistanceKm || 0));

  if (!originLabel || !destinationLabel) {
    throw new ApiError(400, 'Origin and destination are required');
  }
  if (!Number.isFinite(farePerSeat) || farePerSeat <= 0) {
    throw new ApiError(400, 'farePerSeat must be greater than 0');
  }
  if (!/^\d{1,2}:\d{2}$/.test(departureTime)) {
    throw new ApiError(400, 'departureTime must be in HH:MM format');
  }
  if (createdByRole === 'user' && !/^\d{4}-\d{2}-\d{2}$/.test(travelDate)) {
    throw new ApiError(400, 'travelDate (YYYY-MM-DD) is required');
  }
  if (travelDate && !/^\d{4}-\d{2}-\d{2}$/.test(travelDate)) {
    throw new ApiError(400, 'travelDate must be in YYYY-MM-DD format');
  }
  if (travelDate) {
    const depTs = departureTimestamp(travelDate, departureTime);
    if (depTs && depTs <= Date.now()) {
      throw new ApiError(400, 'Departure date and time must be in the future');
    }
  }

  const rawStops = Array.isArray(payload.stops) ? payload.stops.filter((s) => String(s?.name || '').trim()) : [];
  const startStop = {
    id: 'p1',
    name: originLabel,
    address: String(payload.originAddress || originLabel).trim(),
    stopType: 'pickup',
    sequence: 1,
    etaMinutes: 0,
    kmFromStart: 0,
  };
  const midStops = rawStops.map((s, idx) => ({
    id: `m${idx + 1}`,
    name: String(s.name).trim(),
    address: String(s.address || s.name).trim(),
    stopType: 'both',
    sequence: idx + 2,
    etaMinutes: Number(s.etaMinutes || (idx + 1) * 30),
    kmFromStart: routeDistanceKm > 0 ? Number(s.kmFromStart || 0) : 0,
  }));
  const endStop = {
    id: 'd1',
    name: destinationLabel,
    address: String(payload.destinationAddress || destinationLabel).trim(),
    stopType: 'drop',
    sequence: midStops.length + 2,
    etaMinutes: Number(payload.etaMinutes || (midStops.length + 1) * 60),
    kmFromStart: routeDistanceKm,
  };

  const pickupPoints = [startStop, ...midStops];
  const dropPoints = [...midStops, endStop];
  const stops = [startStop, ...midStops, endStop];

  const schedule = {
    id: 's1',
    label: travelDate ? `Offer ${travelDate}` : 'Daily Ride',
    departureTime: departureTime.padStart(5, '0'),
    arrivalTime: arrivalTime ? arrivalTime.padStart(5, '0') : '',
    activeDays: Array.isArray(payload.activeDays) ? payload.activeDays : [],
    status: 'active',
  };

  return PoolingRoute.create({
    routeName: String(payload.routeName || `${originLabel} to ${destinationLabel}`).trim(),
    routeCode: `${createdByRole.toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    originLabel,
    destinationLabel,
    description,
    assignedVehicleTypeIds: [vehicle._id],
    pickupPoints,
    dropPoints,
    stops,
    schedules: [schedule],
    routeDistanceKm,
    farePerSeat,
    maxSeatsPerBooking: Math.max(1, Number(payload.maxSeatsPerBooking || vehicle.capacity || 4)),
    maxAdvanceBookingHours: 720,
    boardingBufferMinutes: 10,
    status: 'active',
    active: true,
    poolingRules: {
      allowInstantBooking:
        payload.allowInstantBooking !== undefined
          ? Boolean(payload.allowInstantBooking)
          : createdByRole === 'admin',
    },
    createdByRole,
    createdByUserId,
    createdByDriverId,
    offerDate: travelDate || '',
  });
};

export const departureTimestamp = (travelDate, departureTime) => {
  if (!travelDate || !/^\d{4}-\d{2}-\d{2}$/.test(String(travelDate).trim())) return null;
  const [hh = '00', mm = '00'] = String(departureTime || '00:00').split(':');
  const parsed = new Date(`${String(travelDate).trim()}T${hh.padStart(2, '0')}:${mm.padStart(2, '0')}:00+05:30`);
  return Number.isNaN(parsed.getTime()) ? null : parsed.getTime();
};

export const isOfferDeparturePassed = (route, graceMinutes = 0) => {
  const offerDate = String(route?.offerDate || '').trim();
  if (!offerDate) return false;
  const dep = departureTimestamp(offerDate, route?.schedules?.[0]?.departureTime || '23:59');
  if (!dep) return false;
  return Date.now() > dep + Math.max(0, Number(graceMinutes || 0)) * 60000;
};

/** Pauses every active offer of a host and refunds open bookings to riders' wallets. */
export const pauseUserRoutesAndRefund = async (userId, refPrefix = 'pool-user-del') => {
  const routes = await PoolingRoute.find({ createdByUserId: userId, createdByRole: 'user' }).select('_id').lean();
  const routeIds = routes.map((r) => r._id);
  if (routeIds.length > 0) {
    await PoolingRoute.updateMany(
      { _id: { $in: routeIds } },
      { $set: { status: 'paused', active: false } },
    );

    const activeBookings = await PoolingBooking.find({
      route: { $in: routeIds },
      bookingStatus: { $in: ['pending', 'confirmed'] },
    }).lean();

    for (const b of activeBookings) {
      const claimed = await PoolingBooking.findOneAndUpdate(
        { _id: b._id, bookingStatus: { $in: ['pending', 'confirmed'] } },
        {
          $set: {
            bookingStatus: 'cancelled',
            cancelledAt: new Date(),
            cancelledBy: 'system',
            refundAmount: Number(b.fare || 0),
            refundTo: Number(b.fare || 0) > 0 ? 'wallet' : '',
          },
        },
      );
      if (!claimed) continue;
      await PoolingSeatReservation.deleteMany({ booking: b._id });
      if (Number(b.fare || 0) > 0) {
        await UserWallet.findOneAndUpdate(
          { userId: b.user },
          {
            $inc: { balance: Number(b.fare || 0) },
            $push: {
              transactions: {
                kind: 'credit',
                amount: Number(b.fare || 0),
                title: `Pooling refund (${b.bookingId})`,
                referenceKey: `${refPrefix}-${b._id}`,
              },
            },
            $setOnInsert: { userId: b.user },
          },
          { upsert: true },
        );
      }
    }
  }
};


export const cleanupPoolingForDeletedUser = async (userId) => {
  if (!userId) return;
  await PoolingVehicle.updateMany(
    { userId },
    { $set: { status: 'inactive', approve: false, poolingEnabled: false } },
  );
  await pauseUserRoutesAndRefund(userId);
};

export const cleanupPoolingForDeletedDriver = async (driverId) => {
  if (!driverId) return;
  await PoolingVehicle.updateMany(
    { driverId },
    { $set: { status: 'inactive', approve: false, poolingEnabled: false } },
  );
  await PoolingRoute.updateMany(
    { createdByDriverId: driverId, createdByRole: 'driver' },
    { $set: { status: 'paused', active: false } },
  );
};
