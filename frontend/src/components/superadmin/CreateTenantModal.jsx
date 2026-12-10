import { useEffect, useState } from 'react'
import { getBaseDomainWithPort, slugify } from '../../utils/tenantHost'

export default function CreateTenantModal({ onCreate, onClose }) {
  const [form, setForm] = useState({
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
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    return () => {
      if (logoPreview && logoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(logoPreview)
      }
    }
  }, [logoPreview])

  function handleLogoFileChange(e) {
    const file = e.target.files?.[0] || null
    setLogoFile(file)
    if (logoPreview && logoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(logoPreview)
    }
    setLogoPreview(file ? URL.createObjectURL(file) : '')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      const formData = new FormData()
      formData.append('store_name', form.store_name.trim())
      formData.append('slug', form.slug.trim())
      formData.append('name', form.name.trim())
      formData.append('email', form.email.trim())
      formData.append('password', form.password)
      if (logoMode === 'file' && logoFile) {
        formData.append('logo', logoFile)
      } else if (logoMode === 'url' && logoUrlInput.trim()) {
        formData.append('logo_url', logoUrlInput.trim())
      }

      await onCreate(formData, form.password)
      onClose()
    } catch (err) {
      setError(err.message || 'No se pudo registrar la tienda.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg bg-white border border-[#E4E4DF] rounded-[8px] p-5 sm:p-6 space-y-5 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#E4E4DF] pb-3">
          <div>
            <h3 className="font-display font-bold text-lg text-[#111318]">
              Nueva Tienda
            </h3>
            <p className="text-xs text-[#5C606A]">
              Crea el espacio de una tienda y la cuenta de su administrador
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

        {error && (
          <div className="rounded-[6px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#5C606A] mb-1">
              Nombre de la tienda
            </label>
            <input
              type="text"
              required
              value={form.store_name}
              onChange={(e) => {
                const storeName = e.target.value
                setForm((f) => ({
                  ...f,
                  store_name: storeName,
                  slug: slugTouched ? f.slug : slugify(storeName),
                }))
              }}
              placeholder="Ej. CompuStore Ecuador"
              className="w-full px-3 py-2 text-sm border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5C606A] mb-1">
              Subdominio de la tienda
            </label>
            <div className="flex flex-col sm:flex-row sm:items-center border border-[#E4E4DF] rounded-[6px] overflow-hidden focus-within:border-[#1D4ED8]">
              <input
                type="text"
                required
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true)
                  setForm((f) => ({ ...f, slug: slugify(e.target.value) }))
                }}
                placeholder="compustore"
                className="w-full min-w-0 px-3 py-2 text-sm font-mono bg-white text-[#111318] focus:outline-none"
              />
              <span className="px-2.5 py-1.5 sm:py-2 text-xs font-mono bg-[#F7F7F4] text-zinc-500 border-t sm:border-t-0 sm:border-l border-[#E4E4DF] shrink-0 truncate">
                .{getBaseDomainWithPort()}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-[#E4E4DF] space-y-3">
            <p className="text-xs font-semibold text-[#111318]">
              Cuenta del dueño de tienda
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#5C606A] mb-1">
                  Nombre completo
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Ej. María Salazar"
                  className="w-full px-3 py-2 text-sm border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C606A] mb-1">
                  Contraseña inicial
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
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C606A] mb-1">
                Correo electrónico
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="admin@compustore.com"
                className="w-full px-3 py-2 text-sm border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#E4E4DF]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-medium text-[#5C606A]">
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
                    className="w-full h-full object-contain bg-white p-0.5"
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
                  className="w-full text-xs text-[#5C606A] file:mr-2 file:py-1.5 file:px-2.5 file:rounded-[5px] file:border file:border-[#E4E4DF] file:bg-[#F7F7F4] file:text-xs file:font-medium file:text-[#111318] cursor-pointer"
                />
              ) : (
                <input
                  type="url"
                  value={logoUrlInput}
                  onChange={(e) => setLogoUrlInput(e.target.value)}
                  placeholder="https://ejemplo.com/logo.png"
                  className="w-full px-3 py-2 text-xs font-mono border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                />
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#5C606A] hover:text-[#111318] border border-[#E4E4DF] rounded-[6px] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1e40af] rounded-[6px] cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Creando tienda...' : 'Crear Tienda'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
