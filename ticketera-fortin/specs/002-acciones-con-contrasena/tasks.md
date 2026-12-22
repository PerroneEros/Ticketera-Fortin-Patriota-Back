# Tareas 002 — Contraseña de administrador, eliminar productos y cambiar el método de pago

> Spec `spec.md` v2 · Plan `plan.md`. Tests primero; `npm test`, lint y typecheck al cerrar cada
> fase. El usuario pidió hacerlas todas de corrido y avisar al final.

## Fase 1 — Base y contraseña (main)
- [x] **T01 · Migración 0005** — RF-16, 24, 31, 38. Hecho cuando: test sobre base legada migrada
  verifica columnas, tablas, triggers que impiden UPDATE/DELETE en los registros de cambios, y
  `schemaDrift` pasa con los modelos nuevos.
- [x] **T02 · Verificación del archivo de contraseña** — RF-10, 11, 12. Hecho cuando: tests con un
  par de claves de prueba aceptan la contraseña correcta y rechazan la incorrecta, la firma falsa,
  el archivo ausente y el archivo roto.
- [x] **T03 · Herramienta `tools/admin/set-password.mjs`** — RF-12. Hecho cuando: un test corre la
  herramienta con un par de prueba y la app acepta el archivo generado.
- [x] **T04 · Bloqueo acumulativo** — RF-3–9. Hecho cuando: tests cubren rondas de 5/10/15
  minutos, intentos restantes, acierto, abrir caja, persistencia tras reabrir y reloj adelantado.
- [x] **T05 · `requireAdmin` y códigos HTTP** — RF-1, 2. Hecho cuando: tests de controller muestran
  401/403/423 y que la acción no se ejecuta.

## Fase 2 — Acciones protegidas (main)
- [x] **T06 · Movimientos con contraseña** — RF-14. Hecho cuando: crear sin contraseña o con
  contraseña mala no guarda nada.
- [x] **T07 · Modificar movimientos** — RF-15–19, 29. Hecho cuando: tests cubren cambio guardado y
  registrado, entrada inválida, sin cambios, caja cerrada y esperado del cierre actualizado.
- [x] **T08 · Cambiar método de pago** — RF-20–29. Hecho cuando: tests cubren los 3 métodos,
  combinado inválido, sin cambios, caja cerrada, registro y esperado del cierre/resumen.
- [x] **T09 · Eliminar productos** — RF-32–38. Hecho cuando: tests cubren listas, ventas con nombre,
  reactivar rechazado, nombre reutilizado, venta con producto eliminado rechazada, ya eliminado.
- [x] **T10 · Historial con cambios** — RF-18, 25. Hecho cuando: el detalle de caja trae
  `movement_id`, `changes` y `paymentChanges` ordenados.

## Fase 3 — Pantallas (renderer)
- [x] **T11 · Campo de contraseña y mensajes de error comunes**.
- [x] **T12 · Modal de movimiento con contraseña y modo edición** — RF-14–18.
- [x] **T13 · Modal de cambio de método de pago** — RF-20–28.
- [x] **T14 · Historial: botones y detalle de cambios; nada en cajas cerradas** — RF-18, 25, 30.
- [x] **T15 · Eliminar producto con confirmación y contraseña** — RF-32, 39.

## Fase 4 — Cierre
- [x] **T16 · `db:try-migration` sobre la base de prueba** — sin diferencias.
- [x] **T17 · Validación RF por RF** (`validacion.md`), runbook de contraseña, ficha.
