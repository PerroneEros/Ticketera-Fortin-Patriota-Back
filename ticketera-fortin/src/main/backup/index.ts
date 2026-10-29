import { app, BrowserWindow, dialog } from 'electron'
import path from 'path'
import { dbPath } from '../database/db'
import { salesSummaryService } from '../services/salesSummaryService'
import { createClosingBackup } from './closingBackup'
import { createExporter } from './exportCopy'

// Where closing copies and PDFs go (spec 004): visible to the manager in Documentos.
export const copiesDir = (): string =>
  path.join(app.getPath('documents'), 'TicketeraFortin', 'Copias')

// Renders HTML to PDF offline with a hidden window; no scripts run in it.
async function renderPdf(html: string): Promise<Buffer> {
  const window = new BrowserWindow({
    show: false,
    webPreferences: { sandbox: true, javascript: false }
  })
  try {
    await window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
    return await window.webContents.printToPDF({ pageSize: 'A4', printBackground: true })
  } finally {
    window.destroy()
  }
}

export const closingBackup = createClosingBackup({
  dbPath,
  copiesDir,
  renderPdf,
  getSummary: (cashRegisterId) => salesSummaryService.getSummary({ cashRegisterId })
})

export const exportCopy = createExporter({ dbPath, copiesDir })

// Folder picker for the export; null when the manager cancels.
export async function chooseExportFolder(): Promise<string | null> {
  const result = await dialog.showOpenDialog({
    title: 'Elegí el pendrive o la carpeta donde guardar la copia',
    properties: ['openDirectory', 'createDirectory']
  })
  return result.canceled || result.filePaths.length === 0 ? null : result.filePaths[0]
}
