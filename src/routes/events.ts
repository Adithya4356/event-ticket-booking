import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireAdmin } from '../auth/middleware';
import type { Db } from '../db';
import { badRequest, conflict, notFoundError, parse } from '../errors';
import { EventRepository, toEventJson } from '../repositories/eventRepository';
import { BookingRepository } from '../repositories/bookingRepository';

const isoDateTime = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Use a valid ISO-8601 date and time');

const eventFields = {
  code: z
    .string()
    .trim()
    .min(3, 'Event code must be at least 3 characters')
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, 'Event code can use letters, numbers, dashes and underscores only'),
  name: z.string().trim().min(2, 'Event name is required').max(120),
  venue: z.string().trim().min(2, 'Venue is required').max(160),
  category: z.string().trim().min(2, 'Category is required').max(40),
  startsAt: isoDateTime,
  price: z.coerce.number().min(0, 'Price cannot be negative').max(10_000_000),
  totalSeats: z.coerce
    .number()
    .int('Seats must be a whole number')
    .min(0, 'Seats cannot be negative')
    .max(1_000_000),
};

const createEventSchema = z.object(eventFields);
const updateEventSchema = z
  .object(eventFields)
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Send at least one field to update');

const searchSchema = z.object({
  name: z.string().trim().min(1).optional(),
  venue: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  from: isoDateTime.optional(),
  to: isoDateTime.optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  sort: z.enum(['date', 'price_asc', 'price_desc', 'name']).optional(),
  includePast: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true'),
});

const addSeatsSchema = z.object({
  seats: z.coerce.number().int('Seats must be a whole number').min(1, 'Add at least one seat'),
});

const rupeesToPaise = (rupees: number): number => Math.round(rupees * 100);

function eventId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw notFoundError('Event not found');
  }
  return id;
}

export function eventsRouter(db: Db): Router {
  const router = Router();
  const events = new EventRepository(db);
  const bookings = new BookingRepository(db);

  const load = (id: number) => {
    const event = events.findById(id);
    if (!event) throw notFoundError('Event not found');
    return event;
  };

  // Registered before '/:id' so "search" is never read as an event id.
  router.get('/search', (req, res) => {
    const query = parse(searchSchema, req.query);
    const rows = events.search({
      name: query.name,
      venue: query.venue,
      category: query.category,
      from: query.from && new Date(query.from).toISOString(),
      to: query.to && new Date(query.to).toISOString(),
      minPricePaise: query.minPrice === undefined ? undefined : rupeesToPaise(query.minPrice),
      maxPricePaise: query.maxPrice === undefined ? undefined : rupeesToPaise(query.maxPrice),
      sort: query.sort,
      upcomingOnly: !query.includePast,
    });
    res.json({ events: rows.map((row) => toEventJson(row)), count: rows.length });
  });

  router.get('/', (_req, res) => {
    const rows = events.search({ upcomingOnly: true, sort: 'date' });
    res.json({ events: rows.map((row) => toEventJson(row)), count: rows.length });
  });

  router.get('/:id', (req, res) => {
    res.json({ event: toEventJson(load(eventId(req.params.id))) });
  });

  router.post('/', authenticate, requireAdmin, (req, res) => {
    const body = parse(createEventSchema, req.body);

    if (events.findByCode(body.code)) {
      throw conflict(`Event code "${body.code}" is already in use`);
    }

    const created = events.create({
      code: body.code,
      name: body.name,
      venue: body.venue,
      category: body.category,
      startsAt: new Date(body.startsAt).toISOString(),
      totalSeats: body.totalSeats,
      pricePaise: rupeesToPaise(body.price),
      createdBy: req.user!.id,
    });

    res.status(201).json({ event: toEventJson(created) });
  });

  router.put('/:id', authenticate, requireAdmin, (req, res) => {
    const id = eventId(req.params.id);
    const event = load(id);
    const body = parse(updateEventSchema, req.body);

    if (body.code && body.code.toLowerCase() !== event.code.toLowerCase()) {
      const existing = events.findByCode(body.code);
      if (existing && existing.id !== id) {
        throw conflict(`Event code "${body.code}" is already in use`);
      }
    }

    if (body.totalSeats !== undefined) {
      const booked = bookings.bookedSeats(id);
      if (body.totalSeats < booked) {
        throw badRequest(
          `This event already has ${booked} seats booked, so total seats cannot drop below ${booked}`,
        );
      }
    }

    const updated = events.update(id, {
      code: body.code,
      name: body.name,
      venue: body.venue,
      category: body.category,
      startsAt: body.startsAt ? new Date(body.startsAt).toISOString() : undefined,
      totalSeats: body.totalSeats,
      pricePaise: body.price === undefined ? undefined : rupeesToPaise(body.price),
    });

    res.json({ event: toEventJson(updated!) });
  });

  router.delete('/:id', authenticate, requireAdmin, (req, res) => {
    const id = eventId(req.params.id);
    load(id);
    events.delete(id);
    res.status(204).send();
  });

  router.post('/:id/add-seats', authenticate, requireAdmin, (req, res) => {
    const id = eventId(req.params.id);
    load(id);
    const { seats } = parse(addSeatsSchema, req.body);
    const updated = events.addSeats(id, seats);
    res.json({ event: toEventJson(updated!) });
  });

  return router;
}
