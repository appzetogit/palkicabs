import { asyncHandler } from '../../../../utils/asyncHandler.js';
import { ApiError } from '../../../../utils/ApiError.js';
import { Driver } from '../models/Driver.js';
import { PoolingRoute } from '../../admin/models/PoolingRoute.js';
import { PoolingVehicle } from '../../admin/models/PoolingVehicle.js';
import {
  acceptBooking,
  boardPassenger,
  completeTrip,
  driverEarnings,
  listDriverTrips,
  rejectBooking,
  startTrip,
} from '../../services/poolingTripService.js';
import {
  createPoolingOfferRoute,
  ensurePoolingVehicleForDriver,
  findPoolingVehicleForDriver,
  isOfferDeparturePassed,
} from '../../services/poolingOfferService.js';

const ok = (res, data, message) => res.json({ success: true, data, message });
const created = (res, data, message) => res.status(201).json({ success: true, data, message });

export const resolveDriverPoolingVehicleId = async (req) => {
  const role = String(req.auth?.role || '').toLowerCase();
  if (role === 'pooling_driver') {
    return String(req.auth.sub);
  }
  if (role === 'driver') {
    const driver = await Driver.findById(req.auth.sub).lean();
    if (!driver) throw new ApiError(404, 'Driver not found');
    const vehicle = await findPoolingVehicleForDriver(driver);
    if (!vehicle) {
      throw new ApiError(404, 'Car pooling is not enabled for your vehicle yet');
    }
    return String(vehicle._id);
  }
  throw new ApiError(403, 'Driver or pooling driver access is required');
};

const tripParams = (body = {}) => {
  const routeId = String(body.routeId || '').trim();
  const scheduleId = String(body.scheduleId || '').trim();
  const travelDate = String(body.travelDate || '').trim();
  if (!routeId || !scheduleId || !/^\d{4}-\d{2}-\d{2}$/.test(travelDate)) {
    throw new ApiError(400, 'routeId, scheduleId and travelDate (YYYY-MM-DD) are required');
  }
  return { routeId, scheduleId, travelDate };
};

export const getPoolingDriverTrips = asyncHandler(async (req, res) => {
  const vehicleId = await resolveDriverPoolingVehicleId(req);
  return ok(res, await listDriverTrips({ vehicleId }), 'Trips fetched');
});

export const startPoolingDriverTrip = asyncHandler(async (req, res) => {
  const vehicleId = await resolveDriverPoolingVehicleId(req);
  return ok(res, await startTrip({ vehicleId, ...tripParams(req.body) }), 'Trip started');
});

export const boardPoolingPassenger = asyncHandler(async (req, res) => {
  const vehicleId = await resolveDriverPoolingVehicleId(req);
  return ok(res, await boardPassenger({ vehicleId, bookingId: req.params.id, otp: req.body?.otp }), 'Rider boarded');
});

export const acceptPoolingBooking = asyncHandler(async (req, res) => {
  const vehicleId = await resolveDriverPoolingVehicleId(req);
  return ok(res, await acceptBooking({ vehicleId, bookingId: req.params.id }), 'Booking request accepted');
});

export const rejectPoolingBooking = asyncHandler(async (req, res) => {
  const vehicleId = await resolveDriverPoolingVehicleId(req);
  return ok(
    res,
    await rejectBooking({ vehicleId, bookingId: req.params.id, reason: req.body?.reason }),
    'Booking request declined and refunded',
  );
});

export const completePoolingDriverTrip = asyncHandler(async (req, res) => {
  const vehicleId = await resolveDriverPoolingVehicleId(req);
  return ok(res, await completeTrip({ vehicleId, ...tripParams(req.body) }), 'Trip completed and settled');
});

export const getPoolingDriverEarnings = asyncHandler(async (req, res) => {
  const vehicleId = await resolveDriverPoolingVehicleId(req);
  return ok(res, await driverEarnings({ vehicleId }), 'Earnings fetched');
});

export const getMyPoolingProfile = asyncHandler(async (req, res) => {
  const role = String(req.auth?.role || '').toLowerCase();
  let vehicle = null;
  let driver = null;

  if (role === 'pooling_driver') {
    vehicle = await PoolingVehicle.findById(req.auth.sub).lean();
  } else if (role === 'driver') {
    driver = await Driver.findById(req.auth.sub).lean();
    if (!driver) throw new ApiError(404, 'Driver not found');
    vehicle = await findPoolingVehicleForDriver(driver);
    if (vehicle && typeof vehicle.toObject === 'function') vehicle = vehicle.toObject();
  } else {
    throw new ApiError(403, 'Driver or pooling driver access is required');
  }

  const routes = vehicle?._id
    ? await PoolingRoute.find({ assignedVehicleTypeIds: vehicle._id }).sort({ createdAt: -1 }).lean()
    : [];

  const staleIds = [];
  const enrichedRoutes = routes.map((r) => {
    const expired = r.status === 'active' && isOfferDeparturePassed(r, 30);
    if (expired) staleIds.push(r._id);
    return { ...r, effectiveStatus: expired ? 'expired' : r.status };
  });
  if (staleIds.length) {
    await PoolingRoute.updateMany(
      { _id: { $in: staleIds }, status: 'active' },
      { $set: { status: 'paused', active: false } },
    ).catch(() => {});
  }

  return ok(
    res,
    {
      enabled: Boolean(vehicle),
      role,
      vehicle: vehicle || null,
      driverVehicleDefaults: driver
        ? {
            name: `${driver.vehicleMake || ''} ${driver.vehicleModel || ''}`.trim() || driver.name,
            vehicleModel: driver.vehicleModel || '',
            vehicleNumber: driver.vehicleNumber || '',
            vehicleType: driver.vehicleType || 'sedan',
            color: driver.vehicleColor || '',
            capacity: 4,
          }
        : null,
      routes: enrichedRoutes,
    },
    'Pooling profile fetched',
  );
});

export const enableDriverPooling = asyncHandler(async (req, res) => {
  if (String(req.auth?.role || '').toLowerCase() !== 'driver') {
    throw new ApiError(403, 'Driver access is required');
  }
  const driver = await Driver.findById(req.auth.sub).lean();
  if (!driver) throw new ApiError(404, 'Driver not found');

  const vehicle = await ensurePoolingVehicleForDriver(driver, req.body || {});
  return ok(res, { enabled: true, vehicle }, 'Car pooling enabled for your vehicle');
});

export const createDriverPoolingOffer = asyncHandler(async (req, res) => {
  const role = String(req.auth?.role || '').toLowerCase();
  let vehicle = null;
  let driverId = null;

  if (role === 'driver') {
    const driver = await Driver.findById(req.auth.sub).lean();
    if (!driver) throw new ApiError(404, 'Driver not found');
    driverId = driver._id;
    vehicle = await ensurePoolingVehicleForDriver(driver, req.body || {});
  } else if (role === 'pooling_driver') {
    vehicle = await PoolingVehicle.findById(req.auth.sub);
    if (!vehicle) throw new ApiError(404, 'Pooling vehicle not found');
  } else {
    throw new ApiError(403, 'Driver or pooling driver access is required');
  }

  const route = await createPoolingOfferRoute({
    createdByRole: 'driver',
    createdByDriverId: driverId,
    vehicle,
    payload: req.body || {},
  });

  return created(res, route, 'Pooling ride published successfully');
});

export const toggleDriverPoolingOfferStatus = asyncHandler(async (req, res) => {
  const vehicleId = await resolveDriverPoolingVehicleId(req);
  const route = await PoolingRoute.findOne({
    _id: req.params.routeId,
    assignedVehicleTypeIds: vehicleId,
    createdByRole: 'driver',
  });
  if (!route) throw new ApiError(404, 'Pooling offer not found');

  const nextStatus = String(req.body?.status || '').trim().toLowerCase();
  if (!['active', 'paused'].includes(nextStatus)) {
    throw new ApiError(400, 'status must be active or paused');
  }
  route.status = nextStatus;
  route.active = nextStatus === 'active';
  await route.save();
  return ok(res, route, `Pooling offer ${nextStatus}`);
});
