# Ficha de proyecto — Ticketera Fortín Patriota

> Fuente de verdad del proyecto. Las secciones ★ son el mínimo para arrancar.
> `[PENDIENTE]` = falta completar. `[DEDUCIDO: fuente]` = sacado del código, a confirmar.
> Para actualizarla: pedile a Claude "completemos la ficha" (skill `ficha-proyecto`).

## 1. Identidad ★
- Nombre: Ticketera Fortín (productName TicketeraFortin)
- Qué es, en una línea: punto de venta de escritorio que cobra e imprime un ticket por unidad vendida, con caja diaria, movimientos de caja, historial y resumen de ventas.
- Problema que resuelve y para quién: cantina/buffet del club Fortín Patriota en eventos y partidos. Reemplaza el registro manual y agiliza la cola (se cobra una vez y se entrega un ticket por producto para retirar). Además da control administrativo: registro de ingresos y egresos (movimientos de caja), consulta de qué y cuánto se vendió en cualquier fecha, e historial de cajas anteriores con filtros.
- Objetivo de negocio y métricas de éxito:
  - Cobrar e imprimir en menos de 10 segundos por venta.
  - Cierre de caja sin diferencias de arqueo.
  - Cero ventas registradas perdidas.
  - Trazabilidad total: toda venta, movimiento, apertura, cierre y cambio queda registrado y es auditable.
- Etapa: en producción, usada en eventos reales en una sola PC de caja, con datos reales que no se pueden perder.
- Hitos y fechas límite: ninguno por ahora.
- Módulos activos: escritorio, web (renderer React), backend_datos (API local + SQLite).

## 2. Usuarios y roles ★
- Cajero: vende y cobra. Sin contraseña.
- Encargado/responsable: único que conoce la contraseña de administrador. Con ella registra y modifica ingresos y egresos, cambia el método de pago de una venta y elimina productos (spec 002).
- Contraseña de administrador: una sola, compartida por los responsables; la define y la cambia el equipo de desarrollo con `tools/admin/set-password.mjs`, no el usuario final (ver `docs/contrasena-admin.md`).
- Roles hoy implementados: no hay usuarios; las acciones sensibles piden la contraseña de administrador, validada en el main.
- Volumen: diseñar para más de 1000 ventas por evento (ya se hicieron +400 sin problemas). Cantidad de productos sin tope práctico. Una sola caja por instalación.

## 3. Alcance ★
- Funcionalidades existentes: ABM de productos y categorías (con activar/desactivar y eliminar), carrito y cobro en efectivo, transferencia o combinado, impresión de tickets térmicos, apertura y cierre de caja con arqueo por medio de pago, movimientos de caja (registrar y modificar), cambio de método de pago, historial con fechas, filtros y registro de cambios, dashboard de resumen, impresión a PDF.
- Prioridad:
  - Imprescindible: vender, cobrar, imprimir tickets, abrir y cerrar caja.
  - Importante: movimientos de caja, historial con filtros, dashboard, ABM de categorías, alta y edición de productos, PDF.
  - Deseable: eliminar productos.
- Flujo crítico: abrir caja con monto inicial → seleccionar productos al carrito → cobrar → seleccionar método de pago → confirmar → imprimir tickets → registrar movimientos → cerrar caja con arqueo → consultar historial.
- Fuera de alcance: factura electrónica AFIP/ARCA, cobro con tarjeta o integración con Mercado Pago, varias cajas en red, venta online, control de stock, anulación de ventas, reimpresión de tickets desde el historial.

## 4. Plataformas y experiencia
- Plataformas: solo escritorio Windows (instalador NSIS y portable). Mac y Linux configurados en el build pero sin uso.
- Equipo de la caja: Windows 10/11, de 64 y de 32 bits, 4 GB de RAM o más, sin red (ni wifi ni ethernet), sin pantalla táctil.
- Idiomas de la UI: español.
- Accesibilidad exigida: [PENDIENTE]
- Diseño: CSS propio por componente, branding con logo y guarda pampa.

## 5. Stack y versiones ★
- Lenguaje y runtime: TypeScript 5.9, Node de Electron 39.
- Framework(s): Electron 39 + electron-vite 5, React 19.2, React Router 7, Vite 7, Express 5.
- Base de datos y ORM: SQLite (`baseTicketera.sqlite` en userData) con Sequelize 6; validación con zod 4.
- UI / estado / navegación: CSS plano, React Context, react-router-dom, react-hot-toast.
- Impresión: node-thermal-printer (EPSON, cola compartida `\\127.0.0.1\POSPrinter`).
- Gestor de paquetes: npm. Repo: código en subcarpeta `ticketera-fortin/`.
- Hosting e infraestructura: ninguna, todo local y offline.

## 6. Arquitectura
- Estilo: monolito local. Main = API Express por capas (routes → controllers → services → models). Renderer = React que llama a la API por HTTP. [DEDUCIDO]
- Decisiones ya tomadas (y por qué): [PENDIENTE] (¿por qué Express por HTTP en vez de IPC?)
- Patrones obligatorios: capas del main y validación con zod. [DEDUCIDO]
- Patrones o tecnologías prohibidas: [PENDIENTE]

## 7. Datos
- Entidades principales: category 1–N product; sales 1–N sale_items N–1 product; cash_register 1–N sales; cash_movements. [DEDUCIDO: model/associations.ts]
- Montos: pesos enteros, sin centavos (INTEGER).
- Datos personales o sensibles: ninguno.
- Backups: antes de cada actualización de la base (últimas 5, en `%APPDATA%\ticketera-fortin\copias-actualizacion`) y en cada cierre de caja (base, últimas 30, y PDF del cierre, todos, en `Documentos\TicketeraFortin\Copias`, o en `%APPDATA%\ticketera-fortin\copias-cierre` si Windows bloquea Documentos). Exportación a pendrive con contraseña de pendrive (spec 004). Sin nube (la PC no tiene red).
- Datos existentes a migrar: sí, hay instalaciones con datos reales. Todo cambio de modelo es una migración nueva (spec 001); la base va por la versión 5.

## 8. Integraciones
- Autenticación: la API local solo escucha en 127.0.0.1 y exige un token aleatorio por arranque que el renderer recibe por el preload; las acciones sensibles exigen además la contraseña de administrador.
- Otras: impresora térmica EPSON por cola de Windows.
- Secretos: la clave privada Ed25519 del equipo (`private.pem`), que firma licencias y archivos de contraseña. Vive fuera del repo y fuera de las cajas, con copia de respaldo; la app solo tiene la clave pública (`src/main/licensePublicKey.ts`). Si se pierde, no se pueden emitir licencias ni contraseñas nuevas.

## 9. Requisitos no funcionales
- Concurrencia: una caja por instalación.
- Offline: 100 % offline, la PC no tiene red.
- Corte de luz: una venta confirmada se persiste antes de imprimir y no se pierde. Los tickets pendientes quedan en la cola de impresión y salen al volver la luz. [A VERIFICAR con la impresora real]
- Rendimiento: menos de 10 s entre confirmar el cobro e imprimir; fluido con más de 1000 ventas por evento en PCs de 4 GB de RAM.

## 10. Seguridad y cumplimiento
- Autenticación y sesiones: sin usuarios. Contraseña de administrador para acciones sensibles (ver sección 2), con bloqueo acumulativo cada 5 errores (5, 10, 15 min…; vuelve a 5 al abrir caja).
- Licencias: cada PC se habilita con una licencia = firma Ed25519 del identificador de la máquina, emitida con `tools/license/generate-license.mjs`. Si cambia la PC, pide licencia de nuevo. Funciona offline. Las licencias del esquema anterior (HMAC) no valen en esta versión.
- Protección del código: el main se compila a bytecode V8 (electron-vite). Solo dificulta leerlo; la protección real es la licencia firmada.
- Normativa: no se emite factura electrónica (fuera de alcance).
- Auditoría y trazabilidad: ventas, movimientos, aperturas y cierres (con esperado y contado por medio) quedan registrados y nunca se borran. Sin anulaciones. Los cambios de método de pago y las modificaciones de movimientos se guardan con valor anterior, nuevo y fecha en registros inmutables (solo en la caja abierta). Las correcciones viejas hechas con dos movimientos quedan como están.
- Pentest o revisión de seguridad planificada: [PENDIENTE]

## 11. Infraestructura y operación
- Entornos y CI/CD: sin CI. Builds manuales con `npm run build:win`.
- Distribución y actualización: a mano, con USB o por acceso remoto (TeamViewer o similar).
- Monitoreo y alertas: solo console.log.
- Presupuesto: [PENDIENTE]

## 12. Equipo y proceso ★
- Equipo: 3 personas (brunofernandez87, Ivo Depari, PerroneEros), nivel intermedio. Todos tocan todo.
- Zonas protegidas: ninguna.
- Flujo de Git: `main` + `Dev`, PRs en github.com/PerroneEros/Ticketera-Fortin-Patriota-Back.
- Convención de commits: en español, formato `tipo: descripción` (ej. `fix: evitar doble impresión al cobrar`).
- Linters y formatters: ESLint (config @electron-toolkit) + Prettier.
- Definición de terminado: pasan lint, tipos y tests; probado en la app real (con impresora si toca impresión); aprobado en PR por otro integrante.

## 13. Calidad
- Framework de tests: Vitest (comparte configuración con Vite), `npm test`. Tests junto al código (`*.test.ts(x)`); los del main corren sobre una base temporal creada con las migraciones reales, los del renderer con jsdom y Testing Library. Herramientas manuales: `npm run db:try-migration` y `npm run db:volume`.
- Cobertura mínima: [PENDIENTE]
- Reglas de revisión de código: un integrante distinto del autor aprueba el PR.

## 14. Convenciones de código
- Estructura de carpetas: ver AGENTS.md.
- Idioma: código del main en inglés, UI en español, commits en español.
- Manejo de errores y logging: console.log/console.error. Formato deseado: [PENDIENTE]

## 15. Cómo quiero que trabajes ★
- Nivel de explicación: breve; más detalle en decisiones importantes. Si hay una duda puntual, bajar el nivel técnico.
- Preguntar o asumir: preguntar antes de cambios en la base o en la impresión; en lo demás avanzar declarando supuestos.
- Tolerancia a dependencias nuevas: solo justificadas.
- Confirmación: nunca commit ni push sin pedido explícito.

## 16. Estado actual
- Qué ya existe y funciona: ver sección 3. Todo el trabajo de octubre está en la rama `chore/claude-sdd-setup`, sin PR (commits `7c495fb`, `02362e4`, `dd02b7f`).
- Auditoría de código (2026-10-20): ver `docs/auditoria-2026-10-20.md`.
- Spec 001 "Cierre auditable y migraciones" (`specs/001-cierre-auditable-y-migraciones/`): implementada con tests. Pendiente manual: cerrar una caja real con diferencia, comparar el PDF con la versión anterior, volver atrás con la versión anterior instalada, medir en una PC de 4 GB y build ia32.
- Spec 002 "Contraseña de administrador, eliminar productos y cambiar el método de pago" (`specs/002-acciones-con-contrasena/`): implementada con tests y probada en la app (2026-10-28) con una contraseña de prueba. Pendiente: probar con la contraseña real de la caja.
- Spec 003 "Productos sin caja abierta" y spec 004 "Backups al cerrar caja y pendrive" (2026-10-28): implementadas con tests y probadas en la app (commit `b63da4a`; la carpeta de respaldo, v3, en el commit siguiente). Pendiente manual: generar `export-password.json` con `--pendrive` y exportar a un pendrive real.
- Instalación de la versión nueva en una caja: emitir su licencia con la clave nueva (`tools/license/generate-license.mjs`) y su `admin-password.json` (`tools/admin/set-password.mjs`); ver `docs/runbook-actualizacion.md` y `docs/contrasena-admin.md`.
- Backlog (actualizado 2026-10-28):
  1. ~~Impresión doble al presionar dos veces "cobrar"~~: corregido en la auditoría (con test); falta confirmarlo con la impresora real.
  2. ~~Ofuscar el código~~: el main se compila a bytecode V8 con `npm run build` (verificado 2026-10-28). Ojo: `npm run dev` deja en `out/` una versión sin ofuscar; generar el instalador siempre con `npm run build:win`.
  3. ~~Licencias por PC~~: hecho (Ed25519). Clave nueva del equipo desde 2026-10-28.
  4. ~~Contraseña de administrador~~: spec 002.
  5. ~~Eliminar un producto~~: spec 002.
  6. ~~Cambiar el método de pago desde el historial~~: spec 002.
  7. ~~Crear, editar y eliminar productos sin tener que abrir caja~~: spec 003.
  8. ~~Backups automáticos al cerrar caja (base + PDF) y exportación a pendrive~~: spec 004.
- Bugs y deuda técnica conocidos:
  - ~~Errores de tipos y de lint~~: resueltos (2026-10-28): 0 errores de tipos y de lint. Quedan avisos de formato (Prettier) en archivos viejos: `npm run format`.
  - Si se abre una segunda instancia de la app, se cierra con un error nativo al intentar abrir la base mientras se apaga (no afecta a la primera).
  - Configuración de build duplicada: `build` en package.json (appId com.fortinPatriotas.ticketera) y electron-builder.yml (appId com.electron.app).
  - Puerto 34567 fijo y nombre de impresora hardcodeado.
  - Al crear un producto por fuera de la pantalla, la lista no se actualiza hasta recargar (los contextos cargan una sola vez).
- Riesgos identificados:
  - Las copias quedan en la misma PC: si el disco falla se pierden con la base. Exportar a pendrive regularmente.
  - Si Windows tiene activado el acceso controlado a carpetas (protección contra ransomware), la app no puede escribir en `Documentos`: las copias van a `%APPDATA%\ticketera-fortin\copias-cierre` con aviso (spec 004 v3). Para usar Documentos, permitir la app en Seguridad de Windows.
  - La clave privada (`private.pem`) es un punto único: si se pierde no se pueden emitir licencias ni contraseñas; si se filtra, cualquiera puede emitirlas.
  - PCs de 32 bits: requieren un build ia32 aparte; verificar que Electron 39, `sqlite3` y el bytecode funcionen ahí. [NO VERIFICADO]
  - Cola de impresión ante corte de luz: no está garantizado que Windows conserve los trabajos tras un apagado brusco, y no hay reimpresión. Probar con la impresora real.
  - Contraseña única compartida: no identifica quién hizo cada acción, y cambiarla depende del equipo de desarrollo.
  - El bloqueo de la contraseña solo corre con la app abierta (diseño, spec 002).

## 17. Glosario de dominio
- Caja (cash register): sesión de venta con apertura (monto inicial), ventas, movimientos y cierre con arqueo.
- Ticket: comprobante impreso por cada unidad vendida (2 Coca-Colas = 2 tickets).
- Movimiento de caja: ingreso o egreso en efectivo o transferencia, que no es una venta (retiros de efectivo, devoluciones, compras). Requiere la contraseña de administrador. Un método de pago mal cobrado ya no se corrige con movimientos sino con "Cambiar método" (spec 002).
- Pago combinado: parte en efectivo y parte por transferencia.

## 18. Registro de decisiones y supuestos
- [2026-10-20] Ficha creada a partir del análisis del código.
- [2026-10-20] Ficha completada en entrevista con PerroneEros. Decisiones: sin anulaciones ni reimpresión, montos enteros, Vitest para tests, backups locales al cerrar caja, licencias por PC, contraseña de administrador única gestionada por el equipo.
- [2026-10-20] Spec 001 (cierre auditable y migraciones). Decisiones:
  - Migraciones con un runner propio sobre `sqlite3` y tabla `schema_migrations`, todo en una transacción (descartados Umzug, `sync({ alter })` y sequelize-cli). Copia previa con `VACUUM INTO`, se guardan las últimas 5 en `%APPDATA%\ticketera-fortin\copias-actualizacion\` junto al reporte.
  - Montos de movimientos con centavos: se redondean al peso (0,50 hacia arriba) y quedan en el reporte. Registros inconsistentes: se conservan y se reportan.
  - Cierre: el servidor calcula el esperado (apertura + ventas + ingresos − egresos, por medio); se guardan contado y esperado; las diferencias se calculan al mostrarlas. Si no coincide, el cajero reconfirma y se le avisa, pero puede cerrar. El esperado puede ser negativo.
  - Cajas cerradas antes de la spec: se muestran "sin desglose", no se recalculan.
  - Dashboard: totales calculados en el servidor; el detalle de cada caja se toma por `cash_register_id` (antes por horario) y se carga al expandir. Las aperturas siguen sumando a ingresos.
  - Sin aviso de versiones nuevas (la app es offline). Volver atrás = restaurar la copia previa + instalar la versión anterior.
  - Las pruebas de migración se hacen con la base de prueba del equipo (supuesto: es representativa de las cajas instaladas).
- [2026-10-28] Spec 002 (contraseña de administrador, eliminar productos, cambiar método de pago). Decisiones:
  - Contraseña: archivo `admin-password.json` en la carpeta de datos con un hash scrypt firmado con la clave privada de licencias (Ed25519); la app solo tiene la pública. Se genera con `tools/admin/set-password.mjs`. Descartados: hash en la base o archivo sin firmar (reemplazable) y `safeStorage` (obliga a configurarla desde la app).
  - Protegen con contraseña: registrar y modificar movimientos, cambiar método de pago y eliminar productos. Se valida en el main antes de cada acción.
  - Bloqueo acumulativo: cada 5 errores, 5 minutos más que el anterior; acertar reinicia los intentos pero no la duración; abrir caja nueva vuelve a 5 minutos. El tiempo se mide con reloj monotónico mientras la app está abierta (cambiar la hora no lo acorta; con la app cerrada no corre).
  - Nada de una caja cerrada se puede modificar. Cambios de método y de movimientos quedan en tablas propias inmutables (triggers) y se ven en el historial.
  - Eliminar producto = baja lógica (`deleted_at`): desaparece de todas las listas, sus ventas conservan el nombre, no se puede reactivar y su nombre se puede reutilizar. `DELETE /products/:id` sigue siendo "deshabilitar".
- [2026-10-28] Documentación al día: constitución, principio 6, ahora pide probar cada migración con `npm run db:try-migration` sobre una base con datos (real o la de prueba del equipo). Clave de licencias nueva del equipo (`C:\claves-ticketera`, fuera del repo). Backlog 1 a 6 cerrados en código; 7 y 8 pasan a las specs 003 y 004.
- [2026-10-28] Specs 003 y 004. Decisiones: la venta sigue exigiendo caja abierta, pero productos y categorías se administran desde "Ver productos" siempre. Copias al cerrar caja en `Documentos\TicketeraFortin\Copias` (30 bases, todos los PDF; si falla, la caja se cierra igual con aviso). El PDF automático usa el mismo HTML que "Imprimir PDF" (`src/shared/registerReport.ts`). Exportar a pendrive pide una contraseña de pendrive propia (`export-password.json`, `set-password.mjs --pendrive`), no intercambiable con la de administrador y con su propio bloqueo (migración 0006).
- [2026-10-28] Spec 004 v3: si Windows bloquea `Documentos` (acceso controlado a carpetas), las copias del cierre van a `%APPDATA%\ticketera-fortin\copias-cierre` con aviso; la exportación a pendrive toma los PDF de las dos carpetas. Descartado: solo avisar sin guardar copia.
- [2026-10-28] Deuda técnica: 0 errores de tipos y de lint; contextos tipados (`src/renderer/src/types/domain.ts`). Corregido de paso: las barras de efectivo/transferencia del dashboard no tomaban su ancho.
