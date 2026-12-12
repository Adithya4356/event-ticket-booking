import type { Db } from '../db';
import { badRequest, conflict, forbidden, notFoundError } from '../errors';
import { EventRepository, type EventWithSeatsRow } from '../repositories/eventRepository';
import { BookingRepository, type BookingRow } from '../repositories/bookingRepository';

export interface BookingResult {
  booking: BookingRow;
  event: EventWithSeatsRow;
}

/**
 * Business rules for bookings live here so the HTTP layer only translates
 * requests and responses, and the repositories only speak SQL.
 */
export class BookingService {
  constructor(
    private readonly db: Db,
    private readonly events: EventRepository,
    private readonly bookings: BookingRepository,
  ) {}

  /**
   * Reads availability and inserts the booking inside one SQLite transaction,
   * so two requests racing for the last seats cannot both succeed.
   */
  book(userId: number, eventId: number, tickets: number, now = new Date()): BookingResult {
    const run = this.db.transaction((): BookingResult => {
      const event = this.events.findById(eventId);
      if (!event) {
        throw notFoundError('Event not found');
      }
      if (new Date(event.starts_at).getTime() <= now.getTime()) {
        throw badRequest('This event has already started, so it cannot be booked');
      }

      const seatsAvailable = event.total_seats - event.seats_booked;
      if (tickets > seatsAvailable) {
        throw badRequest(
          seatsAvailable === 0
            ? 'This event is sold out'
            : `Only ${seatsAvailable} ticket(s) left for this event`,
        );
      }

      const booking = this.bookings.create({
        eventId,
        userId,
        tickets,
        totalPricePaise: event.price_paise * tickets,
      });

      return { booking, event: this.events.findById(eventId)! };
    });

    return run();
  }

  listForUser(userId: number): BookingResult[] {
    const events = new Map<number, EventWithSeatsRow>();
    return this.bookings.listByUser(userId).map((booking) => {
      let event = events.get(booking.event_id);
      if (!event) {
        event = this.events.findById(booking.event_id)!;
        events.set(booking.event_id, event);
      }
      return { booking, event };
    });
  }

  cancel(userId: number, bookingId: number, now = new Date()): BookingResult {
    const booking = this.bookings.findById(bookingId);
    if (!booking) {
      throw notFoundError('Booking not found');
    }
    if (booking.user_id !== userId) {
      throw forbidden('You can only cancel your own bookings');
    }
    if (booking.status === 'cancelled') {
      throw conflict('This booking is already cancelled');
    }

    const event = this.events.findById(booking.event_id);
    if (event && new Date(event.starts_at).getTime() <= now.getTime()) {
      throw badRequest('You cannot cancel a booking once the event has started');
    }

    const cancelled = this.bookings.cancel(bookingId);
    if (!cancelled) {
      // Lost a race with another cancel for the same booking.
      throw conflict('This booking is already cancelled');
    }

    return { booking: cancelled, event: this.events.findById(booking.event_id)! };
  }
}
