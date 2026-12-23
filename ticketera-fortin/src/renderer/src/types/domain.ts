// Shapes the API returns for products and the cart, shared by the renderer contexts and
// components.

export interface Product {
  id_product: number
  name: string
  price: number
  category_id: number
  isActive: boolean
  Category?: { name: string }
}

export interface CartItem extends Product {
  quantity: number
}

export type PaymentMethod = 'efectivo' | 'transferencia' | 'combinado'

// A register as GET /cash-registers returns it.
export interface CashBox {
  cash_register_id: number
  opening: number
  closing: number
  status: 'open' | 'closed'
  opened_at: string
  closed_at: string | null
  counted_cash?: number | null
  counted_transfer?: number | null
  expected_cash?: number | null
  expected_transfer?: number | null
}

export interface Category {
  category_id: number
  name: string
  productCount?: number
}
