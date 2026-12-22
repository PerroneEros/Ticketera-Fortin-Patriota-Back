import { Request, Response } from 'express'
import { z } from 'zod'
import { exportGuard } from '../admin'
import { chooseExportFolder, exportCopy } from '../backup'
import { ExportError } from '../backup/exportCopy'
import { AppError, sendError } from '../errors'

const exportSchema = z.object({ exportPassword: z.string().max(200).optional() })

// Spec 004, RF-7 to RF-13: pendrive password first (its own lockout), then the folder picker.
export const exportBackup = async (req: Request, res: Response): Promise<void> => {
  const validation = exportSchema.safeParse(req.body ?? {})
  if (!validation.success) {
    res.status(400).json({ message: validation.error.issues[0].message })
    return
  }
  try {
    await exportGuard.verify(validation.data.exportPassword)
    const folder = await chooseExportFolder()
    if (!folder) {
      res.status(200).json({ cancelled: true, message: 'Exportación cancelada.' })
      return
    }
    const result = await exportCopy(folder)
    res.status(200).json({
      ...result,
      message: `Copia guardada en ${result.folder} (base de datos y ${result.pdfs} PDF de cierre).`
    })
  } catch (error) {
    if (error instanceof ExportError) {
      sendError(res, new AppError(500, error.message, 'EXPORT_FAILED'), error.message)
      return
    }
    sendError(res, error, 'Error al exportar la copia.')
  }
}
