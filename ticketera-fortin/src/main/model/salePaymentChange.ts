import { DataTypes, Model, Optional } from 'sequelize'
import sequelize from '../database/db'

export interface SalePaymentChangeAttributes {
  id: number
  sale_id: number
  cash_register_id: number
  old_method: string
  old_cash: number
  old_transfer: number
  new_method: string
  new_cash: number
  new_transfer: number
  changed_at: Date
}

// Immutable log of payment method corrections (spec 002, RF-24); triggers reject updates.
class SalePaymentChange
  extends Model<SalePaymentChangeAttributes, Optional<SalePaymentChangeAttributes, 'id'>>
  implements SalePaymentChangeAttributes
{
  declare id: number
  declare sale_id: number
  declare cash_register_id: number
  declare old_method: string
  declare old_cash: number
  declare old_transfer: number
  declare new_method: string
  declare new_cash: number
  declare new_transfer: number
  declare changed_at: Date
}

const required = (type: DataTypes.DataType): { type: DataTypes.DataType; allowNull: false } => ({
  type,
  allowNull: false
})

SalePaymentChange.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    sale_id: required(DataTypes.INTEGER),
    cash_register_id: required(DataTypes.INTEGER),
    old_method: required(DataTypes.TEXT),
    old_cash: required(DataTypes.INTEGER),
    old_transfer: required(DataTypes.INTEGER),
    new_method: required(DataTypes.TEXT),
    new_cash: required(DataTypes.INTEGER),
    new_transfer: required(DataTypes.INTEGER),
    changed_at: required(DataTypes.DATE)
  },
  { sequelize, tableName: 'sale_payment_changes', timestamps: false }
)

export default SalePaymentChange
