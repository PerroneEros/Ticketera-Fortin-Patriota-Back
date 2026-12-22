import { MovementChange, PaymentChange } from '../context/dashboardContext'
import { formatMoney } from '../utils/cashSummary'

const when = (date: string): string => new Date(date).toLocaleString('es-AR', { hour12: false })

const payment = (method: string, cash: number, transfer: number): string =>
  method === 'combinado'
    ? `combinado (${formatMoney(cash)} efectivo + ${formatMoney(transfer)} transferencia)`
    : method

const movement = (type: string, method: string, amount: number, description: string): string =>
  `${type} ${method} ${formatMoney(amount)} "${description}"`

// Every correction of a sale or movement, oldest first (spec 002, RF-18 and RF-25).
export const ChangeLog = ({
  paymentChanges = [],
  changes = []
}: {
  paymentChanges?: PaymentChange[]
  changes?: MovementChange[]
}): React.JSX.Element | null => {
  const lines = [
    ...paymentChanges.map(
      (c) =>
        `Método cambiado el ${when(c.changed_at)}: ${payment(c.old_method, c.old_cash, c.old_transfer)} → ${payment(c.new_method, c.new_cash, c.new_transfer)}`
    ),
    ...changes.map(
      (c) =>
        `Modificado el ${when(c.changed_at)}: ${movement(c.old_type, c.old_method, c.old_amount, c.old_description)} → ${movement(c.new_type, c.new_method, c.new_amount, c.new_description)}`
    )
  ]
  if (lines.length === 0) return null

  return (
    <ul
      aria-label="Cambios"
      style={{ margin: '6px 0 0', paddingLeft: '16px', fontSize: '12px', color: '#b45309' }}
    >
      {lines.map((line, i) => (
        <li key={i}>{line}</li>
      ))}
    </ul>
  )
}
