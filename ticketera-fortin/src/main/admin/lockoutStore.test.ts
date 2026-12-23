import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../database/db', async () => {
  const { createMigratedSequelize } = await import('../database/testing/testDb')
  return { default: await createMigratedSequelize() }
})

import sequelize from '../database/db'
import { resetData } from '../database/testing/testDb'
import { createLockout } from './lockout'
import { createDbLockoutStore } from './lockoutStore'

beforeEach(() => resetData(sequelize))

describe('createDbLockoutStore', () => {
  it('persists the lock in the database across lockout instances (app restarts)', async () => {
    const store = createDbLockoutStore(sequelize)
    const first = createLockout(store, () => 0)
    for (let i = 0; i < 5; i++) await first.registerFailure()

    const afterRestart = createLockout(createDbLockoutStore(sequelize), () => 123)

    expect(await afterRestart.remainingMs()).toBe(5 * 60 * 1000)
    expect(await store.read()).toEqual({ failedAttempts: 0, lockLevel: 1, lockRemainingMs: 300000 })
  })
})
