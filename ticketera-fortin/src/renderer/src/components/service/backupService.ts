import { apiClient } from './apiClient'

export interface ExportResult {
  cancelled?: boolean
  folder?: string
  pdfs?: number
  message: string
}

// Exports a copy (database + closing PDFs) to a folder the manager picks; needs the pendrive
// password (spec 004).
export const exportBackup = async (exportPassword: string): Promise<ExportResult> => {
  const response = await apiClient.post('/backups/export', { exportPassword })
  return response.data
}
