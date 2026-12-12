import jwt, { type SignOptions } from 'jsonwebtoken';
import { config } from '../config';
import type { Role } from '../repositories/userRepository';

export interface AuthUser {
  id: number;
  email: string;
  role: Role;
}

export function signToken(user: { id: number; email: string; role: Role }): string {
  return jwt.sign({ email: user.email, role: user.role }, config.jwtSecret, {
    subject: String(user.id),
    expiresIn: config.jwtExpiresIn as SignOptions['expiresIn'],
  });
}

/** Throws on a bad signature, an expired token or a token without a subject. */
export function verifyToken(token: string): AuthUser {
  const decoded = jwt.verify(token, config.jwtSecret);
  if (typeof decoded === 'string' || !decoded.sub) {
    throw new Error('Token is missing a subject');
  }
  const id = Number(decoded.sub);
  if (!Number.isInteger(id)) {
    throw new Error('Token subject is not a user id');
  }
  const role = (decoded as { role?: string }).role === 'admin' ? 'admin' : 'user';
  return { id, email: String((decoded as { email?: string }).email ?? ''), role };
}
