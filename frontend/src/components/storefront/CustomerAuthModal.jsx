import { useState } from 'react'
import { getTenantHostLabel } from '../../utils/tenantHost'

export default function CustomerAuthModal({
  tenant,
  initialMode,
  onSubmitAuth,
  onClose,
}) {
  const [mode, setMode] = useState(initialMode || 'login')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await onSubmitAuth(mode, {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      })
      onClose()
    } catch (err) {
      setError(err.message || 'No se pudo completar la autenticación.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md bg-white border border-[#E4E4DF] rounded-[8px] p-5 sm:p-6 space-y-5 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#E4E4DF] pb-3">
          <div>
            <h3 className="font-display font-bold text-lg text-[#111318]">
              {mode === 'register'
                ? `Crear cuenta en ${tenant.name}`
                : `Iniciar sesión en ${tenant.name}`}
            </h3>
            <p className="font-mono text-[11px] text-[#5C606A]">
              Cuenta de cliente · {getTenantHostLabel(tenant.slug)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#5C606A] hover:text-[#111318] cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="grid grid-cols-2 p-1 rounded-[6px] bg-[#F7F7F4] border border-[#E4E4DF]">
          <button
            type="button"
            onClick={() => {
              setMode('login')
              setError('')
            }}
            className={`py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer ${
              mode === 'login'
                ? 'bg-white text-[#111318] shadow-xs'
                : 'text-[#5C606A]'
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
            className={`py-1.5 text-xs font-semibold rounded-[4px] cursor-pointer ${
              mode === 'register'
                ? 'bg-white text-[#111318] shadow-xs'
                : 'text-[#5C606A]'
            }`}
          >
            Crear cuenta
          </button>
        </div>

        {error && (
          <div className="rounded-[6px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-[#5C606A] mb-1">
                Nombre completo
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Ej. Andrea Morales"
                className="w-full px-3 py-2 text-sm border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#5C606A] mb-1">
              Correo electrónico
            </label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="tucorreo@ejemplo.com"
              className="w-full px-3 py-2 text-sm border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5C606A] mb-1">
              Contraseña
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) =>
                setForm((f) => ({ ...f, password: e.target.value }))
              }
              placeholder="Mínimo 6 caracteres"
              className="w-full px-3 py-2 text-sm border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-[6px] bg-[#1D4ED8] hover:bg-[#1e40af] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
          >
            {loading
              ? 'Procesando...'
              : mode === 'register'
                ? 'Crear mi cuenta de cliente'
                : 'Entrar a mi cuenta'}
          </button>
        </form>
      </div>
    </div>
  )
}
