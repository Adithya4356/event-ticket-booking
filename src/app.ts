import cors from 'cors';
import express, { type Express } from 'express';
import type { Db } from './db';
import { errorHandler, notFoundHandler } from './errors';
import { authRouter } from './routes/auth';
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

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
