import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Request, Response } from 'express'

// Spec 004, RF-7 to RF-13: export behind the pendrive password, with its own lockout.
const fixture = vi.hoisted(() => ({ configured: true }))

vi.mock('../database/db', async () => {
  const { Sequelize } = await import('sequelize')
  return { default: new Sequelize({ dialect: 'sqlite', storage: ':memory:', logging: false }) }
})
vi.mock('../admin', async () => {
  const { createAdminGuard } = await import('../admin/adminGuard')
  const { createLockout } = await import('../admin/lockout')
  let state = { failedAttempts: 0, lockLevel: 0, lockRemainingMs: 0 }
  const lockout = createLockout(
    { read: async () => ({ ...state }), write: async (s) => void (state = { ...s }) },
    () => 0
  )
  return {
    exportGuard: createAdminGuard(
      (password) =>
        !fixture.configured ? 'not-configured' : password === 'pendrive-1' ? 'ok' : 'wrong',
      lockout,
      'de pendrive'
    ),
    resetLockout: () => (state = { failedAttempts: 0, lockLevel: 0, lockRemainingMs: 0 })
  }
})
vi.mock('../backup', () => ({ chooseExportFolder: vi.fn(), exportCopy: vi.fn() }))

import * as admin from '../admin'
import { chooseExportFolder, exportCopy } from '../backup'
import { ExportError } from '../backup/exportCopy'
import { exportBackup } from './backupController'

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

const call = async (body: Record<string, unknown>): Promise<ReturnType<typeof mockResponse>> => {
  const res = mockResponse()
  await exportBackup({ body } as unknown as Request, res)
  return res
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  ;(admin as unknown as { resetLockout: () => void }).resetLockout()
  fixture.configured = true
  vi.mocked(chooseExportFolder).mockResolvedValue('E:\\')
  vi.mocked(exportCopy).mockResolvedValue({
    folder: 'E:\\TicketeraFortin-copia-20261028-234500',
    pdfs: 3
  })
})

describe('POST /backups/export', () => {
  it('asks for the folder and exports with the right pendrive password', async () => {
    const res = await call({ exportPassword: 'pendrive-1' })

    expect(chooseExportFolder).toHaveBeenCalled()
    expect(exportCopy).toHaveBeenCalledWith('E:\\')
    expect(res.statusCode).toBe(200)
    expect(res.body.message).toBe(
      'Copia guardada en E:\\TicketeraFortin-copia-20261028-234500 (base de datos y 3 PDF de cierre).'
    )
  })

  it('does not even open the folder picker with a wrong or missing password (RF-11)', async () => {
    const wrong = await call({ exportPassword: 'caja-1234' })
    const missing = await call({})

    expect(wrong.statusCode).toBe(401)
    expect(wrong.body).toMatchObject({ code: 'WRONG_PASSWORD', attemptsLeft: 4 })
    expect(missing.statusCode).toBe(401)
    expect(chooseExportFolder).not.toHaveBeenCalled()
  })

  it('locks after 5 wrong passwords, even for the right one (RF-13)', async () => {
    for (let i = 0; i < 5; i++) await call({ exportPassword: 'mal' })

    const res = await call({ exportPassword: 'pendrive-1' })

    expect(res.statusCode).toBe(423)
    expect(res.body).toMatchObject({ code: 'LOCKED', remainingSeconds: 300 })
    expect(exportCopy).not.toHaveBeenCalled()
  })

  it('says the pendrive password is missing when it is not configured', async () => {
    fixture.configured = false

    const res = await call({ exportPassword: 'pendrive-1' })

    expect(res.statusCode).toBe(403)
    expect(res.body.message).toBe('Falta configurar la contraseña de pendrive.')
  })

  it('reports a cancelled folder choice without exporting', async () => {
    vi.mocked(chooseExportFolder).mockResolvedValue(null)

    const res = await call({ exportPassword: 'pendrive-1' })

    expect(res.body).toEqual({ cancelled: true, message: 'Exportación cancelada.' })
    expect(exportCopy).not.toHaveBeenCalled()
  })

  it('reports why the export failed (RF-10)', async () => {
    vi.mocked(exportCopy).mockRejectedValue(new ExportError('E:\\', new Error('ENOSPC')))

    const res = await call({ exportPassword: 'pendrive-1' })

    expect(res.statusCode).toBe(500)
    expect(res.body.message).toBe(
      'No se pudo exportar la copia a E:\\: ENOSPC. No quedó ninguna copia a medias.'
    )
  })
})
