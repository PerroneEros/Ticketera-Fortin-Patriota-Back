import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Request, Response } from 'express'
import { generateKeyPairSync, randomBytes, scryptSync, sign } from 'crypto'

// Spec 002, RF-1 to RF-3 and RF-11: every protected endpoint goes through the real admin guard
// (signed password file + lockout). The services are mocked: here only the gate matters.
const fixture = vi.hoisted(() => ({ file: null as string | null, publicKeyPem: '' }))

vi.mock('../database/db', async () => {
  const { Sequelize } = await import('sequelize')
  return { default: new Sequelize({ dialect: 'sqlite', storage: ':memory:', logging: false }) }
})
vi.mock('../admin', async () => {
  const { createAdminGuard } = await import('../admin/adminGuard')
  const { createPasswordChecker } = await import('../admin/adminPassword')
  const { createLockout } = await import('../admin/lockout')
  let state = { failedAttempts: 0, lockLevel: 0, lockRemainingMs: 0 }
  const lockout = createLockout(
    { read: async () => ({ ...state }), write: async (s) => void (state = { ...s }) },
    () => 0
  )
  return {
    adminGuard: createAdminGuard(
      (password) => createPasswordChecker(fixture.publicKeyPem, () => fixture.file)(password),
      lockout
    ),
    resetLockout: () => (state = { failedAttempts: 0, lockLevel: 0, lockRemainingMs: 0 })
  }
})
vi.mock('../services/cashMovementService', () => ({
  cashMovementService: { createMovement: vi.fn(), updateMovement: vi.fn() }
}))
vi.mock('../services/paymentChangeService', () => ({
  paymentChangeService: { changePaymentMethod: vi.fn() }
}))
vi.mock('../services/productService', () => ({ productService: { removeProduct: vi.fn() } }))
vi.mock('../services/printerService', () => ({ printerService: { printTickets: vi.fn() } }))

import * as admin from '../admin'
import { signedPayload } from '../admin/adminPassword'
import { cashMovementService } from '../services/cashMovementService'
import { paymentChangeService } from '../services/paymentChangeService'
import { productService } from '../services/productService'
import { createMovement, updateMovement } from './cashMovementController'
import { removeProduct } from './productController'
import { changePaymentMethod } from './salesController'

const keys = generateKeyPairSync('ed25519')
fixture.publicKeyPem = keys.publicKey.export({ type: 'spki', format: 'pem' }).toString()

function passwordFile(password: string): string {
  const salt = randomBytes(16)
  const cost = { N: 2 ** 10, r: 8, p: 1 }
  const unsigned = {
    version: 1 as const,
    salt: salt.toString('base64'),
    hash: scryptSync(password, salt, 32, cost).toString('base64'),
    ...cost
  }
  const signature = sign(null, Buffer.from(signedPayload(unsigned)), keys.privateKey)
  return JSON.stringify({ ...unsigned, signature: signature.toString('base64url') })
}
const configuredFile = passwordFile('caja-fortin')

function mockResponse(): Response & { statusCode: number; body: Record<string, unknown> } {
  const res = { statusCode: 0, body: {} } as Response & {
    statusCode: number
    body: Record<string, unknown>
  }
  res.status = vi.fn((code: number) => {
    res.statusCode = code
    return res
  }) as never
  res.json = vi.fn((body: Record<string, unknown>) => {
    res.body = body
    return res
  }) as never
  return res
}

type Handler = (req: Request, res: Response) => Promise<void>
const call = async (
  handler: Handler,
  body: Record<string, unknown>,
  params = { id: '1' }
): Promise<ReturnType<typeof mockResponse>> => {
  const res = mockResponse()
  await handler({ body, params } as unknown as Request, res)
  return res
}

const movement = { type: 'egreso', method: 'efectivo', amount: 500, description: 'Hielo' }

// Each protected endpoint with a valid body and the service that must not run without the
// right password.
const endpoints: [string, Handler, Record<string, unknown>, () => unknown][] = [
  ['create a movement', createMovement, movement, () => cashMovementService.createMovement],
  ['edit a movement', updateMovement, movement, () => cashMovementService.updateMovement],
  [
    'change a payment method',
    changePaymentMethod,
    { paymentMethod: 'transferencia' },
    () => paymentChangeService.changePaymentMethod
  ],
  ['delete a product', removeProduct, {}, () => productService.removeProduct]
]

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  ;(admin as unknown as { resetLockout: () => void }).resetLockout()
  fixture.file = configuredFile
  vi.mocked(cashMovementService.createMovement).mockResolvedValue({} as never)
  vi.mocked(cashMovementService.updateMovement).mockResolvedValue({ changed: true } as never)
  vi.mocked(paymentChangeService.changePaymentMethod).mockResolvedValue({ changed: true } as never)
  vi.mocked(productService.removeProduct).mockResolvedValue(true)
})

describe.each(endpoints)('%s', (_label, handler, body, service) => {
  it('works with the right password', async () => {
    const res = await call(handler, { ...body, adminPassword: 'caja-fortin' })

    expect(res.statusCode).toBeLessThan(300)
    expect(service()).toHaveBeenCalledTimes(1)
  })

  it('is refused without a password, even calling the API directly (RF-2)', async () => {
    const res = await call(handler, body)

    expect(res.statusCode).toBe(401)
    expect(res.body).toMatchObject({ code: 'WRONG_PASSWORD', attemptsLeft: 4 })
    expect(service()).not.toHaveBeenCalled()
  })

  it('is refused with a wrong password (RF-3)', async () => {
    const res = await call(handler, { ...body, adminPassword: 'otra' })

    expect(res.statusCode).toBe(401)
    expect(res.body.message).toBe('Contraseña incorrecta. Quedan 4 intentos antes del bloqueo.')
    expect(service()).not.toHaveBeenCalled()
  })

  it('is refused while locked, even with the right password (RF-4)', async () => {
    for (let i = 0; i < 5; i++) await call(handler, { ...body, adminPassword: 'otra' })

    const res = await call(handler, { ...body, adminPassword: 'caja-fortin' })

    expect(res.statusCode).toBe(423)
    expect(res.body).toMatchObject({ code: 'LOCKED', remainingSeconds: 300 })
    expect(service()).not.toHaveBeenCalled()
  })

  it('is refused when no password is configured (RF-11)', async () => {
    fixture.file = null

    const res = await call(handler, { ...body, adminPassword: 'caja-fortin' })

    expect(res.statusCode).toBe(403)
    expect(res.body.message).toBe('Falta configurar la contraseña de administrador.')
    expect(service()).not.toHaveBeenCalled()
  })
})

describe('validation before the password (plan 002, D6)', () => {
  it.each([
    ['a movement with decimals', createMovement, { ...movement, amount: 10.5 }],
    ['an edit with a short description', updateMovement, { ...movement, description: 'x' }],
    ['a combined payment without cash', changePaymentMethod, { paymentMethod: 'combinado' }],
    ['an unknown method', changePaymentMethod, { paymentMethod: 'tarjeta' }]
  ] as const)('rejects %s without spending an attempt', async (_label, handler, body) => {
    const res = await call(handler, { ...body, adminPassword: 'otra' })
    expect(res.statusCode).toBe(400)

    const next = await call(createMovement, { ...movement, adminPassword: 'otra' })
    expect(next.body).toMatchObject({ attemptsLeft: 4 })
  })
})

describe('errors of the action itself', () => {
  it('answers 409 when the register is closed', async () => {
    const { registerClosed } = await import('../errors')
    vi.mocked(paymentChangeService.changePaymentMethod).mockRejectedValue(registerClosed())

    const res = await call(changePaymentMethod, {
      paymentMethod: 'efectivo',
      adminPassword: 'caja-fortin'
    })

    expect(res.statusCode).toBe(409)
    expect(res.body).toEqual({
      code: 'REGISTER_CLOSED',
      message: 'No se puede modificar una caja cerrada.'
    })
  })

  it('never sends the password back', async () => {
    const res = await call(updateMovement, { ...movement, adminPassword: 'caja-fortin' })

    expect(JSON.stringify(res.body)).not.toContain('caja-fortin')
    expect(cashMovementService.updateMovement).toHaveBeenCalledWith('1', movement)
  })
})
