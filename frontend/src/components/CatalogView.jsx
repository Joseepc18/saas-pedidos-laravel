import { useMemo, useState } from 'react'
import { formatCurrency } from '../api/client'

export default function CatalogView({
  products,
  searchQuery,
  onCreateOrder,
  onCreateProduct,
  onUpdateProduct,
}) {
  const [customerName, setCustomerName] = useState('')
  const [cartItems, setCartItems] = useState([])
  const [submittingOrder, setSubmittingOrder] = useState(false)
  const [orderError, setOrderError] = useState('')

  const [showProductModal, setShowProductModal] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [productForm, setProductForm] = useState({
    name: '',
    sku: '',
    price: '',
    stock: '10',
  })
  const [imageMode, setImageMode] = useState('file')
  const [imageFile, setImageFile] = useState(null)
  const [imageUrlInput, setImageUrlInput] = useState('')
  const [imagePreview, setImagePreview] = useState('')
  const [savingProduct, setSavingProduct] = useState(false)
  const [productError, setProductError] = useState('')

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q),
    )
  }, [products, searchQuery])

  const cartTotal = useMemo(
    () =>
      cartItems.reduce(
        (sum, item) => sum + Number(item.price) * Number(item.quantity),
        0,
      ),
    [cartItems],
  )

  function addToCart(product) {
    setOrderError('')
    setCartItems((prev) => {
      const existing = prev.find((it) => it.product_id === product.id)
      if (existing) {
        return prev.map((it) =>
          it.product_id === product.id
            ? { ...it, quantity: it.quantity + 1 }
            : it,
        )
      }
      return [
        ...prev,
        {
          product_id: product.id,
          name: product.name,
          sku: product.sku,
          price: Number(product.price),
          stock: Number(product.stock),
          quantity: 1,
        },
      ]
    })
  }

  function updateQuantity(productId, nextQty) {
    setOrderError('')
    const parsed = Math.max(1, Number(nextQty) || 1)
    setCartItems((prev) =>
      prev.map((it) =>
        it.product_id === productId ? { ...it, quantity: parsed } : it,
      ),
    )
  }

  function removeItem(productId) {
    setOrderError('')
    setCartItems((prev) => prev.filter((it) => it.product_id !== productId))
  }

  async function handleConfirmOrder(e) {
    e.preventDefault()
    if (!customerName.trim()) {
      setOrderError('Ingresa el nombre del cliente.')
      return
    }
    if (cartItems.length === 0) {
      setOrderError('Añade al menos un producto del catálogo.')
      return
    }

    setOrderError('')
    setSubmittingOrder(true)
    try {
      await onCreateOrder({
        customer_name: customerName.trim(),
        items: cartItems.map((it) => ({
          product_id: it.product_id,
          quantity: it.quantity,
        })),
      })
      setCustomerName('')
      setCartItems([])
    } catch (err) {
      setOrderError(err.message || 'No se pudo procesar el pedido.')
    } finally {
      setSubmittingOrder(false)
    }
  }

  function resetProductModal() {
    if (imagePreview && imagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview)
    }
    setEditingProduct(null)
    setProductForm({ name: '', sku: '', price: '', stock: '10' })
    setImageFile(null)
    setImageUrlInput('')
    setImagePreview('')
    setImageMode('file')
    setProductError('')
  }

  function openCreateModal() {
    resetProductModal()
    setShowProductModal(true)
  }

  function openEditModal(product) {
    resetProductModal()
    setEditingProduct(product)
    setProductForm({
      name: product.name,
      sku: product.sku,
      price: String(product.price),
      stock: String(product.stock),
    })
    setShowProductModal(true)
  }

  function closeProductModal() {
    setShowProductModal(false)
    resetProductModal()
  }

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
      closeProductModal()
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl tracking-tight text-[#111318]">
            Catálogo e Inventario
          </h1>
          <p className="text-sm text-[#5C606A] mt-0.5">
            Control de stock protegido con bloqueo transaccional (PostgreSQL)
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#111318] hover:bg-[#1f232c] text-white text-sm font-medium rounded-[8px] transition-colors cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          <span>Nuevo Producto</span>
        </button>
      </div>

      {/* 2-Column Layout: 62% Table / 38% Order Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-[62fr_38fr] gap-6 items-start">
        {/* Product Table */}
        <section className="bg-white border border-[#E4E4DF] rounded-[8px] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E4DF] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="font-display font-bold text-base text-[#111318]">
                Productos disponibles
              </h2>
              <span className="px-2 py-0.5 text-xs font-mono bg-[#F7F7F4] border border-[#E4E4DF] text-[#5C606A] rounded">
                {filteredProducts.length} SKUs
              </span>
            </div>
            <span className="text-xs font-mono text-[#5C606A]">
              SELECT ... FOR UPDATE
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E4DF] bg-[#F7F7F4] text-[11px] font-mono uppercase tracking-wider text-[#5C606A]">
                  <th className="py-3 px-4 font-medium">SKU</th>
                  <th className="py-3 px-4 font-medium">Producto</th>
                  <th className="py-3 px-4 font-medium text-right">Precio</th>
                  <th className="py-3 px-4 font-medium">Stock</th>
                  <th className="py-3 px-4 font-medium text-right">Acción rápida</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4DF] text-sm">
                {filteredProducts.map((product) => {
                  const stock = Number(product.stock)
                  const stockStyle =
                    stock === 0
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : stock <= 5
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  const dotStyle =
                    stock === 0
                      ? 'bg-red-600'
                      : stock <= 5
                        ? 'bg-amber-500'
                        : 'bg-emerald-600'

                  return (
                    <tr
                      key={product.id}
                      className="hover:bg-[#F7F7F4]/60 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono text-xs font-medium text-[#5C606A] whitespace-nowrap">
                        {product.sku}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[#111318]">
                        <div className="flex items-center gap-3">
                          {product.image_url ? (
                            <img
                              src={product.image_url}
                              alt={product.name}
                              className="w-11 h-8 rounded-[5px] object-cover border border-[#E4E4DF] bg-[#F7F7F4] shrink-0"
                            />
                          ) : (
                            <div className="w-11 h-8 rounded-[5px] border border-[#E4E4DF] bg-[#F7F7F4] flex items-center justify-center text-[#5C606A] shrink-0">
                              <span className="material-symbols-outlined text-[16px]">
                                devices
                              </span>
                            </div>
                          )}
                          <span>{product.name}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-display font-semibold text-[#111318] text-right tabular-nums whitespace-nowrap">
                        {formatCurrency(product.price)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium border ${stockStyle}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${dotStyle}`} />
                          {stock === 0
                            ? 'Sin stock'
                            : stock <= 5
                              ? `${stock} uds · Bajo`
                              : `${stock} uds`}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#5C606A] hover:text-[#111318] hover:bg-[#F7F7F4] border border-[#E4E4DF] rounded-[6px] transition-colors cursor-pointer"
                            title="Editar producto"
                          >
                            <span className="material-symbols-outlined text-[14px]">
                              edit
                            </span>
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => addToCart(product)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-blue-50 border border-[#E4E4DF] hover:border-[#1D4ED8] rounded-[6px] transition-colors cursor-pointer"
                          >
                            + Añadir al pedido
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right Column: Order Builder */}
        <aside className="bg-white border border-[#E4E4DF] rounded-[8px] p-5 space-y-5 sticky top-20">
          <div className="flex items-start justify-between border-b border-[#E4E4DF] pb-4">
            <div>
              <h2 className="font-display font-bold text-lg text-[#111318]">
                Nuevo Pedido
              </h2>
              <p className="text-xs text-[#5C606A] mt-0.5">
                Crear Pedido Transaccional
              </p>
            </div>
            <span className="px-2 py-0.5 text-[11px] font-mono bg-[#F7F7F4] border border-[#E4E4DF] text-[#5C606A] rounded">
              ACID TX
            </span>
          </div>

          {orderError && (
            <div className="flex items-start gap-2 rounded-[6px] border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
              <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5">
                error
              </span>
              <span>{orderError}</span>
            </div>
          )}

          <form onSubmit={handleConfirmOrder} className="space-y-5">
            <div className="space-y-1.5">
              <label
                className="block text-xs font-medium text-[#5C606A]"
                htmlFor="customer-name"
              >
                Nombre del cliente
              </label>
              <input
                id="customer-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Ej. Roberto Silva"
                className="w-full px-3 py-2 text-sm bg-white border border-[#E4E4DF] rounded-[6px] text-[#111318] focus:outline-none focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8]"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#5C606A]">
                  Ítems seleccionados
                </span>
                <span className="text-xs font-mono text-[#5C606A]">
                  {cartItems.length} {cartItems.length === 1 ? 'línea' : 'líneas'}
                </span>
              </div>

              {cartItems.length === 0 ? (
                <div className="p-6 text-center rounded-[6px] border border-dashed border-[#E4E4DF] bg-[#F7F7F4]/50 text-xs text-[#5C606A]">
                  Haz clic en <strong>+ Añadir al pedido</strong> en cualquier producto del catálogo.
                </div>
              ) : (
                <div className="divide-y divide-[#E4E4DF] border border-[#E4E4DF] rounded-[6px] bg-[#F7F7F4]/40">
                  {cartItems.map((item) => {
                    const currentProduct = products.find(
                      (p) => p.id === item.product_id,
                    )
                    const availableStock = currentProduct
                      ? Number(currentProduct.stock)
                      : item.stock
                    const exceedsStock = item.quantity > availableStock

                    return (
                      <div
                        key={item.product_id}
                        className="p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#111318] truncate">
                            {item.name}
                          </p>
                          <p className="text-xs font-display font-semibold text-[#111318] tabular-nums mt-0.5">
                            {formatCurrency(item.price * item.quantity)}
                            {exceedsStock && (
                              <span className="ml-2 font-mono text-[10px] text-amber-700">
                                (supera stock: {availableStock})
                              </span>
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className="inline-flex items-center border border-[#E4E4DF] rounded-[6px] bg-white">
                            <button
                              type="button"
                              onClick={() =>
                                updateQuantity(item.product_id, item.quantity - 1)
                              }
                              className="px-2 py-1 text-xs font-medium text-[#5C606A] hover:text-[#111318] cursor-pointer"
                            >
                              −
                            </button>
                            <input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) =>
                                updateQuantity(item.product_id, e.target.value)
                              }
                              className="w-11 text-center text-xs font-mono font-medium text-[#111318] tabular-nums focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateQuantity(item.product_id, item.quantity + 1)
                              }
                              className="px-2 py-1 text-xs font-medium text-[#5C606A] hover:text-[#111318] cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.product_id)}
                            className="p-1 text-[#5C606A] hover:text-red-600 rounded transition-colors cursor-pointer"
                            aria-label="Quitar ítem"
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              close
                            </span>
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-[6px] bg-[#F7F7F4] border border-[#E4E4DF]">
              <span className="material-symbols-outlined text-[16px] text-[#1D4ED8] mt-0.5 shrink-0">
                lock
              </span>
              <p className="text-xs text-[#5C606A] leading-relaxed">
                La transacción descuenta inventario de forma atómica y encola la
                notificación. Si pides más del stock disponible, PostgreSQL hace rollback.
              </p>
            </div>

            <div className="pt-2 border-t border-[#E4E4DF] space-y-4">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium text-[#5C606A]">
                  Total del pedido
                </span>
                <span className="font-display font-bold text-2xl tracking-tight text-[#111318] tabular-nums">
                  {formatCurrency(cartTotal)}
                </span>
              </div>
              <button
                type="submit"
                disabled={submittingOrder || cartItems.length === 0}
                className="w-full py-3 px-4 bg-[#1D4ED8] hover:bg-[#1e40af] disabled:opacity-50 text-white text-sm font-semibold rounded-[6px] transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  check_circle
                </span>
                <span>
                  {submittingOrder
                    ? 'Procesando transacción...'
                    : 'Confirmar Pedido Transaccional'}
                </span>
              </button>
            </div>
          </form>
        </aside>
      </div>

      {/* Modal: Crear / Editar Producto */}
      {showProductModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white border border-[#E4E4DF] rounded-[8px] p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E4E4DF] pb-3">
              <h3 className="font-display font-bold text-lg text-[#111318]">
                {editingProduct ? 'Editar Producto' : 'Nuevo Producto'}
              </h3>
              <button
                type="button"
                onClick={closeProductModal}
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
                  placeholder='Ej. SSD NVMe 1TB'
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

              <div className="grid grid-cols-2 gap-3">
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
                <div className="flex items-center justify-between">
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
                  onClick={closeProductModal}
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
      )}
    </div>
  )
}
