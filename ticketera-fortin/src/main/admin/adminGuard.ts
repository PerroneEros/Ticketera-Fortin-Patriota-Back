import { PasswordCheck } from './adminPassword'
import { Lockout } from './lockout'
import { createSerialQueue } from '../serialQueue'

export type AdminErrorCode = 'WRONG_PASSWORD' | 'LOCKED' | 'PASSWORD_NOT_CONFIGURED'

export class AdminAuthError extends Error {
  constructor(
    readonly code: AdminErrorCode,
    message: string,
    readonly details: { attemptsLeft?: number; remainingSeconds?: number } = {}
  ) {
    super(message)
    this.name = 'AdminAuthError'
  }
}

const minutes = (ms: number): string => {
  const total = Math.ceil(ms / 60_000)
  return total === 1 ? '1 minuto' : `${total} minutos`
}

const locked = (remainingMs: number, prefix = ''): AdminAuthError =>
  new AdminAuthError(
    'LOCKED',
    `${prefix}Demasiados intentos fallidos. Probá de nuevo en ${minutes(remainingMs)}.`,
    { remainingSeconds: Math.ceil(remainingMs / 1000) }
  )

export interface AdminGuard {
  // Throws AdminAuthError unless the password is right and no lock is running (RF-1 to RF-9).
  verify(password: unknown): Promise<void>
  resetForNewRegister(): Promise<void>
}

export function createAdminGuard(
  checkPassword: (password: string) => PasswordCheck,
  lockout: Lockout,
  // Which password the messages talk about: "de administrador" or "de pendrive".
  passwordName = 'de administrador'
): AdminGuard {
  // Attempts are counted one at a time so two quick requests cannot both use the last one.
  const serial = createSerialQueue()

  return {
    verify: (password) =>
      serial(async () => {
        const remaining = await lockout.remainingMs()
        if (remaining > 0) throw locked(remaining)

        const result = checkPassword(typeof password === 'string' ? password : '')
        if (result === 'not-configured') {
          throw new AdminAuthError(
            'PASSWORD_NOT_CONFIGURED',
            `Falta configurar la contraseña ${passwordName}.`
          )
        }
        if (result === 'wrong') {
          const failure = await lockout.registerFailure()
          if (failure.locked) throw locked(failure.remainingMs, 'Contraseña incorrecta. ')
          const left = failure.attemptsLeft
          throw new AdminAuthError(
            'WRONG_PASSWORD',
            `Contraseña incorrecta. ${left === 1 ? 'Queda 1 intento' : `Quedan ${left} intentos`} antes del bloqueo.`,
            { attemptsLeft: left }
          )
        }
        await lockout.registerSuccess()
      }),
    resetForNewRegister: () => serial(() => lockout.resetForNewRegister())
  }
}
