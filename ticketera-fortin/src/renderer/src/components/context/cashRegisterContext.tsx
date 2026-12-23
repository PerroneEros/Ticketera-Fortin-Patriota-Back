import { createContext, useState, useEffect, ReactNode, useCallback } from 'react'
import { getCurrentRegister } from '../service/cashRegisterService'

// Tipado de la caja para TypeScript
export interface CashRegister {
  cash_register_id: number
  opening: number
  closing: number
  status: 'open' | 'closed'
  opened_at: string
}

// Lo que este contexto compartirá con el resto de la aplicación
interface CashRegisterContextType {
  activeRegister: CashRegister | null
  loadActiveRegister: () => Promise<void>
}

// Context modules export the context and its provider together (Fast Refresh reloads instead).
// eslint-disable-next-line react-refresh/only-export-components
export const CashRegisterContext = createContext<CashRegisterContextType | undefined>(undefined)

export const CashRegisterProvider = ({ children }: { children: ReactNode }): React.JSX.Element => {
  // Estado principal: Si tiene datos, hay caja abierta. Si es null, está cerrada.
  const [activeRegister, setActiveRegister] = useState<CashRegister | null>(null)

  // Función que llama a la base de datos para sincronizar el estado real de la caja
  const loadActiveRegister = useCallback(async (): Promise<void> => {
    try {
      const data = await getCurrentRegister()
      setActiveRegister(data || null)
    } catch (error) {
      console.error('Error al cargar la caja activa:', error)
    }
  }, [])

  // Se ejecuta automáticamente 1 sola vez cuando la aplicación se carga
  // State is set in the promise callbacks, never synchronously in the effect.
  useEffect(() => {
    getCurrentRegister()
      .then((data) => setActiveRegister(data || null))
      .catch((error) => console.error('Error al cargar la caja activa:', error))
  }, [])

  return (
    <CashRegisterContext.Provider value={{ activeRegister, loadActiveRegister }}>
      {children}
    </CashRegisterContext.Provider>
  )
}
