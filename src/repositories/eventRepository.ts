import type { Db } from '../db';

export interface EventRow {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: string;
  total_seats: number;
  price_paise: number;
  created_by: number | null;
  created_at: string;
  updated_at: string;
}

export interface EventWithSeatsRow extends EventRow {
  seats_booked: number;
}

export type EventStatus = 'upcoming' | 'started';

export interface EventJson {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  price: number;
  totalSeats: number;
  seatsBooked: number;
  seatsAvailable: number;
  status: EventStatus;
  createdAt: string;
  updatedAt: string;
}

/** Money is stored in paise; the API speaks rupees so the UI never divides. */
export function toEventJson(row: EventWithSeatsRow, now = Date.now()): EventJson {
  const seatsBooked = row.seats_booked ?? 0;
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    startsAt: row.starts_at,
    price: row.price_paise / 100,
    totalSeats: row.total_seats,
    seatsBooked,
    seatsAvailable: row.total_seats - seatsBooked,
    status: new Date(row.starts_at).getTime() <= now ? 'started' : 'upcoming',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const EVENT_SORTS = {
  date: 'e.starts_at ASC',
  price_asc: 'e.price_paise ASC, e.starts_at ASC',
  price_desc: 'e.price_paise DESC, e.starts_at ASC',
  name: 'e.name COLLATE NOCASE ASC',
} as const;

export type EventSort = keyof typeof EVENT_SORTS;

export interface EventFilters {
  name?: string;
  venue?: string;
  category?: string;
  from?: string;
  to?: string;
  minPricePaise?: number;
  maxPricePaise?: number;
  upcomingOnly?: boolean;
  sort?: EventSort;
}

export interface EventInput {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  totalSeats: number;
  pricePaise: number;
  createdBy: number | null;
}

export type EventPatch = Partial<Omit<EventInput, 'createdBy'>>;

/** Seats still for sale = total seats minus seats held by confirmed bookings. */
const SELECT_WITH_SEATS = `
  SELECT e.*,
         COALESCE((
           SELECT SUM(b.seats) FROM bookings b
           WHERE b.event_id = e.id AND b.status = 'confirmed'
         ), 0) AS seats_booked
  FROM events e
`;

export class EventRepository {
  constructor(private readonly db: Db) {}

  findById(id: number): EventWithSeatsRow | undefined {
    return this.db.prepare(`${SELECT_WITH_SEATS} WHERE e.id = ?`).get(id) as
      | EventWithSeatsRow
      | undefined;
  }

  findByCode(code: string): EventRow | undefined {
    return this.db.prepare('SELECT * FROM events WHERE code = ?').get(code) as EventRow | undefined;
  }

  create(input: EventInput): EventWithSeatsRow {
    const now = new Date().toISOString();
    const info = this.db
      .prepare(
        `INSERT INTO events (code, name, venue, category, starts_at, total_seats, price_paise, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.code,
        input.name,
        input.venue,
        input.category,
        input.startsAt,
        input.totalSeats,
        input.pricePaise,
        input.createdBy,
        now,
        now,
      );
    return this.findById(Number(info.lastInsertRowid))!;
  }

  update(id: number, patch: EventPatch): EventWithSeatsRow | undefined {
    const columns: string[] = [];
    const values: unknown[] = [];

    const assign = (column: string, value: unknown) => {
      columns.push(`${column} = ?`);
      values.push(value);
    };

    if (patch.code !== undefined) assign('code', patch.code);
    if (patch.name !== undefined) assign('name', patch.name);
    if (patch.venue !== undefined) assign('venue', patch.venue);
    if (patch.category !== undefined) assign('category', patch.category);
    if (patch.startsAt !== undefined) assign('starts_at', patch.startsAt);
    if (patch.totalSeats !== undefined) assign('total_seats', patch.totalSeats);
    if (patch.pricePaise !== undefined) assign('price_paise', patch.pricePaise);

    if (columns.length === 0) return this.findById(id);

    assign('updated_at', new Date().toISOString());
    values.push(id);

    const result = this.db
      .prepare(`UPDATE events SET ${columns.join(', ')} WHERE id = ?`)
      .run(...values);

    return result.changes > 0 ? this.findById(id) : undefined;
  }

  delete(id: number): boolean {
    return this.db.prepare('DELETE FROM events WHERE id = ?').run(id).changes > 0;
  }

  addSeats(id: number, seats: number): EventWithSeatsRow | undefined {
    const result = this.db
      .prepare('UPDATE events SET total_seats = total_seats + ?, updated_at = ? WHERE id = ?')
      .run(seats, new Date().toISOString(), id);
    return result.changes > 0 ? this.findById(id) : undefined;
  }

  search(filters: EventFilters, now = new Date().toISOString()): EventWithSeatsRow[] {
    const where: string[] = [];
    const params: unknown[] = [];

    if (filters.upcomingOnly) {
      where.push('e.starts_at > ?');
      params.push(now);
    }
    if (filters.name) {
      where.push('e.name LIKE ?');
      params.push(`%${filters.name}%`);
    }
    if (filters.venue) {
      where.push('e.venue LIKE ?');
      params.push(`%${filters.venue}%`);
    }
    if (filters.category) {
      where.push('e.category = ? COLLATE NOCASE');
      params.push(filters.category);
    }
    if (filters.from) {
      where.push('e.starts_at >= ?');
      params.push(filters.from);
    }
    if (filters.to) {
      where.push('e.starts_at <= ?');
      params.push(filters.to);
    }
    if (filters.minPricePaise !== undefined) {
      where.push('e.price_paise >= ?');
      params.push(filters.minPricePaise);
    }
    if (filters.maxPricePaise !== undefined) {
      where.push('e.price_paise <= ?');
      params.push(filters.maxPricePaise);
    }

    const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const order = EVENT_SORTS[filters.sort ?? 'date'];

    return this.db
      .prepare(`${SELECT_WITH_SEATS} ${clause} ORDER BY ${order}`)
      .all(...params) as EventWithSeatsRow[];
  }
}
