// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'

// Spec 003: the catalog can be managed with the register closed; selling cannot.
vi.mock('./components/product/products', () => ({ default: () => <div>Pantalla de venta</div> }))
vi.mock('./components/product/productsList', () => ({
  default: () => <div>Administración de productos</div>
}))
vi.mock('./components/dashboard/DashboardView', () => ({ DashboardView: () => <div>Resumen</div> }))
vi.mock('./components/cashRegister/cashRegsiterClose', () => ({
  CashRegisterClose: () => <button>Cerrar Caja</button>
}))
vi.mock('./components/service/cashRegisterService', () => ({ openRegister: vi.fn() }))

import { CashRegister, CashRegisterContext } from './components/context/cashRegisterContext'
import Header from './components/header/header'
import Home from './components/home'
import Routs from './routes'

const openRegister: CashRegister = {
  cash_register_id: 1,
  opening: 0,
  closing: 0,
  status: 'open',
  opened_at: '2026-10-28T20:00:00.000Z'
}

const Location = (): React.JSX.Element => <span data-testid="path">{useLocation().pathname}</span>

function renderAt(path: string, register: CashRegister | null, ui: React.JSX.Element): void {
  render(
    <CashRegisterContext.Provider
      value={{ activeRegister: register, loadActiveRegister: vi.fn(async () => undefined) }}
    >
      <MemoryRouter initialEntries={[path]}>
        {ui}
        <Location />
      </MemoryRouter>
    </CashRegisterContext.Provider>
  )
}

afterEach(cleanup)

describe('menu', () => {
  it('offers "Ver productos" but not the sale screen with the register closed (RF-2, RF-4)', () => {
    renderAt('/list-products', null, <Header />)

    expect(screen.getByRole('link', { name: 'Ver productos' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Productos' })).toBeNull()
    // Way back to the opening screen (RF-5).
    expect(screen.getByRole('link', { name: 'Abrir Caja' })).toBeTruthy()
  })

  it('offers both with the register open', () => {
    renderAt('/list-products', openRegister, <Header />)

    expect(screen.getByRole('link', { name: 'Ver productos' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Productos' })).toBeTruthy()
  })
})

describe('opening screen', () => {
  it('leads to product management without opening a register (RF-1)', () => {
    renderAt('/', null, <Home />)

    fireEvent.click(screen.getByRole('button', { name: 'Administrar productos sin abrir caja' }))

    expect(screen.getByTestId('path').textContent).toBe('/list-products')
  })
})

describe('routes', () => {
  const routes = <Routs />

  it('sends the sale screen back to the opening screen when no register is open (RF-4)', () => {
    renderAt('/products', null, routes)

    expect(screen.queryByText('Pantalla de venta')).toBeNull()
    expect(screen.getByTestId('path').textContent).toBe('/')
  })

  it('shows product management with the register closed (RF-3)', () => {
    renderAt('/list-products', null, routes)

    expect(screen.getByText('Administración de productos')).toBeTruthy()
  })

  it('shows the sale screen with the register open', () => {
    renderAt('/products', openRegister, routes)

    expect(screen.getByText('Pantalla de venta')).toBeTruthy()
  })
})
