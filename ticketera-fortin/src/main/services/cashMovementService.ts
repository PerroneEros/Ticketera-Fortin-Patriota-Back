import sequelize from '../database/db'
import Cash_movements from '../model/cash_movements'
import Cash_register from '../model/cash_registers'
import CashMovementChange from '../model/cashMovementChange'
import { CreateMovementInput } from '../schemas/cashMovementSchema'
import { registerQueue } from '../serialQueue'
import { badRequest, notFound, registerClosed } from '../errors'

export const cashMovementService = {
  async createMovement(data: CreateMovementInput) {
    const activeRegister = await Cash_register.findOne({ where: { status: 'open' } })
    if (!activeRegister) {
      throw badRequest('No hay ninguna caja abierta para registrar este movimiento.')
    }

    return await Cash_movements.create({
      ...data,
      cash_register_id: activeRegister.cash_register_id,
      date: new Date()
    })
  },

  // Edits a movement of the open register and logs before/after (spec 002, RF-15 to RF-19).
  // The original values are never lost: they stay in cash_movement_changes.
  updateMovement(
    id: number | string,
    data: CreateMovementInput
  ): Promise<{ changed: boolean; movement: Cash_movements }> {
    return registerQueue(() =>
      sequelize.transaction(async (transaction) => {
        const movement = await Cash_movements.findByPk(id, { transaction })
        if (!movement) throw notFound('Movimiento no encontrado.')
        const register = await Cash_register.findByPk(movement.cash_register_id, { transaction })
        if (!register || register.status !== 'open') throw registerClosed()

        const before = {
          type: movement.type,
          method: movement.method,
          amount: Number(movement.amount),
          description: movement.description
        }
        const unchanged =
          before.type === data.type &&
          before.method === data.method &&
          before.amount === data.amount &&
          before.description === data.description
        if (unchanged) return { changed: false, movement }

        await movement.update(data, { transaction })
        await CashMovementChange.create(
          {
            movement_id: movement.movement_id,
            cash_register_id: movement.cash_register_id,
            old_type: before.type,
            old_method: before.method,
            old_amount: before.amount,
            old_description: before.description,
            new_type: data.type,
            new_method: data.method,
            new_amount: data.amount,
            new_description: data.description,
            changed_at: new Date()
          },
          { transaction }
        )
        return { changed: true, movement }
      })
    )
  }
}
