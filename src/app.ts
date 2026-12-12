import cors from 'cors';
import express, { type Express } from 'express';
import type { Db } from './db';
import { errorHandler, notFoundHandler } from './errors';
import { authRouter } from './routes/auth';
import { bookingsRouter } from './routes/bookings';
import { eventsRouter } from './routes/events';

export function createApp(db: Db): Express {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', db: db.open ? 'connected' : 'closed' });
  });

  app.use('/api/auth', authRouter(db));
  app.use('/api/events', eventsRouter(db));
  // Booking routes span both /events/:id/book and /bookings/me, so they mount at /api.
  app.use('/api', bookingsRouter(db));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
