import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'
import { openSqlite, SqliteDb } from '../sqlite'
import { createLegacyDb, dumpDb } from '../testing/legacyDb'
import { MIGRATIONS } from '.'
import { runMigrations } from './runner'

let dir: string
let dbPath: string
let db: SqliteDb

beforeEach(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'ticketera-0005-'))
  dbPath = path.join(dir, 'test.sqlite')
  await createLegacyDb(dbPath, {
    Category: [{ category_id: 1, name: 'Bebidas' }],
    Products: [{ id_product: 1, name: 'Coca', price: 1500, category_id: 1 }],
    cash_register: [
      {
        cash_register_id: 1,
        opening: 0,
        closing: 0,
        opened_at: '2026-10-03 17:00:00.000 +00:00',
        status: 'open'
      }
    ],
    Sales: [
      {
        sales_id: 1,
        cash_register_id: 1,
        date: '2026-10-03 18:00:00.000 +00:00',
        total: 1500,
        payment_method: 'efectivo',
        cash_amount: 1500,
        transfer_amount: 0
      }
    ]
  })
  await runMigrations(dbPath, MIGRATIONS)
  db = await openSqlite(dbPath)
})

afterEach(async () => {
  await db.close()
  rmSync(dir, { recursive: true, force: true })
})

const insertPaymentChange = (): Promise<unknown> =>
  db.run(
    `INSERT INTO sale_payment_changes (sale_id, cash_register_id, old_method, old_cash, old_transfer,
       new_method, new_cash, new_transfer, changed_at)
     VALUES (1, 1, 'efectivo', 1500, 0, 'transferencia', 0, 1500, '2026-10-03 19:00:00.000 +00:00')`
  )

describe('0005_admin_actions', () => {
  it('adds a nullable deleted_at to products and keeps existing ones undeleted', async () => {
    expect(await db.all('SELECT id_product, deleted_at FROM Products')).toEqual([
      { id_product: 1, deleted_at: null }
    ])
  })

  it('starts the lockout without attempts nor level', async () => {
    expect(await db.all('SELECT * FROM admin_lockout')).toEqual([
      { id: 1, failed_attempts: 0, lock_level: 0, lock_remaining_ms: 0 }
    ])
    await expect(db.run('INSERT INTO admin_lockout (id) VALUES (2)')).rejects.toThrow()
  })

  it('keeps the payment change log immutable', async () => {
    await insertPaymentChange()

    await expect(
      db.run("UPDATE sale_payment_changes SET new_method = 'combinado'")
    ).rejects.toThrow(/no se puede modificar/)
    await expect(db.run('DELETE FROM sale_payment_changes')).rejects.toThrow(/no se puede borrar/)
    expect(await db.all('SELECT new_method FROM sale_payment_changes')).toEqual([
      { new_method: 'transferencia' }
    ])
  })

  it('keeps the movement change log immutable', async () => {
    await db.run(
      `INSERT INTO cash_movement_changes (movement_id, cash_register_id, old_type, old_method,
         old_amount, old_description, new_type, new_method, new_amount, new_description, changed_at)
       VALUES (1, 1, 'ingreso', 'efectivo', 100, 'A', 'egreso', 'efectivo', 200, 'B', '2026-10-03')`
    )

    await expect(db.run('UPDATE cash_movement_changes SET new_amount = 1')).rejects.toThrow()
    await expect(db.run('DELETE FROM cash_movement_changes')).rejects.toThrow()
  })

  it('leaves existing sales untouched', async () => {
    const after = await dumpDb(dbPath)
    expect(after.rows.Sales).toHaveLength(1)
    expect(after.userVersion).toBeGreaterThanOrEqual(5)
  })
})
