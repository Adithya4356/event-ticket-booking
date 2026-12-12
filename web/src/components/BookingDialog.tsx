import { useState } from 'react';
import { api, ApiError } from '../api/client';
import type { Booking, Event } from '../api/types';
import { bookingLimits, clampTickets, totalPrice } from '../lib/booking';
import { formatCurrency, formatDateTime } from '../lib/format';
import Modal from './Modal';
import { useToast } from './Toast';
import { MinusIcon, PlusIcon, SeatIcon } from './icons';

interface BookingDialogProps {
  event: Event;
  onClose: () => void;
  onBooked: (booking: Booking, event: Event) => void;
}

export default function BookingDialog({ event, onClose, onBooked }: BookingDialogProps) {
  const toast = useToast();
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const limits = bookingLimits(event);
  const count = clampTickets(tickets, limits);
  const total = totalPrice(event.price, count);

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const result = await api.book(event.id, count);
      toast.push(
        `Booked ${count} ticket${count === 1 ? '' : 's'} for ${event.name} · ${formatCurrency(
          result.booking.totalPrice,
        )}`,
      );
      onBooked(result.booking, result.event);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Could not complete the booking';
      setError(message);
      toast.push(message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      title="Choose your seats"
      description={`${event.name} · ${formatDateTime(event.startsAt)}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="button" className="btn-primary" onClick={submit} disabled={submitting || limits.disabled}>
            {submitting ? 'Booking...' : `Confirm booking · ${formatCurrency(total)}`}
          </button>
        </>
      }
    >
      <div className="rounded-xl bg-slate-50 p-4">
        <p className="text-sm font-medium text-slate-700">{event.venue}</p>
        <p className="mt-1 text-xs text-slate-500">
          {formatCurrency(event.price)} per ticket · {event.seatsAvailable} seats available
        </p>
      </div>

      <div className="mt-5">
        <span className="label">Tickets</span>
        <div className="flex items-center justify-between rounded-xl bg-white p-2 ring-1 ring-slate-200">
          <button
            type="button"
            className="btn-ghost !h-10 !w-10 !rounded-lg !p-0"
            onClick={() => setTickets(count - 1)}
            disabled={count <= limits.min}
            aria-label="Fewer tickets"
          >
            <MinusIcon className="h-4 w-4" />
          </button>
          <div className="text-center">
            <p className="text-xl font-bold text-slate-900">{count}</p>
            <p className="text-xs text-slate-500">
              max {limits.max} per booking
            </p>
          </div>
          <button
            type="button"
            className="btn-ghost !h-10 !w-10 !rounded-lg !p-0"
            onClick={() => setTickets(count + 1)}
            disabled={count >= limits.max}
            aria-label="More tickets"
          >
            <PlusIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      <dl className="mt-5 space-y-2 text-sm">
        <div className="flex items-center justify-between text-slate-600">
          <dt>
            {count} × {formatCurrency(event.price)}
          </dt>
          <dd>{formatCurrency(total)}</dd>
        </div>
        <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-2 text-base font-semibold text-slate-900">
          <dt>Total payable</dt>
          <dd>{formatCurrency(total)}</dd>
        </div>
      </dl>

      <p className="mt-4 flex items-start gap-2 text-xs text-slate-500">
        <SeatIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        Seats are held the moment you confirm. You can cancel free of charge any time before the
        event starts.
      </p>

      {error && (
        <p className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">
          {error}
        </p>
      )}
    </Modal>
  );
}
