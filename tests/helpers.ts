import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Express } from 'express';
import request from 'supertest';
import { createApp } from '../src/app';
import { hashPassword } from '../src/auth/password';
import { openDatabase, type Db } from '../src/db';

export interface TestApp {
  app: Express;
  db: Db;
  cleanup: () => void;
}

/** Each test file gets a real, file-backed SQLite database so nothing is faked. */
export function createTestApp(): TestApp {
  const dir = mkdtempSync(join(tmpdir(), 'etb-test-'));
  const file = join(dir, 'test.db');
  const db = openDatabase(file);
  return {
    app: createApp(db),
    db,
    cleanup: () => {
      db.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

export const DEFAULT_PASSWORD = 'Password123';

const unique = () => Math.random().toString(36).slice(2, 10);

export interface RegisteredUser {
  token: string;
  user: { id: number; email: string; role: string };
  email: string;
  password: string;
}

export async function registerUser(
  app: Express,
  overrides: { email?: string; password?: string } = {},
): Promise<RegisteredUser> {
  const payload = {
    email: overrides.email ?? `user-${unique()}@example.com`,
    password: overrides.password ?? DEFAULT_PASSWORD,
  };
  const res = await request(app).post('/api/auth/register').send(payload).expect(201);
  return { ...res.body, email: payload.email, password: payload.password };
}

/** Admins are provisioned out of band (seed script / DBA), never through public sign-up. */
export async function createAdminUser(
  db: Db,
  email = 'admin@example.com',
  password = 'AdminPass123',
): Promise<{ id: number; email: string; password: string; role: 'admin' }> {
  const hash = await hashPassword(password);
  const info = db
    .prepare('INSERT INTO users (email, password_hash, role, created_at) VALUES (?, ?, ?, ?)')
    .run(email, hash, 'admin', new Date().toISOString());
  return { id: Number(info.lastInsertRowid), email, password, role: 'admin' };
}

export async function login(app: Express, email: string, password: string): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({ email, password }).expect(200);
  return res.body.token as string;
}

export const inDays = (days: number): string =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

export interface EventPayload {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  price: number;
  totalSeats: number;
}

export function eventPayload(overrides: Partial<EventPayload> = {}): EventPayload {
  return {
    code: `EVT-${unique().toUpperCase()}`,
    name: 'Bengaluru Tech Summit',
    venue: 'Palace Grounds',
    category: 'conference',
    startsAt: inDays(30),
    price: 499,
    totalSeats: 100,
    ...overrides,
  };
}

export async function createEvent(
  app: Express,
  token: string,
  overrides: Partial<EventPayload> = {},
): Promise<any> {
  const res = await request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${token}`)
    .send(eventPayload(overrides))
    .expect(201);
  return res.body.event;
}
