import { useEffect, useState } from 'react'
import { api } from '../api/client'
import {
  getBaseDomainWithPort,
  getTenantHostLabel,
  slugify,
} from '../utils/tenantHost'

export default function LoginPage({ expectedSlug = null, onLoginSuccess }) {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [registerForm, setRegisterForm] = useState({
    store_name: '',
    slug: '',
    name: '',
    email: '',
    password: '',
  })
  const [slugTouched, setSlugTouched] = useState(false)
  const [logoMode, setLogoMode] = useState('file')
  const [logoFile, setLogoFile] = useState(null)
  const [logoUrlInput, setLogoUrlInput] = useState('')
  const [logoPreview, setLogoPreview] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [health, setHealth] = useState(null)

  useEffect(() => {
    api
      .health()
      .then(setHealth)
      .catch(() => setHealth({ status: 'offline' }))
  }, [])

  useEffect(() => {
    return () => {
      if (logoPreview && logoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(logoPreview)
      }
    }
  }, [logoPreview])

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

  function handleLogoFileChange(e) {
    const file = e.target.files?.[0] || null
    setLogoFile(file)
    if (logoPreview && logoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(logoPreview)
    }
    setLogoPreview(file ? URL.createObjectURL(file) : '')
  }

  async function handleRegisterSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const formData = new FormData()
      formData.append('store_name', registerForm.store_name.trim())
      formData.append('slug', registerForm.slug.trim())
      formData.append('name', registerForm.name.trim())
      formData.append('email', registerForm.email.trim())
      formData.append('password', registerForm.password)
      if (logoMode === 'file' && logoFile) {
        formData.append('logo', logoFile)
      } else if (logoMode === 'url' && logoUrlInput.trim()) {
        formData.append('logo_url', logoUrlInput.trim())
      }

      const data = await api.registerTenant(formData)
      onLoginSuccess(data)
    } catch (err) {
      setError(err.message || 'No se pudo registrar la tienda.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row font-sans antialiased text-[#111318] bg-[#F7F7F4]">
      {/* Panel Izquierdo (45%) */}
      <aside className="w-full lg:w-[45%] bg-[#111318] text-white architectural-grid flex flex-col justify-between p-8 lg:p-14 border-b lg:border-b-0 lg:border-r border-[#232730]">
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
            SAAS OPS v1.0
          </span>
        </div>

        <div className="my-12 lg:my-0 max-w-md">
          <h1 className="font-display text-3xl lg:text-[34px] font-semibold leading-[1.15] tracking-tight text-white mb-10">
            Motor transaccional de pedidos para retail tecnológico
          </h1>

          <div className="space-y-5">
            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 w-8 h-8 rounded-[6px] border border-white/10 bg-white/[0.03] flex items-center justify-center shrink-0 text-zinc-300">
                <span className="material-symbols-outlined text-[18px]">lock</span>
              </div>
              <div>
                <p className="text-sm font-medium text-zinc-100">
                  Aislamiento Multitenant + Control de Roles (RBAC)
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Cada tienda opera en su propio subdominio con datos y cuentas segregadas.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 w-8 h-8 rounded-[6px] border border-white/10 bg-white/[0.03] flex items-center justify-center shrink-0 text-zinc-300">
                <span className="material-symbols-outlined text-[18px]">database</span>
              </div>
              <div>
                <p className="text-sm font-medium text-zinc-100">
                  Inventario atómico con Transacciones ACID
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Bloqueo pesimista (FOR UPDATE), pago simulado y rollback automático.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 w-8 h-8 rounded-[6px] border border-white/10 bg-white/[0.03] flex items-center justify-center shrink-0 text-zinc-300">
                <span className="material-symbols-outlined text-[18px]">monitoring</span>
              </div>
              <div>
                <p className="text-sm font-medium text-zinc-100">
                  Notificaciones asíncronas en cola
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Despacho afterCommit hacia worker dedicado sobre PostgreSQL.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-6 border-t border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5">
              {health?.status === 'ok' && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              )}
              <span
                className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                  health?.status === 'ok'
                    ? 'bg-emerald-500'
                    : health
                      ? 'bg-rose-500'
                      : 'bg-amber-400'
                }`}
              />
            </span>
            <span className="font-mono text-xs text-zinc-300">
              {health?.status === 'ok'
                ? 'API Laravel 13 · PostgreSQL 16 Activo'
                : health
                  ? 'Backend sin conexión'
                  : 'Verificando API...'}
            </span>
          </div>
        </div>
      </aside>

      {/* Panel Derecho (55%) */}
      <main className="w-full lg:w-[55%] bg-[#F7F7F4] flex items-center justify-center p-6 sm:p-10 lg:p-16">
        <div className="w-full max-w-[460px] bg-white border border-[#E4E4DF] rounded-[8px] p-8 sm:p-10 shadow-[0_1px_2px_rgba(17,19,24,0.03)]">
          {/* Mode Tabs (only show tenant registration on central domain) */}
          {!expectedSlug && (
            <div className="grid grid-cols-2 p-1 rounded-[6px] bg-[#F7F7F4] border border-[#E4E4DF] mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setError('')
                }}
                className={`py-2 text-xs font-semibold rounded-[4px] transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-[#111318] shadow-xs'
                    : 'text-zinc-500 hover:text-[#111318]'
                }`}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register')
                  setError('')
                }}
                className={`py-2 text-xs font-semibold rounded-[4px] transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-[#111318] shadow-xs'
                    : 'text-zinc-500 hover:text-[#111318]'
                }`}
              >
                Registrar tienda
              </button>
            </div>
          )}

          {error && (
            <div className="mb-5 flex items-start gap-2 rounded-[6px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5">
                error
              </span>
              <span>{error}</span>
            </div>
          )}

          {mode === 'login' || expectedSlug ? (
            <>
              <div className="mb-6">
                {expectedSlug && (
                  <span className="inline-block mb-2 font-mono text-[11px] px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#1D4ED8]">
                    {getTenantHostLabel(expectedSlug)}/admin
                  </span>
                )}
                <h2 className="font-display text-2xl font-semibold tracking-tight text-[#111318]">
                  Acceso de administrador
                </h2>
                <p className="text-sm text-zinc-500 mt-1">
                  {expectedSlug
                    ? `Inicia sesión con la cuenta de dueño de ${expectedSlug}.`
                    : 'Ingresa con las credenciales de tu tienda.'}
                </p>
              </div>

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
                    placeholder="admin@tutienda.test"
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
                  {loading ? 'Autenticando...' : 'Ingresar a la consola'}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="mb-5">
                <h2 className="font-display text-2xl font-semibold tracking-tight text-[#111318]">
                  Crear tienda SaaS
                </h2>
                <p className="text-sm text-zinc-500 mt-1">
                  Genera tu espacio aislado y subdominio público al instante
                </p>
              </div>

              <form className="space-y-3.5" onSubmit={handleRegisterSubmit}>
                <div>
                  <label className="block text-xs font-medium uppercase tracking-wider text-zinc-600 mb-1">
                    Nombre de la tienda
                  </label>
                  <input
                    type="text"
                    required
                    value={registerForm.store_name}
                    onChange={(e) => {
                      const storeName = e.target.value
                      setRegisterForm((f) => ({
                        ...f,
                        store_name: storeName,
                        slug: slugTouched ? f.slug : slugify(storeName),
                      }))
                    }}
                    placeholder="Ej. Computron"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium uppercase tracking-wider text-zinc-600 mb-1">
                    Subdominio público (slug)
                  </label>
                  <div className="flex items-center border border-[#E4E4DF] rounded-[6px] overflow-hidden focus-within:border-[#1D4ED8]">
                    <input
                      type="text"
                      required
                      value={registerForm.slug}
                      onChange={(e) => {
                        setSlugTouched(true)
                        setRegisterForm((f) => ({
                          ...f,
                          slug: slugify(e.target.value),
                        }))
                      }}
                      placeholder="computron"
                      className="w-full px-3 py-2 text-sm font-mono bg-white text-[#111318] focus:outline-none"
                    />
                    <span className="px-2.5 py-2 text-xs font-mono bg-[#F7F7F4] text-zinc-500 border-l border-[#E4E4DF] shrink-0">
                      .{getBaseDomainWithPort()}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium uppercase tracking-wider text-zinc-600 mb-1">
                      Nombre del dueño
                    </label>
                    <input
                      type="text"
                      required
                      value={registerForm.name}
                      onChange={(e) =>
                        setRegisterForm((f) => ({ ...f, name: e.target.value }))
                      }
                      placeholder="José Ponce"
                      className="w-full px-3 py-2 text-sm bg-white border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium uppercase tracking-wider text-zinc-600 mb-1">
                      Contraseña
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={registerForm.password}
                      onChange={(e) =>
                        setRegisterForm((f) => ({ ...f, password: e.target.value }))
                      }
                      placeholder="Mín. 6 caracteres"
                      className="w-full px-3 py-2 text-sm bg-white border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium uppercase tracking-wider text-zinc-600 mb-1">
                    Correo administrador
                  </label>
                  <input
                    type="email"
                    required
                    value={registerForm.email}
                    onChange={(e) =>
                      setRegisterForm((f) => ({ ...f, email: e.target.value }))
                    }
                    placeholder="dueno@computron.test"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                {/* Optional Store Logo */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium uppercase tracking-wider text-zinc-600">
                      Logo de la tienda (opcional)
                    </label>
                    <div className="inline-flex p-0.5 rounded-[5px] bg-[#F7F7F4] border border-[#E4E4DF] text-[11px]">
                      <button
                        type="button"
                        onClick={() => setLogoMode('file')}
                        className={`px-2 py-0.5 rounded-[4px] font-medium cursor-pointer ${
                          logoMode === 'file'
                            ? 'bg-white text-[#111318] shadow-xs'
                            : 'text-[#5C606A]'
                        }`}
                      >
                        Archivo
                      </button>
                      <button
                        type="button"
                        onClick={() => setLogoMode('url')}
                        className={`px-2 py-0.5 rounded-[4px] font-medium cursor-pointer ${
                          logoMode === 'url'
                            ? 'bg-white text-[#111318] shadow-xs'
                            : 'text-[#5C606A]'
                        }`}
                      >
                        URL
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-[8px] border border-[#E4E4DF] bg-[#F7F7F4] flex items-center justify-center overflow-hidden shrink-0">
                      {(logoMode === 'file' && logoPreview) ||
                      (logoMode === 'url' && logoUrlInput.trim().startsWith('http')) ? (
                        <img
                          src={logoMode === 'file' ? logoPreview : logoUrlInput.trim()}
                          alt="Vista previa logo"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="material-symbols-outlined text-[20px] text-zinc-400">
                          storefront
                        </span>
                      )}
                    </div>

                    {logoMode === 'file' ? (
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleLogoFileChange}
                        className="w-full text-xs text-zinc-600 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-[5px] file:border file:border-[#E4E4DF] file:bg-[#F7F7F4] file:text-xs file:font-medium file:text-[#111318] cursor-pointer"
                      />
                    ) : (
                      <input
                        type="url"
                        value={logoUrlInput}
                        onChange={(e) => setLogoUrlInput(e.target.value)}
                        placeholder="https://ejemplo.com/logo.png"
                        className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                      />
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 bg-[#1D4ED8] hover:bg-[#1e40af] disabled:opacity-60 text-white font-semibold text-sm py-2.5 px-4 rounded-[6px] transition-colors cursor-pointer"
                >
                  {loading ? 'Creando tienda...' : 'Registrar tienda y entrar'}
                </button>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  )
}
