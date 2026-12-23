/**
 * Unit tests for immediate reject-to-next-driver jump and DB exclusion matching.
 * Usage: node scripts/testDispatchRejectJump.js
 */
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27017/palki_unit_test';
process.env.JWT_SECRET ||= 'test-jwt-secret';

const { Driver } = await import('../src/modules/taxi/driver/models/Driver.js');
const { Zone } = await import('../src/modules/taxi/driver/models/Zone.js');
const { Vehicle } = await import('../src/modules/taxi/admin/models/Vehicle.js');
const { AdminBusinessSetting } = await import('../src/modules/taxi/admin/models/AdminBusinessSetting.js');
const { DriverSubscription } = await import('../src/modules/taxi/driver/models/DriverSubscription.js');
const { Ride } = await import('../src/modules/taxi/user/models/Ride.js');
const { invalidateCachedPrefix } = await import('../src/utils/cache.js');
const { matchDrivers } = await import('../src/modules/taxi/services/matchingService.js');
const {
  handleDriverRideReject,
  setSocketServer,
  startDispatchFlow,
  stopDispatchFlow,
} = await import('../src/modules/taxi/services/dispatchService.js');

const oid = (n) => `6b00000000000000000000${String(n).padStart(2, '0')}`;

const makeQuery = (result) => ({
  select() { return this; },
  limit() { return this; },
  sort() { return this; },
  populate() { return this; },
  session() { return this; },
  lean() { return Promise.resolve(result); },
  then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
});

const pickupCoords = [81.86945, 25.46261];
const zoneId = new mongoose.Types.ObjectId(oid(90));
const vehicleTypeId = new mongoose.Types.ObjectId(oid(80));
const userId = new mongoose.Types.ObjectId(oid(70));

const testZone = {
  _id: zoneId,
  name: 'Prayagraj Test Zone',
  active: true,
  status: 'active',
  updatedAt: new Date(),
  geometry: {
    type: 'Polygon',
    coordinates: [[
      [81.80, 25.40],
      [81.95, 25.40],
      [81.95, 25.55],
      [81.80, 25.55],
      [81.80, 25.40],
    ]],
  },
};

const makeDriver = (num, coords = pickupCoords) => ({
  _id: new mongoose.Types.ObjectId(oid(num)),
  name: `Driver ${num}`,
  phone: `900000000${num}`,
  isOnline: true,
  isOnRide: false,
  wallet: { balance: 200, isBlocked: false },
  zoneId,
  vehicleTypeId,
  vehicleTypeIds: [vehicleTypeId],
  location: { type: 'Point', coordinates: coords },
});

// Capture original Mongoose static methods so everything restores cleanly.
const originals = {
  driverFind: Driver.find,
  zoneFind: Zone.find,
  vehicleFind: Vehicle.find,
  vehicleFindById: Vehicle.findById,
  bizFindOne: AdminBusinessSetting.findOne,
  subFind: DriverSubscription.find,
  rideFind: Ride.find,
  rideFindById: Ride.findById,
  rideFindOneAndUpdate: Ride.findOneAndUpdate,
  rideUpdateOne: Ride.updateOne,
};

const restoreMocks = () => {
  Driver.find = originals.driverFind;
  Zone.find = originals.zoneFind;
  Vehicle.find = originals.vehicleFind;
  Vehicle.findById = originals.vehicleFindById;
  AdminBusinessSetting.findOne = originals.bizFindOne;
  DriverSubscription.find = originals.subFind;
  Ride.find = originals.rideFind;
  Ride.findById = originals.rideFindById;
  Ride.findOneAndUpdate = originals.rideFindOneAndUpdate;
  Ride.updateOne = originals.rideUpdateOne;
  setSocketServer(null);
};

async function testMatchingExcludesRejectedDriversInMongoQuery() {
  await invalidateCachedPrefix('cache:settings:');
  const capturedQueries = [];
  const driver6 = makeDriver(6);

  Zone.find = () => makeQuery([testZone]);
  Vehicle.find = () => makeQuery([{ _id: vehicleTypeId, name: 'Bike', vehicle_type: 'bike', icon_types: 'bike' }]);
  AdminBusinessSetting.findOne = () => makeQuery({ driver_subscription: { subscription_mode: 'off' } });
  DriverSubscription.find = () => makeQuery([]);
  Ride.find = () => makeQuery([]);
  Driver.find = (filter) => {
    capturedQueries.push(filter);
    const isRouteBooking = filter?.['routeBooking.enabled'] === true;
    return makeQuery(isRouteBooking ? [] : [driver6]);
  };

  const excluded = [oid(1), oid(2), oid(3), oid(4), oid(5)];
  const result = await matchDrivers(pickupCoords, {
    maxDistance: 5000,
    limit: 5,
    vehicleTypeId: String(vehicleTypeId),
    excludeDriverIds: excluded,
  });

  const liveQuery = capturedQueries.find((q) => q?.['routeBooking.enabled']?.$ne === true);
  assert.ok(liveQuery?._id?.$nin, 'Mongo query must exclude prior drivers via _id.$nin');
  assert.equal(liveQuery._id.$nin.length, 5);
  assert.ok(
    liveQuery._id.$nin.every((id) => id instanceof mongoose.Types.ObjectId),
    'Excluded driver ids must be ObjectId instances',
  );
  assert.equal(result.drivers.length, 1);
  assert.equal(String(result.drivers[0]._id), oid(6));
}

async function testImmediateJumpOnOneByOneRejectAndDeduplication() {
  await invalidateCachedPrefix('cache:settings:');
  const rideId = oid(50);
  const driver1 = makeDriver(1, [81.86945, 25.46261]);
  const driver2 = makeDriver(2, [81.86985, 25.46291]);

  let currentDispatchMode = '1';
  const rideDoc = {
    _id: new mongoose.Types.ObjectId(rideId),
    userId: { _id: userId, name: 'Rider', phone: '9999999999', countryCode: '+91' },
    pickupLocation: { type: 'Point', coordinates: pickupCoords },
    pickupAddress: '299 Prayagraj',
    dropLocation: { type: 'Point', coordinates: [81.88, 25.47] },
    dropAddress: 'Civil Lines',
    vehicleTypeId,
    dispatchVehicleTypeIds: [vehicleTypeId],
    vehicleIconType: 'bike',
    fare: 45,
    baseFare: 45,
    paymentMethod: 'cash',
    serviceType: 'ride',
    bookingMode: 'normal',
    pricingNegotiationMode: 'user_increment_only',
    status: 'searching',
    liveStatus: 'searching',
    createdAt: new Date(),
    dispatchTracking: {
      notifiedDriverIds: [],
      rejectedDriverIds: [],
      lastDispatchAttemptAt: null,
    },
  };

  const emittedEvents = [];
  setSocketServer({
    to(room) {
      return {
        emit(event, payload) {
          emittedEvents.push({ room, event, payload });
        },
      };
    },
  });

  Zone.find = () => makeQuery([testZone]);
  Vehicle.find = () => makeQuery([{ _id: vehicleTypeId, name: 'Bike', vehicle_type: 'bike', icon_types: 'bike' }]);
  Vehicle.findById = () => makeQuery({ _id: vehicleTypeId, name: 'Bike' });
  AdminBusinessSetting.findOne = () => makeQuery({
    driver_subscription: { subscription_mode: 'off' },
    transport_ride: {
      trip_dispatch_type: currentDispatchMode,
      trip_accept_reject_duration_for_driver: '15',
      maximum_time_for_find_drivers_for_regular_ride: '300',
      driver_search_radius: '5',
    },
  });
  DriverSubscription.find = () => makeQuery([]);
  Ride.find = () => makeQuery([]);
  Driver.find = (filter) => {
    if (filter?.['routeBooking.enabled'] === true) return makeQuery([]);
    const ninSet = new Set((filter?._id?.$nin || []).map(String));
    const eligible = [driver1, driver2].filter((d) => !ninSet.has(String(d._id)));
    return makeQuery(eligible);
  };
  Ride.findById = () => makeQuery(rideDoc);
  Ride.updateOne = async (_filter, update) => {
    if (update?.$addToSet?.['dispatchTracking.notifiedDriverIds']?.$each) {
      for (const id of update.$addToSet['dispatchTracking.notifiedDriverIds'].$each) {
        if (!rideDoc.dispatchTracking.notifiedDriverIds.includes(id)) {
          rideDoc.dispatchTracking.notifiedDriverIds.push(id);
        }
      }
    }
    if (update?.$addToSet?.['dispatchTracking.rejectedDriverIds']?.$each) {
      for (const id of update.$addToSet['dispatchTracking.rejectedDriverIds'].$each) {
        if (!rideDoc.dispatchTracking.rejectedDriverIds.includes(id)) {
          rideDoc.dispatchTracking.rejectedDriverIds.push(id);
        }
      }
    }
    return { modifiedCount: 1 };
  };
  Ride.findOneAndUpdate = (filter) => {
    const driverKey = String(filter?.['dispatchTracking.rejectedDriverIds']?.$ne || '');
    const alreadyRejected = rideDoc.dispatchTracking.rejectedDriverIds.includes(driverKey);
    if (rideDoc.status !== 'searching' || alreadyRejected) {
      return makeQuery(null);
    }
    rideDoc.dispatchTracking.rejectedDriverIds.push(driverKey);
    return makeQuery({
      _id: rideDoc._id,
      status: rideDoc.status,
      liveStatus: rideDoc.liveStatus,
      bookingMode: rideDoc.bookingMode,
      pricingNegotiationMode: rideDoc.pricingNegotiationMode,
      dispatchTracking: rideDoc.dispatchTracking,
    });
  };

  try {
    // 1. Start dispatch -> only Driver 1 is offered initially.
    await startDispatchFlow(rideDoc, { forceRestart: true });
    const firstOffers = emittedEvents.filter((e) => e.event === 'rideRequest');
    assert.equal(firstOffers.length, 1);
    assert.equal(firstOffers[0].room, `driver:${oid(1)}`);

    // 2. Driver 1 rejects -> must immediately jump to Driver 2 & close Driver 1 card.
    const firstReject = await handleDriverRideReject(rideId, oid(1));
    assert.deepEqual(firstReject, { rejected: true, jumped: true });

    const allOffers = emittedEvents.filter((e) => e.event === 'rideRequest');
    assert.equal(allOffers.length, 2, 'Reject in one_by_one must immediately dispatch to Driver 2');
    assert.equal(allOffers[1].room, `driver:${oid(2)}`);
    assert.ok(
      emittedEvents.some((e) => e.room === `driver:${oid(1)}` && e.event === 'rideRequestClosed'),
      'Rejecting driver offer window must be closed',
    );

    // 3. Duplicate reject for Driver 1 (e.g. socket + REST fallback firing together) must be ignored.
    const duplicateReject = await handleDriverRideReject(rideId, oid(1));
    assert.deepEqual(duplicateReject, {
      rejected: false,
      jumped: false,
      reason: 'already_rejected_or_inactive',
    });
    assert.equal(
      emittedEvents.filter((e) => e.event === 'rideRequest').length,
      2,
      'Duplicate reject must not skip Driver 2',
    );

    // 4. Broadcast mode records reject without triggering an immediate wave jump.
    stopDispatchFlow(rideId, { releaseLease: false });
    await invalidateCachedPrefix('cache:settings:');
    currentDispatchMode = '2';
    rideDoc.dispatchTracking.rejectedDriverIds = [];
    const broadcastReject = await handleDriverRideReject(rideId, oid(2));
    assert.deepEqual(broadcastReject, { rejected: true, jumped: false });
  } finally {
    stopDispatchFlow(rideId, { releaseLease: false });
  }
}

try {
  await testMatchingExcludesRejectedDriversInMongoQuery();
  await testImmediateJumpOnOneByOneRejectAndDeduplication();
  console.log('ALL_BACKEND_DISPATCH_REJECT_TESTS_PASSED');
} finally {
  restoreMocks();
}
process.exit(0);
