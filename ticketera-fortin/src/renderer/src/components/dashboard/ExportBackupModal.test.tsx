// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('../service/backupService', () => ({ exportBackup: vi.fn() }))
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

import toast from 'react-hot-toast'
import { exportBackup } from '../service/backupService'
import { ExportBackupModal } from './ExportBackupModal'

const exportButton = (): HTMLElement =>
  screen.getByRole('button', { name: 'Elegir carpeta y exportar' })
const typePassword = (value: string): void => {
  fireEvent.change(screen.getByLabelText('Contraseña de pendrive'), { target: { value } })
}

beforeEach(() => vi.clearAllMocks())
afterEach(cleanup)

describe('ExportBackupModal (spec 004)', () => {
  it('asks for the pendrive password, clearly labelled (RF-14)', () => {
    render(<ExportBackupModal onClose={vi.fn()} />)

    expect(screen.getByText('🔑 Contraseña de pendrive')).toBeTruthy()
    expect(screen.queryByLabelText('Contraseña de administrador')).toBeNull()
    fireEvent.click(exportButton())
    expect(screen.getByRole('alert').textContent).toBe('Ingresá la contraseña de pendrive.')
    expect(exportBackup).not.toHaveBeenCalled()
  })

  it('exports and says what was copied and where (RF-9)', async () => {
    vi.mocked(exportBackup).mockResolvedValue({
      folder: 'E:/TicketeraFortin-copia',
      pdfs: 3,
      message: 'Copia guardada en E:/TicketeraFortin-copia (base de datos y 3 PDF de cierre).'
    })
    const onClose = vi.fn()
    render(<ExportBackupModal onClose={onClose} />)
    typePassword('pendrive-1')

    fireEvent.click(exportButton())

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(exportBackup).toHaveBeenCalledWith('pendrive-1')
    expect(toast.success).toHaveBeenCalledWith(
      'Copia guardada en E:/TicketeraFortin-copia (base de datos y 3 PDF de cierre).',
      { duration: 10000 }
    )
  })

  it('shows the server message for a wrong password and clears the field', async () => {
    vi.mocked(exportBackup).mockRejectedValue({
      response: { data: { message: 'Contraseña incorrecta. Quedan 4 intentos antes del bloqueo.' } }
    })
    render(<ExportBackupModal onClose={vi.fn()} />)
    typePassword('mal')

    fireEvent.click(exportButton())

    expect((await screen.findByRole('alert')).textContent).toContain('Quedan 4 intentos')
    expect((screen.getByLabelText('Contraseña de pendrive') as HTMLInputElement).value).toBe('')
  })

  it('stays open when the folder choice is cancelled', async () => {
    vi.mocked(exportBackup).mockResolvedValue({
      cancelled: true,
      message: 'Exportación cancelada.'
    })
    const onClose = vi.fn()
    render(<ExportBackupModal onClose={onClose} />)
    typePassword('pendrive-1')

    fireEvent.click(exportButton())

    expect((await screen.findByRole('alert')).textContent).toBe('Exportación cancelada.')
    expect(onClose).not.toHaveBeenCalled()
  })
})
