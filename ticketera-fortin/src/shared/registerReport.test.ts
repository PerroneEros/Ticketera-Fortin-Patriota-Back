import { describe, expect, it } from 'vitest'
import { buildRegisterReportHtml, ReportSummary } from './registerReport'

const summary: ReportSummary = {
  money: {
    cashIn: 0,
    cashOut: 0,
    transferIn: 0,
    transferOut: 0,
    cashBalance: 0,
    transferBalance: 0
  },
  products: []
}

describe('buildRegisterReportHtml', () => {
  // The closing PDF is built in the main process, where Node formats es-AR times in 12 hours
  // without a. m./p. m.; the dashboard print (Chromium) uses 24 hours. Both must match.
  it('shows opening and closing times in 24-hour format', () => {
    const html = buildRegisterReportHtml(
      { opened_at: new Date(2026, 9, 28, 18, 5, 0), closed_at: new Date(2026, 9, 28, 22, 37, 41) },
      summary
    )

    expect(html).toContain('Apertura: 28/10/2026, 18:05:00')
    expect(html).toContain('Cierre: 28/10/2026, 22:37:41')
  })
})
