import { copyFileSync, existsSync, readdirSync, renameSync, rmSync } from 'fs'
import { ensureDir } from '../fsUtils'
import path from 'path'
import { snapshotDatabase, stamp } from '../database/backup'

// Exports a current copy of the database and every closing PDF to a folder chosen by the
// manager, usually a pendrive (spec 004, RF-7 to RF-10). Everything is written to a ".parcial"
// folder first and renamed at the end, so a failure never leaves a copy that looks complete.

export interface ExportDeps {
  dbPath: string
  // Every folder that may hold closing PDFs (main and fallback, spec 004 RF-19).
  copiesDirs: () => string[]
  now?: () => Date
}

export interface ExportResult {
  folder: string
  pdfs: number
}

export class ExportError extends Error {
  constructor(targetDir: string, cause: unknown) {
    const reason = cause instanceof Error ? cause.message : String(cause)
    super(
      `No se pudo exportar la copia a ${targetDir}: ${reason}. No quedó ninguna copia a medias.`,
      { cause }
    )
    this.name = 'ExportError'
  }
}

export function createExporter(deps: ExportDeps): (targetDir: string) => Promise<ExportResult> {
  return async (targetDir) => {
    const baseName = `TicketeraFortin-copia-${stamp((deps.now ?? (() => new Date()))())}`
    let folder = path.join(targetDir, baseName)
    for (let n = 2; existsSync(folder); n++) folder = path.join(targetDir, `${baseName}-${n}`)
    const partial = `${folder}.parcial`

    try {
      ensureDir(path.join(partial, 'PDF'))
      await snapshotDatabase(deps.dbPath, path.join(partial, 'baseTicketera.sqlite'))

      const pdfs = deps
        .copiesDirs()
        .filter((dir) => existsSync(dir))
        .flatMap((dir) =>
          readdirSync(dir)
            .filter((name) => name.toLowerCase().endsWith('.pdf'))
            .map((name) => ({ dir, name }))
        )
      for (const { dir, name } of pdfs) {
        copyFileSync(path.join(dir, name), path.join(partial, 'PDF', name))
      }

      renameSync(partial, folder)
      return { folder, pdfs: pdfs.length }
    } catch (error) {
      rmSync(partial, { recursive: true, force: true })
      throw new ExportError(targetDir, error)
    }
  }
}
