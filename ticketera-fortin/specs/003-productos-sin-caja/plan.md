# Plan, tareas y validación 003 — Administrar productos sin caja abierta

> Spec `spec.md` v2 (aprobada 2026-10-28). Cambio solo de pantallas: la API nunca exigió caja
> abierta para productos ni categorías. Sin cambios en la base.

## Plan
- Menú (`header.tsx`): "Ver productos" siempre; "Productos" (venta) solo con caja abierta.
- Pantalla de apertura (`home.tsx`): botón "Administrar productos sin abrir caja" → `/list-products`.
- Rutas (`routes.tsx`): `/products` sin caja abierta redirige a `/`.
- "Ver productos" (`productsList.tsx`): agrega `CategoryActions` (crear, renombrar, borrar
  categorías), que antes solo estaba en la pantalla de venta.
- Descartado: un modo "administración" aparte; agrega estado sin beneficio.

## Tareas
- [x] T1 · Menú y ruta protegida — RF-2, RF-4, RF-5.
- [x] T2 · Botón en la pantalla de apertura — RF-1.
- [x] T3 · Categorías en "Ver productos" — RF-7.
- [x] T4 · Tests (`productsWithoutRegister.test.tsx`, `productsList.test.tsx`).

## Validación (2026-10-28)
| RF | Test | Resultado |
|---|---|---|
| RF-1 | "leads to product management without opening a register" | ✅ |
| RF-2 | "offers \"Ver productos\" but not the sale screen with the register closed" | ✅ |
| RF-3 | "shows product management with the register closed" (las acciones ya funcionaban sin caja en la API) | ✅ |
| RF-4 | "sends the sale screen back to the opening screen…", menú sin "Productos" | ✅ |
| RF-5 | el menú ofrece "Abrir Caja" en "Ver productos" | ✅ |
| RF-6 | los productos vienen de la API al abrir la pantalla de venta (sin cambios) | ✅ por diseño |
| RF-7 | "lets the categories be managed from \"Ver productos\"" | ✅ |

Pendiente manual: cerrar la caja, crear/editar un producto y una categoría, abrir caja y venderlo.
