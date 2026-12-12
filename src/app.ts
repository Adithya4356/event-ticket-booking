import cors from 'cors';
import express, { type Express } from 'express';
import type { Db } from './db';
import { errorHandler, notFoundHandler } from './errors';

export function createApp(db: Db): Express {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', db: db.open ? 'connected' : 'closed' });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
