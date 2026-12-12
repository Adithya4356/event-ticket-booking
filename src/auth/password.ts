import bcrypt from 'bcryptjs';
import { config } from '../config';

/** One-way hash used before a password ever touches the database. */
export const hashPassword = (plain: string): Promise<string> =>
  bcrypt.hash(plain, config.bcryptRounds);

export const verifyPassword = (plain: string, hash: string): Promise<boolean> =>
  bcrypt.compare(plain, hash);
