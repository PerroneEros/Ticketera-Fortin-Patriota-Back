import { useState } from 'react'
import { salesServiceFront } from '../service/salesService'
import { formatMoney } from '../utils/cashSummary'
import { parseInputValue } from '../utils/formatters'
import { AdminPasswordField } from '../admin/AdminPasswordField'
import { apiErrorMessage } from '../admin/apiError'
import '../Styles/ConfirmModals.css'

type Method = 'efectivo' | 'transferencia' | 'combinado'

export interface SaleToChange {
  sales_id: number
  total: number
  paymentMethod: Method
  cashAmount: number
}

const METHODS: { value: Method; label: string }[] = [
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'transferencia', label: 'Transferencia' },
  { value: 'combinado', label: 'Combinado' }
]

// Corrects the payment method of a sale of the open register (spec 002, RF-20 to RF-28). Total,
// products and date stay as they are, and no ticket is printed.
export const PaymentChangeModal = ({
  sale,
  onClose,
  onChanged
}: {
  sale: SaleToChange
  onClose: () => void
  onChanged: () => void
}): React.JSX.Element => {
  const [method, setMethod] = useState<Method>(sale.paymentMethod)
  const [cash, setCash] = useState(sale.paymentMethod === 'combinado' ? sale.cashAmount : 0)
  const [adminPassword, setAdminPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const combinedError =
    method === 'combinado' && (cash <= 0 || cash >= sale.total)
      ? `El efectivo tiene que ser mayor a $0 y menor a ${formatMoney(sale.total)}.`
      : ''

  const submit = async (): Promise<void> => {
    setError('')
    if (combinedError) return setError(combinedError)
    if (!adminPassword) return setError('Ingresá la contraseña de administrador.')
    setIsSubmitting(true)
    try {
      await salesServiceFront.changePaymentMethod(
        sale.sales_id,
        method === 'combinado'
          ? { paymentMethod: method, cashAmount: cash }
          : { paymentMethod: method },
        adminPassword
      )
      onChanged()
      onClose()
    } catch (err) {
      setAdminPassword('')
      setError(apiErrorMessage(err, 'No se pudo cambiar el método de pago.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="modal-prod-overlay">
      <div className="confirm-modal-content" role="dialog" aria-label="Cambiar método de pago">
        <div className="confirm-modal-header">
          <h3>Cambiar método de pago</h3>
          <button className="btn-prod-close" onClick={onClose} disabled={isSubmitting}>
            ✕
          </button>
        </div>

        <div
          className="confirm-modal-body"
          style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
        >
          <p style={{ margin: 0 }}>
            Venta #{sale.sales_id} · Total <b>{formatMoney(sale.total)}</b>
          </p>

          <div style={{ display: 'flex', gap: '8px' }}>
            {METHODS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={method === option.value}
                onClick={() => setMethod(option.value)}
                disabled={isSubmitting}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: '8px',
                  border: '1px solid #d1d5db',
                  fontWeight: 'bold',
                  background: method === option.value ? '#0ea5e9' : 'white',
                  color: method === option.value ? 'white' : '#374151'
                }}
              >
                {option.label}
              </button>
            ))}
          </div>

          {method === 'combinado' && (
            <label
              style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '14px' }}
            >
              <span>
                Efectivo (el resto, {formatMoney(Math.max(0, sale.total - cash))}, es transferencia)
              </span>
              <input
                type="text"
                inputMode="numeric"
                aria-label="Monto en efectivo"
                value={cash.toLocaleString('es-AR')}
                onChange={(e) => setCash(parseInputValue(e.target.value))}
                disabled={isSubmitting}
                style={{ padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
            </label>
          )}

          <AdminPasswordField
            value={adminPassword}
            onChange={setAdminPassword}
            disabled={isSubmitting}
          />

          {error && (
            <p role="alert" style={{ color: '#ef4444', margin: 0, fontSize: '14px' }}>
              {error}
            </p>
          )}
        </div>

        <div className="confirm-modal-actions">
          <button className="btn-cancel-confirm" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </button>
          <button className="btn-accept-confirm" onClick={submit} disabled={isSubmitting}>
            {isSubmitting ? 'Guardando...' : 'Cambiar método'}
          </button>
        </div>
      </div>
    </div>
  )
}
