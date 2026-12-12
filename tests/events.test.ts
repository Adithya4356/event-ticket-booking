import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createAdminUser,
  createEvent,
  createTestApp,
  eventPayload,
  inDays,
  registerUser,
  type TestApp,
} from './helpers';

let ctx: TestApp;
let adminToken: string;
let adminId: number;

beforeEach(async () => {
  ctx = createTestApp();
  const admin = await createAdminUser(ctx.db);
  adminId = admin.id;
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

describe('POST /api/events', () => {
  it('rejects an anonymous caller with 401', async () => {
    await request(ctx.app).post('/api/events').send(eventPayload()).expect(401);
  });

  it('rejects a signed-in non-admin with 403', async () => {
    const user = await registerUser(ctx.app);
    await request(ctx.app)
      .post('/api/events')
      .set(auth(user.token))
      .send(eventPayload())
      .expect(403);
  });

  it('lets an admin create an event and returns it with seat information', async () => {
    const payload = eventPayload({ code: 'BTS-2027', price: 499, totalSeats: 120 });

    const res = await request(ctx.app)
      .post('/api/events')
      .set(auth(adminToken))
      .send(payload)
      .expect(201);

    expect(res.body.event).toMatchObject({
      code: 'BTS-2027',
      name: payload.name,
      venue: payload.venue,
      category: payload.category,
      price: 499,
      totalSeats: 120,
      seatsBooked: 0,
      seatsAvailable: 120,
      status: 'upcoming',
    });
    expect(res.body.event.id).toEqual(expect.any(Number));
    expect(new Date(res.body.event.startsAt).toISOString()).toBe(payload.startsAt);
  });

  it('rejects a duplicate event code with a clear 409', async () => {
    const payload = eventPayload({ code: 'DUP-1' });
    await request(ctx.app).post('/api/events').set(auth(adminToken)).send(payload).expect(201);

    const res = await request(ctx.app)
      .post('/api/events')
      .set(auth(adminToken))
      .send({ ...payload, name: 'Another event' })
      .expect(409);

    expect(res.body.error.message).toMatch(/code/i);
  });

  it('treats event codes case-insensitively', async () => {
    const payload = eventPayload({ code: 'case-1' });
    await request(ctx.app).post('/api/events').set(auth(adminToken)).send(payload).expect(201);

    await request(ctx.app)
      .post('/api/events')
      .set(auth(adminToken))
      .send({ ...payload, code: 'CASE-1' })
      .expect(409);
  });

  it('rejects invalid payloads with 400 and creates nothing', async () => {
    await request(ctx.app)
      .post('/api/events')
      .set(auth(adminToken))
      .send({ ...eventPayload(), name: '' })
      .expect(400);

    await request(ctx.app)
      .post('/api/events')
      .set(auth(adminToken))
      .send({ ...eventPayload(), price: -10 })
      .expect(400);

    await request(ctx.app)
      .post('/api/events')
      .set(auth(adminToken))
      .send({ ...eventPayload(), startsAt: 'next tuesday' })
      .expect(400);

    const count = ctx.db.prepare('SELECT COUNT(*) AS n FROM events').get() as { n: number };
    expect(count.n).toBe(0);
  });
});

describe('GET /api/events', () => {
  it('lists only upcoming events, soonest first', async () => {
    const soon = await createEvent(ctx.app, adminToken, { name: 'Soon', startsAt: inDays(2) });
    const later = await createEvent(ctx.app, adminToken, { name: 'Later', startsAt: inDays(20) });
    await createEvent(ctx.app, adminToken, { name: 'Gone', startsAt: inDays(-2) });

    const res = await request(ctx.app).get('/api/events').expect(200);

    expect(res.body.events.map((e: { id: number }) => e.id)).toEqual([soon.id, later.id]);
    expect(res.body.events[0]).toMatchObject({ name: 'Soon', seatsAvailable: 100 });
  });

  it('returns an event by id and 404s for an unknown one', async () => {
    const event = await createEvent(ctx.app, adminToken);

    const found = await request(ctx.app).get(`/api/events/${event.id}`).expect(200);
    expect(found.body.event.code).toBe(event.code);

    await request(ctx.app).get('/api/events/999999').expect(404);
  });
});

describe('GET /api/events/search', () => {
  const seed = async () => {
    const concert = await createEvent(ctx.app, adminToken, {
      name: 'Sunburn Arena',
      venue: 'Nehru Stadium',
      category: 'concert',
      price: 2500,
      startsAt: inDays(10),
    });
    const conference = await createEvent(ctx.app, adminToken, {
      name: 'Bengaluru Tech Summit',
      venue: 'Palace Grounds',
      category: 'conference',
      price: 499,
      startsAt: inDays(40),
    });
    const theatre = await createEvent(ctx.app, adminToken, {
      name: 'Midsummer Night Dream',
      venue: 'Rangashankara',
      category: 'theatre',
      price: 750,
      startsAt: inDays(70),
    });
    return { concert, conference, theatre };
  };

  it('finds events by a partial, case-insensitive name', async () => {
    await seed();
    const res = await request(ctx.app).get('/api/events/search?name=tech').expect(200);
    expect(res.body.events.map((e: { name: string }) => e.name)).toEqual(['Bengaluru Tech Summit']);
  });

  it('finds events by venue', async () => {
    await seed();
    const res = await request(ctx.app).get('/api/events/search?venue=palace').expect(200);
    expect(res.body.events).toHaveLength(1);
    expect(res.body.events[0].venue).toBe('Palace Grounds');
  });

  it('finds events by category', async () => {
    const { concert } = await seed();
    const res = await request(ctx.app).get('/api/events/search?category=concert').expect(200);
    expect(res.body.events.map((e: { id: number }) => e.id)).toEqual([concert.id]);
  });

  it('filters by a date range', async () => {
    const { concert } = await seed();
    const from = inDays(5);
    const to = inDays(20);

    const res = await request(ctx.app)
      .get(`/api/events/search?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)
      .expect(200);

    expect(res.body.events.map((e: { id: number }) => e.id)).toEqual([concert.id]);
  });

  it('filters by a price range', async () => {
    await seed();
    const res = await request(ctx.app).get('/api/events/search?minPrice=500&maxPrice=1000').expect(200);
    expect(res.body.events.map((e: { name: string }) => e.name)).toEqual(['Midsummer Night Dream']);
  });

  it('combines filters', async () => {
    await seed();
    const res = await request(ctx.app)
      .get('/api/events/search?name=summit&category=conference')
      .expect(200);
    expect(res.body.events).toHaveLength(1);
  });

  it('returns an empty list when nothing matches', async () => {
    await seed();
    const res = await request(ctx.app).get('/api/events/search?name=zzzz').expect(200);
    expect(res.body.events).toEqual([]);
  });

  it('rejects a malformed date with 400', async () => {
    await request(ctx.app).get('/api/events/search?from=not-a-date').expect(400);
  });
});

describe('PUT /api/events/:id', () => {
  it('lets an admin update an event', async () => {
    const event = await createEvent(ctx.app, adminToken);
    const res = await request(ctx.app)
      .put(`/api/events/${event.id}`)
      .set(auth(adminToken))
      .send({ name: 'Renamed Summit', price: 899 })
      .expect(200);

    expect(res.body.event).toMatchObject({ id: event.id, name: 'Renamed Summit', price: 899 });
  });

  it('rejects renaming to an existing code with 409', async () => {
    const first = await createEvent(ctx.app, adminToken, { code: 'ONE-1' });
    await createEvent(ctx.app, adminToken, { code: 'TWO-2' });

    await request(ctx.app)
      .put(`/api/events/${first.id}`)
      .set(auth(adminToken))
      .send({ code: 'TWO-2' })
      .expect(409);
  });

  it('refuses to drop total seats below what is already booked', async () => {
    const event = await createEvent(ctx.app, adminToken, { totalSeats: 10 });
    const user = await registerUser(ctx.app);
    ctx.db
      .prepare(
        'INSERT INTO bookings (event_id, user_id, seats, total_price_paise, status, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(event.id, user.user.id, 6, 6 * 49900, 'confirmed', new Date().toISOString());

    const res = await request(ctx.app)
      .put(`/api/events/${event.id}`)
      .set(auth(adminToken))
      .send({ totalSeats: 5 })
      .expect(400);

    expect(res.body.error.message).toMatch(/booked/i);
  });

  it('404s for an unknown event', async () => {
    await request(ctx.app)
      .put('/api/events/424242')
      .set(auth(adminToken))
      .send({ name: 'Ghost' })
      .expect(404);
  });
});

describe('DELETE /api/events/:id', () => {
  it('lets an admin delete an event', async () => {
    const event = await createEvent(ctx.app, adminToken);
    await request(ctx.app).delete(`/api/events/${event.id}`).set(auth(adminToken)).expect(204);
    await request(ctx.app).get(`/api/events/${event.id}`).expect(404);
  });

  it('rejects a non-admin with 403', async () => {
    const event = await createEvent(ctx.app, adminToken);
    const user = await registerUser(ctx.app);
    await request(ctx.app).delete(`/api/events/${event.id}`).set(auth(user.token)).expect(403);
  });

  it('404s for an unknown event', async () => {
    await request(ctx.app).delete('/api/events/777777').set(auth(adminToken)).expect(404);
  });
});

describe('POST /api/events/:id/add-seats', () => {
  it('increases total and available seats', async () => {
    const event = await createEvent(ctx.app, adminToken, { totalSeats: 50 });

    const res = await request(ctx.app)
      .post(`/api/events/${event.id}/add-seats`)
      .set(auth(adminToken))
      .send({ seats: 25 })
      .expect(200);

    expect(res.body.event).toMatchObject({ totalSeats: 75, seatsAvailable: 75, seatsBooked: 0 });
  });

  it('rejects zero or negative seats with 400', async () => {
    const event = await createEvent(ctx.app, adminToken);
    await request(ctx.app)
      .post(`/api/events/${event.id}/add-seats`)
      .set(auth(adminToken))
      .send({ seats: 0 })
      .expect(400);
    await request(ctx.app)
      .post(`/api/events/${event.id}/add-seats`)
      .set(auth(adminToken))
      .send({ seats: -5 })
      .expect(400);
  });

  it('rejects a non-admin with 403 and an unknown event with 404', async () => {
    const event = await createEvent(ctx.app, adminToken);
    const user = await registerUser(ctx.app);

    await request(ctx.app)
      .post(`/api/events/${event.id}/add-seats`)
      .set(auth(user.token))
      .send({ seats: 5 })
      .expect(403);

    await request(ctx.app)
      .post('/api/events/888888/add-seats')
      .set(auth(adminToken))
      .send({ seats: 5 })
      .expect(404);
  });
});
