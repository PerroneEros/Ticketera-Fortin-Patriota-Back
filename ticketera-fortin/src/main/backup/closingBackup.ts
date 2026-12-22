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
  // Used when the main folder cannot be written (spec 004, RF-16).
  fallbackDir: () => string
  renderPdf: (html: string) => Promise<Buffer>
  getSummary: (cashRegisterId: number) => Promise<ReportSummary>
  now?: () => Date
}

export type ClosingBackupResult =
  | { ok: true; folder: string; database: string; pdf: string; notice?: string }
  | { ok: false; folder: string; message: string }

const DATABASE_COPY = /^base-caja-\d+-(\d{8}-\d{6})(?:-(\d+))?\.sqlite$/

const reason = (error: unknown): string => (error instanceof Error ? error.message : String(error))

// A folder counts as usable only if a file can be written in it: Windows' controlled folder access
// may let the folder exist and still refuse every write.
function assertWritable(folder: string): void {
  ensureDir(folder)
  const probe = path.join(folder, '.prueba-escritura')
  writeFileSync(probe, '')
  rmSync(probe, { force: true })
}

const blockedHint =
  'Para guardarlas en Documentos hay que permitir la app en Seguridad de Windows → Protección ' +
  'contra ransomware → Permitir una aplicación.'

// Main folder if writable; otherwise the fallback, with the reason (RF-16, RF-17).
function chooseFolder(deps: ClosingBackupDeps): { folder: string; notice?: string } {
  const main = deps.copiesDir()
  try {
    assertWritable(main)
    return { folder: main }
  } catch (error) {
    const fallback = deps.fallbackDir()
    assertWritable(fallback)
    return {
      folder: fallback,
      notice:
        `No se pudo escribir en ${main} (${reason(error)}). La copia y el PDF del cierre se ` +
        `guardaron en ${fallback}. ${blockedHint}`
    }
  }
}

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
    const baseName = `caja-${register.cash_register_id}-${stamp((deps.now ?? (() => new Date()))())}`
    const problems: string[] = []
    let database = ''
    let pdf = ''

    let folder: string
    let notice: string | undefined
    try {
      ;({ folder, notice } = chooseFolder(deps))
    } catch (error) {
      // Neither folder can be written (RF-18): the close already happened, only report it.
      return {
        ok: false,
        folder: deps.copiesDir(),
        message:
          `No se pudo guardar la copia del cierre ni en ${deps.copiesDir()} ni en ` +
          `${deps.fallbackDir()} (${reason(error)}). La caja se cerró igual.`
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
    return { ok: true, folder, database, pdf, ...(notice ? { notice } : {}) }
  }
}
