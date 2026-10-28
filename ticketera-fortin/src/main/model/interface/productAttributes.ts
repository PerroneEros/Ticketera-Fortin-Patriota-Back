interface ProductAttributes {
  id_product: number
  name: string
  price: number
  category_id: number
  isActive: boolean
  deleted_at?: Date | null
}
export default ProductAttributes
