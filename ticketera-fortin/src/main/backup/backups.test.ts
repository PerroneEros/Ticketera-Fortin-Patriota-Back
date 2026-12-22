import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'fs'
import { tmpdir } from 'os'
import path from 'path'
import { MIGRATIONS } from '../database/migrations'
import { runMigrations } from '../database/migrations/runner'
import { dumpDb } from '../database/testing/legacyDb'
import { openSqlite } from '../database/sqlite'
import { ReportSummary } from '../../shared/registerReport'
import { createClosingBackup, DATABASE_COPIES_TO_KEEP } from './closingBackup'
import { createExporter, ExportError } from './exportCopy'

// Spec 004: copy of the database and the closing PDF on every close, and export to a pendrive.

let dir: string
let dbPath: string
let copies: string
let fallback: string

const summary: ReportSummary = {
  money: {
    cashIn: 1500,
    cashOut: 0,
    transferIn: 0,
    transferOut: 0,
    cashBalance: 1500,
    transferBalance: 0
  },
  products: [{ name: 'Coca <light>', quantity: 1, total: 1500 }]
}
const register = {
  cash_register_id: 7,
  opened_at: new Date(2026, 9, 28, 18, 0, 0),
  closed_at: new Date(2026, 9, 28, 23, 30, 0)
}
const at = (minute: number) => () => new Date(2026, 9, 28, 23, minute, 0)

beforeEach(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'ticketera-004-'))
  dbPath = path.join(dir, 'baseTicketera.sqlite')
  copies = path.join(dir, 'Documentos', 'TicketeraFortin', 'Copias')
  fallback = path.join(dir, 'AppData', 'ticketera-fortin', 'copias-cierre')
  await runMigrations(dbPath, MIGRATIONS)
  const db = await openSqlite(dbPath)
  await db.run(
    "INSERT INTO Category (name, created_at, updated_at) VALUES ('Bebidas', '2026-10-28', '2026-10-28')"
  )
  await db.close()
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

type BackupDeps = Parameters<typeof createClosingBackup>[0]

function backupWith(overrides: Partial<BackupDeps> = {}): {
  backup: ReturnType<typeof createClosingBackup>
  renderPdf: ReturnType<typeof vi.fn<(html: string) => Promise<Buffer>>>
  getSummary: ReturnType<typeof vi.fn<() => Promise<ReportSummary>>>
} {
  const renderPdf = vi.fn(async (html: string) => Buffer.from(`PDF:${html}`))
  const getSummary = vi.fn(async () => summary)
  const backup = createClosingBackup({
    dbPath,
    copiesDir: () => copies,
    fallbackDir: () => fallback,
    renderPdf,
    getSummary,
    now: at(30),
    ...overrides
  })
  return { backup, renderPdf, getSummary }
}

describe('closing backup', () => {
  it('saves a verified copy of the database and the PDF of the register (RF-1, RF-2, RF-6)', async () => {
    const { backup, getSummary } = backupWith()

    const result = await backup(register)

    expect(result).toEqual({
      ok: true,
      folder: copies,
      database: path.join(copies, 'base-caja-7-20261028-233000.sqlite'),
      pdf: path.join(copies, 'reporte-caja-7-20261028-233000.pdf')
    })
    expect(getSummary).toHaveBeenCalledWith(7)
    const copy = await dumpDb(path.join(copies, 'base-caja-7-20261028-233000.sqlite'))
    expect(copy.rows.Category).toEqual([expect.objectContaining({ name: 'Bebidas' })])
  })

  it('renders the same report as the dashboard, with names escaped (RF-2)', async () => {
    const { backup, renderPdf } = backupWith()

    await backup(register)

    const html = renderPdf.mock.calls[0][0]
    expect(html).toContain('Reporte de Caja')
    expect(html).toContain('Coca &lt;light&gt;')
    expect(html).toContain('Productos Vendidos')
    expect(readFileSync(path.join(copies, 'reporte-caja-7-20261028-233000.pdf'), 'utf8')).toContain(
      'PDF:'
    )
  })

  it('gives different names to two closes in the same minute (RF-3)', async () => {
    const { backup } = backupWith()

    const first = await backup(register)
    const second = await backup(register)

    expect(first.ok && second.ok).toBe(true)
    expect(readdirSync(copies).sort()).toEqual([
      'base-caja-7-20261028-233000-2.sqlite',
      'base-caja-7-20261028-233000.sqlite',
      'reporte-caja-7-20261028-233000-2.pdf',
      'reporte-caja-7-20261028-233000.pdf'
    ])
  })

  it(`keeps the last ${DATABASE_COPIES_TO_KEEP} database copies and every PDF (RF-4)`, async () => {
    mkdirSync(copies, { recursive: true })
    for (let day = 1; day <= DATABASE_COPIES_TO_KEEP + 2; day++) {
      const stamp = `202609${String(day).padStart(2, '0')}-120000`
      writeFileSync(path.join(copies, `base-caja-${day}-${stamp}.sqlite`), 'copia vieja')
      writeFileSync(path.join(copies, `reporte-caja-${day}-${stamp}.pdf`), 'pdf viejo')
    }
    writeFileSync(path.join(copies, 'notas.txt'), 'del encargado')
    const { backup } = backupWith()

    await backup(register)

    const files = readdirSync(copies)
    const bases = files.filter((f) => f.startsWith('base-caja-'))
    expect(bases).toHaveLength(DATABASE_COPIES_TO_KEEP)
    expect(bases).toContain('base-caja-7-20261028-233000.sqlite')
    expect(bases).not.toContain('base-caja-1-20260901-120000.sqlite')
    expect(bases).not.toContain('base-caja-3-20260903-120000.sqlite')
    expect(files.filter((f) => f.endsWith('.pdf'))).toHaveLength(DATABASE_COPIES_TO_KEEP + 3)
    expect(files).toContain('notas.txt')
  })

  it('reports a failed PDF without throwing, keeping the database copy (RF-5)', async () => {
    const { backup } = backupWith({
      renderPdf: async () => {
        throw new Error('sin memoria')
      }
    })

    const result = await backup(register)

    expect(result).toMatchObject({ ok: false, folder: copies })
    expect(result.ok === false && result.message).toContain('el PDF del cierre (sin memoria)')
    expect(result.ok === false && result.message).toContain('La caja se cerró igual')
    expect(readdirSync(copies)).toEqual(['base-caja-7-20261028-233000.sqlite'])
  })

  it('falls back to the app folder when Documentos cannot be written, and says so (RF-16, RF-17)', async () => {
    mkdirSync(path.dirname(copies), { recursive: true })
    writeFileSync(copies, 'no soy una carpeta')
    const { backup } = backupWith()

    const result = await backup(register)

    expect(result).toMatchObject({
      ok: true,
      folder: fallback,
      database: path.join(fallback, 'base-caja-7-20261028-233000.sqlite'),
      pdf: path.join(fallback, 'reporte-caja-7-20261028-233000.pdf')
    })
    const notice = result.ok ? result.notice : ''
    expect(notice).toContain(`se guardaron en ${fallback}`)
    expect(notice).toContain('Permitir una aplicación')
    expect(readdirSync(fallback).filter((f) => !f.startsWith('.'))).toHaveLength(2)
  })

  it('does not leave the write probe behind', async () => {
    const { backup } = backupWith()

    await backup(register)

    expect(readdirSync(copies).some((f) => f.startsWith('.prueba'))).toBe(false)
  })

  it('reports without throwing when neither folder can be written (RF-18)', async () => {
    mkdirSync(path.dirname(copies), { recursive: true })
    writeFileSync(copies, 'no soy una carpeta')
    mkdirSync(path.dirname(fallback), { recursive: true })
    writeFileSync(fallback, 'tampoco')
    const { backup } = backupWith()

    const result = await backup(register)

    expect(result.ok).toBe(false)
    expect(result.ok === false && result.message).toContain('La caja se cerró igual')
  })
})

describe('export to a pendrive', () => {
  const pendrive = (): string => {
    const target = path.join(dir, 'E')
    mkdirSync(target, { recursive: true })
    return target
  }

  it('saves a current copy of the database and every closing PDF (RF-8)', async () => {
    mkdirSync(copies, { recursive: true })
    writeFileSync(path.join(copies, 'reporte-caja-1-20261001-230000.pdf'), 'pdf 1')
    writeFileSync(path.join(copies, 'reporte-caja-2-20261002-230000.pdf'), 'pdf 2')
    writeFileSync(path.join(copies, 'base-caja-2-20261002-230000.sqlite'), 'copia')
    const exporter = createExporter({ dbPath, copiesDirs: () => [copies, fallback], now: at(45) })
    mkdirSync(fallback, { recursive: true })
    writeFileSync(path.join(fallback, 'reporte-caja-3-20261003-230000.pdf'), 'pdf 3')
    const target = pendrive()

    const result = await exporter(target)

    const folder = path.join(target, 'TicketeraFortin-copia-20261028-234500')
    // PDFs from both folders (RF-19).
    expect(result).toEqual({ folder, pdfs: 3 })
    expect(readdirSync(path.join(folder, 'PDF')).sort()).toEqual([
      'reporte-caja-1-20261001-230000.pdf',
      'reporte-caja-2-20261002-230000.pdf',
      'reporte-caja-3-20261003-230000.pdf'
    ])
    const copy = await dumpDb(path.join(folder, 'baseTicketera.sqlite'))
    expect(copy.rows.Category).toHaveLength(1)
    expect(readdirSync(target)).toEqual(['TicketeraFortin-copia-20261028-234500'])
  })

  it('works before any register was closed (no PDFs yet)', async () => {
    const exporter = createExporter({ dbPath, copiesDirs: () => [copies, fallback], now: at(45) })

    expect(await exporter(pendrive())).toMatchObject({ pdfs: 0 })
  })

  it('leaves nothing half written when it fails (RF-10)', async () => {
    const exporter = createExporter({
      dbPath: path.join(dir, 'no-existe.sqlite'),
      copiesDirs: () => [copies],
      now: at(45)
    })
    const target = pendrive()

    const failure = await exporter(target).catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(ExportError)
    expect((failure as Error).message).toContain('No quedó ninguna copia a medias')
    expect(readdirSync(target)).toEqual([])
    expect(existsSync(path.join(dir, 'no-existe.sqlite'))).toBe(false)
  })
})
