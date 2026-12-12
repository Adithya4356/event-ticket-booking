import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { openDatabase } from '../src/db';
import {
  createAdminUser,
  createEvent,
  createTestApp,
  inDays,
  registerUser,
  type TestApp,
} from './helpers';

let ctx: TestApp;
let adminToken: string;

beforeEach(async () => {
  ctx = createTestApp();
  const admin = await createAdminUser(ctx.db);
  const res = await request(ctx.app)
    .post('/api/auth/login')
    .send({ email: admin.email, password: admin.password })
    .expect(200);
  adminToken = res.body.token;
});

afterEach(() => {
  ctx.cleanup();
});

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

const book = (token: string, eventId: number, body: unknown) =>
  request(ctx.app).post(`/api/events/${eventId}/book`).set(auth(token)).send(body as object);

const seatsOf = async (eventId: number) => {
  const res = await request(ctx.app).get(`/api/events/${eventId}`).expect(200);
  return res.body.event.seatsAvailable as number;
};

describe('POST /api/events/:id/book', () => {
  it('books tickets, stores the total price and reduces the seats available', async () => {
    const event = await createEvent(ctx.app, adminToken, { price: 499, totalSeats: 100 });
    const user = await registerUser(ctx.app);

    const res = await book(user.token, event.id, { tickets: 2 }).expect(201);

    expect(res.body.booking).toMatchObject({
      eventId: event.id,
      tickets: 2,
      totalPrice: 998,
      status: 'confirmed',
    });
    expect(res.body.booking.id).toEqual(expect.any(Number));
    expect(res.body.booking.bookedAt).toEqual(expect.any(String));
    expect(res.body.event.seatsAvailable).toBe(98);
    expect(await seatsOf(event.id)).toBe(98);
  });

  it('requires a signed-in user', async () => {
    const event = await createEvent(ctx.app, adminToken);
    await request(ctx.app).post(`/api/events/${event.id}/book`).send({ tickets: 1 }).expect(401);
  });

  it.each([
    ['zero tickets', 0],
    ['a negative count', -2],
    ['a fractional count', 1.5],
    ['a missing count', undefined],
  ])('rejects %s with 400 and leaves seats untouched', async (_label, tickets) => {
    const event = await createEvent(ctx.app, adminToken, { totalSeats: 10 });
    const user = await registerUser(ctx.app);

    await book(user.token, event.id, tickets === undefined ? {} : { tickets }).expect(400);

    expect(await seatsOf(event.id)).toBe(10);
  });

  it('rejects more tickets than are available, with a clear message', async () => {
    const event = await createEvent(ctx.app, adminToken, { totalSeats: 5 });
    const user = await registerUser(ctx.app);

    const res = await book(user.token, event.id, { tickets: 6 }).expect(400);

    expect(res.body.error.message).toMatch(/only 5/i);
    expect(await seatsOf(event.id)).toBe(5);
  });

  it('allows booking every remaining seat and then reports the event as sold out', async () => {
    const event = await createEvent(ctx.app, adminToken, { totalSeats: 3 });
    const user = await registerUser(ctx.app);

    await book(user.token, event.id, { tickets: 3 }).expect(201);
    expect(await seatsOf(event.id)).toBe(0);

    const second = await registerUser(ctx.app);
    await book(second.token, event.id, { tickets: 1 }).expect(400);
  });

  it('refuses to book an event that has already started', async () => {
    const event = await createEvent(ctx.app, adminToken, { startsAt: inDays(-1) });
    const user = await registerUser(ctx.app);

    const res = await book(user.token, event.id, { tickets: 1 }).expect(400);

    expect(res.body.error.message).toMatch(/already started/i);
  });

  it('404s for an unknown event', async () => {
    const user = await registerUser(ctx.app);
    await book(user.token, 123456, { tickets: 1 }).expect(404);
  });

  it('keeps the price agreed at booking time even if the event price later changes', async () => {
    const event = await createEvent(ctx.app, adminToken, { price: 499 });
    const user = await registerUser(ctx.app);
    await book(user.token, event.id, { tickets: 2 }).expect(201);

    await request(ctx.app)
      .put(`/api/events/${event.id}`)
      .set(auth(adminToken))
      .send({ price: 999 })
      .expect(200);

    const mine = await request(ctx.app).get('/api/bookings/me').set(auth(user.token)).expect(200);
    expect(mine.body.bookings[0].totalPrice).toBe(998);

    const second = await registerUser(ctx.app);
    const fresh = await book(second.token, event.id, { tickets: 1 }).expect(201);
    expect(fresh.body.booking.totalPrice).toBe(999);
  });
});

describe('GET /api/bookings/me', () => {
  it('returns only the caller bookings, newest first', async () => {
    const eventA = await createEvent(ctx.app, adminToken, { name: 'Alpha Night' });
    const eventB = await createEvent(ctx.app, adminToken, { name: 'Beta Night' });
    const me = await registerUser(ctx.app);
    const other = await registerUser(ctx.app);

    await book(me.token, eventA.id, { tickets: 1 }).expect(201);
    await book(me.token, eventB.id, { tickets: 2 }).expect(201);
    await book(other.token, eventA.id, { tickets: 1 }).expect(201);

    const res = await request(ctx.app).get('/api/bookings/me').set(auth(me.token)).expect(200);

    expect(res.body.bookings).toHaveLength(2);
    expect(res.body.bookings.map((b: { event: { name: string } }) => b.event.name)).toEqual([
      'Beta Night',
      'Alpha Night',
    ]);
  });

  it('returns an empty list for a user with no bookings', async () => {
    const user = await registerUser(ctx.app);
    const res = await request(ctx.app).get('/api/bookings/me').set(auth(user.token)).expect(200);
    expect(res.body.bookings).toEqual([]);
  });

  it('requires a signed-in user', async () => {
    await request(ctx.app).get('/api/bookings/me').expect(401);
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  const bookOne = async (tickets = 2) => {
    const event = await createEvent(ctx.app, adminToken, { price: 500, totalSeats: 10 });
    const user = await registerUser(ctx.app);
    const res = await book(user.token, event.id, { tickets }).expect(201);
    return { event, user, booking: res.body.booking };
  };

  it('cancels the booking and returns the tickets to the event', async () => {
    const { event, user, booking } = await bookOne(2);
    expect(await seatsOf(event.id)).toBe(8);

    const res = await request(ctx.app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set(auth(user.token))
      .expect(200);

    expect(res.body.booking.status).toBe('cancelled');
    expect(res.body.booking.cancelledAt).toEqual(expect.any(String));
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('refuses to cancel somebody else booking', async () => {
    const { user, booking } = await bookOne();
    const stranger = await registerUser(ctx.app);

    const res = await request(ctx.app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set(auth(stranger.token))
      .expect(403);

    expect(res.body.error.message).toMatch(/your own/i);

    const mine = await request(ctx.app).get('/api/bookings/me').set(auth(user.token)).expect(200);
    expect(mine.body.bookings[0].status).toBe('confirmed');
  });

  it('refuses to cancel the same booking twice and only returns the seats once', async () => {
    const { event, user, booking } = await bookOne(2);

    await request(ctx.app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set(auth(user.token))
      .expect(200);

    const res = await request(ctx.app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set(auth(user.token))
      .expect(409);

    expect(res.body.error.message).toMatch(/already cancelled/i);
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('refuses to cancel once the event has started', async () => {
    const event = await createEvent(ctx.app, adminToken, { startsAt: inDays(-1) });
    const user = await registerUser(ctx.app);
    const info = ctx.db
      .prepare(
        'INSERT INTO bookings (event_id, user_id, seats, total_price_paise, status, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(event.id, user.user.id, 2, 99800, 'confirmed', new Date().toISOString());

    const res = await request(ctx.app)
      .post(`/api/bookings/${Number(info.lastInsertRowid)}/cancel`)
      .set(auth(user.token))
      .expect(400);

    expect(res.body.error.message).toMatch(/started/i);
  });

  it('404s for an unknown booking and 401s without a token', async () => {
    const { user } = await bookOne();
    await request(ctx.app).post('/api/bookings/987654/cancel').set(auth(user.token)).expect(404);
    await request(ctx.app).post('/api/bookings/1/cancel').expect(401);
  });
});

describe('persistence', () => {
  it('keeps users, events and bookings after the database is reopened', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'etb-persist-'));
    const file = join(dir, 'app.db');

    const db1 = openDatabase(file);
    const app1 = createApp(db1);
    const admin = await createAdminUser(db1);
    const adminLogin = await request(app1)
      .post('/api/auth/login')
      .send({ email: admin.email, password: admin.password })
      .expect(200);
    const event = await createEvent(app1, adminLogin.body.token, { totalSeats: 4 });
    const user = await registerUser(app1);
    await request(app1)
      .post(`/api/events/${event.id}/book`)
      .set(auth(user.token))
      .send({ tickets: 3 })
      .expect(201);
    db1.close();

    const db2 = openDatabase(file);
    const app2 = createApp(db2);
    const res = await request(app2).get('/api/bookings/me').set(auth(user.token)).expect(200);

    expect(res.body.bookings).toHaveLength(1);
    expect(res.body.bookings[0]).toMatchObject({ tickets: 3, status: 'confirmed' });
    const detail = await request(app2).get(`/api/events/${event.id}`).expect(200);
    expect(detail.body.event.seatsAvailable).toBe(1);

    db2.close();
    rmSync(dir, { recursive: true, force: true });
  });
});
