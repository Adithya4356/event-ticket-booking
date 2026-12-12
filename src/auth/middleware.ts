import type { NextFunction, Request, Response } from 'express';
import { forbidden, unauthorized } from '../errors';
import { verifyToken } from './tokens';

/** Reads `Authorization: Bearer <jwt>` and puts the caller on the request. */
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization ?? '';
  const [scheme, token] = header.split(' ');

  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    next(unauthorized());
    return;
  }

  try {
    req.user = verifyToken(token);
    next();
  } catch {
    next(unauthorized('Your session has expired, please sign in again'));
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (req.user?.role !== 'admin') {
    next(forbidden('Only an admin can do that'));
    return;
  }
  next();
}
