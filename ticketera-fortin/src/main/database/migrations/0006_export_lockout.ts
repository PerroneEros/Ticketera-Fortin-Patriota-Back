import { Migration } from './runner'

// Spec 004: the pendrive password has its own cumulative lockout, separate from the admin one.
export const exportLockout: Migration = {
  id: 6,
  name: 'export_lockout',
  async up(db) {
    await db.exec(`
      CREATE TABLE export_lockout (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        failed_attempts INTEGER NOT NULL DEFAULT 0,
        lock_level INTEGER NOT NULL DEFAULT 0,
        lock_remaining_ms INTEGER NOT NULL DEFAULT 0
      );
      INSERT INTO export_lockout (id) VALUES (1);
    `)
  }
}
