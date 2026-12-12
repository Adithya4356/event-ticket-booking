import type { Event } from '../api/types';
import { bookingLimits } from '../lib/booking';
import { formatCurrency, formatDate, formatTime, startLabel } from '../lib/format';
import { CalendarIcon, PinIcon } from './icons';

const CATEGORY_STYLES: Record<string, string> = {
  concert: 'bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200',
  conference: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  sports: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  theatre: 'bg-amber-50 text-amber-700 ring-amber-200',
};

const categoryStyle = (category: string): string =>
  CATEGORY_STYLES[category.toLowerCase()] ?? 'bg-slate-100 text-slate-700 ring-slate-200';

interface EventCardProps {
  event: Event;
  onBook: (event: Event) => void;
}

export default function EventCard({ event, onBook }: EventCardProps) {
  const limits = bookingLimits(event);
  const bookedRatio = event.totalSeats === 0 ? 1 : event.seatsBooked / event.totalSeats;
  const bookedPercent = Math.min(100, Math.round(bookedRatio * 100));

  return (
    <article className="card flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-float">
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ${categoryStyle(
            event.category,
          )}`}
        >
          {event.category}
        </span>
        <span className="text-xs font-medium text-slate-500">{startLabel(event.startsAt)}</span>
      </div>

      <h3 className="mt-3 line-clamp-2 text-lg font-semibold leading-snug text-slate-900">
        {event.name}
      </h3>

      <div className="mt-3 space-y-1.5 text-sm text-slate-600">
        <p className="flex items-start gap-2">
          <PinIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <span>{event.venue}</span>
        </p>
        <p className="flex items-center gap-2">
          <CalendarIcon className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            {formatDate(event.startsAt)} · {formatTime(event.startsAt)}
          </span>
        </p>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs font-medium text-slate-500">
          <span>
            {event.seatsAvailable === 0
              ? 'Sold out'
              : `${event.seatsAvailable} of ${event.totalSeats} seats left`}
          </span>
          <span>{bookedPercent}% booked</span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full ${event.seatsAvailable === 0 ? 'bg-rose-400' : 'bg-indigo-500'}`}
            style={{ width: `${bookedPercent}%` }}
          />
        </div>
      </div>

      <div className="mt-5 flex items-end justify-between gap-3">
        <div>
          <p className="text-lg font-bold text-slate-900">
            {event.price === 0 ? 'Free' : formatCurrency(event.price)}
          </p>
          <p className="text-xs text-slate-500">{event.price === 0 ? 'no ticket cost' : 'per ticket'}</p>
        </div>
        <button
          type="button"
          className="btn-primary"
          disabled={limits.disabled}
          onClick={() => onBook(event)}
          title={limits.reason ?? `Book seats for ${event.name}`}
        >
          {limits.disabled ? limits.reason : 'Book'}
        </button>
      </div>
    </article>
  );
}
