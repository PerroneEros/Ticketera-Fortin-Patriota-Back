import sequelize from '../database/db'
import Cash_register from '../model/cash_registers'
import SalePaymentChange from '../model/salePaymentChange'
import Sales from '../model/sales'
import { PaymentMethod } from '../model/interface/salesAttributes'
import { ChangePaymentInput } from '../schemas/salesSchema'
import { registerQueue } from '../serialQueue'
import { badRequest, notFound, registerClosed } from '../errors'

// New amounts for a payment method; total, items and date of the sale never change (RF-23).
function amountsFor(
  input: ChangePaymentInput,
  total: number
): { paymentMethod: PaymentMethod; cashAmount: number; transferAmount: number } {
  if (input.paymentMethod === 'efectivo') {
    return { paymentMethod: 'efectivo', cashAmount: total, transferAmount: 0 }
  }
  if (input.paymentMethod === 'transferencia') {
    return { paymentMethod: 'transferencia', cashAmount: 0, transferAmount: total }
  }
  const cash = input.cashAmount as number
  if (cash <= 0 || cash >= total) {
    throw badRequest(
      `En un pago combinado el efectivo tiene que ser mayor a 0 y menor al total ($${total}).`
    )
  }
  return { paymentMethod: 'combinado', cashAmount: cash, transferAmount: total - cash }
}

export const paymentChangeService = {
  // Corrects the payment method of a sale of the open register and logs it (spec 002,
  // RF-20 to RF-29). Tickets are not printed again (RF-28).
  changePaymentMethod(
    saleId: number | string,
    input: ChangePaymentInput
  ): Promise<{ changed: boolean; sale: Sales }> {
    return registerQueue(() =>
      sequelize.transaction(async (transaction) => {
        const sale = await Sales.findByPk(saleId, { transaction })
        if (!sale) throw notFound('Venta no encontrada.')
        const register = await Cash_register.findByPk(sale.cash_register_id, { transaction })
        if (!register || register.status !== 'open') throw registerClosed()

        const total = Number(sale.total)
        const next = amountsFor(input, total)
        const before = {
          paymentMethod: sale.paymentMethod,
          cashAmount: Number(sale.cashAmount),
          transferAmount: Number(sale.transferAmount)
        }
        if (
          before.paymentMethod === next.paymentMethod &&
          before.cashAmount === next.cashAmount &&
          before.transferAmount === next.transferAmount
        ) {
          return { changed: false, sale }
        }

        await sale.update(next, { transaction })
        await SalePaymentChange.create(
          {
            sale_id: sale.sales_id,
            cash_register_id: sale.cash_register_id,
            old_method: before.paymentMethod,
            old_cash: before.cashAmount,
            old_transfer: before.transferAmount,
            new_method: next.paymentMethod,
            new_cash: next.cashAmount,
            new_transfer: next.transferAmount,
            changed_at: new Date()
          },
          { transaction }
        )
        return { changed: true, sale }
      })
    )
  }
}
