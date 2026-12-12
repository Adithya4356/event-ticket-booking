import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../auth/middleware';
import { hashPassword, verifyPassword } from '../auth/password';
import { signToken } from '../auth/tokens';
import type { Db } from '../db';
import { conflict, parse, unauthorized, wrap } from '../errors';
import { toPublicUser, UserRepository } from '../repositories/userRepository';

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'Enter a valid email address');

const registerSchema = z.object({
  email: emailField,
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Password is required'),
});

export function authRouter(db: Db): Router {
  const router = Router();
  const users = new UserRepository(db);

  router.post(
    '/register',
    wrap(async (req, res) => {
      const { email, password } = parse(registerSchema, req.body);

      if (users.findByEmail(email)) {
        throw conflict('An account with that email already exists');
      }

      const user = users.create({ email, passwordHash: await hashPassword(password) });
      res.status(201).json({ token: signToken(user), user: toPublicUser(user) });
    }),
  );

  router.post(
    '/login',
    wrap(async (req, res) => {
      const { email, password } = parse(loginSchema, req.body);
      const user = users.findByEmail(email);

      // Same message for both branches: do not reveal which emails exist.
      if (!user || !(await verifyPassword(password, user.password_hash))) {
        throw unauthorized('Invalid email or password');
      }

      res.json({ token: signToken(user), user: toPublicUser(user) });
    }),
  );

  router.get('/me', authenticate, (req, res) => {
    const user = users.findById(req.user!.id);
    if (!user) {
      throw unauthorized('Your session is no longer valid');
    }
    res.json({ user: toPublicUser(user) });
  });

  return router;
}
