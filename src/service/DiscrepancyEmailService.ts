import emailjs from '@emailjs/browser'
import mandysLogoUrl from '@/assets/mandys_icon.png'

export interface CashDiscrepancyEmail {
  branchName: string
  declaredAmount: number
  theoreticalAmount: number
  reason: string
  isTest?: boolean
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
  }).format(value)
}

function emailErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  if (typeof error === 'string' && error.trim()) return error

  if (typeof error === 'object' && error !== null) {
    const status = 'status' in error && typeof error.status === 'number'
      ? error.status
      : null
    const text = 'text' in error && typeof error.text === 'string'
      ? error.text
      : null
    const message = 'message' in error && typeof error.message === 'string'
      ? error.message
      : null
    const detail = text ?? message

    if (detail) {
      return status === null
        ? `EmailJS: ${detail}`
        : `EmailJS (${status}): ${detail}`
    }
  }

  return 'EmailJS rechazó el envío sin proporcionar detalles.'
}

function createEmailHtml(report: CashDiscrepancyEmail): string {
  const declaredAmount = formatCurrency(report.declaredAmount)
  const theoreticalAmount = formatCurrency(report.theoreticalAmount)
  const difference = formatCurrency(report.declaredAmount - report.theoreticalAmount)
  const branchName = escapeHtml(report.branchName)
  const reason = escapeHtml(report.reason).replaceAll('\n', '<br>')
  const logoUrl = import.meta.env.VITE_EMAIL_LOGO_URL
    || new URL(mandysLogoUrl, window.location.origin).href
  const testNotice = report.isTest
    ? '<div style="margin:0 0 20px;padding:12px 16px;border:1px solid #f59e0b;border-radius:8px;background:#fffbeb;color:#92400e;font-weight:bold;text-align:center">PRUEBA — Importes ficticios. No utilizar como registro de caja.</div>'
    : ''

  return `
    <div style="margin:0;padding:32px 12px;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#252525">
      <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:16px;overflow:hidden">
        <div style="padding:24px 32px;background:#b73520;text-align:center">
          <img src="${logoUrl}" alt="Mandy's" width="72" height="72" style="display:block;width:72px;height:72px;object-fit:contain;margin:0 auto 12px">
          <h1 style="margin:0;color:#ffffff;font-size:22px;line-height:1.3">Reporte de descuadre de caja</h1>
          <p style="margin:8px 0 0;color:#fff1ed;font-size:14px">Se requiere revisión de operaciones</p>
        </div>
        <div style="padding:28px 32px">
          ${testNotice}
          <p style="margin:0 0 20px;font-size:15px;line-height:1.6">Se registró una diferencia durante el corte de caja de la siguiente sucursal:</p>
          <div style="margin-bottom:20px;padding:14px 16px;background:#fff5f2;border-left:4px solid #b73520;border-radius:8px">
            <span style="display:block;color:#6b7280;font-size:12px;text-transform:uppercase;letter-spacing:.06em">Sucursal</span>
            <strong style="display:block;margin-top:4px;color:#252525;font-size:18px">${branchName}</strong>
          </div>
          <table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px">
            <tr>
              <td style="padding:12px 0;border-bottom:1px solid #eeeeee;color:#6b7280">Total declarado</td>
              <td style="padding:12px 0;border-bottom:1px solid #eeeeee;text-align:right;font-weight:bold;color:#252525">${declaredAmount}</td>
            </tr>
            <tr>
              <td style="padding:12px 0;border-bottom:1px solid #eeeeee;color:#6b7280">Total teórico</td>
              <td style="padding:12px 0;border-bottom:1px solid #eeeeee;text-align:right;font-weight:bold;color:#252525">${theoreticalAmount}</td>
            </tr>
            <tr>
              <td style="padding:12px 0;border-bottom:1px solid #eeeeee;color:#6b7280">Diferencia</td>
              <td style="padding:12px 0;border-bottom:1px solid #eeeeee;text-align:right;font-weight:bold;color:#b73520">${difference}</td>
            </tr>
          </table>
          <div style="margin-top:24px">
            <h2 style="margin:0 0 10px;color:#252525;font-size:15px">Motivo del descuadre</h2>
            <div style="padding:16px;background:#f8f8f8;border-radius:10px;font-size:14px;line-height:1.6;overflow-wrap:anywhere">${reason}</div>
          </div>
        </div>
        <div style="padding:16px 32px;background:#f8f8f8;border-top:1px solid #eeeeee;text-align:center;color:#777777;font-size:12px">
          Notificación automática de cortes de caja · Mandy's
        </div>
      </div>
    </div>
  `
}

export async function sendCashDiscrepancyEmail(report: CashDiscrepancyEmail): Promise<void> {
  const { VITE_EMAILJS_SERVICE_ID, VITE_EMAILJS_TEMPLATE_ID, VITE_EMAILJS_PUBLIC_KEY } = import.meta.env
  const missingSettings = [
    ['VITE_EMAILJS_SERVICE_ID', VITE_EMAILJS_SERVICE_ID],
    ['VITE_EMAILJS_TEMPLATE_ID', VITE_EMAILJS_TEMPLATE_ID],
    ['VITE_EMAILJS_PUBLIC_KEY', VITE_EMAILJS_PUBLIC_KEY],
  ].filter(([, value]) => !value).map(([name]) => name)

  if (missingSettings.length > 0) {
    throw new Error(`Falta configurar EmailJS: ${missingSettings.join(', ')}`)
  }

  const difference = report.declaredAmount - report.theoreticalAmount
  const testPrefix = report.isTest ? '[PRUEBA] ' : ''
  try {
    await emailjs.send(
      VITE_EMAILJS_SERVICE_ID,
      VITE_EMAILJS_TEMPLATE_ID,
      {
        subject: `${testPrefix}Descuadre de caja - ${report.branchName}`,
        branch_name: report.branchName,
        declared_amount: formatCurrency(report.declaredAmount),
        theoretical_amount: formatCurrency(report.theoreticalAmount),
        difference: formatCurrency(difference),
        reason: report.reason,
        is_test: report.isTest ? 'PRUEBA - importes ficticios' : '',
        html_content: createEmailHtml(report),
      },
      { publicKey: VITE_EMAILJS_PUBLIC_KEY },
    )
  } catch (error) {
    throw new Error(emailErrorMessage(error), { cause: error })
  }
}
