import { useContext } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { CashRegisterContext } from './components/context/cashRegisterContext'
import Home from './components/home'
import Products from './components/product/products'
import ProductsList from './components/product/productsList'
import { DashboardView } from './components/dashboard/DashboardView'
export default function Routs(): React.JSX.Element {
  // Selling needs an open register (spec 003, RF-4); without one, back to the opening screen.
  const activeRegister = useContext(CashRegisterContext)?.activeRegister
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route
        path="/products"
        element={activeRegister ? <Products /> : <Navigate to="/" replace />}
      />
      <Route path="/list-products" element={<ProductsList />} />
      <Route path="/resumen" element={<DashboardView />} />
    </Routes>
  )
}
