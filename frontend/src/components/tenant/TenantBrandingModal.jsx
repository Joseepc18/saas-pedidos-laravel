import { useEffect, useState } from 'react'

export default function TenantBrandingModal({ tenant, onSave, onClose }) {
  const [nameInput, setNameInput] = useState(tenant?.name || '')
  const [logoMode, setLogoMode] = useState('file')
  const [logoFile, setLogoFile] = useState(null)
  const [logoUrlInput, setLogoUrlInput] = useState('')
  const [logoPreview, setLogoPreview] = useState('')
  const [removeLogo, setRemoveLogo] = useState(false)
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
    setRemoveLogo(false)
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
      formData.append('name', nameInput.trim())
      if (logoMode === 'file' && logoFile) {
        formData.append('logo', logoFile)
      } else if (logoMode === 'url' && logoUrlInput.trim()) {
        formData.append('logo_url', logoUrlInput.trim())
      } else if (removeLogo) {
        formData.append('remove_logo', '1')
      }

      await onSave(formData)
      onClose()
    } catch (err) {
      setError(err.message || 'No se pudo actualizar la tienda.')
    } finally {
      setSaving(false)
    }
  }

  const previewSrc =
    logoMode === 'file' && logoPreview
      ? logoPreview
      : logoMode === 'url' && logoUrlInput.trim().startsWith('http')
        ? logoUrlInput.trim()
        : !removeLogo
          ? tenant?.logo_url
          : null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md bg-white border border-[#E4E4DF] rounded-[8px] p-5 sm:p-6 space-y-5 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#E4E4DF] pb-3">
          <h3 className="font-display font-bold text-lg text-[#111318]">
            Identidad de la Tienda
          </h3>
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
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-medium text-[#5C606A]">
                Logo de la tienda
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
                  Subir archivo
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
                  Desde URL
                </button>
              </div>
            </div>

            {logoMode === 'file' ? (
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoFileChange}
                className="w-full text-xs text-[#5C606A] file:mr-3 file:py-1.5 file:px-3 file:rounded-[5px] file:border file:border-[#E4E4DF] file:bg-[#F7F7F4] file:text-xs file:font-medium file:text-[#111318] cursor-pointer"
              />
            ) : (
              <input
                type="url"
                value={logoUrlInput}
                onChange={(e) => {
                  setLogoUrlInput(e.target.value)
                  setRemoveLogo(false)
                }}
                placeholder="https://ejemplo.com/logo.png"
                className="w-full px-3 py-2 text-xs font-mono border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
              />
            )}

            <div className="flex items-center justify-between gap-3 p-3 rounded-[6px] border border-[#E4E4DF] bg-[#F7F7F4]">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-[8px] border border-[#E4E4DF] bg-white flex items-center justify-center overflow-hidden shrink-0">
                  {previewSrc ? (
                    <img
                      src={previewSrc}
                      alt="Vista previa logo"
                      className="w-full h-full object-contain p-0.5"
                    />
                  ) : (
                    <span className="material-symbols-outlined text-[22px] text-zinc-400">
                      storefront
                    </span>
                  )}
                </div>
                <span className="text-xs text-[#5C606A]">
                  {previewSrc
                    ? 'Se mostrará en tu panel y tienda pública.'
                    : 'Sin logo personalizado (ícono por defecto).'}
                </span>
              </div>
              {tenant?.logo_url &&
                !removeLogo &&
                !logoFile &&
                !logoUrlInput.trim() && (
                  <button
                    type="button"
                    onClick={() => setRemoveLogo(true)}
                    className="text-xs text-red-600 hover:underline shrink-0 cursor-pointer"
                  >
                    Quitar
                  </button>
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
              {saving ? 'Guardando...' : 'Guardar Cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
