// One trips history endpoint for the driver app: city rides, outstation, parcel delivery,
// car pooling trips and event fleet jobs in one sorted, paginated feed.
import { asyncHandler } from '../../../../utils/asyncHandler.js';
import { ApiError } from '../../../../utils/ApiError.js';
import { Driver } from '../models/Driver.js';
import { PoolingVehicle } from '../../admin/models/PoolingVehicle.js';
import { EventBooking } from '../../event/models/eventModels.js';
import { findPoolingVehicleForDriver } from '../../services/poolingOfferService.js';
import { listRideHistoryForIdentity } from '../../services/rideService.js';
import { listDriverTrips } from '../../services/poolingTripService.js';
import { serializeForDriver } from '../../event/services/eventService.js';

const CATEGORIES = new Set(['all', 'rides', 'pooling', 'events']);
const STATUSES = new Set(['all', 'completed', 'cancelled']);
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const parsePoolingSortDate = (travelDate, departureTime) => {
  if (!travelDate || !/^\d{4}-\d{2}-\d{2}$/.test(String(travelDate))) return null;
  const hhmm = /^\d{1,2}:\d{2}/.test(String(departureTime || ''))
    ? String(departureTime).slice(0, 5).padStart(5, '0')
    : '00:00';
  const parsed = new Date(`${travelDate}T${hhmm}:00+05:30`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const mapRideEntry = (ride) => {
  const st = String(ride.serviceType || '').toLowerCase();
  const isParcel = st === 'parcel' || Boolean(ride.parcel?.category);
  const [subCategory, serviceLabel] = isParcel
    ? ['delivery', 'Delivery']
    : ['intercity', 'outstation'].includes(st)
      ? ['outstation', 'Outstation']
      : ['ride', 'City Ride'];

  const statusLower = String(ride.status || '').toLowerCase();
  const isCompleted = statusLower === 'completed';
  const isCancelled = statusLower === 'cancelled';
  const driverEarnings = Number(ride.driverEarnings || 0);
  const fare = Number(ride.fare || 0);
  const sortDate = ride.completedAt || ride.createdAt || null;

  return {
    id: `ride_${ride.rideId}`,
    category: 'ride',
    subCategory,
    serviceLabel,
    status: statusLower,
    statusLabel: String(ride.status || '').toUpperCase(),
    isCompleted,
    isCancelled,
    pickup: ride.pickupAddress || '',
    drop: ride.dropAddress || '',
    subtitle: ride.user?.name || 'Rider',
    amount: round2(driverEarnings > 0 ? driverEarnings : fare),
    isNotEarned: isCancelled && driverEarnings <= 0,
    sortDate,
    refId: String(ride.rideId),
    meta: {},
    raw: ride,
  };
};

const mapPoolingEntry = (trip) => {
  const statusLower = String(trip.status || 'scheduled').toLowerCase();
  const isCompleted = statusLower === 'completed';
  const isCancelled = statusLower === 'expired';
  const settled = Number(trip.totals?.settledDriverEarning || 0);
  const estimated = Number(trip.totals?.estimatedDriverEarning || 0);
  const passengerSum = (trip.passengers || [])
    .filter((p) => ['confirmed', 'boarded', 'completed'].includes(p.status))
    .reduce((sum, p) => sum + Number(p.driverEarning || 0), 0);
  const earning = settled > 0 ? settled : (estimated > 0 ? estimated : passengerSum);
  const bookedSeats = Number(trip.seatsBooked || 0) > 0
    ? Number(trip.seatsBooked)
    : (trip.passengers || [])
        .filter((p) => ['confirmed', 'boarded', 'completed'].includes(p.status))
        .reduce((sum, p) => sum + Number(p.seats || 0), 0);

  return {
    id: `pool_${trip.key}`,
    category: 'pooling',
    subCategory: 'pooling',
    serviceLabel: 'Car Pooling',
    status: statusLower,
    statusLabel: statusLower.toUpperCase(),
    isCompleted,
    isCancelled,
    pickup: trip.origin || trip.routeName || 'Car Pooling',
    drop: trip.destination || trip.routeName || '',
    subtitle: `${bookedSeats}/${trip.seatsInVehicle || 4} seats · ${(trip.passengers || []).length} booking(s)`,
    amount: round2(earning),
    isNotEarned: isCancelled && earning <= 0,
    sortDate: parsePoolingSortDate(trip.travelDate, trip.departureTime),
    refId: String(trip.key),
    meta: {
      routeId: trip.routeId,
      scheduleId: trip.scheduleId,
      travelDate: trip.travelDate,
      departureTime: trip.departureTime,
    },
    raw: trip,
  };
};

const mapEventEntry = (job, bookingCreatedAt) => {
  const isDeclined = job.driverStatus === 'rejected';
  const bookingStatus = String(job.bookingStatus || '').toLowerCase();
  const isCompleted = bookingStatus === 'completed';
  const isCancelled = isDeclined || bookingStatus === 'cancelled';
  const title = job.eventTypeName || 'Event';
  const vehicle = job.vehicle?.number || job.vehicle?.name || '';

  return {
    id: `event_${job.assignmentId}`,
    category: 'event',
    subCategory: 'event',
    serviceLabel: 'Event',
    status: isDeclined ? 'declined' : bookingStatus,
    statusLabel: isDeclined ? 'DECLINED' : bookingStatus.toUpperCase(),
    isCompleted,
    isCancelled,
    pickup: job.pickup?.address || title,
    drop: job.drop?.address || job.bookingCode || '',
    subtitle: vehicle ? `${title} · ${vehicle}` : title,
    amount: round2(job.earning),
    isNotEarned: isCancelled,
    sortDate: job.tripEndedAt || job.endAt || job.startAt || bookingCreatedAt || null,
    refId: String(job.assignmentId),
    meta: { bookingCode: job.bookingCode },
    raw: job,
  };
};

const matchesStatus = (entry, status) => {
  if (status === 'completed') return entry.isCompleted;
  if (status === 'cancelled') return entry.isCancelled;
  return true;
};

export const getUnifiedDriverHistory = asyncHandler(async (req, res) => {
  const category = CATEGORIES.has(String(req.query.category || '').toLowerCase())
    ? String(req.query.category).toLowerCase()
    : 'all';
  const status = STATUSES.has(String(req.query.status || '').toLowerCase())
    ? String(req.query.status).toLowerCase()
    : 'all';
  const page = Math.max(1, Math.trunc(Number(req.query.page)) || 1);
  const limit = Math.min(100, Math.max(1, Math.trunc(Number(req.query.limit)) || 20));
  const fetchLimit = Math.min(500, Math.max(150, page * limit + 30));

  let driver = null;
  let vehicle = null;
  if (req.auth.role === 'pooling_driver') {
    vehicle = await PoolingVehicle.findById(req.auth.sub).select('_id').lean();
    if (!vehicle) throw new ApiError(404, 'Pooling vehicle not found');
  } else {
    driver = await Driver.findById(req.auth.sub).lean();
    if (!driver) throw new ApiError(404, 'Driver not found');
    vehicle = await findPoolingVehicleForDriver(driver); // null when pooling is not enabled
  }

  const driverId = driver?._id;

  const [ridesPage, poolingTrips, eventBookings] = await Promise.all([
    driverId
      ? listRideHistoryForIdentity({
          role: 'driver',
          entityId: driverId,
          limit: fetchLimit,
          page: 1,
          category: 'all',
          status,
          maxLimit: 500,
        })
      : { results: [], pagination: { total: 0 } },
    vehicle ? listDriverTrips({ vehicleId: String(vehicle._id), sinceDays: null }) : [],
    driverId
      ? EventBooking.find({
          'assignments.driverId': driverId,
          status: { $in: ['assigned', 'confirmed', 'ongoing', 'completed', 'cancelled'] },
        })
          .sort({ startAt: -1 })
          .limit(fetchLimit)
      : [],
  ]);

  const rideEntries = (ridesPage.results || []).map(mapRideEntry).filter((e) => matchesStatus(e, status));
  const poolingEntries = (poolingTrips || []).map(mapPoolingEntry).filter((e) => matchesStatus(e, status));
  const eventEntries = (eventBookings || [])
    .flatMap((b) => serializeForDriver(b, driverId).map((job) => mapEventEntry(job, b.createdAt)))
    .filter((e) => matchesStatus(e, status));

  const ridesCount = Number(ridesPage.pagination?.total ?? rideEntries.length);
  const counts = {
    all: ridesCount + poolingEntries.length + eventEntries.length,
    rides: ridesCount,
    pooling: poolingEntries.length,
    events: eventEntries.length,
  };

  let combined;
  if (category === 'rides') {
    combined = rideEntries;
  } else if (category === 'pooling') {
    combined = poolingEntries;
  } else if (category === 'events') {
    combined = eventEntries;
  } else {
    combined = [...rideEntries, ...poolingEntries, ...eventEntries];
  }

  combined.sort((a, b) => {
    const ta = a.sortDate ? new Date(a.sortDate).getTime() : 0;
    const tb = b.sortDate ? new Date(b.sortDate).getTime() : 0;
    return tb - ta;
  });

  const total = category === 'rides' ? ridesCount : category === 'all' ? counts.all : combined.length;
  const items = combined.slice((page - 1) * limit, page * limit);

  res.json({
    success: true,
    message: 'Unified trips history fetched',
    data: {
      counts,
      items,
      pagination: {
        page,
        limit,
        total,
        hasNextPage: page * limit < Math.max(combined.length, items.length) && page * limit < total,
      },
    },
  });
});
