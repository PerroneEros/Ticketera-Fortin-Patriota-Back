import { createContext, ReactNode, useContext, useEffect, useState } from 'react'
import { getAllProducts } from '../service/productService'
import { Product } from '../../types/domain'

interface ProductListContextType {
  productList: Product[]
  setproductList: (products: Product[]) => void
  loading: boolean
  fetchProducts: () => Promise<void>
}

const productListContext = createContext<ProductListContextType | null>(null)

export function ProductListProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [productList, setproductList] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)

  // Reload on demand (after creating, editing or deleting a product).
  const fetchProducts = async (): Promise<void> => {
    setLoading(true)
    try {
      setproductList(await getAllProducts())
    } catch (error) {
      console.error('Error cargando productos:', error)
    } finally {
      setLoading(false)
    }
  }

  // State is set in the promise callbacks, never synchronously in the effect.
  useEffect(() => {
    getAllProducts()
      .then(setproductList)
      .catch((error) => console.error('Error cargando productos:', error))
      .finally(() => setLoading(false))
  }, [])

  return (
    <productListContext.Provider value={{ productList, setproductList, loading, fetchProducts }}>
      {children}
    </productListContext.Provider>
  )
}

// Context modules export their provider and hook together (Fast Refresh reloads instead).
// eslint-disable-next-line react-refresh/only-export-components
export function useProductList(): ProductListContextType {
  const context = useContext(productListContext)
  if (!context) {
    throw new Error('productList debe ser usado dentro de un productListProvider')
  }
  return context
}
