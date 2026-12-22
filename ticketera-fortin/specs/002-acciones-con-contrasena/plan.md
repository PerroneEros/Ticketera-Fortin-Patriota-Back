# Plan 002 — Contraseña de administrador, eliminar productos y cambiar el método de pago

> Estado: APROBADO por pedido del usuario ("seguí con todo", 2026-10-28). Spec: `spec.md` v2.

## 1. Módulos

| Módulo | Cambio | RF |
|---|---|---|
| `main/admin/adminPassword.ts` (nuevo) | Lee y verifica el archivo de contraseña firmado | RF-1, 2, 10–13 |
| `main/admin/lockout.ts` (nuevo) | Intentos fallidos y bloqueo acumulativo persistido en la base | RF-3–9 |
| `main/admin/requireAdmin.ts` (nuevo) | Paso común de los controllers protegidos (valida y traduce errores a HTTP) | RF-1, 2 |
| `tools/admin/set-password.mjs` (nuevo, fuera del instalador) | Genera el archivo de contraseña firmado con la clave privada de licencias | RF-12 |
| Migración `0005_admin_actions` | `Products.deleted_at`, tablas de cambios y de bloqueo, triggers | RF-16, 24, 31, 38 |
| `services/cashMovementService.ts` | `updateMovement` con registro de cambios | RF-15–19 |
| `services/salesService.ts` | `changePaymentMethod` con registro; historial con cambios | RF-20–28 |
| `services/productService.ts` | `removeProduct` y filtros de eliminados | RF-32–39 |
| `services/cashRegisterService.ts` | Abrir caja reinicia el bloqueo | RF-8 |
| Renderer | Campo de contraseña reutilizable; modal de movimiento con contraseña y modo edición; modal de cambio de método; botón Eliminar en productos; historial con cambios | todos |

## 2. Decisiones

**D1. Dónde vive la contraseña: archivo firmado en la carpeta de datos de la app.**
El equipo corre `node tools/admin/set-password.mjs <private.pem> <carpeta>` en su PC: pide la
contraseña dos veces sin mostrarla y escribe `admin-password.json` con un hash scrypt (sal
aleatoria) **firmado con la misma clave privada Ed25519 de las licencias**. Ese archivo se copia
a `%APPDATA%\ticketera-fortin\` de la caja (USB o TeamViewer). La app verifica la firma con la clave
pública que ya tiene (`licensePublicKey.ts`) y luego compara el hash con `timingSafeEqual`.
- Ni la contraseña ni el hash están en el código; el archivo solo tiene un hash no reversible.
- Firmado: un cajero no puede reemplazarlo por uno con su propia contraseña. Si lo borra, las
  acciones protegidas quedan bloqueadas (RF-11), no abiertas.
- Sin dependencias nuevas (`node:crypto`).
- Descartado guardar el hash en la base o en un archivo sin firmar: cualquiera con acceso a la PC
  podría reemplazarlo. Descartado `safeStorage` de Electron: obliga a configurar la contraseña
  desde la app (fuera de alcance) y depende del usuario de Windows.
- Dependencia: igual que las licencias, requiere haber generado el par de claves (pendiente de la
  auditoría).

**D2. Bloqueo: estado en la base y tiempo medido con el reloj del proceso.**
Tabla `admin_lockout` (una fila): `failed_attempts`, `lock_level`, `lock_remaining_ms`. La
duración restante se descuenta con un reloj monotónico del proceso mientras la app está abierta,
así que adelantar la hora de Windows no acorta el bloqueo, y cerrar la app lo congela (RF-9). Costo
aceptado: el tiempo con la app cerrada no cuenta.
- Ronda n de 5 errores → bloqueo de 5 × n minutos (RF-5). Acierto → `failed_attempts = 0`
  (RF-7). Abrir caja → `failed_attempts = 0`, `lock_level = 0` sin cortar un bloqueo en curso (RF-8).
- Descartado guardar la hora de fin del bloqueo: se saltea cambiando el reloj.

**D3. Eliminación lógica con `deleted_at`.** Producto eliminado = `deleted_at` con fecha
(RF-38). Las consultas de catálogo y de deshabilitados lo excluyen; las ventas lo siguen
uniendo por id, así que el nombre se conserva (RF-33). Crear un producto con ese nombre crea uno
nuevo (RF-35). Descartado borrar la fila: rompe ventas e historial (constitución, principio 4).
La ruta existente `DELETE /products/:id` sigue siendo "deshabilitar" para no romper el contrato;
eliminar es `POST /products/:id/remove`.

**D4. Registro de cambios en tablas propias, inmutables.** `sale_payment_changes` y
`cash_movement_changes` guardan antes, después, caja y fecha. Triggers `BEFORE UPDATE/DELETE`
abortan cualquier modificación (RF-31). Descartado guardar el historial como JSON en la venta:
se puede pisar y no se puede consultar.

**D5. Caja cerrada.** Los servicios de cambio verifican dentro de la transacción que la caja de la
venta o del movimiento siga abierta (RF-29) y usan la misma cola de un-cambio-por-vez que el cierre
(spec 001), así un cambio y un cierre no se cruzan. El esperado del cierre se recalcula solo (ya
lo calcula el servidor), y si cambió mientras el cajero contaba, el cierre responde 409 como hoy.

**D6. Orden de validación:** zod → bloqueo → contraseña → acción. Una entrada inválida no gasta
intentos. La contraseña viaja en el cuerpo (`adminPassword`) por la API local con token; nunca se
loguea ni se devuelve.

## 3. Datos (migración 0005)

```
Products            + deleted_at DATETIME NULL
sale_payment_changes(id, sale_id, cash_register_id, old_method, old_cash, old_transfer,
                     new_method, new_cash, new_transfer, changed_at)
cash_movement_changes(id, movement_id, cash_register_id, old_type, old_method, old_amount,
                      old_description, new_type, new_method, new_amount, new_description, changed_at)
admin_lockout(id = 1, failed_attempts, lock_level, lock_remaining_ms)
Triggers: sin UPDATE ni DELETE en las dos tablas de cambios.
Índices: sale_payment_changes(sale_id), cash_movement_changes(movement_id).
```

## 4. API

| Método y ruta | Cuerpo | Respuestas |
|---|---|---|
| `POST /movements` | `{ type, method, amount, description, adminPassword }` | 201 · 400 · 401/403/423 |
| `PUT /movements/:id` | `{ type, method, amount, description, adminPassword }` | 200 `{ changed }` · 400 · 404 · 409 `REGISTER_CLOSED` · 401/403/423 |
| `PUT /sales/:id/payment` | `{ paymentMethod, cashAmount?, adminPassword }` | 200 `{ changed }` · 400 · 404 · 409 `REGISTER_CLOSED` · 401/403/423 |
| `POST /products/:id/remove` | `{ adminPassword }` | 200 · 404 · 409 (ya eliminado) · 401/403/423 |

Errores de contraseña: 401 `{ code: 'WRONG_PASSWORD', attemptsLeft }`, 423
`{ code: 'LOCKED', remainingSeconds }`, 403 `{ code: 'PASSWORD_NOT_CONFIGURED' }`.
`GET /sales/cash-register/:id` agrega `movement_id` y `changes` a los movimientos, y
`paymentChanges` a las ventas.

## 5. Tests
- Unitarios: verificación del archivo firmado (válido, firma falsa, archivo ausente o roto),
  bloqueo (rondas 5/10/15, acierto, abrir caja, persistencia, reloj del sistema adelantado).
- Integración de servicios sobre base migrada: cambio de método (los 3 métodos, combinado
  inválido, sin cambios, caja cerrada, registro inmutable, esperado del cierre actualizado),
  edición de movimientos (ídem), eliminar producto (listas, ventas conservan nombre, nombre
  reutilizado, venta con producto eliminado rechazada, no se reactiva).
- Controllers: sin contraseña, contraseña mala, bloqueo y no configurada → la acción no ocurre.
- Migración 0005 sobre base legada y con `db:try-migration`.
- Renderer (jsdom): campo de contraseña y mensajes, modal de cambio de método, edición de
  movimiento, botón eliminar con confirmación, historial con cambios y sin botones en caja cerrada.
- Tool: `set-password.mjs` genera un archivo que la app acepta (test con un par de claves de
  prueba generado en el test).

## 6. Riesgos
- Sin el par de claves generado, ni licencias ni contraseña funcionan (ya pendiente).
- Quien tenga la clave privada puede generar contraseñas para cualquier caja: es el mismo secreto
  que las licencias, se custodia igual.
- El bloqueo no cuenta tiempo con la app cerrada (D2): un bloqueo largo obliga a dejar la app
  abierta. Es intencional.
