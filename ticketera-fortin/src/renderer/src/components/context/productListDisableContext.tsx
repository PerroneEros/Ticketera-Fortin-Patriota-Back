import { createContext, ReactNode, useContext, useEffect, useState } from 'react'
import { getAllProductsDisable } from '../service/productService'
import { Product } from '../../types/domain'

interface ProductListDisableContextType {
  productListDisable: Product[]
  setproductListDisable: (products: Product[]) => void
  loading: boolean
  fetchProductsDisable: () => Promise<void>
}

const productListDisableContext = createContext<ProductListDisableContextType | null>(null)

export function ProductListProviderDisable({
  children
}: {
  children: ReactNode
}): React.JSX.Element {
  const [productListDisable, setproductListDisable] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)

  // Reload on demand (after enabling, disabling or deleting a product).
  const fetchProductsDisable = async (): Promise<void> => {
    setLoading(true)
    try {
      setproductListDisable(await getAllProductsDisable())
    } catch (error) {
      console.error('Error cargando productos:', error)
    } finally {
      setLoading(false)
    }
  }

  // State is set in the promise callbacks, never synchronously in the effect.
  useEffect(() => {
    getAllProductsDisable()
      .then(setproductListDisable)
      .catch((error) => console.error('Error cargando productos:', error))
      .finally(() => setLoading(false))
  }, [])

  return (
    <productListDisableContext.Provider
      value={{ productListDisable, setproductListDisable, loading, fetchProductsDisable }}
    >
      {children}
    </productListDisableContext.Provider>
  )
}

// Context modules export their provider and hook together (Fast Refresh reloads instead).
// eslint-disable-next-line react-refresh/only-export-components
export function useProductListDisable(): ProductListDisableContextType {
  const context = useContext(productListDisableContext)
  if (!context) {
    throw new Error('productListDisable debe ser usado dentro de un productListProvider')
  }
  return context
}
