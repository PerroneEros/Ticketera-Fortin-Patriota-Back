import { Migration } from './runner'

const immutableTriggers = (table: string): string => `
  CREATE TRIGGER ${table}_no_update BEFORE UPDATE ON ${table}
  BEGIN SELECT RAISE(ABORT, 'El registro de cambios no se puede modificar.'); END;
  CREATE TRIGGER ${table}_no_delete BEFORE DELETE ON ${table}
  BEGIN SELECT RAISE(ABORT, 'El registro de cambios no se puede borrar.'); END;
`

// Spec 002: logical deletion of products, change history of payment methods and movements
// (immutable, constitution principle 4) and the admin password lockout state.
export const adminActions: Migration = {
  id: 5,
  name: 'admin_actions',
  async up(db) {
    await db.exec(`
      ALTER TABLE Products ADD COLUMN deleted_at DATETIME;

      CREATE TABLE sale_payment_changes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER NOT NULL REFERENCES Sales (sales_id),
        cash_register_id INTEGER NOT NULL REFERENCES cash_register (cash_register_id),
        old_method TEXT NOT NULL,
        old_cash INTEGER NOT NULL,
        old_transfer INTEGER NOT NULL,
        new_method TEXT NOT NULL,
        new_cash INTEGER NOT NULL,
        new_transfer INTEGER NOT NULL,
        changed_at DATETIME NOT NULL
      );
      CREATE INDEX sale_payment_changes_sale_id ON sale_payment_changes (sale_id);

      CREATE TABLE cash_movement_changes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        movement_id INTEGER NOT NULL REFERENCES Cash_movements (movement_id),
        cash_register_id INTEGER NOT NULL REFERENCES cash_register (cash_register_id),
        old_type TEXT NOT NULL,
        old_method TEXT NOT NULL,
        old_amount INTEGER NOT NULL,
        old_description TEXT NOT NULL,
        new_type TEXT NOT NULL,
        new_method TEXT NOT NULL,
        new_amount INTEGER NOT NULL,
        new_description TEXT NOT NULL,
        changed_at DATETIME NOT NULL
      );
      CREATE INDEX cash_movement_changes_movement_id ON cash_movement_changes (movement_id);

      CREATE TABLE admin_lockout (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        failed_attempts INTEGER NOT NULL DEFAULT 0,
        lock_level INTEGER NOT NULL DEFAULT 0,
        lock_remaining_ms INTEGER NOT NULL DEFAULT 0
      );
      INSERT INTO admin_lockout (id) VALUES (1);

      ${immutableTriggers('sale_payment_changes')}
      ${immutableTriggers('cash_movement_changes')}
    `)
  }
}
