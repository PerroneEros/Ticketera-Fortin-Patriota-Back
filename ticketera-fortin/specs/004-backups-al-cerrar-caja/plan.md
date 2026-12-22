# Plan, tareas y validación 004 — Copias al cerrar caja y exportación a pendrive

> Spec `spec.md` v2 (aprobada 2026-10-28).

## Plan
- **Reporte compartido** (`src/shared/registerReport.ts`): el HTML del PDF de caja sale de una sola
  función, usada por "Imprimir PDF" del dashboard y por la copia automática, así son iguales (RF-2).
  `escapeHtml` también pasa a `src/shared`.
- **Copia al cerrar** (`src/main/backup/closingBackup.ts`): después de guardar el cierre, copia la
  base con `VACUUM INTO` verificada (`snapshotDatabase`) y genera el PDF con una ventana oculta de
  Electron (`printToPDF`, sin scripts). Nombres `base-caja-<n>-<fecha>.sqlite` y
  `reporte-caja-<n>-<fecha>.pdf`, en `Documentos\TicketeraFortin\Copias`. Conserva 30 copias de
  base; los PDF y cualquier otro archivo no se borran. Nunca lanza: devuelve `{ ok, message }` y el
  cierre responde 200 con `backup` (RF-5).
- **Exportación** (`src/main/backup/exportCopy.ts`, `POST /backups/export`): contraseña de pendrive
  → selector de carpeta nativo → escribe `TicketeraFortin-copia-<fecha>.parcial` (base + `PDF\`) y
  renombra al final; si algo falla borra la carpeta parcial (RF-10).
- **Contraseña de pendrive**: mismo mecanismo que la de administrador (spec 002) con propósito
  distinto en lo firmado (`ticketera-export-password`), archivo `export-password.json`,
  `set-password.mjs --pendrive`, guard propio con bloqueo en `export_lockout` (migración 0006).
  Abrir caja reinicia los dos bloqueos.
- Descartado: generar el PDF en el renderer y mandarlo al main (depende de que la pantalla esté
  abierta); compartir el bloqueo con la contraseña de administrador (un error en una bloquearía la
  otra).

## Tareas
- [x] T1 · Reporte en `src/shared` y dashboard usando la función compartida.
- [x] T2 · `snapshotDatabase` y copia al cierre con retención de 30 — RF-1, 3, 4, 6.
- [x] T3 · PDF del cierre — RF-2.
- [x] T4 · Cierre responde con el resultado y la pantalla avisa — RF-5.
- [x] T5 · Contraseña de pendrive: propósito firmado, herramienta, migración 0006, guard — RF-11–15.
- [x] T6 · Exportación con carpeta parcial y endpoint — RF-7–10.
- [x] T7 · Modal "Exportar copia" en el Resumen — RF-7, 9, 14.
- [x] T8 · Documentación (`docs/contrasena-admin.md`, `docs/runbook-actualizacion.md`).

## Validación (2026-10-28)
`npm test`: 326 tests en verde. Migración 0006 con `db:try-migration` sobre la base de prueba:
5 → 6 en 46 ms, sin diferencias.

| RF | Test | Resultado |
|---|---|---|
| RF-1, RF-6 | `backups.test.ts` "saves a verified copy of the database and the PDF" | ✅ |
| RF-2 | `backups.test.ts` "renders the same report as the dashboard"; `Dashboard.test.tsx` PDF | ✅ |
| RF-3 | `backups.test.ts` "gives different names to two closes in the same minute" | ✅ |
| RF-4 | `backups.test.ts` "keeps the last 30 database copies and every PDF" | ✅ |
| RF-5 | `backups.test.ts` (PDF y carpeta fallidos), `cashRegisterController.test.ts`, `cashRegisterClose.test.tsx` | ✅ |
| RF-7, RF-9 | `backupController.test.ts`, `ExportBackupModal.test.tsx` | ✅ |
| RF-8 | `backups.test.ts` "saves a current copy of the database and every closing PDF" | ✅ |
| RF-10 | `backups.test.ts` "leaves nothing half written when it fails", controller 500 con motivo | ✅ |
| RF-11, RF-13 | `backupController.test.ts` (sin/mala contraseña, bloqueo); `cashRegisterService.test.ts` (abrir caja reinicia) | ✅ |
| RF-12, RF-15 | `adminPassword.test.ts` "pendrive password" (no intercambiables; `--pendrive`) | ✅ |
| RF-14 | `ExportBackupModal.test.tsx` "asks for the pendrive password, clearly labelled" | ✅ |
| RF-16, RF-17 | `backups.test.ts` "falls back to the app folder…", "does not leave the write probe behind"; `cashRegisterClose.test.tsx` (aviso) | ✅ |
| RF-18 | `backups.test.ts` "reports without throwing when neither folder can be written" | ✅ |
| RF-19 | `backups.test.ts` export con PDF de las dos carpetas | ✅ |
| RNF < 5 s | sin medir con la ventana real de PDF | 🟡 |

Pendiente manual: cerrar una caja en la app y abrir la copia y el PDF en Documentos; generar
`export-password.json` y exportar a un pendrive real; medir el tiempo del cierre con el PDF.

## Prueba en la app (2026-10-28)
- Cierre de la caja 5 y de una caja de prueba nueva: el cierre se guarda con su desglose.
- **Bug encontrado y corregido:** en esta PC Windows tiene activado el *acceso controlado a
  carpetas* (protección contra ransomware), que no deja a la app crear `Documentos\TicketeraFortin`
  y responde ENOENT. `mkdirSync({ recursive: true })` de Node reintentaba sin fin y colgaba el
  proceso principal (violaba RF-5). Ahora las carpetas se crean de a una (`src/main/fsUtils.ts`):
  el cierre tarda 252 ms y muestra el aviso con qué hacer. Test en `fsUtils.test.ts`.
- PDF con ventana oculta de Electron 39 (`printToPDF`): 389 ms, PDF válido de 33 KB.
- No se pudo ver la copia y el PDF en `Documentos` en esta PC por el bloqueo de Windows (ver
  pendientes). La exportación a pendrive no se probó: requiere `export-password.json` y el selector
  de carpeta es una ventana nativa.

## v3: carpeta de respaldo (2026-10-28)
Decisión: si `Documentos` no se puede escribir, las copias van a
`%APPDATA%\ticketera-fortin\copias-cierre` con aviso (RF-16 a RF-19). Se prueba escribiendo un
archivo, porque con el acceso controlado la carpeta puede existir y rechazar escrituras.
`npm test`: 334 en verde. Prueba en la app: cierre de una caja de prueba en 996 ms, con el aviso;
en `copias-cierre` quedaron la base (`quick_check` ok, 228 ventas) y el PDF del reporte.

## Pendientes
- Opcional: permitir la app en Seguridad de Windows para que las copias vayan a `Documentos`.
- Probar la exportación con un pendrive real.
