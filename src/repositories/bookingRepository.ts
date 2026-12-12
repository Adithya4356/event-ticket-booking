import type { Db } from '../db';

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingRow {
  id: number;
  event_id: number;
  user_id: number;
  seats: number;
  total_price_paise: number;
  status: BookingStatus;
  created_at: string;
  cancelled_at: string | null;
}

export interface BookingJson {
  id: number;
  eventId: number;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
}

export function toBookingJson(row: BookingRow): BookingJson {
  return {
    id: row.id,
    eventId: row.event_id,
    tickets: row.seats,
    totalPrice: row.total_price_paise / 100,
    status: row.status,
    bookedAt: row.created_at,
    cancelledAt: row.cancelled_at,
  };
}

/**
 * Bookings own the seat arithmetic: an event's remaining seats are always
 * derived from confirmed bookings, never stored as a mutable counter, so a
 * cancellation gives the seats back simply by flipping the status.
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

  findById(id: number): BookingRow | undefined {
    return this.db.prepare('SELECT * FROM bookings WHERE id = ?').get(id) as BookingRow | undefined;
  }

  listByUser(userId: number): BookingRow[] {
    return this.db
      .prepare('SELECT * FROM bookings WHERE user_id = ? ORDER BY created_at DESC, id DESC')
      .all(userId) as BookingRow[];
  }

  create(input: {
    eventId: number;
    userId: number;
    tickets: number;
    totalPricePaise: number;
  }): BookingRow {
    const info = this.db
      .prepare(
        `INSERT INTO bookings (event_id, user_id, seats, total_price_paise, status, created_at)
         VALUES (?, ?, ?, ?, 'confirmed', ?)`,
      )
      .run(
        input.eventId,
        input.userId,
        input.tickets,
        input.totalPricePaise,
        new Date().toISOString(),
      );
    return this.findById(Number(info.lastInsertRowid))!;
  }

  cancel(id: number): BookingRow | undefined {
    const result = this.db
      .prepare(
        "UPDATE bookings SET status = 'cancelled', cancelled_at = ? WHERE id = ? AND status = 'confirmed'",
      )
      .run(new Date().toISOString(), id);
    return result.changes > 0 ? this.findById(id) : undefined;
  }
}
