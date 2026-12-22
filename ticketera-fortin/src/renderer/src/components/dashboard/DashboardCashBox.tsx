import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Sale, useDashboardContext } from '../context/dashboardContext'
import { salesServiceFront, SalesSummary } from '../service/salesService'
import { buildRegisterReportHtml } from '../../../../shared/registerReport'
import { CashBox } from '../../types/domain'
import { DashboardHistory } from './DashboardHistory'
import { DashboardCards } from './DashboardCards'
import { DashboardPayments } from './DashboardPayments'
import { DashboardProducts } from './DashboardProducts'

interface Props {
  cashBox: CashBox
}

interface Detail {
  summary: SalesSummary
  sales: Sale[]
}

type DetailState =
  | { status: 'idle' }
  | { status: 'error' }
  | { status: 'ready'; detail: Detail; key: number }

// Detail of one register (totals + history list). Loaded only while the register is expanded
// (RF-20, RF-21), kept when it is collapsed, and reloaded after the dashboard refreshes. While
// reloading, the previous detail (or error) stays on screen until the new one arrives.
function useRegisterDetail(
  cashRegisterId: number,
  isExpanded: boolean,
  refreshKey: number
): { state: DetailState; retry: () => void } {
  const [state, setState] = useState<DetailState>({ status: 'idle' })
  const [attempt, setAttempt] = useState(0)
  const upToDate = state.status === 'ready' && state.key === refreshKey

  useEffect(() => {
    if (!isExpanded || upToDate) return
    let cancelled = false
    Promise.all([
      salesServiceFront.getSummary({ cash_register_id: cashRegisterId }),
      salesServiceFront.getSalesByRegister(cashRegisterId)
    ])
      .then(([summary, sales]) => {
        if (!cancelled) setState({ status: 'ready', detail: { summary, sales }, key: refreshKey })
      })
      .catch((error) => {
        console.error('Error al cargar el detalle de la caja:', error)
        if (!cancelled) setState({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
    // upToDate is derived from state: listing it would refetch on every state change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cashRegisterId, isExpanded, refreshKey, attempt])

  return { state, retry: () => setAttempt((n) => n + 1) }
}

export const DashboardCashBox = ({ cashBox }: Props): React.JSX.Element => {
  const { refreshKey } = useDashboardContext()
  const [isExpanded, setIsExpanded] = useState(cashBox.status === 'open')
  const { state, retry } = useRegisterDetail(cashBox.cash_register_id, isExpanded, refreshKey)

  // The PDF only needs the register's totals, so a collapsed register asks just for those.
  const imprimirPDFLista = async (): Promise<void> => {
    let summary: SalesSummary
    try {
      summary =
        state.status === 'ready' && state.key === refreshKey
          ? state.detail.summary
          : await salesServiceFront.getSummary({ cash_register_id: cashBox.cash_register_id })
    } catch (error) {
      console.error('Error al preparar el PDF de la caja:', error)
      toast.error('No se pudieron cargar los datos de la caja para el PDF.')
      return
    }
    const htmlContent = buildRegisterReportHtml(cashBox, summary)

    // 5. Abrir ventana oculta y disparar la impresión (Genera el PDF en el navegador)
    const iframe = document.createElement('iframe')
    iframe.style.display = 'none'
    document.body.appendChild(iframe)

    // Escribir el contenido HTML en el iframe
    if (iframe.contentDocument) {
      iframe.contentDocument.open()
      iframe.contentDocument.write(htmlContent)
      iframe.contentDocument.close()

      // Esperar un instante a que el DOM del iframe renderice y mandar a imprimir
      setTimeout(() => {
        if (iframe.contentWindow) {
          iframe.contentWindow.focus()
          iframe.contentWindow.print()
        }

        // Limpiar: Borrar el iframe después de un ratito para no consumir memoria
        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe)
          }
        }, 1000)
      }, 250)
    }
  }
  return (
    <div
      style={{
        background: 'white',
        borderRadius: '12px',
        marginBottom: '20px',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
        transition: 'all 0.3s ease'
      }}
    >
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: '#555843',
          color: 'white',
          padding: '16px 24px',
          borderRadius: isExpanded ? '12px 12px 0 0' : '12px',
          cursor: 'pointer',
          userSelect: 'none'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <h2
            style={{
              margin: 0,
              fontSize: '15px',
              fontWeight: 'bold',
              textTransform: 'uppercase',
              letterSpacing: '0.5px'
            }}
          >
            CAJA DEL:{' '}
            <strong style={{ color: '#38bdf8', fontWeight: 'bold', fontSize: '15px' }}>
              {new Date(cashBox.opened_at).toLocaleTimeString('es-AR', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                hour12: false
              })}
            </strong>
          </h2>

          <span
            style={{
              background:
                cashBox.status === 'open' ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)',
              color: cashBox.status === 'open' ? '#86efac' : '#fca5a5',
              padding: '4px 12px',
              borderRadius: '20px',
              fontSize: '11px',
              fontWeight: 'bold',
              textTransform: 'uppercase',
              border: `1px solid ${cashBox.status === 'open' ? 'rgba(34, 197, 94, 0.5)' : 'rgba(239, 68, 68, 0.5)'}`
            }}
          >
            {cashBox.status === 'open' ? 'ABIERTA' : 'CERRADA'}
          </span>
        </div>
        <div>
          <button
            onClick={(e) => {
              e.stopPropagation()
              imprimirPDFLista()
            }}
            style={{
              padding: '6px 12px',
              borderRadius: '6px',
              border: 'none',
              background: '#38bdf8',
              color: 'white',
              fontWeight: 'bold',
              cursor: 'pointer'
            }}
          >
            Imprimir PDF
          </button>
        </div>
        <div
          style={{
            fontSize: '14px',
            transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.3s ease',
            background: 'rgba(255,255,255,0.15)',
            color: 'white',
            padding: '6px 10px',
            borderRadius: '6px'
          }}
        >
          ▼
        </div>
      </div>

      {isExpanded && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
            padding: '24px',
            background: '#fafafa',
            borderRadius: '0 0 12px 12px'
          }}
        >
          {state.status === 'idle' && (
            <p style={{ textAlign: 'center', color: 'gray' }}>Cargando caja...</p>
          )}
          {state.status === 'error' && (
            <div role="alert" style={{ textAlign: 'center', color: '#ef4444' }}>
              No se pudo cargar el detalle de esta caja.{' '}
              <button type="button" onClick={retry}>
                Reintentar
              </button>
            </div>
          )}
          {state.status === 'ready' && (
            <>
              <DashboardCards summary={state.detail.summary} />
              <DashboardPayments summary={state.detail.summary} />
              <DashboardProducts summary={state.detail.summary} />
              <DashboardHistory sales={state.detail.sales} cashBox={cashBox} />
            </>
          )}
        </div>
      )}
    </div>
  )
}
