import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'
import { Sequelize } from 'sequelize'
import { MIGRATIONS } from '../migrations'
import { runMigrations } from '../migrations/runner'

// Test-only: a Sequelize instance over a temp file built by the real migrations, so services
// are tested against the schema installations actually have (not what sync() would create).
// Use from a `vi.mock('../database/db', ...)` factory.
export async function createMigratedSequelize(): Promise<Sequelize> {
  const dir = mkdtempSync(path.join(tmpdir(), 'ticketera-test-db-'))
  const storage = path.join(dir, 'test.sqlite')
  await runMigrations(storage, MIGRATIONS)
  process.on('exit', () => rmSync(dir, { recursive: true, force: true }))
  return new Sequelize({ dialect: 'sqlite', storage, logging: false })
}

// Children before parents, so foreign keys never block the cleanup.
const TABLES = ['Sale_items', 'Sales', 'Cash_movements', 'cash_register', 'Products', 'Category']
// Change logs reject DELETE by trigger (migration 0005); tests lift it only while cleaning up.
const CHANGE_LOGS = ['sale_payment_changes', 'cash_movement_changes']

// Empties every table and restarts the ids, like the old `sync({ force: true })` did.
export async function resetData(sequelize: Sequelize): Promise<void> {
  for (const log of CHANGE_LOGS) {
    await sequelize.query(`DROP TRIGGER ${log}_no_delete`)
    await sequelize.query(`DELETE FROM ${log}`)
    await sequelize.query(
      `CREATE TRIGGER ${log}_no_delete BEFORE DELETE ON ${log}
       BEGIN SELECT RAISE(ABORT, 'El registro de cambios no se puede borrar.'); END`
    )
  }
  for (const table of TABLES) await sequelize.query(`DELETE FROM \`${table}\``)
  await sequelize.query('DELETE FROM sqlite_sequence')
  await sequelize.query(
    'UPDATE admin_lockout SET failed_attempts = 0, lock_level = 0, lock_remaining_ms = 0'
  )
  await sequelize.query(
    'UPDATE export_lockout SET failed_attempts = 0, lock_level = 0, lock_remaining_ms = 0'
  )
}
