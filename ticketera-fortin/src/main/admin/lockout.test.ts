import { describe, expect, it } from 'vitest'
import { createLockout, FailureResult, Lockout, LockoutState, LockoutStore } from './lockout'

const MIN = 60 * 1000

function memoryStore(initial?: Partial<LockoutState>): LockoutStore & { state: LockoutState } {
  const store = {
    state: { failedAttempts: 0, lockLevel: 0, lockRemainingMs: 0, ...initial },
    read: async () => ({ ...store.state }),
    write: async (state: LockoutState) => {
      store.state = { ...state }
    }
  }
  return store
}

interface LockoutSetup {
  store: LockoutStore & { state: LockoutState }
  lockout: Lockout
  advance: (ms: number) => void
  fail: (times: number) => Promise<FailureResult | undefined>
}

function setup(initial?: Partial<LockoutState>): LockoutSetup {
  const store = memoryStore(initial)
  const clock = { now: 0 }
  const lockout = createLockout(store, () => clock.now)
  const advance = (ms: number): void => {
    clock.now += ms
  }
  const fail = async (times: number): Promise<FailureResult | undefined> => {
    let last: FailureResult | undefined
    for (let i = 0; i < times; i++) last = await lockout.registerFailure()
    return last
  }
  return { store, lockout, advance, fail }
}

describe('lockout', () => {
  it('counts down the attempts left before locking', async () => {
    const { lockout } = setup()

    expect(await lockout.registerFailure()).toEqual({ locked: false, attemptsLeft: 4 })
    expect(await lockout.registerFailure()).toEqual({ locked: false, attemptsLeft: 3 })
  })

  it('locks for 5 minutes on the fifth wrong password', async () => {
    const { lockout, fail } = setup()

    expect(await fail(5)).toEqual({ locked: true, remainingMs: 5 * MIN })
    expect(await lockout.remainingMs()).toBe(5 * MIN)
  })

  it('rejects attempts while locked without counting them', async () => {
    const { lockout, fail, store, advance } = setup()
    await fail(5)
    advance(MIN)

    expect(await lockout.registerFailure()).toEqual({ locked: true, remainingMs: 4 * MIN })
    expect(store.state.failedAttempts).toBe(0)
  })

  it('makes each new lock 5 minutes longer: 5, 10, 15', async () => {
    const { fail, advance } = setup()

    expect(await fail(5)).toEqual({ locked: true, remainingMs: 5 * MIN })
    advance(5 * MIN)
    expect(await fail(5)).toEqual({ locked: true, remainingMs: 10 * MIN })
    advance(10 * MIN)
    expect(await fail(5)).toEqual({ locked: true, remainingMs: 15 * MIN })
  })

  it('allows 5 attempts again once a lock ends', async () => {
    const { lockout, fail, advance } = setup()
    await fail(5)
    advance(5 * MIN)

    expect(await lockout.remainingMs()).toBe(0)
    expect(await lockout.registerFailure()).toEqual({ locked: false, attemptsLeft: 4 })
  })

  it('a right password resets the attempts but not the next lock length (RF-7)', async () => {
    const { lockout, fail, advance } = setup()
    await fail(5)
    advance(5 * MIN)
    await fail(3)

    await lockout.registerSuccess()

    expect(await lockout.registerFailure()).toEqual({ locked: false, attemptsLeft: 4 })
    expect(await fail(4)).toEqual({ locked: true, remainingMs: 10 * MIN })
  })

  it('opening a new register restarts at 5 minutes and zero attempts (RF-8)', async () => {
    const { lockout, fail, advance, store } = setup()
    await fail(5)
    advance(5 * MIN)
    await fail(5)
    advance(10 * MIN)
    await fail(2)

    await lockout.resetForNewRegister()

    expect(store.state).toMatchObject({ failedAttempts: 0, lockLevel: 0 })
    expect(await fail(5)).toEqual({ locked: true, remainingMs: 5 * MIN })
  })

  it('opening a register does not cut a lock that is running', async () => {
    const { lockout, fail } = setup()
    await fail(5)

    await lockout.resetForNewRegister()

    expect(await lockout.remainingMs()).toBe(5 * MIN)
  })

  it('survives a restart: the state comes from the store and closed time does not count (RF-9)', async () => {
    const first = setup()
    await first.fail(5)
    first.advance(2 * MIN)
    await first.lockout.remainingMs()

    // New process: new lockout over the same store, with a monotonic clock starting elsewhere.
    const restarted = createLockout(first.store, () => 999_999_999)

    expect(await restarted.remainingMs()).toBe(3 * MIN)
  })

  it('ignores the wall clock: only monotonic time shortens the lock', async () => {
    const { lockout, fail } = setup()
    const realNow = Date.now
    await fail(5)
    try {
      Date.now = () => realNow() + 24 * 60 * MIN
      expect(await lockout.remainingMs()).toBe(5 * MIN)
    } finally {
      Date.now = realNow
    }
  })
})
