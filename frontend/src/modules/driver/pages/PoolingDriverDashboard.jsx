import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  IndianRupee,
  LoaderCircle,
  LogOut,
  MapPin,
  PauseCircle,
  Phone,
  PlayCircle,
  Plus,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  acceptPoolingBooking,
  boardPoolingPassenger,
  clearDriverAuthState,
  completePoolingDriverTrip,
  createDriverPoolingOffer,
  enableDriverPooling,
  getAuthenticatedDriverRole,
  getMyPoolingProfile,
  getPoolingDriverEarnings,
  getPoolingDriverTrips,
  rejectPoolingBooking,
  startPoolingDriverTrip,
  toggleDriverPoolingOfferStatus,
} from '../services/registrationService';

const unwrap = (response) => response?.data?.data || response?.data || response;

const PoolingDriverDashboard = () => {
  const navigate = useNavigate();
  const authRole = String(getAuthenticatedDriverRole() || 'driver').toLowerCase();
  const isRegularDriver = authRole === 'driver';

  const [poolingState, setPoolingState] = useState(null);
  const [trips, setTrips] = useState([]);
  const [earnings, setEarnings] = useState({ walletBalance: 0, totalEarnings: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [enabling, setEnabling] = useState(false);
  const [capacityInput, setCapacityInput] = useState(4);
  const [showOfferForm, setShowOfferForm] = useState(false);
  const [submittingOffer, setSubmittingOffer] = useState(false);
  const [otpInputs, setOtpInputs] = useState({});
  const [busyKey, setBusyKey] = useState('');

  const [offerForm, setOfferForm] = useState({
    originLabel: '',
    destinationLabel: '',
    travelDate: new Date().toISOString().split('T')[0],
    departureTime: '08:00',
    arrivalTime: '',
    farePerSeat: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const profileRes = await getMyPoolingProfile();
      const data = unwrap(profileRes);

      if (
        !isRegularDriver &&
        (data?.vehicle?.approve === false || String(data?.vehicle?.status || '').toLowerCase() === 'pending')
      ) {
        navigate('/taxi/driver/pooling/status', { replace: true });
        return;
      }

      setPoolingState(data);
      if (data?.driverVehicleDefaults?.capacity) {
        setCapacityInput(data.driverVehicleDefaults.capacity);
      }

      if (data?.enabled && data?.vehicle) {
        const [tripsRes, earningsRes] = await Promise.all([
          getPoolingDriverTrips().catch(() => null),
          getPoolingDriverEarnings().catch(() => null),
        ]);
        const tripsData = unwrap(tripsRes);
        const earningsData = unwrap(earningsRes);
        setTrips(Array.isArray(tripsData) ? tripsData : []);
        if (earningsData) setEarnings(earningsData);
      } else {
        setTrips([]);
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Unable to load pooling profile');
    } finally {
      setLoading(false);
    }
  }, [isRegularDriver, navigate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const vehicle = poolingState?.vehicle || null;
  const routes = Array.isArray(poolingState?.routes) ? poolingState.routes : [];
  const defaults = poolingState?.driverVehicleDefaults || {};

  const summary = useMemo(
    () => [
      {
        label: 'Phone',
        value: vehicle?.driverPhone ? `+91 ${vehicle.driverPhone}` : '-',
        icon: Phone,
      },
      {
        label: 'Capacity',
        value: `${vehicle?.capacity || 0} seats`,
        icon: Users,
      },
      {
        label: 'Earnings',
        value: `Rs ${Number(earnings?.totalEarnings || vehicle?.totalEarnings || 0).toFixed(0)}`,
        icon: IndianRupee,
      },
    ],
    [vehicle, earnings],
  );

  const handleEnablePooling = async (e) => {
    e.preventDefault();
    setEnabling(true);
    try {
      await enableDriverPooling({ capacity: Number(capacityInput || 4) });
      toast.success('Car pooling enabled for your vehicle');
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to enable car pooling');
    } finally {
      setEnabling(false);
    }
  };

  const handleCreateOffer = async (e) => {
    e.preventDefault();
    setSubmittingOffer(true);
    try {
      await createDriverPoolingOffer({
        originLabel: offerForm.originLabel,
        destinationLabel: offerForm.destinationLabel,
        travelDate: offerForm.travelDate,
        departureTime: offerForm.departureTime,
        arrivalTime: offerForm.arrivalTime,
        farePerSeat: Number(offerForm.farePerSeat),
      });
      toast.success('Pooling ride published!');
      setShowOfferForm(false);
      setOfferForm({
        originLabel: '',
        destinationLabel: '',
        travelDate: new Date().toISOString().split('T')[0],
        departureTime: '08:00',
        arrivalTime: '',
        farePerSeat: '',
      });
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Could not publish pooling ride');
    } finally {
      setSubmittingOffer(false);
    }
  };

  const handleToggleRoute = async (route) => {
    const nextStatus = route.status === 'active' ? 'paused' : 'active';
    setBusyKey(`route-${route._id}`);
    try {
      await toggleDriverPoolingOfferStatus(route._id, nextStatus);
      toast.success(`Ride ${nextStatus}`);
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to update ride');
    } finally {
      setBusyKey('');
    }
  };

  const handleStartTrip = async (trip) => {
    setBusyKey(`start-${trip.key}`);
    try {
      await startPoolingDriverTrip({
        routeId: trip.routeId,
        scheduleId: trip.scheduleId,
        travelDate: trip.travelDate,
      });
      toast.success('Trip started');
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Could not start trip');
    } finally {
      setBusyKey('');
    }
  };

  const handleBoardPassenger = async (bookingId) => {
    const otp = String(otpInputs[bookingId] || '').trim();
    if (!otp) {
      toast.error('Enter passenger OTP');
      return;
    }
    setBusyKey(`board-${bookingId}`);
    try {
      await boardPoolingPassenger(bookingId, otp);
      toast.success('Passenger boarded');
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Invalid OTP');
    } finally {
      setBusyKey('');
    }
  };

  const handleCompleteTrip = async (trip) => {
    setBusyKey(`complete-${trip.key}`);
    try {
      await completePoolingDriverTrip({
        routeId: trip.routeId,
        scheduleId: trip.scheduleId,
        travelDate: trip.travelDate,
      });
      toast.success('Trip completed and settled!');
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Could not complete trip');
    } finally {
      setBusyKey('');
    }
  };

  const handleAcceptBooking = async (bookingId) => {
    setBusyKey(`accept-${bookingId}`);
    try {
      await acceptPoolingBooking(bookingId);
      toast.success('Booking accepted!');
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not accept booking');
    } finally {
      setBusyKey('');
    }
  };

  const handleRejectBooking = async (bookingId) => {
    setBusyKey(`reject-${bookingId}`);
    try {
      await rejectPoolingBooking(bookingId);
      toast.success('Booking declined and refunded');
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not decline booking');
    } finally {
      setBusyKey('');
    }
  };

  const handleLogout = () => {
    clearDriverAuthState();
    navigate('/taxi/driver/login', { replace: true });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoaderCircle className="animate-spin text-slate-900" size={32} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F8FC] px-5 py-8 pb-20">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {isRegularDriver ? (
              <button
                type="button"
                onClick={() => navigate('/taxi/driver/home')}
                className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-700 shadow-sm hover:bg-slate-50"
                aria-label="Back to Driver Home"
              >
                <ArrowLeft size={20} />
              </button>
            ) : null}
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.2em] text-indigo-600">
                {isRegularDriver ? 'Driver Car Pooling' : 'Pooling Console'}
              </p>
              <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-900">
                {vehicle?.driverName || defaults?.name || 'Car Pooling'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {poolingState?.enabled ? (
              <>
                <div className="inline-flex rounded-2xl bg-white p-1 shadow-sm">
                  <Link to="/taxi/driver/pooling" className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-black text-white">
                    Overview
                  </Link>
                  <Link to="/taxi/driver/pooling/bookings" className="rounded-xl px-4 py-2 text-sm font-black text-slate-500">
                    Bookings
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOfferForm((prev) => !prev)}
                  className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-4 py-2.5 text-sm font-black text-white shadow-sm hover:bg-indigo-700"
                >
                  <Plus size={16} />
                  Offer Ride
                </button>
              </>
            ) : null}
            {!isRegularDriver ? (
              <button
                type="button"
                onClick={handleLogout}
                className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-500 shadow-sm"
                aria-label="Logout"
              >
                <LogOut size={18} />
              </button>
            ) : null}
          </div>
        </div>

        {error ? (
          <div className="rounded-3xl border border-rose-100 bg-rose-50 p-5 text-sm font-bold text-rose-600">
            {error}
          </div>
        ) : null}

        {isRegularDriver && !poolingState?.enabled ? (
          <form onSubmit={handleEnablePooling} className="rounded-[32px] bg-white p-7 shadow-xl shadow-slate-200/60 space-y-5">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <Car size={28} />
              </div>
              <div>
                <h2 className="text-xl font-black text-slate-900">Enable Car Pooling with Your Existing Vehicle</h2>
                <p className="mt-1 text-sm text-slate-500">
                  No separate registration needed. Your current driver profile and vehicle ({defaults.vehicleNumber || 'Ready'}) will be linked automatically.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3 rounded-2xl bg-slate-50 p-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Vehicle</p>
                <p className="mt-1 font-black text-slate-900">{defaults.name || 'Your Vehicle'}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Plate Number</p>
                <p className="mt-1 font-black text-slate-900">{defaults.vehicleNumber || 'Auto-assigned'}</p>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Passenger Seats
                </label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={capacityInput}
                  onChange={(e) => setCapacityInput(e.target.value)}
                  className="mt-1 w-28 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-black text-slate-900"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={enabling}
              className="inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-6 py-3.5 text-sm font-black text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {enabling ? <LoaderCircle size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
              Enable Car Pooling Now
            </button>
          </form>
        ) : null}

        {poolingState?.enabled && showOfferForm ? (
          <form onSubmit={handleCreateOffer} className="rounded-[32px] bg-white p-6 shadow-xl shadow-slate-200/60 space-y-4">
            <h2 className="text-lg font-black text-slate-900">Publish a Car Pooling Ride</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold text-slate-500">From (Origin)</label>
                <input
                  required
                  placeholder="e.g. Indore Vijay Nagar"
                  value={offerForm.originLabel}
                  onChange={(e) => setOfferForm((p) => ({ ...p, originLabel: e.target.value }))}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500">To (Destination)</label>
                <input
                  required
                  placeholder="e.g. Bhopal MP Nagar"
                  value={offerForm.destinationLabel}
                  onChange={(e) => setOfferForm((p) => ({ ...p, destinationLabel: e.target.value }))}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500">Travel Date</label>
                <input
                  type="date"
                  required
                  value={offerForm.travelDate}
                  onChange={(e) => setOfferForm((p) => ({ ...p, travelDate: e.target.value }))}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-500">Departure Time</label>
                  <input
                    type="time"
                    required
                    value={offerForm.departureTime}
                    onChange={(e) => setOfferForm((p) => ({ ...p, departureTime: e.target.value }))}
                    className="mt-1 w-full rounded-2xl border border-slate-200 px-3 py-3 text-sm font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500">Fare / Seat (Rs)</label>
                  <input
                    type="number"
                    min={10}
                    required
                    placeholder="350"
                    value={offerForm.farePerSeat}
                    onChange={(e) => setOfferForm((p) => ({ ...p, farePerSeat: e.target.value }))}
                    className="mt-1 w-full rounded-2xl border border-slate-200 px-3 py-3 text-sm font-bold text-slate-900"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowOfferForm(false)}
                className="rounded-2xl px-4 py-2.5 text-sm font-bold text-slate-500 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingOffer}
                className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-6 py-2.5 text-sm font-black text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {submittingOffer ? <LoaderCircle size={16} className="animate-spin" /> : null}
                Publish Ride
              </button>
            </div>
          </form>
        ) : null}

        {poolingState?.enabled && vehicle ? (
          <>
            <div className="overflow-hidden rounded-[32px] bg-white shadow-xl shadow-slate-200/60">
              <div className="bg-slate-900 p-6 text-white">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10">
                      <Car size={28} />
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-teal-300">{vehicle.vehicleType || 'sedan'}</p>
                      <h2 className="text-xl font-black">{vehicle.name}</h2>
                      <p className="text-sm font-semibold text-slate-300">
                        {vehicle.vehicleModel} • {vehicle.vehicleNumber}
                      </p>
                    </div>
                  </div>
                  <div className="rounded-full bg-emerald-500/20 px-4 py-1.5 text-xs font-black uppercase tracking-wider text-emerald-300">
                    <ShieldCheck size={14} className="mr-1 inline" />
                    {vehicle.status || 'active'}
                  </div>
                </div>
              </div>

              <div className="grid gap-4 p-6 md:grid-cols-3">
                {summary.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className="rounded-3xl bg-slate-50 p-5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-700 shadow-sm">
                          <Icon size={20} />
                        </div>
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{item.label}</p>
                          <p className="text-base font-black text-slate-900">{item.value}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {routes.length > 0 ? (
              <div className="rounded-[32px] bg-white p-6 shadow-xl shadow-slate-200/60 space-y-4">
                <h3 className="text-lg font-black text-slate-900">Your Assigned & Offered Routes</h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {routes.map((route) => (
                    <div key={route._id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-black text-slate-900 truncate">
                          {route.originLabel} → {route.destinationLabel}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-slate-500">
                          Rs {route.farePerSeat}/seat • {route.offerDate || 'Recurring'} • {route.schedules?.[0]?.departureTime || ''}
                        </p>
                      </div>
                      {route.effectiveStatus === 'expired' ? (
                        <span className="shrink-0 rounded-xl bg-slate-200 px-3 py-1 text-xs font-black text-slate-600">
                          Expired
                        </span>
                      ) : route.createdByRole === 'driver' ? (
                        <button
                          type="button"
                          disabled={busyKey === `route-${route._id}`}
                          onClick={() => handleToggleRoute(route)}
                          className={`shrink-0 inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-black ${
                            route.status === 'active'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {route.status === 'active' ? <PauseCircle size={14} /> : <PlayCircle size={14} />}
                          {route.status === 'active' ? 'Active' : 'Paused'}
                        </button>
                      ) : (
                        <span className="shrink-0 rounded-xl bg-indigo-100 px-3 py-1 text-xs font-black text-indigo-700">
                          Admin Route
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="rounded-[32px] bg-white p-6 shadow-xl shadow-slate-200/60 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black text-slate-900">Active & Upcoming Trips</h3>
                <span className="text-xs font-bold text-slate-400">{trips.length} trip(s)</span>
              </div>

              {trips.length === 0 ? (
                <p className="rounded-2xl bg-slate-50 p-6 text-center text-sm font-semibold text-slate-500">
                  No bookings on your pooling trips yet. Offer a ride or wait for riders to book!
                </p>
              ) : (
                <div className="space-y-4">
                  {trips.map((trip) => (
                    <div key={trip.key} className="rounded-3xl border border-slate-100 bg-slate-50 p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 text-sm font-black text-slate-900">
                            <MapPin size={16} className="text-indigo-600" />
                            {trip.origin} → {trip.destination}
                          </div>
                          <div className="mt-1 flex items-center gap-3 text-xs font-semibold text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Calendar size={12} /> {trip.travelDate}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock size={12} /> {trip.departureTime || 'Scheduled'}
                            </span>
                            <span>
                              {trip.seatsBooked}/{trip.seatsInVehicle} seats booked
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-white px-3 py-1 text-xs font-black uppercase text-slate-700 shadow-sm">
                            {trip.status}
                          </span>
                          {trip.canStart ? (
                            <button
                              type="button"
                              disabled={busyKey === `start-${trip.key}`}
                              onClick={() => handleStartTrip(trip)}
                              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-black text-white hover:bg-indigo-700"
                            >
                              Start Trip
                            </button>
                          ) : null}
                          {trip.canComplete ? (
                            <button
                              type="button"
                              disabled={busyKey === `complete-${trip.key}`}
                              onClick={() => handleCompleteTrip(trip)}
                              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-black text-white hover:bg-emerald-700"
                            >
                              Complete Trip
                            </button>
                          ) : null}
                        </div>
                      </div>

                      <div className="space-y-2">
                        {trip.passengers.map((p) => (
                          <div key={p.bookingId} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-3.5 shadow-sm">
                            <div>
                              <p className="text-sm font-black text-slate-900">
                                {p.name} • {p.seats} seat(s) ({p.selectedSeats?.join(', ')})
                              </p>
                              <p className="text-xs font-semibold text-slate-500">
                                {p.pickup} → {p.drop} • Paid Rs {p.paid}
                              </p>
                            </div>
                            {p.status === 'pending' ? (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={busyKey === `accept-${p.bookingId}`}
                                  onClick={() => handleAcceptBooking(p.bookingId)}
                                  className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-black text-white"
                                >
                                  Accept
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey === `reject-${p.bookingId}`}
                                  onClick={() => handleRejectBooking(p.bookingId)}
                                  className="rounded-xl bg-rose-100 px-3 py-1.5 text-xs font-black text-rose-700"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : trip.status === 'started' && p.status === 'confirmed' ? (
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  maxLength={6}
                                  placeholder="OTP"
                                  value={otpInputs[p.bookingId] || ''}
                                  onChange={(e) => setOtpInputs((prev) => ({ ...prev, [p.bookingId]: e.target.value }))}
                                  className="w-20 rounded-xl border border-slate-200 px-2.5 py-1.5 text-center text-xs font-black"
                                />
                                <button
                                  type="button"
                                  disabled={busyKey === `board-${p.bookingId}`}
                                  onClick={() => handleBoardPassenger(p.bookingId)}
                                  className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-black text-white"
                                >
                                  Board
                                </button>
                              </div>
                            ) : (
                              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black uppercase text-slate-700">
                                {p.status}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
};

export default PoolingDriverDashboard;
