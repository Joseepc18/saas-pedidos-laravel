import { useEffect, useState } from 'react'

export default function ProductModal({
  editingProduct,
  onCreateProduct,
  onUpdateProduct,
  onClose,
}) {
  const [productForm, setProductForm] = useState({
    name: editingProduct?.name || '',
    sku: editingProduct?.sku || '',
    price: editingProduct ? String(editingProduct.price) : '',
    stock: editingProduct ? String(editingProduct.stock) : '10',
  })
  const [imageMode, setImageMode] = useState('file')
  const [imageFile, setImageFile] = useState(null)
  const [imageUrlInput, setImageUrlInput] = useState('')
  const [imagePreview, setImagePreview] = useState('')
  const [savingProduct, setSavingProduct] = useState(false)
  const [productError, setProductError] = useState('')

  useEffect(() => {
    return () => {
      if (imagePreview && imagePreview.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreview)
      }
    }
  }, [imagePreview])

  function handleImageChange(e) {
    const file = e.target.files?.[0] || null
    setImageFile(file)
    if (imagePreview && imagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview)
    }
    setImagePreview(file ? URL.createObjectURL(file) : '')
  }

  async function handleSaveProduct(e) {
    e.preventDefault()
    setProductError('')
    setSavingProduct(true)
    try {
      const formData = new FormData()
      formData.append('name', productForm.name.trim())
      formData.append('sku', productForm.sku.trim().toUpperCase())
      formData.append('price', String(Number(productForm.price)))
      formData.append('stock', String(Number(productForm.stock)))
      if (imageMode === 'file' && imageFile) {
        formData.append('image', imageFile)
      } else if (imageMode === 'url' && imageUrlInput.trim()) {
        formData.append('image_url', imageUrlInput.trim())
      }

      if (editingProduct) {
        await onUpdateProduct(editingProduct.id, formData)
      } else {
        await onCreateProduct(formData)
      }
      onClose()
    } catch (err) {
      setProductError(
        err.message ||
          (editingProduct
            ? 'No se pudo actualizar el producto.'
            : 'No se pudo crear el producto.'),
      )
    } finally {
      setSavingProduct(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md bg-white border border-[#E4E4DF] rounded-[8px] p-5 sm:p-6 space-y-5 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#E4E4DF] pb-3">
          <h3 className="font-display font-bold text-lg text-[#111318]">
            {editingProduct ? 'Editar Producto' : 'Nuevo Producto'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#5C606A] hover:text-[#111318] cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {productError && (
          <div className="rounded-[6px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {productError}
          </div>
        )}

        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#5C606A] mb-1">
              Nombre del producto
            </label>
            <input
              type="text"
              required
              value={productForm.name}
              onChange={(e) =>
                setProductForm((f) => ({ ...f, name: e.target.value }))
              }
              placeholder="Ej. SSD NVMe 1TB"
              className="w-full px-3 py-2 text-sm border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5C606A] mb-1">
              SKU (único por tienda)
            </label>
            <input
              type="text"
              required
              value={productForm.sku}
              onChange={(e) =>
                setProductForm((f) => ({ ...f, sku: e.target.value }))
              }
              placeholder="Ej. TN-SSD-006"
              className="w-full px-3 py-2 text-sm font-mono border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#5C606A] mb-1">
                Precio (USD)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={productForm.price}
                onChange={(e) =>
                  setProductForm((f) => ({ ...f, price: e.target.value }))
                }
                placeholder="129.99"
                className="w-full px-3 py-2 text-sm font-mono border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C606A] mb-1">
                {editingProduct ? 'Stock actual' : 'Stock inicial'}
              </label>
              <input
                type="number"
                min="0"
                required
                value={productForm.stock}
                onChange={(e) =>
                  setProductForm((f) => ({ ...f, stock: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm font-mono border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-medium text-[#5C606A]">
                Imagen del producto (opcional)
              </label>
              <div className="inline-flex p-0.5 rounded-[5px] bg-[#F7F7F4] border border-[#E4E4DF] text-[11px]">
                <button
                  type="button"
                  onClick={() => setImageMode('file')}
                  className={`px-2 py-0.5 rounded-[4px] font-medium cursor-pointer ${
                    imageMode === 'file'
                      ? 'bg-white text-[#111318] shadow-xs'
                      : 'text-[#5C606A]'
                  }`}
                >
                  Subir archivo
                </button>
                <button
                  type="button"
                  onClick={() => setImageMode('url')}
                  className={`px-2 py-0.5 rounded-[4px] font-medium cursor-pointer ${
                    imageMode === 'url'
                      ? 'bg-white text-[#111318] shadow-xs'
                      : 'text-[#5C606A]'
                  }`}
                >
                  Desde URL
                </button>
              </div>
            </div>

            {imageMode === 'file' ? (
              <>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleImageChange}
                  className="w-full text-xs text-[#5C606A] file:mr-3 file:py-1.5 file:px-3 file:rounded-[5px] file:border file:border-[#E4E4DF] file:bg-[#F7F7F4] file:text-xs file:font-medium file:text-[#111318] hover:file:bg-blue-50 cursor-pointer"
                />
                {(imagePreview || editingProduct?.image_url) && (
                  <div className="space-y-1">
                    <div className="rounded-[6px] overflow-hidden border border-[#E4E4DF] bg-[#F7F7F4] h-32 flex items-center justify-center">
                      <img
                        src={imagePreview || editingProduct?.image_url}
                        alt="Vista previa"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    {!imagePreview && editingProduct?.image_url && (
                      <p className="text-[11px] text-[#5C606A]">
                        Imagen actual. Sube un archivo o pega una URL si deseas reemplazarla.
                      </p>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <input
                  type="url"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder="https://ejemplo.com/producto.jpg"
                  className="w-full px-3 py-2 text-xs font-mono border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                />
                {(imageUrlInput.trim().startsWith('http') ||
                  editingProduct?.image_url) && (
                  <div className="rounded-[6px] overflow-hidden border border-[#E4E4DF] bg-[#F7F7F4] h-32 flex items-center justify-center">
                    <img
                      src={
                        imageUrlInput.trim().startsWith('http')
                          ? imageUrlInput.trim()
                          : editingProduct?.image_url
                      }
                      alt="Vista previa URL"
                      className="h-full w-full object-contain"
                    />
                  </div>
                )}
              </>
            )}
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
              disabled={savingProduct}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1e40af] rounded-[6px] cursor-pointer disabled:opacity-50"
            >
              {savingProduct
                ? 'Guardando...'
                : editingProduct
                  ? 'Guardar Cambios'
                  : 'Guardar Producto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
