import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Car,
  Clock,
  IndianRupee,
  LoaderCircle,
  MapPin,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { userService } from '../../services/userService';

const unwrap = (res) => res?.data?.data || res?.data || res;

const PoolingOfferRide = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [offers, setOffers] = useState([]);
  const [trips, setTrips] = useState([]);
  const [otpInputs, setOtpInputs] = useState({});
  const [busyKey, setBusyKey] = useState('');

  const [form, setForm] = useState({
    originLabel: '',
    destinationLabel: '',
    travelDate: new Date().toISOString().split('T')[0],
    departureTime: '08:00',
    arrivalTime: '',
    farePerSeat: '',
    capacity: 3,
    vehicleModel: '',
    vehicleNumber: '',
  });

  const loadOffers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await userService.getMyPoolingOffers();
      const data = unwrap(res);
      setOffers(Array.isArray(data?.offers) ? data.offers : []);
      setTrips(Array.isArray(data?.trips) ? data.trips : []);
      if (data?.vehicle) {
        setForm((prev) => ({
          ...prev,
          vehicleModel: prev.vehicleModel || data.vehicle.vehicleModel || '',
          vehicleNumber: prev.vehicleNumber || data.vehicle.vehicleNumber || '',
          capacity: prev.capacity || data.vehicle.capacity || 3,
        }));
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Unable to load your offered rides');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOffers();
  }, [loadOffers]);

  const handlePublish = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await userService.createPoolingOffer({
        originLabel: form.originLabel,
        destinationLabel: form.destinationLabel,
        travelDate: form.travelDate,
        departureTime: form.departureTime,
        arrivalTime: form.arrivalTime,
        farePerSeat: Number(form.farePerSeat),
        capacity: Number(form.capacity),
        vehicleModel: form.vehicleModel,
        vehicleNumber: form.vehicleNumber,
      });
      toast.success('Your pooling ride is now live!');
      setForm((prev) => ({
        ...prev,
        originLabel: '',
        destinationLabel: '',
        farePerSeat: '',
      }));
      await loadOffers();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Could not publish pooling ride');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelOffer = async (routeId) => {
    setBusyKey(`cancel-${routeId}`);
    try {
      await userService.cancelMyPoolingOffer(routeId);
      toast.success('Offered ride cancelled');
      await loadOffers();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not cancel ride');
    } finally {
      setBusyKey('');
    }
  };

  const handleStartTrip = async (trip) => {
    setBusyKey(`start-${trip.key}`);
    try {
      await userService.startMyPoolingOfferTrip({
        routeId: trip.routeId,
        scheduleId: trip.scheduleId,
        travelDate: trip.travelDate,
      });
      toast.success('Trip started');
      await loadOffers();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not start trip');
    } finally {
      setBusyKey('');
    }
  };

  const handleBoard = async (bookingId) => {
    const otp = String(otpInputs[bookingId] || '').trim();
    if (!otp) return toast.error('Enter passenger OTP');
    setBusyKey(`board-${bookingId}`);
    try {
      await userService.boardMyPoolingOfferPassenger(bookingId, otp);
      toast.success('Rider boarded');
      await loadOffers();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Wrong OTP');
    } finally {
      setBusyKey('');
    }
  };

  const handleCompleteTrip = async (trip) => {
    setBusyKey(`complete-${trip.key}`);
    try {
      await userService.completeMyPoolingOfferTrip({
        routeId: trip.routeId,
        scheduleId: trip.scheduleId,
        travelDate: trip.travelDate,
      });
      toast.success('Trip completed! Earnings added to your wallet.');
      await loadOffers();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not complete trip');
    } finally {
      setBusyKey('');
    }
  };

  const handleAcceptBooking = async (bookingId) => {
    setBusyKey(`accept-${bookingId}`);
    try {
      await userService.acceptMyPoolingOfferBooking(bookingId);
      toast.success('Request accepted!');
      await loadOffers();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not accept request');
    } finally {
      setBusyKey('');
    }
  };

  const handleRejectBooking = async (bookingId) => {
    setBusyKey(`reject-${bookingId}`);
    try {
      await userService.rejectMyPoolingOfferBooking(bookingId);
      toast.success('Request declined and refunded');
      await loadOffers();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not decline request');
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-24 max-w-lg mx-auto font-sans">
      <div className="bg-slate-900 px-6 pt-12 pb-8 text-white">
        <div className="flex items-center justify-between mb-6">
          <button
            type="button"
            onClick={() => navigate('/taxi/user/pooling')}
            className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 border border-white/10"
          >
            <ArrowLeft size={20} />
          </button>
          <span className="rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-black text-indigo-200">
            Offer a Pool Ride
          </span>
        </div>
        <h1 className="text-3xl font-black tracking-tight">Share Your Ride</h1>
        <p className="mt-1 text-xs font-medium text-slate-300">
          Publish your route & empty seats. Co-riders book & pay directly.
        </p>
      </div>

      <div className="px-5 -mt-4 space-y-6">
        <form onSubmit={handlePublish} className="rounded-3xl bg-white p-5 shadow-lg shadow-slate-200/60 space-y-4">
          <div className="flex items-center gap-2 text-sm font-black text-slate-900">
            <Plus size={18} className="text-indigo-600" />
            Create Pooling Offer
          </div>

          <div className="space-y-3">
            <input
              required
              placeholder="Leaving from (e.g. Indore Vijay Nagar)"
              value={form.originLabel}
              onChange={(e) => setForm((p) => ({ ...p, originLabel: e.target.value }))}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-900"
            />
            <input
              required
              placeholder="Going to (e.g. Ujjain Freeganj)"
              value={form.destinationLabel}
              onChange={(e) => setForm((p) => ({ ...p, destinationLabel: e.target.value }))}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-900"
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-500">Travel Date</label>
                <input
                  type="date"
                  required
                  value={form.travelDate}
                  onChange={(e) => setForm((p) => ({ ...p, travelDate: e.target.value }))}
                  className="mt-1 w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500">Departure Time</label>
                <input
                  type="time"
                  required
                  value={form.departureTime}
                  onChange={(e) => setForm((p) => ({ ...p, departureTime: e.target.value }))}
                  className="mt-1 w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-500">Price / Seat (Rs)</label>
                <input
                  type="number"
                  min={10}
                  required
                  placeholder="250"
                  value={form.farePerSeat}
                  onChange={(e) => setForm((p) => ({ ...p, farePerSeat: e.target.value }))}
                  className="mt-1 w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500">Seats Available</label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  required
                  value={form.capacity}
                  onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value }))}
                  className="mt-1 w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Car Model (e.g. Swift)"
                value={form.vehicleModel}
                onChange={(e) => setForm((p) => ({ ...p, vehicleModel: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold"
              />
              <input
                placeholder="Car Number (Optional)"
                value={form.vehicleNumber}
                onChange={(e) => setForm((p) => ({ ...p, vehicleNumber: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold uppercase"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl bg-indigo-600 py-3.5 text-sm font-black text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting ? 'Publishing...' : 'Publish Pooling Ride'}
          </button>
        </form>

        {loading ? (
          <div className="flex justify-center py-8">
            <LoaderCircle className="animate-spin text-slate-400" size={28} />
          </div>
        ) : null}

        {!loading && trips.length > 0 ? (
          <div className="space-y-3">
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-500 px-1">
              Passenger Bookings & Trips
            </h2>
            {trips.map((trip) => (
              <div key={trip.key} className="rounded-3xl bg-white p-5 shadow-sm border border-slate-100 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-black text-slate-900">
                      {trip.origin} → {trip.destination}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-slate-500">
                      {trip.travelDate} • {trip.departureTime} • {trip.seatsBooked}/{trip.seatsInVehicle} seats
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {trip.canStart ? (
                      <button
                        type="button"
                        disabled={busyKey === `start-${trip.key}`}
                        onClick={() => handleStartTrip(trip)}
                        className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-black text-white"
                      >
                        Start
                      </button>
                    ) : null}
                    {trip.canComplete ? (
                      <button
                        type="button"
                        disabled={busyKey === `complete-${trip.key}`}
                        onClick={() => handleCompleteTrip(trip)}
                        className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-black text-white"
                      >
                        Complete
                      </button>
                    ) : null}
                  </div>
                </div>

                {trip.passengers.map((p) => (
                  <div key={p.bookingId} className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 p-3">
                    <div>
                      <p className="text-xs font-black text-slate-900">
                        {p.name} ({p.seats} seat)
                      </p>
                      <p className="text-[11px] font-semibold text-slate-500">
                        {p.phone} • Rs {p.paid}
                      </p>
                    </div>
                    {p.status === 'pending' ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyKey === `accept-${p.bookingId}`}
                          onClick={() => handleAcceptBooking(p.bookingId)}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-black text-white"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `reject-${p.bookingId}`}
                          onClick={() => handleRejectBooking(p.bookingId)}
                          className="rounded-lg bg-rose-100 px-2.5 py-1 text-xs font-black text-rose-700"
                        >
                          Reject
                        </button>
                      </div>
                    ) : trip.status === 'started' && p.status === 'confirmed' ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          maxLength={6}
                          placeholder="OTP"
                          value={otpInputs[p.bookingId] || ''}
                          onChange={(e) => setOtpInputs((prev) => ({ ...prev, [p.bookingId]: e.target.value }))}
                          className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1 text-center text-xs font-black"
                        />
                        <button
                          type="button"
                          disabled={busyKey === `board-${p.bookingId}`}
                          onClick={() => handleBoard(p.bookingId)}
                          className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-black text-white"
                        >
                          Board
                        </button>
                      </div>
                    ) : (
                      <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-black uppercase text-slate-600">
                        {p.status}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : null}

        {!loading && offers.length > 0 ? (
          <div className="space-y-3">
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-500 px-1">
              My Published Rides
            </h2>
            {offers.map((offer) => (
              <div key={offer._id} className="rounded-3xl bg-white p-4 shadow-sm border border-slate-100 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                    <MapPin size={14} className="text-indigo-600" />
                    {offer.originLabel} → {offer.destinationLabel}
                  </p>
                  <div className="mt-1 flex items-center gap-3 text-xs font-semibold text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar size={12} /> {offer.offerDate || 'Scheduled'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock size={12} /> {offer.schedules?.[0]?.departureTime || ''}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-slate-900 font-black">
                      <IndianRupee size={12} /> {offer.farePerSeat}
                    </span>
                  </div>
                </div>
                {offer.effectiveStatus === 'expired' ? (
                  <span className="rounded-full bg-slate-200 px-3 py-1 text-[10px] font-black uppercase text-slate-600">
                    Expired
                  </span>
                ) : offer.status === 'active' ? (
                  <button
                    type="button"
                    disabled={busyKey === `cancel-${offer._id}`}
                    onClick={() => handleCancelOffer(offer._id)}
                    className="rounded-xl bg-rose-50 p-2.5 text-rose-600 hover:bg-rose-100"
                    aria-label="Cancel offered ride"
                  >
                    <Trash2 size={16} />
                  </button>
                ) : (
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-black uppercase text-slate-500">
                    Cancelled
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default PoolingOfferRide;
