import { useState } from 'react'
import {
  getStorefrontUrl,
  getTenantAdminUrl,
} from '../../utils/tenantHost'

export default function TenantAccessModal({
  tenant,
  initialPassword = '',
  isNewlyCreated = false,
  onClose,
}) {
  const [copiedKey, setCopiedKey] = useState('')

  if (!tenant) return null

  const storefrontUrl = getStorefrontUrl(tenant.slug)
  const adminUrl = getTenantAdminUrl(tenant.slug)
  const ownerEmail = tenant.owner?.email || ''
  const ownerName = tenant.owner?.name || ''

  const onboardingMessage = [
    `Hola${ownerName ? ` ${ownerName}` : ''}, tu tienda "${tenant.name}" ya está lista en TechOrders:`,
    '',
    `Panel de administración (dueño): ${adminUrl}`,
    `Tienda pública (clientes): ${storefrontUrl}`,
    ownerEmail ? `Correo de acceso: ${ownerEmail}` : null,
    initialPassword ? `Contraseña inicial: ${initialPassword}` : null,
  ]
    .filter((line) => line !== null)
    .join('\n')

  async function copyText(key, text) {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = text
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    setCopiedKey(key)
    setTimeout(() => {
      setCopiedKey((current) => (current === key ? '' : current))
    }, 2200)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg bg-white border border-[#E4E4DF] rounded-[8px] p-5 sm:p-6 space-y-5 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-[#E4E4DF] pb-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-[8px] flex items-center justify-center shrink-0 ${
                isNewlyCreated
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-blue-50 text-[#1D4ED8] border border-blue-200'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]">
                {isNewlyCreated ? 'check_circle' : 'key'}
              </span>
            </div>
            <div>
              <h3 className="font-display font-bold text-lg text-[#111318]">
                {isNewlyCreated
                  ? '¡Tienda creada correctamente!'
                  : `Accesos — ${tenant.name}`}
              </h3>
              <p className="text-xs text-[#5C606A]">
                Comparte estos enlaces con el dueño para que administre su tienda
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#5C606A] hover:text-[#111318] cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="space-y-3">
          {/* Owner Admin URL */}
          <div className="rounded-[8px] border border-blue-200 bg-blue-50/40 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111318]">
                <span className="material-symbols-outlined text-[16px] text-[#1D4ED8]">
                  admin_panel_settings
                </span>
                <span>Panel del dueño (administración)</span>
              </span>
              <a
                href={adminUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline"
              >
                <span>Abrir</span>
                <span className="material-symbols-outlined text-[13px]">open_in_new</span>
              </a>
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 min-w-0 truncate px-2.5 py-1.5 rounded-[5px] bg-white border border-[#E4E4DF] font-mono text-xs text-[#111318]">
                {adminUrl}
              </code>
              <button
                type="button"
                onClick={() => copyText('admin', adminUrl)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[5px] bg-white border border-[#E4E4DF] hover:border-[#1D4ED8] text-xs font-medium text-[#111318] cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-[15px]">
                  {copiedKey === 'admin' ? 'check' : 'content_copy'}
                </span>
                <span>{copiedKey === 'admin' ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>
          </div>

          {/* Public Storefront URL */}
          <div className="rounded-[8px] border border-[#E4E4DF] bg-[#F7F7F4]/60 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111318]">
                <span className="material-symbols-outlined text-[16px] text-[#5C606A]">
                  storefront
                </span>
                <span>Tienda pública (para clientes)</span>
              </span>
              <a
                href={storefrontUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline"
              >
                <span>Abrir</span>
                <span className="material-symbols-outlined text-[13px]">open_in_new</span>
              </a>
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 min-w-0 truncate px-2.5 py-1.5 rounded-[5px] bg-white border border-[#E4E4DF] font-mono text-xs text-[#111318]">
                {storefrontUrl}
              </code>
              <button
                type="button"
                onClick={() => copyText('store', storefrontUrl)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[5px] bg-white border border-[#E4E4DF] hover:border-[#1D4ED8] text-xs font-medium text-[#111318] cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-[15px]">
                  {copiedKey === 'store' ? 'check' : 'content_copy'}
                </span>
                <span>{copiedKey === 'store' ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>
          </div>

          {/* Owner Credentials Summary */}
          {ownerEmail && (
            <div className="rounded-[8px] border border-[#E4E4DF] bg-white p-3.5 space-y-2">
              <p className="text-xs font-semibold text-[#111318]">
                Credenciales del dueño
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="px-2.5 py-2 rounded-[5px] bg-[#F7F7F4] border border-[#E4E4DF]">
                  <p className="text-[10px] text-[#5C606A]">Correo</p>
                  <p className="font-mono text-[#111318] truncate mt-0.5">{ownerEmail}</p>
                </div>
                <div className="px-2.5 py-2 rounded-[5px] bg-[#F7F7F4] border border-[#E4E4DF]">
                  <p className="text-[10px] text-[#5C606A]">
                    {initialPassword ? 'Contraseña inicial' : 'Dueño asignado'}
                  </p>
                  <p className="font-mono text-[#111318] truncate mt-0.5">
                    {initialPassword || ownerName || '—'}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E4E4DF]">
          <button
            type="button"
            onClick={() => copyText('bundle', onboardingMessage)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] bg-[#1D4ED8] hover:bg-[#1e40af] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">
              {copiedKey === 'bundle' ? 'check' : 'share'}
            </span>
            <span>
              {copiedKey === 'bundle'
                ? '¡Mensaje copiado al portapapeles!'
                : 'Copiar mensaje completo para el dueño'}
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-[#5C606A] hover:text-[#111318] border border-[#E4E4DF] rounded-[6px] cursor-pointer"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  )
}
