import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { getTenantHostLabel } from '../utils/tenantHost'

export default function LoginPage({ expectedSlug = null, onLoginSuccess }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [online, setOnline] = useState(null)

  useEffect(() => {
    api
      .health()
      .then((res) => setOnline(res?.status === 'ok'))
      .catch(() => setOnline(false))
  }, [])

  async function handleLoginSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const data = await api.login(email, password, expectedSlug)
      onLoginSuccess(data)
    } catch (err) {
      setError(err.message || 'No se pudo iniciar sesión.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row font-sans antialiased text-[#111318] bg-[#F7F7F4]">
      {/* Panel Izquierdo (45%) */}
      <aside className="w-full lg:w-[45%] bg-[#111318] text-white architectural-grid flex flex-col justify-between p-6 sm:p-8 lg:p-14 border-b lg:border-b-0 lg:border-r border-[#232730]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-[6px] border border-white/20 bg-white/5 flex items-center justify-center">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="square"
              >
                <rect x="3" y="3" width="8" height="8" />
                <rect x="13" y="3" width="8" height="8" stroke="#1D4ED8" />
                <rect x="3" y="13" width="8" height="8" />
                <path d="M13 17h8M17 13v8" />
              </svg>
            </div>
            <span className="font-display font-semibold text-lg tracking-tight text-white">
              TechOrders
            </span>
          </div>
          <span className="font-mono text-[11px] tracking-wider uppercase px-2.5 py-1 rounded-[4px] bg-white/5 border border-white/10 text-zinc-300">
            Commerce Cloud
          </span>
        </div>

        <div className="my-8 lg:my-0 max-w-md">
          <h1 className="font-display text-2xl sm:text-3xl lg:text-[34px] font-semibold leading-[1.15] tracking-tight text-white mb-6 lg:mb-10">
            Gestiona tu tienda, inventario y pedidos desde un solo lugar
          </h1>

          <div className="space-y-5">
            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 w-8 h-8 rounded-[6px] border border-white/10 bg-white/[0.03] flex items-center justify-center shrink-0 text-zinc-300">
                <span className="material-symbols-outlined text-[18px]">storefront</span>
              </div>
              <div>
                <p className="text-sm font-medium text-zinc-100">
                  Tiendas independientes con subdominio propio
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Cada comercio administra su catálogo, pedidos y clientes de forma privada.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 w-8 h-8 rounded-[6px] border border-white/10 bg-white/[0.03] flex items-center justify-center shrink-0 text-zinc-300">
                <span className="material-symbols-outlined text-[18px]">inventory_2</span>
              </div>
              <div>
                <p className="text-sm font-medium text-zinc-100">
                  Control de inventario en tiempo real
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Actualización automática de existencias en cada compra o cancelación.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 w-8 h-8 rounded-[6px] border border-white/10 bg-white/[0.03] flex items-center justify-center shrink-0 text-zinc-300">
                <span className="material-symbols-outlined text-[18px]">notifications_active</span>
              </div>
              <div>
                <p className="text-sm font-medium text-zinc-100">
                  Seguimiento y notificaciones automáticas
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Control completo del ciclo de cada pedido desde la compra hasta el envío.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5">
              {online && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              )}
              <span
                className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                  online === true
                    ? 'bg-emerald-500'
                    : online === false
                      ? 'bg-rose-500'
                      : 'bg-amber-400'
                }`}
              />
            </span>
            <span className="text-xs text-zinc-400">
              {online === true
                ? 'Todos los servicios operativos'
                : online === false
                  ? 'Servicio temporalmente sin conexión'
                  : 'Conectando...'}
            </span>
          </div>
          <span className="text-xs text-zinc-500">© 2026 TechOrders</span>
        </div>
      </aside>

      {/* Panel Derecho (55%) */}
      <main className="w-full lg:w-[55%] bg-[#F7F7F4] flex items-center justify-center p-4 sm:p-10 lg:p-16">
        <div className="w-full max-w-[440px] bg-white border border-[#E4E4DF] rounded-[8px] p-6 sm:p-10 shadow-[0_1px_2px_rgba(17,19,24,0.03)]">
          <div className="mb-6">
            {expectedSlug && (
              <span className="inline-block mb-2 font-mono text-[11px] px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#1D4ED8]">
                {getTenantHostLabel(expectedSlug)}/admin
              </span>
            )}
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#111318]">
              Iniciar sesión
            </h2>
            <p className="text-sm text-zinc-500 mt-1">
              {expectedSlug
                ? `Accede al panel administrativo de ${expectedSlug}.`
                : 'Ingresa con tu cuenta de administrador o dueño de tienda.'}
            </p>
          </div>

          {error && (
            <div className="mb-5 flex items-start gap-2 rounded-[6px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5">
                error
              </span>
              <span>{error}</span>
            </div>
          )}

          <form className="space-y-4" onSubmit={handleLoginSubmit}>
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-medium uppercase tracking-wider text-zinc-600 mb-1.5"
              >
                Correo electrónico
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="correo@tutienda.com"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E4DF] rounded-[6px] text-[#111318] placeholder:text-zinc-400 focus:outline-none focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8]"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-medium uppercase tracking-wider text-zinc-600 mb-1.5"
              >
                Contraseña
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E4DF] rounded-[6px] text-[#111318] placeholder:text-zinc-400 focus:outline-none focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-[#111318] hover:bg-[#1f232c] disabled:opacity-60 text-white font-medium text-sm py-2.5 px-4 rounded-[6px] transition-colors cursor-pointer"
            >
              {loading ? 'Ingresando...' : 'Ingresar'}
            </button>
          </form>

          {!expectedSlug && (
            <p className="mt-6 pt-5 border-t border-[#E4E4DF] text-xs text-zinc-500 text-center">
              ¿Necesitas dar de alta una nueva tienda? Contacta al administrador de TechOrders.
            </p>
          )}
        </div>
      </main>
    </div>
  )
}
