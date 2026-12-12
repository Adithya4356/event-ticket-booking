import { join } from 'node:path';

function env(name: string, fallback: string): string {
  const value = process.env[name];
  return value && value.trim().length > 0 ? value : fallback;
}

export const config = {
  port: Number(env('PORT', '4000')),
  databasePath: env('DATABASE_PATH', join(process.cwd(), 'data', 'app.db')),
  jwtSecret: env('JWT_SECRET', 'dev-only-secret-change-me'),
  jwtExpiresIn: env('JWT_EXPIRES_IN', '2h'),
  bcryptRounds: Number(env('BCRYPT_ROUNDS', '10')),
};
