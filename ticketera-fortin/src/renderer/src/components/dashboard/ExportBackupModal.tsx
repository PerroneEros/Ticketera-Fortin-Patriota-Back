import { useState } from 'react'
import toast from 'react-hot-toast'
import { exportBackup } from '../service/backupService'
import { AdminPasswordField } from '../admin/AdminPasswordField'
import { apiErrorMessage } from '../admin/apiError'
import '../Styles/ConfirmModals.css'

// Export a copy to a pendrive (spec 004, RF-7 to RF-14): pendrive password, then the folder
// picker opens; the result says what was copied and where.
export const ExportBackupModal = ({ onClose }: { onClose: () => void }): React.JSX.Element => {
  const [exportPassword, setExportPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const submit = async (): Promise<void> => {
    setError('')
    if (!exportPassword) return setError('Ingresá la contraseña de pendrive.')
    setIsSubmitting(true)
    try {
      const result = await exportBackup(exportPassword)
      if (result.cancelled) {
        setExportPassword('')
        setError(result.message)
        return
      }
      toast.success(result.message, { duration: 10000 })
      onClose()
    } catch (err) {
      setExportPassword('')
      setError(apiErrorMessage(err, 'No se pudo exportar la copia.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="modal-prod-overlay">
      <div className="confirm-modal-content" role="dialog" aria-label="Exportar copia">
        <div className="confirm-modal-header">
          <h3>Exportar copia a pendrive</h3>
          <button className="btn-prod-close" onClick={onClose} disabled={isSubmitting}>
            ✕
          </button>
        </div>

        <div
          className="confirm-modal-body"
          style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
        >
          <p style={{ margin: 0 }}>
            Se guarda una copia actual de la base y todos los PDF de cierre. Después de la
            contraseña vas a elegir el pendrive o la carpeta.
          </p>
          <AdminPasswordField
            label="Contraseña de pendrive"
            value={exportPassword}
            onChange={setExportPassword}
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
            {isSubmitting ? 'Exportando...' : 'Elegir carpeta y exportar'}
          </button>
        </div>
      </div>
    </div>
  )
}
