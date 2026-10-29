import { useState } from 'react'
import toast from 'react-hot-toast'
import { useProductList } from '../context/productListContext'
import { useProductListDisable } from '../context/productListDisableContext'
import { deleteProducts, reactivateProducts } from '../service/productService'
import EditProduct from './editProduct'
import '../Styles/products.css'
import WindowConfirm from '../windowConfirm'
import { RemoveProductModal } from './RemoveProductModal'
import { Product } from '../../types/domain'
export default function ListProducts(): React.JSX.Element {
  const { productList, loading, fetchProducts } = useProductList()
  const { productListDisable, fetchProductsDisable } = useProductListDisable()
  const [filter, setFilter] = useState('active')
  const [productToEdit, setProductToEdit] = useState<Product | null>(null)
  const [productToToggle, setProductToToggle] = useState<Product | null>(null)
  const [productToRemove, setProductToRemove] = useState<Product | null>(null)
  const handleOpenConfirm = (p: Product): void => {
    setProductToToggle(p)
  }
  const handleToggle = async (): Promise<void> => {
    if (!productToToggle) return
    try {
      if (productToToggle.isActive) {
        await deleteProducts(productToToggle.id_product)
        toast.success('Producto deshabilitado')
      } else {
        await reactivateProducts(productToToggle.id_product)
        toast.success('Producto habilitado')
      }
      await fetchProducts()
      await fetchProductsDisable()
    } catch {
      toast.error('Error al actualizar estado')
    } finally {
      setProductToToggle(null)
    }
  }

  const currentList = filter === 'active' ? productList : productListDisable

  return (
    <>
      <div className="filter-container">
        <button
          className={`filter-btn ${filter === 'active' ? 'active' : ''}`}
          onClick={() => setFilter('active')}
        >
          Habilitados
        </button>
        <button
          className={`filter-btn ${filter === 'disabled' ? 'active' : ''}`}
          onClick={() => setFilter('disabled')}
        >
          Deshabilitados
        </button>
      </div>

      {loading ? (
        <p>Cargando...</p>
      ) : (
        <div className="table-scroll-wrapper">
          <table className="admin-product-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Precio</th>
                <th>Categoría</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {currentList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="empty-state-row">
                    📦 No hay productos para mostrar en esta lista.
                  </td>
                </tr>
              ) : (
                currentList.map((p) => (
                  <tr key={p.id_product} className={!p.isActive ? 'product-row-disabled' : ''}>
                    <td>
                      <b>{p.name}</b>
                    </td>
                    <td>$ {(p.price || 0).toLocaleString('es-AR')}</td>
                    <td>{p.Category?.name || 'Sin categoría'}</td>
                    <td>{p.isActive ? '✅ Habilitado' : '❌ Deshabilitado'}</td>
                    <td>
                      {p.isActive && <button onClick={() => setProductToEdit(p)}>Editar</button>}
                      <button onClick={() => handleOpenConfirm(p)}>
                        {p.isActive ? 'Deshabilitar' : 'Habilitar'}
                      </button>
                      <button onClick={() => setProductToRemove(p)}>Eliminar</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {productToEdit && (
        <EditProduct
          product={productToEdit}
          onClose={() => {
            setProductToEdit(null)
            fetchProducts()
          }}
        />
      )}
      {productToRemove && (
        <RemoveProductModal
          product={productToRemove}
          onClose={() => setProductToRemove(null)}
          onRemoved={() => {
            toast.success('Producto eliminado')
            fetchProducts()
            fetchProductsDisable()
          }}
        />
      )}
      {productToToggle && (
        <WindowConfirm
          text={productToToggle.isActive ? 'deshabilitar este producto' : 'habilitar este producto'}
          onConfirm={handleToggle}
          onClose={() => setProductToToggle(null)}
        />
      )}
    </>
  )
}
