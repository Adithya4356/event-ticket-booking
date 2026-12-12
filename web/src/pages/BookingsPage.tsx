import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import type { Booking } from '../api/types';
import Modal from '../components/Modal';
import { useToast } from '../components/Toast';
import { CalendarIcon, PinIcon } from '../components/icons';
import { formatCurrency, formatDateTime, startLabel } from '../lib/format';

const CATEGORY_BAR: Record<string, string> = {
  concert: 'from-fuchsia-500 to-pink-500',
  conference: 'from-indigo-500 to-violet-500',
  sports: 'from-emerald-500 to-teal-500',
  theatre: 'from-amber-500 to-orange-500',
};

export default function BookingsPage() {
  const toast = useToast();
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingCancel, setPendingCancel] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { bookings: mine } = await api.myBookings();
      setBookings(mine);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load your bookings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const confirmCancel = async () => {
    if (!pendingCancel) return;
    setCancelling(true);
    try {
      const { booking: updated } = await api.cancelBooking(pendingCancel.id);
      setBookings((current) =>
        current?.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)) ?? current,
      );
      toast.push('Booking cancelled, the seats are back on sale');
      setPendingCancel(null);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : 'Could not cancel the booking', 'error');
    } finally {
      setCancelling(false);
    }
  };

  const canCancel = (booking: Booking): boolean =>
    booking.status === 'confirmed' && new Date(booking.event.startsAt).getTime() > Date.now();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My bookings</h1>
          <p className="mt-1 text-sm text-slate-500">
            Every seat you have booked, newest first. Cancel free until the event starts.
          </p>
        </div>
        <Link to="/" className="btn-ghost">
          Browse events
        </Link>
      </div>

      {error && <div className="card border-l-4 border-rose-400 p-4 text-sm text-rose-700">{error}</div>}

      {loading && !bookings ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="card h-28 animate-pulse bg-slate-50" />
          ))}
        </div>
      ) : bookings && bookings.length === 0 ? (
        <div className="card flex flex-col items-center px-6 py-16 text-center">
          <p className="text-base font-semibold text-slate-900">No bookings yet</p>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Pick an event you like and book your first seats. They will show up here.
          </p>
          <Link to="/" className="btn-primary mt-5">
            Find an event
          </Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {bookings?.map((booking) => {
            const cancelled = booking.status === 'cancelled';
            const started = new Date(booking.event.startsAt).getTime() <= Date.now();
            return (
              <li
                key={booking.id}
                className={`card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-5 ${
                  cancelled ? 'opacity-70' : ''
                }`}
              >
                <div
                  className={`hidden h-20 w-20 shrink-0 flex-col items-center justify-center rounded-xl bg-gradient-to-br text-white sm:flex ${
                    CATEGORY_BAR[booking.event.category.toLowerCase()] ?? 'from-slate-500 to-slate-700'
                  }`}
                >
                  <span className="text-2xl font-bold leading-none">
                    {new Date(booking.event.startsAt).getDate()}
                  </span>
                  <span className="mt-1 text-xs uppercase tracking-wide">
                    {new Date(booking.event.startsAt).toLocaleDateString('en-IN', { month: 'short' })}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-base font-semibold text-slate-900">
                      {booking.event.name}
                    </h2>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${
                        cancelled
                          ? 'bg-slate-100 text-slate-600 ring-slate-200'
                          : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                      }`}
                    >
                      {cancelled ? 'Cancelled' : 'Confirmed'}
                    </span>
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                    <PinIcon className="h-3.5 w-3.5" /> {booking.event.venue}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                    <CalendarIcon className="h-3.5 w-3.5" /> {formatDateTime(booking.event.startsAt)} ·{' '}
                    {startLabel(booking.event.startsAt)}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    Booked {formatDateTime(booking.bookedAt)} · booking #{booking.id}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                  <div className="text-right">
                    <p className="text-base font-bold text-slate-900">{formatCurrency(booking.totalPrice)}</p>
                    <p className="text-xs text-slate-500">
                      {booking.tickets} ticket{booking.tickets === 1 ? '' : 's'}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-danger"
                    disabled={!canCancel(booking)}
                    onClick={() => setPendingCancel(booking)}
                    title={started ? 'This event has already started' : undefined}
                  >
                    {cancelled ? 'Cancelled' : started ? 'Started' : 'Cancel booking'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={pendingCancel !== null}
        title="Cancel this booking?"
        description={
          pendingCancel
            ? `${pendingCancel.tickets} ticket(s) for ${pendingCancel.event.name} will be released and the seats go back on sale.`
            : undefined
        }
        onClose={() => setPendingCancel(null)}
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setPendingCancel(null)} disabled={cancelling}>
              Keep booking
            </button>
            <button type="button" className="btn-danger" onClick={confirmCancel} disabled={cancelling}>
              {cancelling ? 'Cancelling...' : 'Yes, cancel it'}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          You can book again later if seats are still available, but the price may have changed.
        </p>
      </Modal>
    </div>
  );
}
