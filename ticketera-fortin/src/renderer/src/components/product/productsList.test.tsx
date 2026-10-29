// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'

vi.mock('../category/categoryActions', () => ({
  CategoryActions: () => <button>Categorías</button>
}))
vi.mock('./listProduct', () => ({ default: () => null }))
vi.mock('../context/productListContext', () => ({
  useProductList: () => ({ fetchProducts: vi.fn() })
}))

import ProductsList from './productsList'

afterEach(cleanup)

describe('ProductsList', () => {
  it('lets the categories be managed from "Ver productos" (spec 003, RF-7)', () => {
    render(<ProductsList />)

    expect(screen.getByRole('button', { name: 'Crear Producto' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Categorías' })).toBeTruthy()
  })
})
