import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Express } from 'express';
import { createApp } from '../src/app';
import { openDatabase, type Db } from '../src/db';

export interface TestApp {
  app: Express;
  db: Db;
  cleanup: () => void;
}

/** Each test file gets a real, file-backed SQLite database so nothing is faked. */
export function createTestApp(): TestApp {
  const dir = mkdtempSync(join(tmpdir(), 'etb-test-'));
  const file = join(dir, 'test.db');
  const db = openDatabase(file);
  return {
    app: createApp(db),
    db,
    cleanup: () => {
      db.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
