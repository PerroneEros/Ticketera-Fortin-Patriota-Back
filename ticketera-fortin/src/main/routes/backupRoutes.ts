import { Router } from 'express'
import { exportBackup } from '../controllers/backupController'

const router = Router()

// POST - Exportar una copia (base + PDF de cierres) a un pendrive; pide la contraseña de pendrive
router.post('/export', exportBackup)

export default router
