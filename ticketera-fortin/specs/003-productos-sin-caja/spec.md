# Spec 003 — Administrar productos sin tener la caja abierta

> Estado: APROBADA v2 (2026-10-28). Origen: backlog de la ficha, ítem 7 (2026-10-28).

## Contexto y objetivo
Hoy solo se puede crear, editar, deshabilitar o eliminar productos con una caja abierta: sin caja la
app muestra únicamente la pantalla de apertura y el resumen. Eso obliga a abrir una caja (con su
monto inicial y su arqueo) solo para cargar precios antes de un evento, y deja cajas vacías en el
historial. El objetivo es poder administrar el catálogo con la caja cerrada, sin habilitar ventas.

## Usuarios / actores
- Encargado: prepara el catálogo antes del evento.
- Cajero: vende; no cambia.

## Historias de usuario
- H1: Como encargado quiero cargar y corregir productos y precios sin abrir una caja, para dejar todo
  listo antes del evento sin generar cajas vacías.

## Requisitos funcionales (criterios de aceptación en EARS)
- RF-1: MIENTRAS no haya una caja abierta, EL SISTEMA permitirá entrar a la administración de
  productos desde la pantalla de apertura de caja.
- RF-2: MIENTRAS no haya una caja abierta, EL SISTEMA mostrará la opción "Ver productos" en el menú.
- RF-3: MIENTRAS no haya una caja abierta, EL SISTEMA permitirá crear, editar, deshabilitar,
  habilitar y eliminar productos igual que con la caja abierta (eliminar sigue pidiendo la
  contraseña de administrador, spec 002).
- RF-4: MIENTRAS no haya una caja abierta, EL SISTEMA no mostrará la pantalla de venta ni permitirá
  registrar ventas.
- RF-5: CUANDO no hay caja abierta y el usuario está administrando productos, EL SISTEMA ofrecerá
  volver a la pantalla de apertura de caja.
- RF-6: CUANDO se abre una caja, EL SISTEMA mostrará en la pantalla de venta los productos con los
  cambios hechos con la caja cerrada.
- RF-7: EL SISTEMA permitirá crear, renombrar y borrar categorías desde "Ver productos", con la caja abierta o cerrada.

## Requisitos no funcionales
- Sin cambios en la base de datos.
- Mensajes en español.

## Casos límite
- Se cierra la caja mientras se está en "Ver productos": la pantalla sigue disponible.
- Se abre la caja desde otra pantalla: el menú vuelve a mostrar "Productos" (venta).

## Fuera de alcance
- Vender sin caja abierta.
- Cambios en cómo se crean, editan o eliminan productos (solo cambia cuándo se puede).

## Criterios de finalización
- Tests de las pantallas para RF-1 a RF-6; `npm test`, lint y typecheck en verde.
- Prueba en la app: cerrar la caja, crear y editar un producto, abrir caja y venderlo.

## Decisiones de clarificación (2026-10-28)
- Las categorías también se administran con la caja cerrada, desde "Ver productos".

## Dudas abiertas
Ninguna.
