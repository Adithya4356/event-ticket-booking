import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import type { Booking, Event } from '../api/types';
import BookingDialog from '../components/BookingDialog';
import EventCard from '../components/EventCard';
import FiltersBar from '../components/FiltersBar';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { activeFilterCount, buildSearchQuery, emptyFilters, type EventFilters } from '../lib/filters';

function CardSkeleton() {
  return (
    <div className="card animate-pulse p-5">
      <div className="h-5 w-20 rounded-full bg-slate-100" />
      <div className="mt-4 h-5 w-3/4 rounded bg-slate-100" />
      <div className="mt-3 h-4 w-1/2 rounded bg-slate-100" />
      <div className="mt-2 h-4 w-2/3 rounded bg-slate-100" />
      <div className="mt-6 h-10 w-full rounded-xl bg-slate-100" />
    </div>
  );
}

export default function EventsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [filters, setFilters] = useState<EventFilters>(emptyFilters);
  const [events, setEvents] = useState<Event[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Event | null>(null);

  const query = useMemo(() => buildSearchQuery(filters), [filters]);
  const activeCount = activeFilterCount(filters);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    // Small debounce so typing in the search box does not fire a request per keystroke.
    const timer = window.setTimeout(() => {
      api
        .searchEvents(query)
        .then(({ events: found }) => {
          if (cancelled) return;
          setEvents(found);
          setError(null);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setError(err instanceof ApiError ? err.message : 'Could not load events');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  const handleBook = (event: Event) => {
    if (!user) {
      toast.push('Sign in to book tickets');
      navigate('/login', { state: { from: '/' } });
      return;
    }
    setSelected(event);
  };

  const handleBooked = (_booking: Booking, updated: Event) => {
    setEvents((current) => current?.map((item) => (item.id === updated.id ? updated : item)) ?? current);
    setSelected(null);
  };

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 px-6 py-10 text-white sm:px-10 sm:py-12">
        <div className="relative z-10 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/70">
            Live events · real seats
          </p>
          <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-4xl">
            Find your next night out.
          </h1>
          <p className="mt-3 max-w-xl text-sm text-white/85 sm:text-base">
            Concerts, conferences, sport and theatre. Live seat counts, instant booking, and free
            cancellation until the event starts.
          </p>
        </div>
        <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-24 right-24 h-56 w-56 rounded-full bg-fuchsia-300/20 blur-2xl" />
      </section>

      <FiltersBar
        filters={filters}
        onChange={setFilters}
        activeCount={activeCount}
        onReset={() => setFilters(emptyFilters)}
      />

      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-semibold text-slate-900">
          {activeCount > 0 ? 'Matching events' : 'Upcoming events'}
        </h2>
        {events && !loading && (
          <span className="text-sm text-slate-500">
            {events.length} event{events.length === 1 ? '' : 's'}
          </span>
        )}
      </div>

      {error && (
        <div className="card border-l-4 border-rose-400 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading && !events ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <CardSkeleton key={index} />
          ))}
        </div>
      ) : events && events.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBook={handleBook} />
          ))}
        </div>
      ) : (
        <div className="card flex flex-col items-center justify-center px-6 py-16 text-center">
          <p className="text-base font-semibold text-slate-900">No events match those filters</p>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Try a different name or venue, widen the date range, or clear the filters.
          </p>
          <button type="button" className="btn-ghost mt-5" onClick={() => setFilters(emptyFilters)}>
            Clear filters
          </button>
        </div>
      )}

      {selected && (
        <BookingDialog
          key={selected.id}
          event={selected}
          onClose={() => setSelected(null)}
          onBooked={handleBooked}
        />
      )}
    </div>
  );
}
