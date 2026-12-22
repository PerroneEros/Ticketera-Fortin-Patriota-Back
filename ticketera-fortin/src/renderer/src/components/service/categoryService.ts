import { apiClient } from './apiClient'
import { Category } from '../../types/domain'

export const getAllCategories = async (): Promise<Category[]> => {
  try {
    const response = await apiClient.get('/categories')
    return response.data
  } catch (error) {
    console.error('Error al encontrar categorias: ', error)
    throw error
  }
}

export const createCategory = async (categoryData: { name: string }): Promise<unknown> => {
  try {
    const response = await apiClient.post('/categories', categoryData)
    return response.data
  } catch (error) {
    console.error('Error al crear categoria:', error)
    throw error
  }
}

export const updateCategory = async (
  categoryId: string,
  categoryData: { name: string }
): Promise<unknown> => {
  try {
    const response = await apiClient.put(`/categories/${categoryId}`, categoryData)
    return response.data
  } catch (error) {
    console.error(`Error al actualizar categoria ${categoryId}:`, error)
    throw error
  }
}

export const deleteCategory = async (categoryId: string): Promise<unknown> => {
  try {
    const response = await apiClient.delete(`/categories/${categoryId}`)
    return response.data
  } catch (error) {
    console.error(`Error al eliminar categoria ${categoryId}:`, error)
    throw error
  }
}
