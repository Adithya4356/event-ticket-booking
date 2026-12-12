import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, DEFAULT_PASSWORD, registerUser, type TestApp } from './helpers';

let ctx: TestApp;

beforeEach(() => {
  ctx = createTestApp();
});

afterEach(() => {
  ctx.cleanup();
});

const creds = { email: 'adithya@example.com', password: DEFAULT_PASSWORD };

describe('POST /api/auth/register', () => {
  it('creates the account and returns a JWT plus the public user', async () => {
    const res = await request(ctx.app).post('/api/auth/register').send(creds).expect(201);

    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ email: creds.email, role: 'user' });
    expect(res.body.user).not.toHaveProperty('password');
    expect(res.body.user).not.toHaveProperty('password_hash');
  });

  it('stores a password hash, never the raw password', async () => {
    await request(ctx.app).post('/api/auth/register').send(creds).expect(201);

    const row = ctx.db
      .prepare('SELECT password_hash FROM users WHERE email = ?')
      .get(creds.email) as { password_hash: string };

    expect(row.password_hash).not.toBe(creds.password);
    expect(row.password_hash.startsWith('$2')).toBe(true);
  });

  it('rejects an email that is already registered with 409', async () => {
    await request(ctx.app).post('/api/auth/register').send(creds).expect(201);

    const res = await request(ctx.app).post('/api/auth/register').send(creds).expect(409);

    expect(res.body.error.message).toMatch(/already/i);
  });

  it('treats emails case-insensitively when checking for duplicates', async () => {
    await request(ctx.app).post('/api/auth/register').send(creds).expect(201);

    await request(ctx.app)
      .post('/api/auth/register')
      .send({ ...creds, email: creds.email.toUpperCase() })
      .expect(409);
  });

  it('rejects a malformed email with 400', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/register')
      .send({ email: 'not-an-email', password: DEFAULT_PASSWORD })
      .expect(400);

    expect(res.body.error.code).toBe('bad_request');
  });

  it('rejects a password shorter than 8 characters with 400', async () => {
    await request(ctx.app)
      .post('/api/auth/register')
      .send({ email: creds.email, password: 'short' })
      .expect(400);
  });
});

describe('POST /api/auth/login', () => {
  it('returns a JWT for correct credentials', async () => {
    await registerUser(ctx.app, creds);

    const res = await request(ctx.app).post('/api/auth/login').send(creds).expect(200);

    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.email).toBe(creds.email);
  });

  it('rejects a wrong password with 401', async () => {
    await registerUser(ctx.app, creds);

    const res = await request(ctx.app)
      .post('/api/auth/login')
      .send({ ...creds, password: 'WrongPassword1' })
      .expect(401);

    expect(res.body.error.message).toMatch(/invalid email or password/i);
  });

  it('rejects an unknown email with the same generic message', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: DEFAULT_PASSWORD })
      .expect(401);

    expect(res.body.error.message).toMatch(/invalid email or password/i);
  });
});

describe('GET /api/auth/me', () => {
  it('returns the caller described by the bearer token', async () => {
    const { token, user } = await registerUser(ctx.app);

    const res = await request(ctx.app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.user).toMatchObject({ id: user.id, role: 'user' });
  });

  it('rejects a request with no token', async () => {
    await request(ctx.app).get('/api/auth/me').expect(401);
  });

  it('rejects a malformed token', async () => {
    await request(ctx.app).get('/api/auth/me').set('Authorization', 'Bearer not.a.jwt').expect(401);
  });
});
