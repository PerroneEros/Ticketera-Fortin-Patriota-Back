import { Response } from 'express'
import { AdminAuthError } from './adminGuard'

const STATUS: Record<AdminAuthError['code'], number> = {
  WRONG_PASSWORD: 401,
  LOCKED: 423,
  PASSWORD_NOT_CONFIGURED: 403
}

// Answers an admin password error; returns false for any other error so the caller handles it.
export function sendAdminError(res: Response, error: unknown): boolean {
  if (!(error instanceof AdminAuthError)) return false
  res
    .status(STATUS[error.code])
    .json({ code: error.code, message: error.message, ...error.details })
  return true
}
