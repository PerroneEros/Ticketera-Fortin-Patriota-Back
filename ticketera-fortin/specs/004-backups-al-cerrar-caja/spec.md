# Spec 004 — Copias de seguridad al cerrar caja y exportación a pendrive

> Estado: APROBADA v3 (2026-10-28; v3 agrega la carpeta de respaldo, RF-16 a RF-19). Origen: backlog de la ficha, ítem 8, y ficha
> sección 7 (2026-10-28).

## Contexto y objetivo
La base de la caja vive en una sola PC sin red. Si el disco falla o la PC se pierde, se pierden
todas las ventas, movimientos y cierres, y hoy no hay ninguna copia salvo la que se hace antes de
actualizar la app (spec 001). Además, el PDF del cierre solo existe si alguien lo imprime a mano.
Esta spec agrega una copia automática de la base y del reporte del cierre cada vez que se cierra
una caja, y una forma de llevarse una copia en un pendrive.

## Usuarios / actores
- Cajero: cierra la caja (la copia se hace sola).
- Encargado: exporta la copia a un pendrive.
- Equipo de desarrollo: restaura una copia si hace falta.

## Historias de usuario
- H1: Como encargado quiero que cada cierre deje una copia de la base y el PDF del cierre, para no
  perder datos si la PC falla.
- H2: Como encargado quiero llevarme una copia en un pendrive, para tenerla fuera de la PC.

## Requisitos funcionales (criterios de aceptación en EARS)

### A. Copia al cerrar caja
- RF-1: CUANDO se cierra una caja, EL SISTEMA guardará una copia completa de la base en la carpeta de
  copias (`Documentos\TicketeraFortin\Copias`).
- RF-2: CUANDO se cierra una caja, EL SISTEMA guardará en la carpeta de copias el PDF del reporte de
  esa caja, con el mismo contenido que el PDF que hoy se imprime desde el dashboard.
- RF-3: EL SISTEMA nombrará cada copia y cada PDF con la fecha y hora del cierre y el número de caja.
- RF-4: EL SISTEMA conservará las últimas 30 copias de la base y borrará las más viejas solo después
  de guardar bien la nueva. Los PDF de cierre se conservan todos.
- RF-5: SI la copia o el PDF no se pueden guardar, ENTONCES EL SISTEMA cerrará la caja igual y
  mostrará un aviso en español con el motivo y la carpeta.
- RF-6: EL SISTEMA verificará que cada copia de la base se pueda abrir antes de darla por buena.

### B. Exportar a pendrive
- RF-7: CUANDO el encargado elige "Exportar copia", EL SISTEMA le pedirá elegir una carpeta (por
  ejemplo, el pendrive).
- RF-8: CUANDO se confirma la carpeta, EL SISTEMA guardará ahí una copia actual de la base y los PDF
  de cierre de la carpeta de copias.
- RF-9: CUANDO termina la exportación, EL SISTEMA informará qué se copió y dónde.
- RF-10: SI la carpeta no tiene espacio o no se puede escribir, ENTONCES EL SISTEMA no dejará una
  copia a medias e informará el motivo.
- RF-11: EL SISTEMA exigirá la contraseña de pendrive, distinta de la de administrador, para exportar; se valida en el sistema y no solo en la pantalla.
- RF-12: EL SISTEMA no aceptará la contraseña de administrador como contraseña de pendrive, ni al revés.
- RF-13: SI se ingresan 5 contraseñas de pendrive incorrectas, ENTONCES EL SISTEMA bloqueará la exportación con las mismas reglas acumulativas que la contraseña de administrador (spec 002, RF-4 a RF-9), con un contador propio.
- RF-14: EL SISTEMA mostrará el campo como "Contraseña de pendrive".
- RF-15: EL SISTEMA permitirá al equipo de desarrollo definir la contraseña de pendrive con la misma herramienta que la de administrador, indicando que es la de pendrive.

### C. Carpeta de respaldo cuando Windows bloquea Documentos (v3, 2026-10-28)
- RF-16: SI no se puede escribir en la carpeta de copias de Documentos (por ejemplo, porque Windows
  tiene activado el acceso controlado a carpetas), ENTONCES EL SISTEMA guardará la copia de la base y
  el PDF del cierre en `%APPDATA%\ticketera-fortin\copias-cierre`, con las mismas reglas de nombres y
  de retención.
- RF-17: CUANDO la copia se guarda en la carpeta de respaldo, EL SISTEMA avisará dónde quedó y que,
  para usar Documentos, hay que permitir la app en Seguridad de Windows.
- RF-18: SI tampoco se puede escribir en la carpeta de respaldo, ENTONCES EL SISTEMA cerrará la caja
  igual y avisará el motivo (RF-5).
- RF-19: CUANDO se exporta a un pendrive, EL SISTEMA incluirá los PDF de cierre de las dos carpetas.

## Requisitos no funcionales
- Offline: todo local.
- La copia y el PDF no pueden demorar el cierre más de 5 segundos con una base de 20.000 ventas.
- El cierre de caja de la spec 001 no cambia (esperado, contado, diferencias).

## Casos límite
- Disco lleno o carpeta sin permisos al cerrar (RF-5).
- Pendrive retirado a mitad de la exportación (RF-10).
- Dos cierres seguidos en el mismo minuto (RF-3: nombres distintos).
- Más de 30 copias (RF-4).

## Fuera de alcance
- Restaurar una copia desde la app (se hace a mano, ver runbook).
- Copias en la nube o por red.
- Copias programadas por horario.
- Cambiar el contenido del PDF de cierre.

## Criterios de finalización
- Tests de RF-1 a RF-19 en verde; lint y typecheck.
- Prueba en la app: cerrar una caja y ver la copia y el PDF; exportar a un pendrive (o carpeta).
- Runbook actualizado con cómo restaurar una copia.

## Decisiones de clarificación (2026-10-28)
- Carpeta: `Documentos\TicketeraFortin\Copias`.
- Últimas 30 copias de la base; los PDF se guardan todos.
- Si falla la copia, la caja se cierra igual con aviso.
- Exportar pide una contraseña de pendrive propia, distinta de la de administrador, con su propio bloqueo acumulativo.
- [v3] Si Windows bloquea Documentos, las copias van a `%APPDATA%\ticketera-fortin\copias-cierre` con aviso (opción elegida por el usuario).

## Dudas abiertas
Ninguna.
