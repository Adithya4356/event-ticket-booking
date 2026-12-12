import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp } from './helpers';

describe('health', () => {
  it('reports the API and database as up', async () => {
    const { app, cleanup } = createTestApp();
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', db: 'connected' });
    cleanup();
  });
});
