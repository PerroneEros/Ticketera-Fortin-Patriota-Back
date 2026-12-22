import { Router } from 'express'
import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  getProductsDisable,
  reactivateProduct,
  removeProduct
} from '../controllers/productController'

const router = Router()

// GET - http://localhost:PORT/api/products/
router.get('/', getProducts)
router.get('/disable', getProductsDisable)
// POST - http://localhost:PORT/api/products/
router.post('/', createProduct)

// PUT - http://localhost:PORT/api/products/:id
router.put('/:id', updateProduct)
router.put('/activate/:id', reactivateProduct)
// DELETE - http://localhost:PORT/api/products/:id
router.delete('/:id', deleteProduct)

// POST - Eliminar un producto para siempre (baja lógica, con contraseña de administrador)
router.post('/:id/remove', removeProduct)

export default router
