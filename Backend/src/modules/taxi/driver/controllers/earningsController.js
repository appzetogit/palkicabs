// One earnings report for the driver app: rides, outstation, parcel, car pooling and events.
// Read only. The wallets stay separate (events pay into EventWallet, the rest into Driver.wallet).
import { asyncHandler } from '../../../../utils/asyncHandler.js';
import { ApiError } from '../../../../utils/ApiError.js';
import { Driver } from '../models/Driver.js';
import { Ride } from '../../user/models/Ride.js';
import { PoolingTrip } from '../../admin/models/PoolingTrip.js';
import { PoolingVehicle } from '../../admin/models/PoolingVehicle.js';
import '../../admin/models/PoolingRoute.js';
import { EventBooking, EventWallet } from '../../event/models/eventModels.js';
import { WithdrawalRequest } from '../../admin/models/WithdrawalRequest.js';
import { findPoolingVehicleForDriver } from '../../services/poolingOfferService.js';
import { syncEventWalletToDriverWallet } from '../../event/services/eventService.js';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const PERIODS = ['today', 'week', 'month'];
const CATEGORIES = { rides: 'ride', pooling: 'pooling', events: 'event' };

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/** Start of the current and previous day / week (Monday) / month in IST. */
export const periodStarts = (now = new Date()) => {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const [y, m, d] = [ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()];
  const at = (year, month, day) => new Date(Date.UTC(year, month, day) - IST_OFFSET_MS);
  const today = at(y, m, d);
  const week = new Date(today.getTime() - ((ist.getUTCDay() + 6) % 7) * DAY_MS);
  return {
    today: { from: today, previousFrom: new Date(today.getTime() - DAY_MS) },
    week: { from: week, previousFrom: new Date(week.getTime() - 7 * DAY_MS) },
    month: { from: at(y, m, 1), previousFrom: at(y, m - 1, 1) },
  };
};

const rideItems = async (driverId, since) => {
  const rides = await Ride.find({ driverId, status: 'completed', completedAt: { $gte: since } })
    .select('serviceType parcel.category pickupAddress dropAddress driverEarnings actualDistanceMeters estimatedDistanceMeters completedAt')
    .lean();
  return rides.map((ride) => {
    const [subCategory, serviceLabel] = ride.serviceType === 'parcel' || ride.parcel?.category
      ? ['delivery', 'Parcel Delivery']
      : ['intercity', 'outstation'].includes(ride.serviceType) ? ['outstation', 'Outstation'] : ['ride', 'City Ride'];
    const distanceMeters = Number(ride.actualDistanceMeters || ride.estimatedDistanceMeters || 0);
    return {
      id: `ride_${ride._id}`, category: 'ride', subCategory, serviceLabel,
      title: ride.dropAddress || ride.pickupAddress || 'Completed Trip',
      subtitle: `${(distanceMeters / 1000).toFixed(1)} km`,
      amount: round2(ride.driverEarnings), distanceMeters, completedAt: ride.completedAt,
      refId: String(ride._id), meta: {},
    };
  });
};

const poolingItems = async (vehicleId, since) => {
  if (!vehicleId) return [];
  const trips = await PoolingTrip.find({ vehicle: vehicleId, status: 'completed', completedAt: { $gte: since } })
    .populate('route', 'routeName originLabel destinationLabel routeDistanceKm')
    .lean();
  return trips.map((trip) => ({
    id: `pool_${trip._id}`, category: 'pooling', subCategory: 'pooling', serviceLabel: 'Car Pooling',
    title: trip.route?.routeName || [trip.route?.originLabel, trip.route?.destinationLabel].filter(Boolean).join(' → ') || 'Pooling trip',
    subtitle: `${trip.settlement?.riders || 0} rider(s)`,
    amount: round2(trip.settlement?.driverEarning),
    distanceMeters: Math.round(Number(trip.route?.routeDistanceKm || 0) * 1000),
    completedAt: trip.completedAt, refId: String(trip._id),
    meta: { routeId: String(trip.route?._id || ''), scheduleId: trip.scheduleId, travelDate: trip.travelDate },
  }));
};

const eventItems = async (driverId, since) => {
  if (!driverId) return [];
  const bookings = await EventBooking.find({
    status: 'completed',
    assignments: { $elemMatch: { driverId, ownerType: 'driver', settledAt: { $gte: since } } },
  }).select('code eventTypeName pickup.address drop.address distanceKm assignments').lean();

  return bookings.flatMap((b) => b.assignments
    .filter((a) => a.ownerType === 'driver' && String(a.driverId) === String(driverId) && a.settledAt >= since)
    .map((a) => ({
      id: `event_${a._id}`, category: 'event', subCategory: 'event',
      serviceLabel: b.eventTypeName ? `Event · ${b.eventTypeName}` : 'Event Booking',
      title: b.drop?.address || b.pickup?.address || b.eventTypeName || b.code,
      subtitle: `${b.code} · ${a.vehicleNumber}`,
      amount: round2(a.driverShare),
      distanceMeters: Math.round(Number(b.distanceKm || 0) * 2 * 1000), // way there + way back
      completedAt: a.settledAt, refId: String(a._id), bookingId: String(b._id),
      meta: { bookingCode: b.code },
    })));
};

const summarize = (items, { from, previousFrom }) => {
  const breakdown = Object.fromEntries(Object.keys(CATEGORIES).map((key) => [key, { earnings: 0, trips: 0, distanceMeters: 0 }]));
  const total = { totalEarnings: 0, trips: 0, distanceMeters: 0, previousEarnings: 0 };
  for (const item of items) {
    if (item.completedAt >= from) {
      const part = breakdown[item.category === 'ride' ? 'rides' : item.category === 'event' ? 'events' : 'pooling'];
      part.earnings = round2(part.earnings + item.amount);
      part.trips += 1;
      part.distanceMeters += item.distanceMeters;
      total.totalEarnings = round2(total.totalEarnings + item.amount);
      total.trips += 1;
      total.distanceMeters += item.distanceMeters;
    } else if (item.completedAt >= previousFrom) {
      total.previousEarnings = round2(total.previousEarnings + item.amount);
    }
  }
  const growthPercent = total.previousEarnings > 0
    ? Math.round(((total.totalEarnings - total.previousEarnings) / total.previousEarnings) * 100)
    : total.totalEarnings > 0 ? 100 : 0;
  return { ...total, growthPercent, breakdown };
};

export const getUnifiedDriverEarnings = asyncHandler(async (req, res) => {
  const period = PERIODS.includes(req.query.period) ? req.query.period : 'today';
  const category = CATEGORIES[req.query.category] || 'all';
  const page = Math.max(1, Math.trunc(Number(req.query.page)) || 1);
  const limit = Math.min(100, Math.max(1, Math.trunc(Number(req.query.limit)) || 50));

  let driver = null;
  let vehicle = null;
  if (req.auth.role === 'pooling_driver') {
    vehicle = await PoolingVehicle.findById(req.auth.sub).select('walletBalance driverId').lean();
    if (!vehicle) throw new ApiError(404, 'Pooling vehicle not found');
    if (vehicle.driverId) {
      driver = await Driver.findById(vehicle.driverId).lean();
    }
  } else {
    driver = await Driver.findById(req.auth.sub).lean();
    if (!driver) throw new ApiError(404, 'Driver not found');
    vehicle = await findPoolingVehicleForDriver(driver); // null when pooling is not enabled
  }

  const starts = periodStarts();
  const since = starts.month.previousFrom; // the oldest instant any of the three periods compares with
  const driverId = driver?._id;
  if (driverId) {
    await syncEventWalletToDriverWallet(driverId);
    driver = await Driver.findById(driverId).lean();
  }
  const [rides, pooling, events, eventWallet, pendingAgg] = await Promise.all([
    driverId ? rideItems(driverId, since) : [],
    poolingItems(vehicle?._id, since),
    eventItems(driverId, since),
    driverId ? EventWallet.findOne({ driverId }).select('balance').lean() : null,
    driverId
      ? WithdrawalRequest.aggregate([
          { $match: { driver_id: driver._id, status: 'pending' } },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ])
      : [],
  ]);
  const all = [...rides, ...pooling, ...events].sort((a, b) => b.completedAt - a.completedAt);

  const items = all.filter((item) => item.completedAt >= starts[period].from && (category === 'all' || item.category === category));
  const rawEarnings = round2(driver ? driver.earningsBalance : vehicle?.walletBalance);
  const pendingWithdrawal = round2(pendingAgg?.[0]?.total || 0);
  const availableEarnings = round2(Math.max(0, rawEarnings - pendingWithdrawal));

  res.json({
    success: true,
    message: 'Unified earnings fetched',
    data: {
      periods: Object.fromEntries(PERIODS.map((name) => [name, summarize(all, starts[name])])),
      wallets: {
        mainBalance: availableEarnings,
        earningsBalance: rawEarnings,
        pendingWithdrawal,
        availableEarnings,
        rechargeBalance: round2(driver ? driver.wallet?.balance : 0),
        eventBalance: round2(eventWallet?.balance),
      },
      items: items.slice((page - 1) * limit, page * limit),
      pagination: { page, limit, total: items.length, hasNextPage: page * limit < items.length },
    },
  });
});
