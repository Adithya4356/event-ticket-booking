import type { Db } from '../db';

export type Role = 'user' | 'admin';

export interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  role: Role;
  created_at: string;
}

export interface PublicUser {
  id: number;
  email: string;
  role: Role;
  createdAt: string;
}

/** The only shape of a user that is ever sent over the wire. */
export function toPublicUser(row: UserRow): PublicUser {
  return { id: row.id, email: row.email, role: row.role, createdAt: row.created_at };
}

export class UserRepository {
  constructor(private readonly db: Db) {}

  findByEmail(email: string): UserRow | undefined {
    return this.db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined;
  }

  findById(id: number): UserRow | undefined {
    return this.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
  }

  create(input: { email: string; passwordHash: string; role?: Role }): UserRow {
    const info = this.db
      .prepare('INSERT INTO users (email, password_hash, role, created_at) VALUES (?, ?, ?, ?)')
      .run(input.email, input.passwordHash, input.role ?? 'user', new Date().toISOString());
    return this.findById(Number(info.lastInsertRowid))!;
  }
}
