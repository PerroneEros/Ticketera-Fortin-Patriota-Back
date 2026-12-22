// Cumulative lockout for the admin password (spec 002, RF-4 to RF-9).
//
// Every 5 wrong passwords start a lock that lasts 5 minutes more than the previous one. The
// remaining time is counted with a monotonic clock while the app runs, never with the wall
// clock: moving Windows' time forward does not shorten it, and time with the app closed does not
// count. The state lives in the database so restarting the app does not clear it.

export const ATTEMPTS_PER_ROUND = 5
export const LOCK_STEP_MS = 5 * 60 * 1000

export interface LockoutState {
  failedAttempts: number
  lockLevel: number
  lockRemainingMs: number
}

export interface LockoutStore {
  read(): Promise<LockoutState>
  write(state: LockoutState): Promise<void>
}

export type FailureResult =
  | { locked: false; attemptsLeft: number }
  | { locked: true; remainingMs: number }

export interface Lockout {
  // Remaining lock time; 0 when actions are allowed.
  remainingMs(): Promise<number>
  registerFailure(): Promise<FailureResult>
  registerSuccess(): Promise<void>
  // Opening a new register: the next lock is 5 minutes again (RF-8). A running lock goes on.
  resetForNewRegister(): Promise<void>
}

export function createLockout(store: LockoutStore, monotonicNow: () => number): Lockout {
  let lastTick: number | null = null

  // Loads the state and discounts the time elapsed since the previous call in this process.
  async function current(): Promise<LockoutState> {
    const state = await store.read()
    const now = monotonicNow()
    if (lastTick !== null && state.lockRemainingMs > 0) {
      const remaining = Math.max(0, state.lockRemainingMs - (now - lastTick))
      if (remaining !== state.lockRemainingMs) {
        state.lockRemainingMs = remaining
        await store.write(state)
      }
    }
    lastTick = now
    return state
  }

  return {
    async remainingMs() {
      return (await current()).lockRemainingMs
    },

    async registerFailure() {
      const state = await current()
      if (state.lockRemainingMs > 0) return { locked: true, remainingMs: state.lockRemainingMs }
      state.failedAttempts += 1
      if (state.failedAttempts >= ATTEMPTS_PER_ROUND) {
        state.lockLevel += 1
        state.failedAttempts = 0
        state.lockRemainingMs = state.lockLevel * LOCK_STEP_MS
        await store.write(state)
        return { locked: true, remainingMs: state.lockRemainingMs }
      }
      await store.write(state)
      return { locked: false, attemptsLeft: ATTEMPTS_PER_ROUND - state.failedAttempts }
    },

    async registerSuccess() {
      const state = await current()
      if (state.failedAttempts !== 0) await store.write({ ...state, failedAttempts: 0 })
    },

    async resetForNewRegister() {
      const state = await current()
      await store.write({ ...state, failedAttempts: 0, lockLevel: 0 })
    }
  }
}
