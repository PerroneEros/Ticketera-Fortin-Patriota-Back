import { useState } from 'react'
import { removeProduct } from '../service/productService'
import { AdminPasswordField } from '../admin/AdminPasswordField'
import { apiErrorMessage } from '../admin/apiError'
import '../Styles/ConfirmModals.css'

// Confirmation and admin password to delete a product for good (spec 002, RF-32 and RF-39).
export const RemoveProductModal = ({
  product,
  onClose,
  onRemoved
}: {
  product: { id_product: number; name: string }
  onClose: () => void
  onRemoved: () => void
}): React.JSX.Element => {
  const [adminPassword, setAdminPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const submit = async (): Promise<void> => {
    setError('')
    if (!adminPassword) return setError('Ingresá la contraseña de administrador.')
    setIsSubmitting(true)
    try {
      await removeProduct(product.id_product, adminPassword)
      onRemoved()
      onClose()
    } catch (err) {
      setAdminPassword('')
      setError(apiErrorMessage(err, 'No se pudo eliminar el producto.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="modal-prod-overlay">
      <div className="confirm-modal-content" role="dialog" aria-label="Eliminar producto">
        <div className="confirm-modal-header">
          <h3>Eliminar producto</h3>
          <button className="btn-prod-close" onClick={onClose} disabled={isSubmitting}>
            ✕
          </button>
        </div>

        <div
          className="confirm-modal-body"
          style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
        >
          <p style={{ margin: 0 }}>
            ¿Eliminar <b>{product.name}</b>? <b>No se puede deshacer</b>: deja de aparecer en la
            venta y en las listas de productos. Sus ventas anteriores se conservan con su nombre.
          </p>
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
            {isSubmitting ? 'Eliminando...' : 'Eliminar'}
          </button>
        </div>
      </div>
    </div>
  )
}
