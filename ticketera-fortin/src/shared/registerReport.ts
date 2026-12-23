import { escapeHtml } from './escapeHtml'

// Cash register report: the same HTML is printed from the dashboard ("Imprimir PDF") and saved as
// PDF when the register is closed (spec 004, RF-2), so both always match.

export interface ReportRegister {
  opened_at: string | Date
  closed_at: string | Date | null
}

export interface ReportSummary {
  money: {
    cashIn: number
    cashOut: number
    transferIn: number
    transferOut: number
    cashBalance: number
    transferBalance: number
  }
  products: { name: string; quantity: number; total: number }[]
}

export function buildRegisterReportHtml(cashBox: ReportRegister, summary: ReportSummary): string {
  const totalEfectivo = summary.money.cashBalance
  const totalTransferencia = summary.money.transferBalance
  const ingresoEfectivo = summary.money.cashIn
  const egresoEfectivo = summary.money.cashOut
  const ingresoTransferencia = summary.money.transferIn
  const egresoTransferencia = summary.money.transferOut
  const totalIngreso = summary.money.cashIn + summary.money.transferIn
  const totalEgreso = summary.money.cashOut + summary.money.transferOut

  // 2. Armar las filas HTML de los productos (ya agrupados y ordenados por cantidad)
  const filasProductos = summary.products
    .map(
      (product) => `
        <tr>
          <td>${escapeHtml(product.name)}</td>
          <td style="text-align: center;">${product.quantity}</td>
          <td style="text-align: right;">$${product.total.toLocaleString('es-AR', { minimumFractionDigits: 2 })}</td>
        </tr>
      `
    )
    .join('')

  // 4. Construir el documento HTML completo
  const htmlContent = `
   <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>Reporte de Caja</title>
        <style>
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; box-sizing: border-box; }
          @page { size: A4; margin: 15mm; } 
          body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #334155; margin: 0; }
          h1, h2 { text-align: center; color: #0f172a; margin-bottom: 10px; }
          
          .summary-container { 
            display: grid; 
            grid-template-columns: repeat(3, 1fr); 
            gap: 15px; 
            margin-bottom: 25px; 
            margin-top: 20px;
          }
          .summary-box { 
            background: #f8fafc; 
            padding: 15px; 
            border-radius: 8px; 
            border: 1px solid #e2e8f0; 
          }
          .summary-box.highlight {
            background: #f0f9ff;
            border-color: #bae6fd;
          }
          .summary-box h3 { 
            margin: 0 0 10px 0; 
            font-size: 13px; 
            text-transform: uppercase; 
            color: #64748b; 
            border-bottom: 1px solid #e2e8f0; 
            padding-bottom: 5px; 
          }
          .summary-box.highlight h3 { color: #0284c7; border-color: #bae6fd; }
          
          .summary-item { 
            display: flex; 
            justify-content: space-between; 
            font-size: 13px; 
            margin-bottom: 6px; 
          }
          .summary-total { 
            display: flex; 
            justify-content: space-between; 
            font-size: 15px; 
            font-weight: bold; 
            margin-top: 10px; 
            padding-top: 10px; 
            border-top: 2px dashed #cbd5e1; 
          }
          
          table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 30px; }
          th, td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; }
          th { background-color: #3b82f6; color: white; font-weight: bold; text-transform: uppercase; font-size: 12px; }
          tr:nth-child(even) { background-color: #f1f5f9; }
        </style>
      </head>
      <body>
        <h1>Reporte de Caja</h1>
        <p style="text-align: center; color: #64748b; margin-top: 0;">
          Apertura: ${new Date(cashBox.opened_at).toLocaleString('es-AR', { hour12: false })} 
          ${cashBox.closed_at ? `<br/>Cierre: ${new Date(cashBox.closed_at).toLocaleString('es-AR', { hour12: false })}` : ' - CAJA ABIERTA'}
        </p>

        <!-- TARJETAS DE RESUMEN -->
        <div class="summary-container">
          
          <!-- Columna Ingresos -->
          <div class="summary-box">
            <h3>Ingresos</h3>
            <div class="summary-item">
              <span>Efectivo:</span> 
              <span>$${ingresoEfectivo.toLocaleString('es-AR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="summary-item">
              <span>Transferencia:</span> 
              <span>$${ingresoTransferencia.toLocaleString('es-AR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="summary-total" style="color: #16a34a;">
              <span>Total:</span> 
              <span>$${totalIngreso.toLocaleString('es-AR', { minimumFractionDigits: 2 })}</span>
            </div>
          </div>

          <!-- Columna Egresos -->
          <div class="summary-box">
            <h3>Egresos</h3>
            <div class="summary-item">
              <span>Efectivo:</span> 
              <span>$${Math.abs(egresoEfectivo).toLocaleString('es-AR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="summary-item">
              <span>Transferencia:</span> 
              <span>$${Math.abs(egresoTransferencia).toLocaleString('es-AR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="summary-total" style="color: #ef4444;">
              <span>Total:</span> 
              <span>$${totalEgreso.toLocaleString('es-AR', { minimumFractionDigits: 2 })}</span>
            </div>
          </div>

          <!-- Columna Balance Neto -->
          <div class="summary-box highlight">
            <h3>Balance en Caja</h3>
            <div class="summary-item">
              <span>Efectivo:</span> 
              <span>$${totalEfectivo.toLocaleString('es-AR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="summary-item">
              <span>Transferencia:</span> 
              <span>$${totalTransferencia.toLocaleString('es-AR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="summary-total" style="color: #0ea5e9; border-color: #93c5fd;">
              <span>Caja Final:</span> 
              <span>$${(totalEfectivo + totalTransferencia).toLocaleString('es-AR', { minimumFractionDigits: 2 })}</span>
            </div>
          </div>

        </div>
        <h2>Productos Vendidos</h2>
        <table>
          <thead>
            <tr>
              <th>Producto</th>
              <th style="text-align: center;">Cantidad</th>
              <th style="text-align: right;">Total Recaudado</th>
            </tr>
          </thead>
          <tbody>
            ${filasProductos || '<tr><td colspan="3" style="text-align:center;">No hay productos vendidos</td></tr>'}
          </tbody>
        </table>
      </body>
    </html>
    `
  return htmlContent
}
