# Spec 002 — Contraseña de administrador, eliminar productos y cambiar el método de pago

> Estado: APROBADA v2 (2026-10-28). Origen: backlog de la ficha, ítems 4, 5 y 6
> (pedido de PerroneEros, 2026-10-28).

## Contexto y objetivo
Hoy cualquiera que use la caja puede registrar ingresos y egresos de dinero, y no hay forma de
corregir el método de pago de una venta mal cobrada salvo con dos movimientos (un egreso del
método equivocado y un ingreso del correcto), que ensucian el historial y el arqueo. Tampoco se
puede sacar del sistema un producto que ya no se vende: solo se lo deshabilita, y sigue apareciendo
en la lista de deshabilitados para siempre. Esta spec agrega una contraseña de administrador, que
conoce solo el encargado, y la exige para registrar y modificar ingresos y egresos, cambiar el
método de pago de una venta ya hecha y eliminar un producto. La constitución pide que toda acción
que toque dinero quede registrada y nunca se borre (principio 4) y que la contraseña se valide en el
sistema y no solo en la pantalla (principio 7).

## Usuarios / actores
- Cajero: vende y cobra. No conoce la contraseña.
- Encargado: conoce la contraseña; registra y corrige movimientos, corrige métodos de pago y elimina
  productos.
- Equipo de desarrollo: define y cambia la contraseña de cada instalación.

## Historias de usuario
- H1: Como encargado quiero que registrar o modificar un ingreso o un egreso pida la contraseña, para que un
  cajero no pueda sacar o poner plata en el sistema sin autorización.
- H2: Como encargado quiero corregir el método de pago de una venta mal cobrada, para que el arqueo
  dé bien sin cargar movimientos de corrección.
- H3: Como encargado quiero eliminar un producto que ya no se vende, para que no aparezca en
  ninguna lista, sin perder las ventas que tuvo.
- H4: Como equipo de desarrollo quiero definir y cambiar la contraseña de una caja sin red, para
  entregarla al encargado.

## Requisitos funcionales (criterios de aceptación en EARS)

### A. Contraseña de administrador
- RF-1: EL SISTEMA exigirá la contraseña de administrador para registrar un ingreso o un egreso,
  modificar un movimiento, cambiar el método de pago de una venta y eliminar un producto.
- RF-2: EL SISTEMA validará la contraseña del lado del sistema en cada una de esas acciones, de
  modo que una llamada que no la incluya o la incluya mal sea rechazada aunque no pase por la
  pantalla.
- RF-3: SI la contraseña es incorrecta, ENTONCES EL SISTEMA no realizará la acción y mostrará
  "Contraseña incorrecta" junto con los intentos que quedan antes del bloqueo.
- RF-4: SI se acumulan 5 contraseñas incorrectas, ENTONCES EL SISTEMA rechazará toda acción con
  contraseña durante un bloqueo e informará cuánto falta para que termine.
- RF-5: EL SISTEMA hará que cada bloqueo dure 5 minutos más que el anterior (5, 10, 15 minutos, y
  así sucesivamente).
- RF-6: CUANDO termina un bloqueo, EL SISTEMA volverá a permitir 5 intentos antes del siguiente.
- RF-7: CUANDO se ingresa la contraseña correcta, EL SISTEMA volverá a contar los intentos fallidos
  desde cero, sin reducir la duración del próximo bloqueo.
- RF-8: CUANDO se abre una caja nueva, EL SISTEMA volverá la duración del próximo bloqueo a 5
  minutos y los intentos fallidos a cero.
- RF-9: EL SISTEMA mantendrá el conteo de intentos y el bloqueo aunque se cierre y se vuelva a
  abrir la aplicación.
- RF-10: EL SISTEMA no guardará la contraseña en texto legible, ni en el código, ni en la base, ni
  en archivos, y no la mostrará en pantallas, mensajes ni registros.
- RF-11: MIENTRAS la instalación no tenga contraseña definida, EL SISTEMA rechazará las acciones
  protegidas e informará "Falta configurar la contraseña de administrador".
- RF-12: EL SISTEMA permitirá al equipo de desarrollo definir o cambiar la contraseña de una
  instalación desde la propia PC de la caja, sin red y sin pasar por la app.
- RF-13: EL SISTEMA pedirá la contraseña en cada acción protegida, sin recordarla entre una acción
  y la siguiente.

### B. Ingresos y egresos
- RF-14: CUANDO el encargado registra un ingreso o un egreso con la contraseña correcta, EL SISTEMA
  lo guardará como hasta ahora.
- RF-15: CUANDO el encargado modifica un movimiento de la caja abierta con la contraseña correcta,
  EL SISTEMA permitirá cambiar su tipo, monto, método y descripción.
- RF-16: CUANDO se confirma la modificación de un movimiento, EL SISTEMA registrará los valores
  anteriores, los nuevos y la fecha y hora del cambio.
- RF-17: SI el monto modificado no es un entero positivo o la descripción no tiene entre 3 y 200
  caracteres, ENTONCES EL SISTEMA rechazará la modificación e informará el motivo.
- RF-18: CUANDO el encargado consulta un movimiento modificado, EL SISTEMA mostrará en el historial
  los valores actuales y el detalle de cada cambio (antes, después, fecha).
- RF-19: CUANDO se modifica un movimiento, EL SISTEMA reflejará el cambio en el esperado del
  cierre, en el resumen del dashboard y en el PDF de esa caja.

### C. Cambio de método de pago
- RF-20: CUANDO el encargado elige una venta de la caja abierta en el historial, EL SISTEMA le
  permitirá cambiar su método de pago a efectivo, transferencia o combinado.
- RF-21: CUANDO el nuevo método es combinado, EL SISTEMA pedirá el monto en efectivo y calculará
  la transferencia como el total de la venta menos ese monto.
- RF-22: SI el monto en efectivo de un pago combinado es negativo, tiene decimales, es 0 o es
  igual o mayor que el total, ENTONCES EL SISTEMA rechazará el cambio e informará el motivo.
- RF-23: EL SISTEMA mantendrá el total, los productos y la fecha de la venta al cambiar el método
  de pago.
- RF-24: CUANDO se confirma un cambio de método de pago, EL SISTEMA registrará el método y los
  montos anteriores, los nuevos y la fecha y hora del cambio.
- RF-25: CUANDO el encargado consulta una venta cuyo método se cambió, EL SISTEMA mostrará en el
  historial el método actual y el detalle de cada cambio (antes, después, fecha).
- RF-26: CUANDO se cambia el método de pago de una venta, EL SISTEMA reflejará el cambio en el
  esperado del cierre, en el resumen del dashboard y en el PDF de esa caja.
- RF-27: SI el método elegido es igual al actual (y, en combinado, con los mismos montos),
  ENTONCES EL SISTEMA no registrará ningún cambio.
- RF-28: EL SISTEMA no reimprimirá tickets al cambiar el método de pago.

### D. Cajas cerradas y registro de cambios
- RF-29: SI la venta o el movimiento pertenece a una caja cerrada, ENTONCES EL SISTEMA rechazará
  cualquier cambio e informará "No se puede modificar una caja cerrada".
- RF-30: MIENTRAS una caja esté cerrada, EL SISTEMA no mostrará las opciones de modificar en sus
  ventas ni en sus movimientos.
- RF-31: EL SISTEMA no borrará ni modificará los registros de cambios de método de pago, de
  movimientos ni de productos eliminados.

### E. Eliminar productos
- RF-32: CUANDO el encargado elimina un producto con la contraseña correcta, EL SISTEMA dejará de
  mostrarlo en el catálogo de venta, en la lista de productos y en la lista de deshabilitados.
- RF-33: EL SISTEMA conservará las ventas de un producto eliminado y seguirá mostrando su nombre en
  el historial, el dashboard y los PDF.
- RF-34: EL SISTEMA no permitirá volver a habilitar un producto eliminado desde la pantalla.
- RF-35: SI se crea un producto con el mismo nombre que uno eliminado, ENTONCES EL SISTEMA creará
  un producto nuevo y no recuperará el eliminado.
- RF-36: EL SISTEMA permitirá eliminar tanto productos habilitados como deshabilitados.
- RF-37: SI el producto está en el carrito de una venta en curso cuando se elimina, ENTONCES EL
  SISTEMA rechazará esa venta al cobrar e informará que el producto ya no existe.
- RF-38: CUANDO se elimina un producto, EL SISTEMA registrará qué producto y cuándo.
- RF-39: EL SISTEMA pedirá confirmación antes de eliminar, indicando que no se puede deshacer.

## Requisitos no funcionales
- Offline: la contraseña se valida y se configura sin red.
- Montos en pesos enteros.
- Los cambios de modelo traen migración con el mecanismo de la spec 001 (copia previa y vuelta
  atrás).
- Mensajes al usuario en español.

## Casos límite
- Contraseña sin configurar en una instalación vieja (RF-11).
- Varias rondas de 5 errores: 5, 10, 15 minutos (RF-5); se reinicia al abrir una caja nueva (RF-8).
- Cerrar y abrir la app durante un bloqueo: el bloqueo sigue (RF-9).
- Cambiar la hora de la PC durante un bloqueo. [Supuesto: el plan define cómo evitar que adelantar
  el reloj levante el bloqueo]
- Venta o movimiento con varios cambios previos (RF-18, RF-25).
- Cualquier cambio sobre una caja cerrada (RF-29).
- Combinado con efectivo 0 o igual al total (RF-22).
- Producto eliminado que estaba en el carrito (RF-37).
- Producto eliminado con el mismo nombre que uno nuevo (RF-35).
- Ventas de cajas viejas corregidas con movimientos (egreso + ingreso): siguen como están.

## Fuera de alcance
- Usuarios o contraseñas por persona (la contraseña es una sola, compartida).
- Que el encargado cambie la contraseña desde la app.
- Modificar ventas, movimientos o el arqueo de una caja cerrada.
- Anular ventas o movimientos, reimprimir tickets o cambiar productos o cantidades de una venta.
- Borrar físicamente productos, ventas, movimientos o registros de cambios.
- Pedir contraseña para abrir o cerrar la caja, ni para crear, editar o deshabilitar productos.
- Convertir las correcciones viejas hechas con dos movimientos en cambios de método.
- Backups al cerrar caja (backlog ítem 8).

## Criterios de finalización
- Cada RF tiene al menos un test automatizado (Vitest) en verde, incluidos los que llaman a la API
  sin pasar por la pantalla (RF-2).
- La migración se prueba con `npm run db:try-migration` sobre la base de prueba: sin diferencias.
- Demo manual: registrar un egreso con contraseña, fallar la contraseña 5 veces y ver el bloqueo,
  modificar un movimiento, cambiar una venta a combinado y ver el esperado del cierre actualizado,
  eliminar un producto con ventas y verlo en el historial.
- `npm run lint`, `npm run typecheck` y `npm test` pasan.

## Decisiones de clarificación (2026-10-28)
- Los movimientos se pueden modificar con contraseña, con registro de antes y después.
- Nada de una caja cerrada se puede modificar.
- La contraseña la carga el equipo en cada PC, sin que quede legible en ningún lado (el plan define
  dónde y cómo). Bloqueo acumulativo de 5 minutos más por cada ronda de 5 errores, que vuelve a
  5 minutos al abrir una caja nueva.
- Supuesto: acertar la contraseña reinicia los intentos fallidos pero no la duración del próximo
  bloqueo (RF-7).

## Dudas abiertas
Ninguna.
