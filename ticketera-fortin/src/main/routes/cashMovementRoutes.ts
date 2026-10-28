import { Router } from 'express'
import { createMovement, updateMovement } from '../controllers/cashMovementController'

const router = Router()

// Both need the admin password (spec 002).
router.post('/', createMovement)
router.put('/:id', updateMovement)

export default router
