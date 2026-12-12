import type { AuthUser } from '../auth/tokens';

declare global {
  namespace Express {
    interface Request {
      /** Present only after the `authenticate` middleware has run. */
      user?: AuthUser;
    }
  }
}

export {};
