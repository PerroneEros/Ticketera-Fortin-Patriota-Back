import { apiClient } from './apiClient'
import { Product } from '../../types/domain'

interface ProductData {
  name: string
  price: number
  category_id: number
}

export const getAllProducts = async (): Promise<Product[]> => {
  try {
    const response = await apiClient.get('/products')
    return response.data
  } catch (error) {
    console.error('Error fetching products:', error)
    return []
  }
}
export const getAllProductsDisable = async (): Promise<Product[]> => {
  try {
    const response = await apiClient.get('/products/disable')
    return response.data
  } catch (error) {
    console.error('Error fetching products:', error)
    return []
  }
}
export const createProducts = async (productData: ProductData): Promise<unknown> => {
  try {
    const response = await apiClient.post('/products', productData)
    return response.data
  } catch (error) {
    console.error('Error creating product:', error)
    throw error
  }
}
export const editProducts = async (
  id: number,
  productData: Partial<ProductData>
): Promise<unknown> => {
  try {
    const response = await apiClient.put(`/products/${id}`, productData)
    return response.data
  } catch (error) {
    console.error(`Error updating product ${id}:`, error)
    throw error
  }
}

export const deleteProducts = async (id: number): Promise<unknown> => {
  try {
    const response = await apiClient.delete(`/products/${id}`)
    return response.data
  } catch (error) {
    console.error('error eliminando producto', error)
    throw error
  }
}
export const reactivateProducts = async (id: number): Promise<unknown> => {
  try {
    const response = await apiClient.put(`/products/activate/${id}`)
    return response.data
  } catch (error) {
    console.error('error activando el  producto', error)
    throw error
  }
}

// Elimina un producto para siempre (baja lógica; requiere la contraseña de administrador)
export const removeProduct = async (id: number, adminPassword: string): Promise<unknown> => {
  const response = await apiClient.post(`/products/${id}/remove`, { adminPassword })
  return response.data
}
