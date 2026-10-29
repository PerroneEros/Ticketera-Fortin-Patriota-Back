import { readdirSync, rmSync, writeFileSync } from 'fs'
import { ensureDir } from '../fsUtils'
import path from 'path'
import { freePath, snapshotDatabase, stamp } from '../database/backup'
import { buildRegisterReportHtml, ReportRegister, ReportSummary } from '../../shared/registerReport'

// Copy of the database and PDF of the report every time a register is closed (spec 004,
// RF-1 to RF-6). It never throws: a failed copy must not stop the close (RF-5).

export const DATABASE_COPIES_TO_KEEP = 30

export interface ClosingBackupDeps {
  dbPath: string
  copiesDir: () => string
  renderPdf: (html: string) => Promise<Buffer>
  getSummary: (cashRegisterId: number) => Promise<ReportSummary>
  now?: () => Date
}

export type ClosingBackupResult =
  | { ok: true; folder: string; database: string; pdf: string }
  | { ok: false; folder: string; message: string }

const DATABASE_COPY = /^base-caja-\d+-(\d{8}-\d{6})(?:-(\d+))?\.sqlite$/

const reason = (error: unknown): string => (error instanceof Error ? error.message : String(error))

// Keeps the copy just made and the most recent others by the date in their names; PDFs and any
// other file are never deleted (RF-4).
function pruneDatabaseCopies(folder: string, keep: string): void {
  const others = readdirSync(folder)
    .flatMap((name) => {
      const match = DATABASE_COPY.exec(name)
      if (!match || name === path.basename(keep)) return []
      return [{ name, key: `${match[1]}-${(match[2] ?? '1').padStart(4, '0')}` }]
    })
    .sort((a, b) => (a.key < b.key ? 1 : -1))
  for (const { name } of others.slice(DATABASE_COPIES_TO_KEEP - 1)) {
    try {
      rmSync(path.join(folder, name))
    } catch (error) {
      console.warn(`No se pudo borrar la copia vieja ${name}:`, error)
    }
  }
}

export function createClosingBackup(
  deps: ClosingBackupDeps
): (register: ReportRegister & { cash_register_id: number }) => Promise<ClosingBackupResult> {
  return async (register) => {
    const folder = deps.copiesDir()
    const baseName = `caja-${register.cash_register_id}-${stamp((deps.now ?? (() => new Date()))())}`
    const problems: string[] = []
    let database = ''
    let pdf = ''

    try {
      ensureDir(folder)
    } catch (error) {
      return {
        ok: false,
        folder,
        message:
          `No se pudo crear la carpeta de copias ${folder} (${reason(error)}). La caja se cerró ` +
          'igual. Si Windows tiene activada la "Protección contra ransomware" (acceso controlado ' +
          'a carpetas), hay que permitir la app en Seguridad de Windows.'
      }
    }

    try {
      database = freePath(folder, `base-${baseName}`)
      await snapshotDatabase(deps.dbPath, database)
      pruneDatabaseCopies(folder, database)
    } catch (error) {
      problems.push(`la copia de la base (${reason(error)})`)
    }

    try {
      const summary = await deps.getSummary(register.cash_register_id)
      const content = await deps.renderPdf(buildRegisterReportHtml(register, summary))
      pdf = freePath(folder, `reporte-${baseName}`, '.pdf')
      writeFileSync(pdf, content)
    } catch (error) {
      if (pdf) rmSync(pdf, { force: true })
      problems.push(`el PDF del cierre (${reason(error)})`)
    }

    if (problems.length > 0) {
      return {
        ok: false,
        folder,
        message: `No se pudo guardar ${problems.join(' ni ')}. La caja se cerró igual. Carpeta: ${folder}`
      }
    }
    return { ok: true, folder, database, pdf }
  }
}
