import type { Db } from '../db';

/**
 * Bookings own the seat arithmetic: an event's remaining seats are always
 * derived from confirmed bookings, never stored as a mutable counter.
 */
export class BookingRepository {
  constructor(private readonly db: Db) {}

  bookedSeats(eventId: number): number {
    const row = this.db
      .prepare(
        "SELECT COALESCE(SUM(seats), 0) AS total FROM bookings WHERE event_id = ? AND status = 'confirmed'",
      )
      .get(eventId) as { total: number };
    return row.total;
  }
}
