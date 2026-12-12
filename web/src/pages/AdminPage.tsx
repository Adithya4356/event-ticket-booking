import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import type { Event, EventInput } from '../api/types';
import Modal from '../components/Modal';
import { useToast } from '../components/Toast';
import { PencilIcon, PlusIcon, SeatIcon, TrashIcon } from '../components/icons';
import { CATEGORIES } from '../lib/filters';
import {
  formatCurrency,
  formatDateTime,
  fromLocalInputValue,
  startLabel,
  toLocalInputValue,
} from '../lib/format';

type DialogState =
  | { kind: 'create' }
  | { kind: 'edit'; event: Event }
  | { kind: 'seats'; event: Event }
  | { kind: 'delete'; event: Event }
  | null;

interface EventFormDialogProps {
  initial?: Event;
  onClose: () => void;
  onSaved: (event: Event, mode: 'created' | 'updated') => void;
}

function EventFormDialog({ initial, onClose, onSaved }: EventFormDialogProps) {
  const [form, setForm] = useState({
    code: initial?.code ?? '',
    name: initial?.name ?? '',
    venue: initial?.venue ?? '',
    category: initial?.category ?? CATEGORIES[0],
    startsAt: toLocalInputValue(initial?.startsAt ?? new Date(Date.now() + 7 * 86_400_000).toISOString()),
    price: initial ? String(initial.price) : '499',
    totalSeats: initial ? String(initial.totalSeats) : '100',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (submitEvent: FormEvent) => {
    submitEvent.preventDefault();
    setBusy(true);
    setError(null);

    const payload: EventInput = {
      code: form.code.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category,
      startsAt: fromLocalInputValue(form.startsAt),
      price: Number(form.price),
      totalSeats: Number(form.totalSeats),
    };

    try {
      const { event } = initial
        ? await api.updateEvent(initial.id, payload)
        : await api.createEvent(payload);
      onSaved(event, initial ? 'updated' : 'created');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save the event');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      width="lg"
      title={initial ? 'Edit event' : 'Add an event'}
      description={
        initial ? `Editing ${initial.name} (${initial.code})` : 'The event code must be unique across all events.'
      }
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="event-form" className="btn-primary" disabled={busy}>
            {busy ? 'Saving...' : initial ? 'Save changes' : 'Create event'}
          </button>
        </>
      }
    >
      <form id="event-form" className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
        <div>
          <label className="label" htmlFor="event-name">
            Name
          </label>
          <input
            id="event-name"
            className="input"
            required
            minLength={2}
            value={form.name}
            onChange={(event) => set('name', event.target.value)}
            placeholder="Bengaluru Tech Summit"
          />
        </div>
        <div>
          <label className="label" htmlFor="event-code">
            Event code
          </label>
          <input
            id="event-code"
            className="input"
            required
            minLength={3}
            pattern="[A-Za-z0-9_-]+"
            title="Letters, numbers, dashes and underscores only"
            value={form.code}
            onChange={(event) => set('code', event.target.value)}
            placeholder="BTS-2027"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="event-venue">
            Venue
          </label>
          <input
            id="event-venue"
            className="input"
            required
            minLength={2}
            value={form.venue}
            onChange={(event) => set('venue', event.target.value)}
            placeholder="Palace Grounds, Bengaluru"
          />
        </div>
        <div>
          <label className="label" htmlFor="event-category">
            Category
          </label>
          <select
            id="event-category"
            className="input"
            value={form.category}
            onChange={(event) => set('category', event.target.value)}
          >
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="event-starts">
            Starts at
          </label>
          <input
            id="event-starts"
            type="datetime-local"
            className="input"
            required
            value={form.startsAt}
            onChange={(event) => set('startsAt', event.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="event-price">
            Ticket price (₹)
          </label>
          <input
            id="event-price"
            type="number"
            min={0}
            step="0.01"
            className="input"
            required
            value={form.price}
            onChange={(event) => set('price', event.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="event-seats">
            Total seats
          </label>
          <input
            id="event-seats"
            type="number"
            min={0}
            step={1}
            className="input"
            required
            value={form.totalSeats}
            onChange={(event) => set('totalSeats', event.target.value)}
          />
        </div>
        {error && (
          <p className="sm:col-span-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

function AddSeatsDialog({
  event,
  onClose,
  onSaved,
}: {
  event: Event;
  onClose: () => void;
  onSaved: (event: Event) => void;
}) {
  const [seats, setSeats] = useState('50');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (submitEvent: FormEvent) => {
    submitEvent.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { event: updated } = await api.addSeats(event.id, Number(seats));
      onSaved(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add seats');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title="Add seats"
      description={`${event.name} currently has ${event.totalSeats} seats (${event.seatsAvailable} available).`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="seats-form" className="btn-primary" disabled={busy}>
            {busy ? 'Adding...' : 'Add seats'}
          </button>
        </>
      }
    >
      <form id="seats-form" onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="seats-input">
            Seats to add
          </label>
          <input
            id="seats-input"
            type="number"
            min={1}
            step={1}
            required
            className="input"
            value={seats}
            onChange={(changeEvent) => setSeats(changeEvent.target.value)}
          />
        </div>
        <div className="flex gap-2">
          {[10, 50, 100].map((quick) => (
            <button key={quick} type="button" className="btn-ghost !px-3 !py-2" onClick={() => setSeats(String(quick))}>
              +{quick}
            </button>
          ))}
        </div>
        {error && (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">{error}</p>
        )}
      </form>
    </Modal>
  );
}

export default function AdminPage() {
  const toast = useToast();
  const [events, setEvents] = useState<Event[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { events: all } = await api.searchEvents('includePast=true');
      setEvents(all);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load events');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const onSaved = (event: Event, mode: 'created' | 'updated') => {
    setEvents((current) => {
      if (!current) return [event];
      const exists = current.some((item) => item.id === event.id);
      return exists ? current.map((item) => (item.id === event.id ? event : item)) : [event, ...current];
    });
    setDialog(null);
    toast.push(mode === 'created' ? `Created ${event.name}` : `Updated ${event.name}`);
  };

  const confirmDelete = async () => {
    if (dialog?.kind !== 'delete') return;
    setDeleting(true);
    try {
      await api.deleteEvent(dialog.event.id);
      setEvents((current) => current?.filter((item) => item.id !== dialog.event.id) ?? current);
      toast.push(`Deleted ${dialog.event.name}`);
      setDialog(null);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : 'Could not delete the event', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Manage events</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create events, edit details, top up seats and remove events. Past events are included here.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={() => setDialog({ kind: 'create' })}>
          <PlusIcon className="h-4 w-4" /> New event
        </button>
      </div>

      {error && <div className="card border-l-4 border-rose-400 p-4 text-sm text-rose-700">{error}</div>}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Seats</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && !events && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    Loading events...
                  </td>
                </tr>
              )}
              {events?.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    No events yet. Create the first one.
                  </td>
                </tr>
              )}
              {events?.map((event) => {
                const percent = event.totalSeats === 0 ? 100 : Math.round((event.seatsBooked / event.totalSeats) * 100);
                return (
                  <tr key={event.id} className="align-middle hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{event.name}</p>
                      <p className="text-xs text-slate-500">
                        {event.code} · {event.venue}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      <p>{formatDateTime(event.startsAt)}</p>
                      <p className="text-xs text-slate-400">{startLabel(event.startsAt)}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      {event.price === 0 ? 'Free' : formatCurrency(event.price)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-700">
                        {event.seatsBooked}/{event.totalSeats} booked
                      </p>
                      <div className="mt-1.5 h-1.5 w-28 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-indigo-500" style={{ width: `${percent}%` }} />
                      </div>
                      <p className="mt-1 text-xs text-slate-400">{event.seatsAvailable} available</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          className="btn-ghost !px-2.5 !py-1.5"
                          onClick={() => setDialog({ kind: 'seats', event })}
                          title="Add seats"
                        >
                          <SeatIcon className="h-4 w-4" /> Seats
                        </button>
                        <button
                          type="button"
                          className="btn-ghost !px-2.5 !py-1.5"
                          onClick={() => setDialog({ kind: 'edit', event })}
                          title="Edit event"
                        >
                          <PencilIcon className="h-4 w-4" /> Edit
                        </button>
                        <button
                          type="button"
                          className="btn-danger !px-2.5 !py-1.5"
                          onClick={() => setDialog({ kind: 'delete', event })}
                          title="Delete event"
                        >
                          <TrashIcon className="h-4 w-4" /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {(dialog?.kind === 'create' || dialog?.kind === 'edit') && (
        <EventFormDialog
          key={dialog.kind === 'edit' ? `edit-${dialog.event.id}` : 'create'}
          initial={dialog.kind === 'edit' ? dialog.event : undefined}
          onClose={() => setDialog(null)}
          onSaved={onSaved}
        />
      )}

      {dialog?.kind === 'seats' && (
        <AddSeatsDialog
          event={dialog.event}
          onClose={() => setDialog(null)}
          onSaved={(event) => {
            setEvents((current) => current?.map((item) => (item.id === event.id ? event : item)) ?? current);
            setDialog(null);
            toast.push(`Added seats to ${event.name} · ${event.totalSeats} total`);
          }}
        />
      )}

      <Modal
        open={dialog?.kind === 'delete'}
        title="Delete this event?"
        description={dialog?.kind === 'delete' ? `${dialog.event.name} (${dialog.event.code})` : undefined}
        onClose={() => setDialog(null)}
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setDialog(null)} disabled={deleting}>
              Keep it
            </button>
            <button type="button" className="btn-danger" onClick={confirmDelete} disabled={deleting}>
              {deleting ? 'Deleting...' : 'Delete event'}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Deleting an event also removes the bookings attached to it. This cannot be undone.
        </p>
      </Modal>
    </div>
  );
}
