// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

// Spec 002 screens: password field, movement edit, payment change, history and product removal.
const refreshData = vi.fn()
vi.mock('../context/dashboardContext', () => ({ useDashboardContext: () => ({ refreshData }) }))
vi.mock('../service/cashRegisterService', () => ({
  registerMovement: vi.fn(),
  updateMovement: vi.fn()
}))
vi.mock('../service/salesService', () => ({
  salesServiceFront: { changePaymentMethod: vi.fn() }
}))
vi.mock('../service/productService', () => ({ removeProduct: vi.fn() }))

import { Sale } from '../context/dashboardContext'
import { registerMovement, updateMovement } from '../service/cashRegisterService'
import { removeProduct } from '../service/productService'
import { salesServiceFront } from '../service/salesService'
import { RemoveProductModal } from '../product/RemoveProductModal'
import { DashboardHistory } from './DashboardHistory'
import { DashboardMovementModal } from './DashboardMovementModal'
import { PaymentChangeModal } from './PaymentChangeModal'
import { CashBox } from '../../types/domain'

const serverError = (message: string): unknown => ({ response: { data: { message } } })
const password = (): HTMLElement => screen.getByLabelText('Contraseña de administrador')
const typePassword = (value: string): void => {
  fireEvent.change(password(), { target: { value } })
}

beforeEach(() => {
  vi.clearAllMocks()
})
afterEach(cleanup)

describe('DashboardMovementModal', () => {
  const fill = (): void => {
    fireEvent.change(screen.getByPlaceholderText('$ 0.00'), { target: { value: '500' } })
    fireEvent.change(screen.getByPlaceholderText('Ej: Compra de insumos...'), {
      target: { value: 'Compra de hielo' }
    })
  }

  it('asks for the password before sending anything (RF-1)', () => {
    render(<DashboardMovementModal onClose={vi.fn()} />)
    fill()

    fireEvent.click(screen.getByRole('button', { name: /Registrar/ }))

    expect(screen.getByRole('alert').textContent).toBe('Ingresá la contraseña de administrador.')
    expect(registerMovement).not.toHaveBeenCalled()
  })

  it('sends the movement with the password and refreshes the dashboard', async () => {
    vi.mocked(registerMovement).mockResolvedValue({})
    const onClose = vi.fn()
    render(<DashboardMovementModal onClose={onClose} />)
    fill()
    typePassword('caja-fortin')

    fireEvent.click(screen.getByRole('button', { name: /Registrar/ }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(registerMovement).toHaveBeenCalledWith(
      { type: 'ingreso', amount: 500, description: 'Compra de hielo', method: 'efectivo' },
      'caja-fortin'
    )
    expect(refreshData).toHaveBeenCalled()
  })

  it('shows the server message and clears the password when it is wrong (RF-3)', async () => {
    vi.mocked(registerMovement).mockRejectedValue(
      serverError('Contraseña incorrecta. Quedan 4 intentos antes del bloqueo.')
    )
    render(<DashboardMovementModal onClose={vi.fn()} />)
    fill()
    typePassword('otra')

    fireEvent.click(screen.getByRole('button', { name: /Registrar/ }))

    expect((await screen.findByRole('alert')).textContent).toContain('Quedan 4 intentos')
    expect((password() as HTMLInputElement).value).toBe('')
  })

  it('edits an existing movement, prefilled (RF-15)', async () => {
    vi.mocked(updateMovement).mockResolvedValue({})
    render(
      <DashboardMovementModal
        onClose={vi.fn()}
        movement={{
          movement_id: 9,
          type: 'egreso',
          method: 'transferencia',
          amount: 700,
          description: 'Pago al DJ'
        }}
      />
    )
    expect(screen.getByText('Modificar movimiento')).toBeTruthy()
    expect(
      (screen.getByPlaceholderText('Ej: Compra de insumos...') as HTMLInputElement).value
    ).toBe('Pago al DJ')
    typePassword('caja-fortin')

    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() =>
      expect(updateMovement).toHaveBeenCalledWith(
        9,
        { type: 'egreso', amount: 700, description: 'Pago al DJ', method: 'transferencia' },
        'caja-fortin'
      )
    )
    expect(registerMovement).not.toHaveBeenCalled()
  })
})

describe('PaymentChangeModal', () => {
  const sale = { sales_id: 4, total: 3000, paymentMethod: 'efectivo' as const, cashAmount: 3000 }

  it('changes to combined with the cash part and the password (RF-20, RF-21)', async () => {
    vi.mocked(salesServiceFront.changePaymentMethod).mockResolvedValue({})
    const onChanged = vi.fn()
    render(<PaymentChangeModal sale={sale} onClose={vi.fn()} onChanged={onChanged} />)

    fireEvent.click(screen.getByRole('button', { name: 'Combinado' }))
    fireEvent.change(screen.getByLabelText('Monto en efectivo'), { target: { value: '1000' } })
    expect(document.body.textContent).toContain('el resto, $2.000, es transferencia')
    typePassword('caja-fortin')
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar método' }))

    await waitFor(() => expect(onChanged).toHaveBeenCalled())
    expect(salesServiceFront.changePaymentMethod).toHaveBeenCalledWith(
      4,
      { paymentMethod: 'combinado', cashAmount: 1000 },
      'caja-fortin'
    )
  })

  it.each(['0', '3000'])('refuses %s in cash for a total of 3000 (RF-22)', (cash) => {
    render(<PaymentChangeModal sale={sale} onClose={vi.fn()} onChanged={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Combinado' }))
    fireEvent.change(screen.getByLabelText('Monto en efectivo'), { target: { value: cash } })
    typePassword('caja-fortin')

    fireEvent.click(screen.getByRole('button', { name: 'Cambiar método' }))

    expect(screen.getByRole('alert').textContent).toContain('mayor a $0 y menor a $3.000')
    expect(salesServiceFront.changePaymentMethod).not.toHaveBeenCalled()
  })

  it('shows the lock message from the server (RF-4)', async () => {
    vi.mocked(salesServiceFront.changePaymentMethod).mockRejectedValue(
      serverError('Demasiados intentos fallidos. Probá de nuevo en 5 minutos.')
    )
    render(<PaymentChangeModal sale={sale} onClose={vi.fn()} onChanged={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Transferencia' }))
    typePassword('otra')

    fireEvent.click(screen.getByRole('button', { name: 'Cambiar método' }))

    expect((await screen.findByRole('alert')).textContent).toContain('5 minutos')
  })
})

describe('DashboardHistory', () => {
  const rows: Sale[] = [
    {
      sales_id: 1,
      total: 3000,
      paymentMethod: 'transferencia',
      cashAmount: 0,
      transferAmount: 3000,
      date: '2026-10-28T21:00:00.000Z',
      Sale_items: [],
      paymentChanges: [
        {
          old_method: 'efectivo',
          old_cash: 3000,
          old_transfer: 0,
          new_method: 'transferencia',
          new_cash: 0,
          new_transfer: 3000,
          changed_at: '2026-10-28T21:05:00.000Z'
        }
      ]
    },
    {
      sales_id: 100007,
      movement_id: 7,
      total: 600,
      paymentMethod: 'egreso',
      movementMethod: 'efectivo',
      cashAmount: 600,
      transferAmount: 0,
      date: '2026-10-28T21:10:00.000Z',
      Sale_items: [],
      description: 'Compra de hielo',
      changes: [
        {
          old_type: 'egreso',
          old_method: 'efectivo',
          old_amount: 500,
          old_description: 'Compra de hielo',
          new_type: 'egreso',
          new_method: 'efectivo',
          new_amount: 600,
          new_description: 'Compra de hielo',
          changed_at: '2026-10-28T21:15:00.000Z'
        }
      ]
    }
  ]
  const box = (status: 'open' | 'closed'): CashBox => ({
    cash_register_id: 1,
    status,
    opening: 0,
    opened_at: '2026-10-28T20:00:00.000Z',
    closing: 0,
    closed_at: status === 'closed' ? '2026-10-28T23:00:00.000Z' : null
  })

  it('offers to change sales and movements of an open register', () => {
    render(<DashboardHistory sales={rows} cashBox={box('open')} />)

    fireEvent.click(screen.getByRole('button', { name: 'Cambiar método' }))
    expect(screen.getByRole('dialog', { name: 'Cambiar método de pago' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Modificar' }))
    expect(screen.getByText('Modificar movimiento')).toBeTruthy()
  })

  it('offers nothing on a closed register (RF-30)', () => {
    render(<DashboardHistory sales={rows} cashBox={box('closed')} />)

    expect(screen.queryByRole('button', { name: 'Cambiar método' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Modificar' })).toBeNull()
  })

  it('shows every change with before, after and date (RF-18, RF-25)', () => {
    render(<DashboardHistory sales={rows} cashBox={box('closed')} />)

    const text = document.body.textContent ?? ''
    expect(text).toContain('Método cambiado el')
    expect(text).toContain('efectivo → transferencia')
    expect(text).toContain('Modificado el')
    expect(text).toContain('egreso efectivo $500 "Compra de hielo" → egreso efectivo $600')
  })
})

describe('RemoveProductModal', () => {
  const product = { id_product: 3, name: 'Coca' }

  it('warns that it cannot be undone (RF-39)', () => {
    render(<RemoveProductModal product={product} onClose={vi.fn()} onRemoved={vi.fn()} />)

    expect(document.body.textContent).toContain('No se puede deshacer')
    expect(document.body.textContent).toContain('Sus ventas anteriores se conservan')
  })

  it('removes with the password', async () => {
    vi.mocked(removeProduct).mockResolvedValue({})
    const onRemoved = vi.fn()
    render(<RemoveProductModal product={product} onClose={vi.fn()} onRemoved={onRemoved} />)
    typePassword('caja-fortin')

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }))

    await waitFor(() => expect(onRemoved).toHaveBeenCalled())
    expect(removeProduct).toHaveBeenCalledWith(3, 'caja-fortin')
  })

  it('does not call the API without a password', () => {
    render(<RemoveProductModal product={product} onClose={vi.fn()} onRemoved={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }))

    expect(screen.getByRole('alert').textContent).toBe('Ingresá la contraseña de administrador.')
    expect(removeProduct).not.toHaveBeenCalled()
  })
})
