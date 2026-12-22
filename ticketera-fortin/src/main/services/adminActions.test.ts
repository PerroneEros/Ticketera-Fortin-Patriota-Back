import { beforeEach, describe, expect, it, vi } from 'vitest'

// Spec 002: services behind the admin password (the password itself is checked by the
// controllers; see controllers/adminActions.test.ts).
vi.mock('../database/db', async () => {
  const { createMigratedSequelize } = await import('../database/testing/testDb')
  return { default: await createMigratedSequelize() }
})
vi.mock('./printerService', () => ({ printerService: { printTickets: vi.fn() } }))

import sequelize from '../database/db'
import { resetData } from '../database/testing/testDb'
import { AppError } from '../errors'
import { initAssociations } from '../model/associations'
import Cash_movements from '../model/cash_movements'
import CashMovementChange from '../model/cashMovementChange'
import Cash_register from '../model/cash_registers'
import Category from '../model/category'
import Product from '../model/product'
import SalePaymentChange from '../model/salePaymentChange'
import Sale_items from '../model/sale_items'
import Sales from '../model/sales'
import { cashMovementService } from './cashMovementService'
import { cashRegisterService } from './cashRegisterService'
import { paymentChangeService } from './paymentChangeService'
import { productService } from './productService'
import { salesService } from './salesService'
import { salesSummaryService } from './salesSummaryService'

initAssociations()

let registerId: number

beforeEach(async () => {
  await resetData(sequelize)
  const register = await Cash_register.create({
    opening: 1000,
    closing: 0,
    opened_at: new Date(),
    status: 'open'
  } as never)
  registerId = register.cash_register_id
})

const closeRegister = (): Promise<unknown> =>
  Cash_register.update({ status: 'closed', closed_at: new Date() }, { where: {} })

const newSale = (
  paymentMethod: 'efectivo' | 'transferencia' | 'combinado',
  cashAmount: number,
  transferAmount: number
): Promise<Sales> =>
  Sales.create({
    cash_register_id: registerId,
    date: new Date(),
    total: cashAmount + transferAmount,
    paymentMethod,
    cashAmount,
    transferAmount
  })

const newMovement = (): Promise<Cash_movements> =>
  Cash_movements.create({
    cash_register_id: registerId,
    type: 'egreso',
    method: 'efectivo',
    amount: 500,
    description: 'Compra de hielo',
    date: new Date()
  })

const rejection = (promise: Promise<unknown>): Promise<AppError> =>
  promise.then(
    () => {
      throw new Error('expected a rejection')
    },
    (error: AppError) => error
  )

describe('paymentChangeService.changePaymentMethod', () => {
  it.each([
    ['efectivo', undefined, { paymentMethod: 'efectivo', cashAmount: 3000, transferAmount: 0 }],
    ['combinado', 1200, { paymentMethod: 'combinado', cashAmount: 1200, transferAmount: 1800 }]
  ] as const)(
    'changes a transfer sale to %s keeping total and date',
    async (method, cash, expected) => {
      const sale = await newSale('transferencia', 0, 3000)
      const date = sale.date

      const result = await paymentChangeService.changePaymentMethod(sale.sales_id, {
        paymentMethod: method,
        cashAmount: cash
      })

      expect(result.changed).toBe(true)
      const stored = await Sales.findByPk(sale.sales_id)
      expect(stored).toMatchObject({ ...expected, total: 3000 })
      expect(stored?.date).toEqual(date)
    }
  )

  it('logs the method and amounts before and after, with the date (RF-24)', async () => {
    const sale = await newSale('efectivo', 3000, 0)

    await paymentChangeService.changePaymentMethod(sale.sales_id, {
      paymentMethod: 'transferencia'
    })

    const [change] = await SalePaymentChange.findAll({ raw: true })
    expect(change).toMatchObject({
      sale_id: sale.sales_id,
      cash_register_id: registerId,
      old_method: 'efectivo',
      old_cash: 3000,
      old_transfer: 0,
      new_method: 'transferencia',
      new_cash: 0,
      new_transfer: 3000
    })
    expect(new Date(change.changed_at).getTime()).toBeGreaterThan(Date.now() - 5000)
  })

  it.each([0, 3000, 3500, -10])(
    'rejects a combined payment with %s in cash for a total of 3000 (RF-22)',
    async (cash) => {
      const sale = await newSale('efectivo', 3000, 0)

      const error = await rejection(
        paymentChangeService.changePaymentMethod(sale.sales_id, {
          paymentMethod: 'combinado',
          cashAmount: cash
        })
      )

      expect(error).toMatchObject({ status: 400 })
      expect(await SalePaymentChange.count()).toBe(0)
    }
  )

  it('does not log anything when nothing changes (RF-27)', async () => {
    const sale = await newSale('combinado', 1000, 2000)

    const result = await paymentChangeService.changePaymentMethod(sale.sales_id, {
      paymentMethod: 'combinado',
      cashAmount: 1000
    })

    expect(result.changed).toBe(false)
    expect(await SalePaymentChange.count()).toBe(0)
  })

  it('refuses any change on a closed register (RF-29)', async () => {
    const sale = await newSale('efectivo', 3000, 0)
    await closeRegister()

    const error = await rejection(
      paymentChangeService.changePaymentMethod(sale.sales_id, { paymentMethod: 'transferencia' })
    )

    expect(error).toMatchObject({ status: 409, code: 'REGISTER_CLOSED' })
    expect(await Sales.findByPk(sale.sales_id)).toMatchObject({ paymentMethod: 'efectivo' })
  })

  it('answers 404 for an unknown sale', async () => {
    expect(
      await rejection(paymentChangeService.changePaymentMethod(999, { paymentMethod: 'efectivo' }))
    ).toMatchObject({ status: 404 })
  })

  it('moves the money between methods in the closing and the dashboard (RF-26)', async () => {
    const sale = await newSale('efectivo', 3000, 0)

    await paymentChangeService.changePaymentMethod(sale.sales_id, {
      paymentMethod: 'combinado',
      cashAmount: 1000
    })

    expect((await cashRegisterService.getCloseSummary(registerId)).expected).toEqual({
      cash: 2000,
      transfer: 2000
    })
    const summary = await salesSummaryService.getSummary({ cashRegisterId: registerId })
    expect(summary.money).toMatchObject({ cashIn: 2000, transferIn: 2000 })
  })
})

describe('cashMovementService.updateMovement', () => {
  const edit = {
    type: 'ingreso' as const,
    method: 'transferencia' as const,
    amount: 800,
    description: 'Seña de un evento'
  }

  it('changes type, method, amount and description, and logs before and after', async () => {
    const movement = await newMovement()

    const result = await cashMovementService.updateMovement(movement.movement_id, edit)

    expect(result.changed).toBe(true)
    expect(await Cash_movements.findByPk(movement.movement_id)).toMatchObject(edit)
    const [change] = await CashMovementChange.findAll({ raw: true })
    expect(change).toMatchObject({
      movement_id: movement.movement_id,
      old_type: 'egreso',
      old_method: 'efectivo',
      old_amount: 500,
      old_description: 'Compra de hielo',
      new_type: 'ingreso',
      new_method: 'transferencia',
      new_amount: 800,
      new_description: 'Seña de un evento'
    })
  })

  it('does not log anything when nothing changes', async () => {
    const movement = await newMovement()

    const result = await cashMovementService.updateMovement(movement.movement_id, {
      type: 'egreso',
      method: 'efectivo',
      amount: 500,
      description: 'Compra de hielo'
    })

    expect(result.changed).toBe(false)
    expect(await CashMovementChange.count()).toBe(0)
  })

  it('refuses changes on a closed register (RF-29)', async () => {
    const movement = await newMovement()
    await closeRegister()

    expect(
      await rejection(cashMovementService.updateMovement(movement.movement_id, edit))
    ).toMatchObject({ status: 409, code: 'REGISTER_CLOSED' })
    expect(await Cash_movements.findByPk(movement.movement_id)).toMatchObject({ amount: 500 })
  })

  it('updates the expected amounts of the closing (RF-19)', async () => {
    const movement = await newMovement()
    expect((await cashRegisterService.getCloseSummary(registerId)).expected.cash).toBe(500)

    await cashMovementService.updateMovement(movement.movement_id, edit)

    expect((await cashRegisterService.getCloseSummary(registerId)).expected).toEqual({
      cash: 1000,
      transfer: 800
    })
  })

  it('answers 404 for an unknown movement', async () => {
    expect(await rejection(cashMovementService.updateMovement(999, edit))).toMatchObject({
      status: 404
    })
  })
})

describe('salesService.getSalesByRegister: change history (RF-18, RF-25)', () => {
  it('lists the changes under each sale and movement, oldest first', async () => {
    const sale = await newSale('efectivo', 3000, 0)
    const movement = await newMovement()
    await paymentChangeService.changePaymentMethod(sale.sales_id, {
      paymentMethod: 'transferencia'
    })
    await paymentChangeService.changePaymentMethod(sale.sales_id, { paymentMethod: 'efectivo' })
    await cashMovementService.updateMovement(movement.movement_id, {
      type: 'egreso',
      method: 'efectivo',
      amount: 600,
      description: 'Compra de hielo'
    })

    const rows = await salesService.getSalesByRegister(String(registerId))

    const saleRow = rows.find((row) => row.sales_id === sale.sales_id) as {
      paymentChanges: { old_method: string; new_method: string }[]
    }
    expect(saleRow.paymentChanges.map((c) => `${c.old_method}>${c.new_method}`)).toEqual([
      'efectivo>transferencia',
      'transferencia>efectivo'
    ])
    const movementRow = rows.find((row) => 'movement_id' in row) as unknown as {
      movement_id: number
      changes: { old_amount: number; new_amount: number }[]
    }
    expect(movementRow.movement_id).toBe(movement.movement_id)
    expect(movementRow.changes).toEqual([
      expect.objectContaining({ old_amount: 500, new_amount: 600 })
    ])
  })
})

describe('productService.removeProduct', () => {
  let coca: Product
  let pancho: Product

  beforeEach(async () => {
    const category = await Category.create({ name: 'Bebidas' })
    const base = { category_id: category.category_id, isActive: true }
    coca = await Product.create({ ...base, name: 'Coca', price: 1500 })
    pancho = await Product.create({ ...base, name: 'Pancho', price: 2000, isActive: false })
  })

  it('hides a product from the catalog and from the disabled list (RF-32, RF-36)', async () => {
    await productService.removeProduct(String(coca.id_product))
    await productService.removeProduct(String(pancho.id_product))

    expect(await productService.getAllProducts()).toEqual([])
    expect(await productService.getAllProductsDisable()).toEqual([])
    expect(await Product.findByPk(coca.id_product)).toMatchObject({ isActive: false })
    expect((await Product.findByPk(coca.id_product))?.deleted_at).toBeInstanceOf(Date)
  })

  it('keeps its sales and their product name (RF-33)', async () => {
    const sale = await newSale('efectivo', 1500, 0)
    await Sale_items.create({
      sale_id: sale.sales_id,
      id_product: coca.id_product,
      quantity: 1,
      unit_price: 1500,
      total: 1500,
      printed: true,
      created_at: new Date()
    } as never)

    await productService.removeProduct(String(coca.id_product))

    const summary = await salesSummaryService.getSummary({ cashRegisterId: registerId })
    expect(summary.products).toEqual([{ name: 'Coca', quantity: 1, total: 1500 }])
  })

  it('cannot be enabled, edited or disabled again (RF-34)', async () => {
    await productService.removeProduct(String(pancho.id_product))
    const id = String(pancho.id_product)

    await expect(productService.reactivateProduct(id)).rejects.toThrow('no encontrado')
    await expect(productService.updateProduct(id, { price: 1 })).rejects.toThrow('no encontrado')
    await expect(productService.deleteProduct(id)).rejects.toThrow('no encontrado')
  })

  it('lets a new product take the name of a deleted one (RF-35)', async () => {
    await productService.removeProduct(String(coca.id_product))

    const fresh = await productService.createProduct({
      name: 'Coca',
      price: 1800,
      category_id: coca.category_id
    })

    expect(fresh.id_product).not.toBe(coca.id_product)
    expect((await Product.findByPk(coca.id_product))?.deleted_at).toBeInstanceOf(Date)
  })

  it('answers 409 when it was already deleted and 404 when it does not exist', async () => {
    await productService.removeProduct(String(coca.id_product))

    expect(await rejection(productService.removeProduct(String(coca.id_product)))).toMatchObject({
      status: 409,
      code: 'ALREADY_DELETED'
    })
    expect(await rejection(productService.removeProduct('999'))).toMatchObject({ status: 404 })
  })
})
