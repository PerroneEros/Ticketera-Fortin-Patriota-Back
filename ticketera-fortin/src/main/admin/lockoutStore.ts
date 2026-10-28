import { QueryTypes, Sequelize } from 'sequelize'
import { LockoutState, LockoutStore } from './lockout'

// Single row created by migration 0005.
export function createDbLockoutStore(sequelize: Sequelize): LockoutStore {
  return {
    async read() {
      const [row] = await sequelize.query<{
        failed_attempts: number
        lock_level: number
        lock_remaining_ms: number
      }>('SELECT failed_attempts, lock_level, lock_remaining_ms FROM admin_lockout WHERE id = 1', {
        type: QueryTypes.SELECT
      })
      return {
        failedAttempts: row?.failed_attempts ?? 0,
        lockLevel: row?.lock_level ?? 0,
        lockRemainingMs: row?.lock_remaining_ms ?? 0
      }
    },
    async write(state: LockoutState) {
      await sequelize.query(
        `UPDATE admin_lockout SET failed_attempts = :failedAttempts, lock_level = :lockLevel,
           lock_remaining_ms = :lockRemainingMs WHERE id = 1`,
        { replacements: { ...state, lockRemainingMs: Math.round(state.lockRemainingMs) } }
      )
    }
  }
}
