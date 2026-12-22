import { useRef, useState } from 'react'
import './Styles/productModals.css'
import { parseInputValue } from './utils/formatters'
import { PaymentMethod } from '../types/domain'

export interface PaymentDetails {
  method: PaymentMethod
  cashAmount: number
  transferAmount: number
}

interface PaymentProps {
  method: PaymentMethod
  total: number
  onClose: () => void
  onConfirm: (details: PaymentDetails) => Promise<void>
  onBack: () => void
}

export default function Payment({
  method,
  total,
  onClose,
  onConfirm,
  onBack
}: PaymentProps): React.JSX.Element {
  const [cash, setCash] = useState(method === 'efectivo' ? total : 0)
  const [transfer, setTransfer] = useState(method === 'transferencia' ? total : 0)
  const [errorMsg, setErrorMsg] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  // The ref blocks a second submit synchronously, before React re-renders the disabled button.
  const submittingRef = useRef(false)

  const handleCashChange = (val: string): void => {
    const num = parseInputValue(val)
    setCash(num)
    if (method === 'combinado') {
      const remainder = total - num
      setTransfer(remainder > 0 ? remainder : 0)
    }
  }

  const handleTransferChange = (val: string): void => {
    const num = parseInputValue(val)
    setTransfer(num)
    if (method === 'combinado') {
      const remainder = total - num
      setCash(remainder > 0 ? remainder : 0)
    }
  }

  const handlePayment = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (submittingRef.current) return
    setErrorMsg('')

    if (method === 'efectivo' && cash !== total) {
      setErrorMsg(`Debe abonar exactamente $${total}.`)
      return
    }
    if (method === 'transferencia' && transfer !== total) {
      setErrorMsg(`Debe abonar exactamente $${total}.`)
      return
    }
    if (method === 'combinado' && cash + transfer !== total) {
      setErrorMsg(`La suma debe ser exactamente $${total}.`)
      return
    }

    submittingRef.current = true
    setIsSubmitting(true)
    try {
      await onConfirm({ method: method, cashAmount: cash, transferAmount: transfer })
    } finally {
      submittingRef.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <div className="modal-prod-overlay">
      <div className="modal-ticket-content">
        <div className="modal-ticket-header">
          <button className="btn-ticket-back" onClick={onBack} disabled={isSubmitting}>
            ← Volver
          </button>
          <button className="btn-ticket-cancel" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </button>
        </div>

        <div className="modal-ticket-body">
          <div className="ticket-total-display">
            <p>Monto a cobrar</p>
            <h2>${total.toLocaleString('es-AR')}</h2>
          </div>

          <form onSubmit={handlePayment} className="payment-form">
            <div className="payment-inputs-container">
              {(method === 'efectivo' || method === 'combinado') && (
                <div className="payment-input-group">
                  <label>Monto en Efectivo:</label>
                  {/* CLASES NUEVAS Y ÚNICAS AQUÍ */}
                  <div className="payment-modal-wrapper">
                    <span className="payment-modal-currency">$</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      min="0"
                      value={cash === 0 ? '' : cash.toLocaleString('es-AR')}
                      placeholder="0"
                      onChange={(e) => handleCashChange(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {(method === 'transferencia' || method === 'combinado') && (
                <div className="payment-input-group">
                  <label>Monto en Transferencia:</label>
                  {/* CLASES NUEVAS Y ÚNICAS AQUÍ */}
                  <div className="payment-modal-wrapper">
                    <span className="payment-modal-currency">$</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      min="0"
                      value={transfer === 0 ? '' : transfer.toLocaleString('es-AR')}
                      placeholder="0"
                      onChange={(e) => handleTransferChange(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>

            {errorMsg && <p className="error-text payment-error">{errorMsg}</p>}

            <div className="modal-prod-actions center-actions">
              <button type="submit" className="btn-confirm-payment" disabled={isSubmitting}>
                {isSubmitting ? 'Procesando…' : 'Confirmar Pago'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
