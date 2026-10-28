import { describe, expect, it, Mock, vi } from 'vitest'
import { Response } from 'express'
import { AdminAuthError, AdminGuard, createAdminGuard } from './adminGuard'
import { PasswordCheck } from './adminPassword'
import { sendAdminError } from './http'
import { createLockout, LockoutState } from './lockout'

interface GuardSetup {
  guard: AdminGuard
  check: Mock<(password: string) => PasswordCheck>
  state: () => LockoutState
}

function setup(configured = true): GuardSetup {
  let state: LockoutState = { failedAttempts: 0, lockLevel: 0, lockRemainingMs: 0 }
  const clock = { now: 0 }
  const lockout = createLockout(
    { read: async () => ({ ...state }), write: async (s) => void (state = { ...s }) },
    () => clock.now
  )
  const check = vi.fn(
    (password: string): PasswordCheck =>
      !configured ? 'not-configured' : password === 'caja-fortin' ? 'ok' : 'wrong'
  )
  return { guard: createAdminGuard(check, lockout), check, state: () => state }
}

const failure = (promise: Promise<unknown>): Promise<AdminAuthError> =>
  promise.then(
    () => {
      throw new Error('expected a rejection')
    },
    (error: AdminAuthError) => error
  )

describe('adminGuard.verify', () => {
  it('lets the right password through', async () => {
    await expect(setup().guard.verify('caja-fortin')).resolves.toBeUndefined()
  })

  it('rejects a wrong or missing password saying how many attempts are left', async () => {
    const { guard } = setup()

    const first = await failure(guard.verify('nope'))
    expect(first).toMatchObject({ code: 'WRONG_PASSWORD', details: { attemptsLeft: 4 } })
    expect(first.message).toBe('Contraseña incorrecta. Quedan 4 intentos antes del bloqueo.')
    expect(await failure(guard.verify(undefined))).toMatchObject({ details: { attemptsLeft: 3 } })
  })

  it('locks after 5 wrong passwords and then rejects even the right one', async () => {
    const { guard, check } = setup()
    for (let i = 0; i < 4; i++) await failure(guard.verify('nope'))

    const fifth = await failure(guard.verify('nope'))
    expect(fifth).toMatchObject({ code: 'LOCKED', details: { remainingSeconds: 300 } })
    expect(fifth.message).toContain('5 minutos')

    check.mockClear()
    expect(await failure(guard.verify('caja-fortin'))).toMatchObject({ code: 'LOCKED' })
    expect(check).not.toHaveBeenCalled()
  })

  it('reports a missing configuration without counting it as a failure', async () => {
    const { guard, state } = setup(false)

    expect(await failure(guard.verify('caja-fortin'))).toMatchObject({
      code: 'PASSWORD_NOT_CONFIGURED',
      message: 'Falta configurar la contraseña de administrador.'
    })
    expect(state().failedAttempts).toBe(0)
  })

  it('counts concurrent wrong attempts one by one', async () => {
    const { guard, state } = setup()

    await Promise.allSettled(Array.from({ length: 5 }, () => guard.verify('nope')))

    expect(state()).toMatchObject({ lockLevel: 1, failedAttempts: 0 })
  })
})

describe('sendAdminError', () => {
  const response = (): { status: Mock; json: Mock } => {
    const res = { status: vi.fn(), json: vi.fn() }
    res.status.mockReturnValue(res)
    return res
  }

  it.each([
    [new AdminAuthError('WRONG_PASSWORD', 'm', { attemptsLeft: 2 }), 401, { attemptsLeft: 2 }],
    [new AdminAuthError('LOCKED', 'm', { remainingSeconds: 60 }), 423, { remainingSeconds: 60 }],
    [new AdminAuthError('PASSWORD_NOT_CONFIGURED', 'm'), 403, {}]
  ])('answers %s with the right status', (error, status, extra) => {
    const res = response()

    expect(sendAdminError(res as unknown as Response, error)).toBe(true)
    expect(res.status).toHaveBeenCalledWith(status)
    expect(res.json).toHaveBeenCalledWith({ code: error.code, message: 'm', ...extra })
  })

  it('leaves other errors to the caller', () => {
    expect(sendAdminError(response() as unknown as Response, new Error('x'))).toBe(false)
  })
})
