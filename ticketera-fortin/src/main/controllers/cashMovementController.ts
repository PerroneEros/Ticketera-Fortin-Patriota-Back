import { Request, Response } from 'express'
import { adminGuard } from '../admin'
import { sendError } from '../errors'
import { cashMovementService } from '../services/cashMovementService'
import { movementRequestSchema } from '../schemas/cashMovementSchema'

// Validation first, so a malformed request does not spend a password attempt (plan 002, D6).
export const createMovement = async (req: Request, res: Response): Promise<void> => {
  const validation = movementRequestSchema.safeParse(req.body)
  if (!validation.success) {
    res.status(400).json({ message: validation.error.issues[0].message })
    return
  }
  const { adminPassword, ...data } = validation.data
  try {
    await adminGuard.verify(adminPassword)
    const newMovement = await cashMovementService.createMovement(data)
    res.status(201).json({
      message: 'Movimiento de caja registrado con éxito.',
      movement: newMovement
    })
  } catch (error) {
    sendError(res, error, 'Error al registrar el movimiento de caja.')
  }
}

export const updateMovement = async (req: Request, res: Response): Promise<void> => {
  const validation = movementRequestSchema.safeParse(req.body)
  if (!validation.success) {
    res.status(400).json({ message: validation.error.issues[0].message })
    return
  }
  const { adminPassword, ...data } = validation.data
  try {
    await adminGuard.verify(adminPassword)
    const result = await cashMovementService.updateMovement(req.params.id, data)
    res.status(200).json({
      message: result.changed ? 'Movimiento modificado.' : 'No hubo cambios.',
      ...result
    })
  } catch (error) {
    sendError(res, error, 'Error al modificar el movimiento.')
  }
}
