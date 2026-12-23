import { createContext, useState, useContext, ReactNode } from 'react'
import toast from 'react-hot-toast'
import { CartItem, Product } from '../../types/domain'

interface CartListContextType {
  cartList: CartItem[]
  setCartList: (items: CartItem[]) => void
  addOrUpdateItem: (product: Product) => void
  updateQuantity: (productId: number, newQuantity: number) => void
}

const CartListContext = createContext<CartListContextType | undefined>(undefined)

export default function CartListProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [cartList, setCartList] = useState<CartItem[]>([])
  const addOrUpdateItem = (productToAdd: Product): void => {
    const existingItemIndex = cartList.findIndex(
      (item) => item.id_product === productToAdd.id_product
    )
    if (existingItemIndex > -1) {
      const currenQuantity = cartList[existingItemIndex].quantity || 1

      const newCart = cartList.map((item, index) => {
        if (index == existingItemIndex) {
          return { ...item, quantity: currenQuantity + 1 }
        }
        return item
      })
      setCartList(newCart)
      toast.success('Cantidad actualizada en el carrito')
    } else {
      const newItem = { ...productToAdd, quantity: 1 }
      setCartList([...cartList, newItem])
    }
  }
  const updateQuantity = (productId: number, newQuantity: number): void => {
    if (newQuantity <= 0) {
      setCartList(cartList.filter((item) => item.id_product !== productId))
    } else {
      setCartList(
        cartList.map((item) =>
          item.id_product === productId ? { ...item, quantity: newQuantity } : item
        )
      )
    }
  }
  return (
    <CartListContext.Provider value={{ cartList, setCartList, addOrUpdateItem, updateQuantity }}>
      {children}
    </CartListContext.Provider>
  )
}

// Context modules export their provider and hook together; Fast Refresh then reloads the page
// instead of hot-swapping, which only affects development.
// eslint-disable-next-line react-refresh/only-export-components
export function useCartList(): CartListContextType {
  const context = useContext(CartListContext)
  if (!context) throw new Error('cartList debe ser usado dentro de un cartListProvider')

  return context
}
