import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../auth/middleware';
import type { Db } from '../db';
import { notFoundError, parse } from '../errors';
import { BookingRepository, toBookingJson } from '../repositories/bookingRepository';
import { EventRepository, toEventJson } from '../repositories/eventRepository';
import { BookingService } from '../services/bookingService';

const bookTicketsSchema = z.object({
  tickets: z.coerce
    .number()
    .int('Tickets must be a whole number')
    .min(1, 'Book at least one ticket')
    .max(10, 'Book at most 10 tickets per booking'),
});

function bookingId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw notFoundError('Booking not found');
  }
  return id;
}

export function bookingsRouter(db: Db): Router {
  const router = Router();
  const events = new EventRepository(db);
  const bookings = new BookingRepository(db);
  const service = new BookingService(db, events, bookings);

  router.post('/events/:id/book', authenticate, (req, res) => {
    const eventId = Number(req.params.id);
    if (!Number.isInteger(eventId) || eventId <= 0) {
      throw notFoundError('Event not found');
    }
    const { tickets } = parse(bookTicketsSchema, req.body);
    const { booking, event } = service.book(req.user!.id, eventId, tickets);
    res.status(201).json({ booking: toBookingJson(booking), event: toEventJson(event) });
  });

  router.get('/bookings/me', authenticate, (req, res) => {
    const results = service.listForUser(req.user!.id);
    res.json({
      bookings: results.map(({ booking, event }) => ({
        ...toBookingJson(booking),
        event: toEventJson(event),
      })),
      count: results.length,
    });
  });

  router.post('/bookings/:id/cancel', authenticate, (req, res) => {
    const { booking, event } = service.cancel(req.user!.id, bookingId(req.params.id));
    res.json({ booking: toBookingJson(booking), event: toEventJson(event) });
  });

  return router;
}
