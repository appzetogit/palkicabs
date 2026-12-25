import { findPage, searchRegex } from '../../../../utils/paginate.js';
import { PoolingVehicle } from '../models/PoolingVehicle.js';
import { PoolingBooking } from '../models/PoolingBooking.js';
import { PoolingRoute } from '../models/PoolingRoute.js';
import { PoolingSeatReservation } from '../models/PoolingSeatReservation.js';
import { User } from '../../user/models/User.js';
import { Driver } from '../../driver/models/Driver.js';
import { ApiError } from '../../../../utils/ApiError.js';
import { asyncHandler } from '../../../../utils/asyncHandler.js';
import { uploadDataUrl } from '../../../../utils/fileUpload.js';
import { pauseUserRoutesAndRefund } from '../../services/poolingOfferService.js';
import { sendPushNotificationToEntities } from '../../services/pushNotificationService.js';

const ok = (res, data, message) => res.status(200).json({ success: true, data, message });
const created = (res, data, message) => res.status(201).json({ success: true, data, message });

const clampPercentage = (value, fallback = 0) => {
  const numericValue = Number(value);
  const safeValue = Number.isFinite(numericValue) ? numericValue : Number(fallback || 0);
  return Math.min(100, Math.max(0, safeValue));
};

const toTrimmedString = (value, fallback = '') =>
  String(value ?? fallback)
    .trim();

const toOptionalTrimmedString = (value, fallback = '') => {
  const normalized = toTrimmedString(value, fallback);
  return normalized || fallback;
};

const normalizeBlueprint = (blueprint = {}) => {
  const rows = Math.max(1, Number(blueprint?.rows || 0) || 1);
  const cols = Math.max(1, Number(blueprint?.cols || 0) || 1);
  const layout = Array.isArray(blueprint?.layout)
    ? blueprint.layout
        .map((item) => ({
          r: Number(item?.r || 0),
          c: Number(item?.c || 0),
          type: ['seat', 'empty', 'driver'].includes(String(item?.type || ''))
            ? String(item.type)
            : 'empty',
        }))
        .filter((item) => item.r >= 0 && item.c >= 0)
    : [];

  return { rows, cols, layout };
};

const serializePoolingVehicle = (vehicle) => {
  const item = typeof vehicle?.toObject === 'function' ? vehicle.toObject() : vehicle;
  return {
    ...item,
    adminCommissionPercentage: clampPercentage(item?.adminCommissionPercentage),
    driverCommissionPercentage: clampPercentage(item?.adminCommissionPercentage),
    ownerCommissionPercentage: clampPercentage(item?.ownerCommissionPercentage),
    serviceTaxPercentage: clampPercentage(item?.serviceTaxPercentage),
    capacity: Math.max(1, Number(item?.capacity || 1)),
    blueprint: normalizeBlueprint(item?.blueprint),
    images: Array.isArray(item?.images) ? item.images.filter(Boolean) : [],
    poolingEnabled: item?.poolingEnabled !== false,
  };
};

const buildAdminPoolingVehiclePayload = (payload = {}, existing = {}) => ({
  name: toOptionalTrimmedString(payload.name, existing.name || ''),
  vehicleModel: toOptionalTrimmedString(payload.vehicleModel, existing.vehicleModel || ''),
  vehicleNumber: toOptionalTrimmedString(payload.vehicleNumber, existing.vehicleNumber || ''),
  driverName: toTrimmedString(payload.driverName, existing.driverName || ''),
  driverPhone: toTrimmedString(payload.driverPhone, existing.driverPhone || ''),
  color: toTrimmedString(payload.color, existing.color || ''),
  capacity: Math.max(1, Number(payload.capacity ?? existing.capacity ?? 1) || 1),
  adminCommissionPercentage: clampPercentage(
    payload.driverCommissionPercentage ?? payload.adminCommissionPercentage,
    existing.adminCommissionPercentage ?? 0,
  ),
  ownerCommissionPercentage: clampPercentage(
    payload.ownerCommissionPercentage,
    existing.ownerCommissionPercentage ?? 0,
  ),
  serviceTaxPercentage: clampPercentage(
    payload.serviceTaxPercentage,
    existing.serviceTaxPercentage ?? 0,
  ),
  vehicleType: ['bike', 'sedan', 'hatchback', 'suv', 'van', 'luxury'].includes(String(payload.vehicleType || existing.vehicleType || ''))
    ? String(payload.vehicleType || existing.vehicleType || 'sedan')
    : 'sedan',
  blueprint: normalizeBlueprint(payload.blueprint ?? existing.blueprint),
  images: Array.isArray(payload.images)
    ? payload.images.filter(Boolean)
    : Array.isArray(existing.images)
      ? existing.images.filter(Boolean)
      : [],
  status: ['pending', 'active', 'inactive', 'maintenance'].includes(String(payload.status || existing.status || ''))
    ? String(payload.status || existing.status || 'active')
    : 'active',
  approve: payload.approve ?? existing.approve ?? true,
  poolingEnabled: payload.poolingEnabled ?? existing.poolingEnabled ?? true,
});

// --- Pooling Vehicles ---

export const getPoolingVehicles = asyncHandler(async (req, res) => {
  const query = {};
  const approveQuery = String(req.query.approve ?? '').trim().toLowerCase();
  const statusQuery = String(req.query.status ?? '').trim().toLowerCase();
  const search = String(req.query.search || '').trim();

  if (approveQuery === 'true') {
    query.approve = true;
  } else if (approveQuery === 'false') {
    query.approve = false;
  }

  if (statusQuery) {
    query.status = statusQuery;
  }

  const reviewQuery = String(req.query.approvalStatus ?? '').trim().toLowerCase();
  if (['pending', 'approved', 'rejected'].includes(reviewQuery)) {
    query.approvalStatus = reviewQuery;
  }

  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { vehicleModel: { $regex: search, $options: 'i' } },
      { vehicleNumber: { $regex: search, $options: 'i' } },
      { driverName: { $regex: search, $options: 'i' } },
      { driverPhone: { $regex: search, $options: 'i' } },
    ];
  }

  const vehicles = await PoolingVehicle.find(query).sort({ createdAt: -1 }).lean();

  const userIds = [...new Set(vehicles.map((v) => v.userId).filter(Boolean).map(String))];
  const driverIds = [...new Set(vehicles.map((v) => v.driverId).filter(Boolean).map(String))];
  const [activeUsers, activeDrivers] = await Promise.all([
    userIds.length
      ? User.find({ _id: { $in: userIds }, deletedAt: null, active: { $ne: false }, isActive: { $ne: false } }).select('_id').lean()
      : [],
    driverIds.length
      ? Driver.find({ _id: { $in: driverIds }, deletedAt: null }).select('_id').lean()
      : [],
  ]);
  const activeUserSet = new Set(activeUsers.map((u) => String(u._id)));
  const activeDriverSet = new Set(activeDrivers.map((d) => String(d._id)));

  const orphanVehicleIds = [];
  const visibleVehicles = vehicles.filter((v) => {
    if (v.userId && !activeUserSet.has(String(v.userId))) {
      orphanVehicleIds.push(v._id);
      return false;
    }
    if (v.driverId && !activeDriverSet.has(String(v.driverId))) {
      orphanVehicleIds.push(v._id);
      return false;
    }
    return true;
  });

  if (orphanVehicleIds.length) {
    await PoolingVehicle.updateMany(
      { _id: { $in: orphanVehicleIds }, status: { $ne: 'inactive' } },
      { $set: { status: 'inactive', approve: false, poolingEnabled: false } },
    ).catch(() => {});
  }

  return ok(res, visibleVehicles.map(serializePoolingVehicle), 'Pooling vehicles fetched successfully');
});

export const createPoolingVehicle = asyncHandler(async (req, res) => {
  const vehicle = await PoolingVehicle.create(
    buildAdminPoolingVehiclePayload(req.body, {
      approve: true,
      poolingEnabled: true,
      status: 'active',
    }),
  );
  return created(res, serializePoolingVehicle(vehicle), 'Pooling vehicle created successfully');
});

export const updatePoolingVehicle = asyncHandler(async (req, res) => {
  const existingVehicle = await PoolingVehicle.findById(req.params.id);
  if (!existingVehicle) throw new ApiError(404, 'Vehicle not found');

  const usable = (v) => v.approve !== false && v.status === 'active' && v.poolingEnabled !== false;
  const wasUsable = usable(existingVehicle);
  existingVehicle.set(buildAdminPoolingVehiclePayload(req.body, existingVehicle.toObject()));
  if (existingVehicle.userId && existingVehicle.approve !== false && existingVehicle.approvalStatus !== 'approved' && existingVehicle.status === 'active') {
    existingVehicle.approvalStatus = 'approved'; // admin enabled it by hand
  }
  const vehicle = await existingVehicle.save();
  if (!vehicle) throw new ApiError(404, 'Vehicle not found');
  // A blocked host vehicle must not leave live offers and paid riders behind.
  if (vehicle.userId && wasUsable && !usable(vehicle)) {
    await pauseUserRoutesAndRefund(vehicle.userId, 'pool-veh-block');
    notifyHost(vehicle.userId, 'Vehicle blocked', 'Your pooling vehicle was blocked by admin. Your offers are paused and riders refunded.');
  }
  return ok(res, serializePoolingVehicle(vehicle), 'Pooling vehicle updated successfully');
});

export const deletePoolingVehicle = asyncHandler(async (req, res) => {
  const vehicle = await PoolingVehicle.findByIdAndDelete(req.params.id);
  if (!vehicle) throw new ApiError(404, 'Vehicle not found');
  return ok(res, null, 'Pooling vehicle deleted successfully');
});

const notifyHost = (userId, title, body) =>
  sendPushNotificationToEntities({ userIds: [String(userId)], title, body, data: { type: 'pooling_vehicle' } }).catch(() => {});

export const approvePoolingVehicle = asyncHandler(async (req, res) => {
  const vehicle = await PoolingVehicle.findByIdAndUpdate(
    req.params.id,
    {
      approve: true,
      approvalStatus: 'approved',
      rejectionReason: '',
      reviewedBy: String(req.auth?.sub || ''),
      reviewedAt: new Date(),
      status: 'active',
      poolingEnabled: true,
    },
    { returnDocument: 'after' },
  );

  if (!vehicle) {
    throw new ApiError(404, 'Vehicle not found');
  }
  if (vehicle.userId) notifyHost(vehicle.userId, 'Vehicle approved', 'Your vehicle is approved. You can now offer pooling rides.');

  return ok(res, serializePoolingVehicle(vehicle), 'Pooling vehicle approved successfully');
});

export const rejectPoolingVehicle = asyncHandler(async (req, res) => {
  const reason = toTrimmedString(req.body?.reason);
  if (!reason) throw new ApiError(400, 'A rejection reason is required');

  const vehicle = await PoolingVehicle.findByIdAndUpdate(
    req.params.id,
    {
      approve: false,
      approvalStatus: 'rejected',
      rejectionReason: reason,
      reviewedBy: String(req.auth?.sub || ''),
      reviewedAt: new Date(),
      status: 'inactive',
      poolingEnabled: false,
    },
    { returnDocument: 'after' },
  );
  if (!vehicle) throw new ApiError(404, 'Vehicle not found');

  if (vehicle.userId) {
    await pauseUserRoutesAndRefund(vehicle.userId, 'pool-veh-reject');
    notifyHost(vehicle.userId, 'Vehicle rejected', `Your vehicle was rejected: ${reason}`);
  }
  return ok(res, serializePoolingVehicle(vehicle), 'Pooling vehicle rejected');
});

// --- Pooling Bookings ---

export const getPoolingBookings = asyncHandler(async (req, res) => {
  const filter = {};
  const { status, payment } = req.query;
  if (status && status !== 'all') filter.bookingStatus = String(status);
  if (payment && payment !== 'all') filter.paymentStatus = String(payment);

  const search = searchRegex(req.query.search);
  if (search) {
    const [users, routes] = await Promise.all([
      User.find({ $or: [{ name: search }, { phone: search }] }).select('_id').lean(),
      PoolingRoute.find({ routeName: search }).select('_id').lean(),
    ]);
    filter.$or = [
      { bookingId: search },
      { bookingStatus: search },
      { user: { $in: users.map((user) => user._id) } },
      { route: { $in: routes.map((route) => route._id) } },
    ];
  }

  const page = await findPage(PoolingBooking, filter, req.query, (find) =>
    find
      .populate('user', 'name phone email')
      .populate('route', 'routeName originLabel destinationLabel')
      .populate('vehicle', 'name vehicleNumber driverName driverPhone'));
  // Unpaged callers keep the plain array they have always received.
  return ok(res, page.paginator ? page : page.results, 'Pooling bookings fetched successfully');
});

export const updatePoolingBookingStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['confirmed', 'boarded', 'cancelled', 'completed', 'no_show'].includes(String(status || ''))) {
    throw new ApiError(400, 'Invalid booking status');
  }
  const booking = await PoolingBooking.findByIdAndUpdate(
    req.params.id,
    { bookingStatus: status },
    { returnDocument: 'after' }
  );
  if (!booking) throw new ApiError(404, 'Booking not found');

  if (['cancelled', 'no_show'].includes(String(status || '').toLowerCase())) {
    await PoolingSeatReservation.deleteMany({ booking: booking._id });
  }

  return ok(res, booking, 'Booking status updated successfully');
});

// --- Routes & Stops (Already mostly handled, but adding placeholders for consistency) ---

export const getPoolingRoutes = asyncHandler(async (req, res) => {
  const routes = await PoolingRoute.find().sort({ createdAt: -1 });
  return ok(res, routes, 'Pooling routes fetched successfully');
});

// --- Common Upload ---

export const uploadImage = asyncHandler(async (req, res) => {
  const { image } = req.body;
  if (!image) throw new ApiError(400, 'Image data is required');

  const result = await uploadDataUrl({
    dataUrl: image,
    publicIdPrefix: 'pooling-vehicle',
  });

  return ok(res, { url: result.secureUrl }, 'Image uploaded successfully');
});
