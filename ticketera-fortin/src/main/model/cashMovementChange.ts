import { DataTypes, Model, Optional } from 'sequelize'
import sequelize from '../database/db'

export interface CashMovementChangeAttributes {
  id: number
  movement_id: number
  cash_register_id: number
  old_type: string
  old_method: string
  old_amount: number
  old_description: string
  new_type: string
  new_method: string
  new_amount: number
  new_description: string
  changed_at: Date
}

// Immutable log of movement edits (spec 002, RF-16); triggers reject updates.
class CashMovementChange
  extends Model<CashMovementChangeAttributes, Optional<CashMovementChangeAttributes, 'id'>>
  implements CashMovementChangeAttributes
{
  declare id: number
  declare movement_id: number
  declare cash_register_id: number
  declare old_type: string
  declare old_method: string
  declare old_amount: number
  declare old_description: string
  declare new_type: string
  declare new_method: string
  declare new_amount: number
  declare new_description: string
  declare changed_at: Date
}

const required = (type: DataTypes.DataType): { type: DataTypes.DataType; allowNull: false } => ({
  type,
  allowNull: false
})

CashMovementChange.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    movement_id: required(DataTypes.INTEGER),
    cash_register_id: required(DataTypes.INTEGER),
    old_type: required(DataTypes.TEXT),
    old_method: required(DataTypes.TEXT),
    old_amount: required(DataTypes.INTEGER),
    old_description: required(DataTypes.TEXT),
    new_type: required(DataTypes.TEXT),
    new_method: required(DataTypes.TEXT),
    new_amount: required(DataTypes.INTEGER),
    new_description: required(DataTypes.TEXT),
    changed_at: required(DataTypes.DATE)
  },
  { sequelize, tableName: 'cash_movement_changes', timestamps: false }
)

export default CashMovementChange
