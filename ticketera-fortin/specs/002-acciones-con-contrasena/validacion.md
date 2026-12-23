# Validación 002 — Contraseña de administrador, eliminar productos y cambiar el método de pago

Fecha: 2026-10-28. Rama `chore/claude-sdd-setup`, sin commitear.
`npm test`: 39 archivos, 294 tests en verde (2 archivos manuales omitidos). `npm run build`: OK.

| RF | Test | Resultado |
|---|---|---|
| RF-1, RF-2 | `controllers/adminActions.test.ts`: las 4 acciones con contraseña correcta, sin contraseña y mala, llamando a los controllers directo (sin pantalla) | ✅ |
| RF-3 | `adminGuard.test.ts`, `controllers/adminActions.test.ts` (mensaje con intentos restantes), `dashboard/adminActions.test.tsx` (se muestra y se limpia el campo) | ✅ |
| RF-4 | `lockout.test.ts`, `adminGuard.test.ts`, controllers (423 aun con la contraseña correcta) | ✅ |
| RF-5, RF-6 | `lockout.test.ts` ("5, 10, 15", "allows 5 attempts again") | ✅ |
| RF-7 | `lockout.test.ts` ("a right password resets the attempts but not the next lock length") | ✅ |
| RF-8 | `lockout.test.ts`, `cashRegisterService.test.ts` (abrir caja reinicia el bloqueo) | ✅ |
| RF-9 | `lockout.test.ts` (reinicio de la app, reloj de Windows adelantado), `lockoutStore.test.ts` (persistido en la base) | ✅ |
| RF-10 | `adminPassword.test.ts` ("never puts the password in the file"), herramienta: el archivo no contiene la contraseña; controllers: la respuesta no la devuelve | ✅ |
| RF-11 | `adminPassword.test.ts` (archivo ausente, dañado, firma falsa), controllers (403) | ✅ |
| RF-12 | `adminPassword.test.ts` (la herramienta genera un archivo que la app acepta; rechaza contraseñas distintas o cortas) | ✅ |
| RF-13 | Los modales no guardan la contraseña; cada acción la manda (`dashboard/adminActions.test.tsx`) | ✅ |
| RF-14 | controllers + `dashboard/adminActions.test.tsx` (registrar con contraseña) | ✅ |
| RF-15–RF-17 | `services/adminActions.test.ts` (modificar y registrar antes/después), validación zod en controllers, modal en modo edición | ✅ |
| RF-18, RF-25 | `services/adminActions.test.ts` (historial ordenado), `dashboard/adminActions.test.tsx` (se muestran los cambios) | ✅ |
| RF-19, RF-26 | `services/adminActions.test.ts` (esperado del cierre y resumen del dashboard actualizados) | ✅ |
| RF-20–RF-24 | `services/adminActions.test.ts` (3 métodos, combinado inválido, total y fecha intactos, registro), modal | ✅ |
| RF-27 | `services/adminActions.test.ts` ("does not log anything when nothing changes") | ✅ |
| RF-28 | El cambio de método no llama a la impresora (el servicio no la usa) | ✅ por diseño |
| RF-29 | `services/adminActions.test.ts` (409 en caja cerrada, venta y movimiento) | ✅ |
| RF-30 | `dashboard/adminActions.test.tsx` ("offers nothing on a closed register") | ✅ |
| RF-31 | `0005_admin_actions.test.ts` (triggers rechazan UPDATE y DELETE en los registros de cambios) | ✅ |
| RF-32, RF-36 | `services/adminActions.test.ts` (desaparece de las dos listas, habilitado o no) | ✅ |
| RF-33 | `services/adminActions.test.ts` (el resumen sigue mostrando el nombre) | ✅ |
| RF-34 | `services/adminActions.test.ts` (no se puede habilitar, editar ni deshabilitar) | ✅ |
| RF-35 | `services/adminActions.test.ts` (nombre reutilizado crea uno nuevo) | ✅ |
| RF-37 | `salesService.test.ts` ("does not sell a product deleted while it was in the cart") | ✅ |
| RF-38 | `services/adminActions.test.ts` (`deleted_at` con fecha) | ✅ |
| RF-39 | `dashboard/adminActions.test.tsx` (aviso "No se puede deshacer") | ✅ |

Migración 0005 sobre la base de prueba de esta PC (`npm run db:try-migration`): versión 4 → 5 en
45 ms, mismas filas antes y después, **sin diferencias**; original intacta (mismo MD5).

## Veredicto

**Spec cumplida a nivel de código y tests.** Falta la demo manual en la app real: generar un
`admin-password.json` con la clave privada real, registrar un egreso, errar 5 veces y ver el
bloqueo, modificar un movimiento, cambiar una venta a combinado y ver el esperado del cierre,
eliminar un producto con ventas.

`npm run lint`: 155 errores en el proyecto (antes 157), ninguno en archivos nuevos.
`npm run typecheck`: main 0; renderer 50 (antes 48): los 2 nuevos están en `listProduct.tsx` y
vienen de los contextos sin tipar que ese archivo ya tenía (mismo error que sus otras llamadas).
