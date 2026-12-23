import { Response } from 'express'
import { sendAdminError } from './admin/http'

// Errors the user can act on, with the HTTP status they map to. Anything else is a 500 with a
// generic message (details only go to the log).
export class AppError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export const notFound = (message: string): AppError => new AppError(404, message, 'NOT_FOUND')
export const badRequest = (message: string): AppError => new AppError(400, message, 'BAD_REQUEST')
export const conflict = (message: string, code: string): AppError =>
  new AppError(409, message, code)
export const registerClosed = (): AppError =>
  conflict('No se puede modificar una caja cerrada.', 'REGISTER_CLOSED')

export function sendError(res: Response, error: unknown, fallback: string): void {
  if (sendAdminError(res, error)) return
  if (error instanceof AppError) {
    res.status(error.status).json({ code: error.code, message: error.message })
    return
  }
  console.error(fallback, error)
  res.status(500).json({ message: fallback })
}
