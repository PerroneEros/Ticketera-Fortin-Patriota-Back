import { createContext, useState, useEffect, ReactNode, useCallback } from 'react'
import { getAllCategories } from '../service/categoryService'
import { Category } from '../../types/domain'

export type { Category }

interface CategoryContextType {
  categories: Category[]
  activeCategory: number | null
  setActiveCategory: (id: number | null) => void
  loadCategories: () => Promise<void>
}

// Context modules export the context and its provider together (Fast Refresh reloads instead).
// eslint-disable-next-line react-refresh/only-export-components
export const CategoryContext = createContext<CategoryContextType | undefined>(undefined)

export const CategoryProvider = ({ children }: { children: ReactNode }): React.JSX.Element => {
  const [categories, setCategories] = useState<Category[]>([])
  const [activeCategory, setActiveCategory] = useState<number | null>(null)

  const loadCategories = useCallback(async (): Promise<void> => {
    try {
      const data = await getAllCategories()
      setCategories(data)
    } catch (error) {
      console.error('Error al cargar categorías:', error)
    }
  }, [])

  // State is set in the promise callbacks, never synchronously in the effect.
  useEffect(() => {
    getAllCategories()
      .then(setCategories)
      .catch((error) => console.error('Error al cargar categorías:', error))
  }, [])

  return (
    <CategoryContext.Provider
      value={{ categories, activeCategory, setActiveCategory, loadCategories }}
    >
      {children}
    </CategoryContext.Provider>
  )
}
