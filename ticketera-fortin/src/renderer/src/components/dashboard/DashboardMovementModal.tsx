import React, { useState } from 'react'
import { useDashboardContext } from '../context/dashboardContext'
import { MovementData, registerMovement, updateMovement } from '../service/cashRegisterService'
import { parseInputValue } from '../utils/formatters'
import { AdminPasswordField } from '../admin/AdminPasswordField'
import { apiErrorMessage } from '../admin/apiError'

interface Props {
  onClose: () => void
  // When present, the modal edits this movement instead of creating one (spec 002, RF-15).
  movement?: MovementData & { movement_id: number }
}

export const DashboardMovementModal = ({ onClose, movement }: Props): React.JSX.Element => {
  const [type, setType] = useState<'ingreso' | 'egreso'>(movement?.type ?? 'ingreso')
  const [amount, setAmount] = useState(movement?.amount ?? 0)
  const [description, setDescription] = useState(movement?.description ?? '')
  const [method, setMethod] = useState<'efectivo' | 'transferencia'>(movement?.method ?? 'efectivo')
  const [adminPassword, setAdminPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const { refreshData } = useDashboardContext()
  const isEdit = movement !== undefined

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setError('')

    const numAmount = Number(amount)
    if (isNaN(numAmount) || numAmount <= 0) {
      setError('El monto debe ser mayor a 0.')
      return
    }
    if (!description.trim()) {
      setError('La descripción es obligatoria para justificar el movimiento.')
      return
    }

    if (!adminPassword) {
      setError('Ingresá la contraseña de administrador.')
      return
    }

    setIsSubmitting(true)

    try {
      const data = { type, amount: numAmount, description, method }
      if (movement) await updateMovement(movement.movement_id, data, adminPassword)
      else await registerMovement(data, adminPassword)

      refreshData()
      onClose()
    } catch (err) {
      setAdminPassword('')
      setError(apiErrorMessage(err, 'Error al guardar el movimiento.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        background: 'rgba(0, 0, 0, 0.6)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1000
      }}
    >
      <div
        style={{
          background: 'white',
          padding: '30px',
          borderRadius: '15px',
          width: '100%',
          maxWidth: '400px',
          boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
          position: 'relative'
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid #f3f4f6',
            paddingBottom: '15px',
            marginBottom: '20px'
          }}
        >
          <h2 style={{ margin: 0, fontSize: '18px', color: '#1f2937' }}>
            {isEdit ? 'Modificar movimiento' : 'Registrar movimiento'}
          </h2>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              fontSize: '20px',
              cursor: 'pointer',
              color: 'gray'
            }}
          >
            ✕
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}
        >
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              type="button"
              onClick={() => setType('ingreso')}
              style={{
                flex: 1,
                padding: '12px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: 'bold',
                display: 'flex',
                justifyContent: 'center',
                gap: '8px',
                background: type === 'ingreso' ? '#ecfdf5' : '#f9fafb',
                color: type === 'ingreso' ? '#10b981' : 'gray',
                border: type === 'ingreso' ? '2px solid #10b981' : '1px solid #e5e7eb'
              }}
            >
              ↑ Ingreso
            </button>
            <button
              type="button"
              onClick={() => setType('egreso')}
              style={{
                flex: 1,
                padding: '12px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: 'bold',
                display: 'flex',
                justifyContent: 'center',
                gap: '8px',
                background: type === 'egreso' ? '#fef2f2' : '#f9fafb',
                color: type === 'egreso' ? '#ef4444' : 'gray',
                border: type === 'egreso' ? '2px solid #ef4444' : '1px solid #e5e7eb'
              }}
            >
              ↓ Egreso
            </button>
          </div>

          <div>
            <label
              style={{
                display: 'block',
                marginBottom: '8px',
                color: 'gray',
                fontSize: '14px',
                fontWeight: 'bold'
              }}
            >
              Monto ($)
            </label>
            <input
              type="text"
              inputMode="numeric"
              placeholder="$ 0.00"
              value={Number(amount).toLocaleString('es-AR')}
              onChange={(e) => setAmount(parseInputValue(e.target.value))}
              style={{
                width: '100%',
                padding: '12px',
                borderRadius: '8px',
                border: '1px solid #e5e7eb',
                background: '#f4f0ec',
                fontSize: '16px',
                outline: 'none'
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: 'block',
                marginBottom: '8px',
                color: 'gray',
                fontSize: '14px',
                fontWeight: 'bold'
              }}
            >
              Descripción
            </label>
            <input
              type="text"
              placeholder="Ej: Compra de insumos..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{
                width: '100%',
                padding: '12px',
                borderRadius: '8px',
                border: '1px solid #e5e7eb',
                background: '#f4f0ec',
                fontSize: '16px',
                outline: 'none'
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: 'block',
                marginBottom: '8px',
                color: 'gray',
                fontSize: '14px',
                fontWeight: 'bold'
              }}
            >
              Método
            </label>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setMethod('efectivo')}
                style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontWeight: 'bold',
                  background: method === 'efectivo' ? '#10b981' : '#f9fafb',
                  color: method === 'efectivo' ? 'white' : 'gray',
                  border: method === 'efectivo' ? 'none' : '1px solid #e5e7eb'
                }}
              >
                Efectivo
              </button>
              <button
                type="button"
                onClick={() => setMethod('transferencia')}
                style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontWeight: 'bold',
                  background: method === 'transferencia' ? '#0ea5e9' : '#f9fafb',
                  color: method === 'transferencia' ? 'white' : 'gray',
                  border: method === 'transferencia' ? 'none' : '1px solid #e5e7eb'
                }}
              >
                Transferencia
              </button>
            </div>
          </div>

          <AdminPasswordField
            value={adminPassword}
            onChange={setAdminPassword}
            disabled={isSubmitting}
          />

          {error && (
            <p
              role="alert"
              style={{ color: '#ef4444', margin: 0, fontSize: '14px', textAlign: 'center' }}
            >
              {error}
            </p>
          )}

          <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              style={{
                flex: 1,
                padding: '14px',
                borderRadius: '8px',
                cursor: 'pointer',
                background: 'white',
                color: 'gray',
                border: '1px solid #e5e7eb',
                fontWeight: 'bold'
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                flex: 1,
                padding: '14px',
                borderRadius: '8px',
                cursor: isSubmitting ? 'not-allowed' : 'pointer',
                color: 'white',
                border: 'none',
                fontWeight: 'bold',
                background: type === 'ingreso' ? '#10b981' : '#ef4444',
                opacity: isSubmitting ? 0.7 : 1
              }}
            >
              {isSubmitting ? 'Guardando...' : isEdit ? 'Guardar cambios' : `Registrar ${type}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
