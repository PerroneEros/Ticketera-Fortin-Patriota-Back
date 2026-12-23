import { useState } from 'react'
import ListProducts from './listProduct'
import CreateProduct from './createProduct'
import { useProductList } from '../context/productListContext'
import { CategoryActions } from '../category/categoryActions'
import '../Styles/productList.css'

export default function ProductsList(): React.JSX.Element {
  const [productToCreate, setProductToCreate] = useState(false)
  const { fetchProducts } = useProductList()

  return (
    <div className="products-manager">
      <div className="Card-ProductsList">
        <button onClick={() => setProductToCreate(true)}>Crear Producto</button>
        {/* Categorías también con la caja cerrada (spec 003, RF-7) */}
        <CategoryActions />
      </div>
      <ListProducts />
      {productToCreate && (
        <CreateProduct
          onClose={() => {
            setProductToCreate(false)
            fetchProducts()
          }}
        />
      )}
    </div>
  )
}
