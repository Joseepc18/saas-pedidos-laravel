import { useMemo, useState } from 'react'
import { formatCurrency } from '../../utils/formatters'

export default function NewOrderModal({ products, onCreateOrder, onClose }) {
  const [customerName, setCustomerName] = useState('')
  const [pickerQuery, setPickerQuery] = useState('')
  const [cartItems, setCartItems] = useState([])
  const [submittingOrder, setSubmittingOrder] = useState(false)
  const [orderError, setOrderError] = useState('')

  const pickerProducts = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q),
    )
  }, [products, pickerQuery])

  const cartTotal = useMemo(
    () =>
      cartItems.reduce(
        (sum, it) => sum + Number(it.price) * Number(it.quantity),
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

  function updateCartQty(productId, nextQty) {
    setOrderError('')
    const parsed = Math.max(1, Number(nextQty) || 1)
    setCartItems((prev) =>
      prev.map((it) =>
        it.product_id === productId ? { ...it, quantity: parsed } : it,
      ),
    )
  }

  function removeCartItem(productId) {
    setOrderError('')
    setCartItems((prev) => prev.filter((it) => it.product_id !== productId))
  }

  async function handleConfirmManualOrder(e) {
    e.preventDefault()
    if (!customerName.trim()) {
      setOrderError('Ingresa el nombre del cliente.')
      return
    }
    if (cartItems.length === 0) {
      setOrderError('Añade al menos un producto al pedido.')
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
      onClose()
    } catch (err) {
      setOrderError(err.message || 'No se pudo procesar el pedido.')
    } finally {
      setSubmittingOrder(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-4xl bg-white border border-[#E4E4DF] rounded-[8px] shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-[#E4E4DF] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <h3 className="font-display font-bold text-lg text-[#111318]">
              Nuevo Pedido Manual
            </h3>
            <span className="px-2 py-0.5 text-[11px] font-mono bg-[#F7F7F4] border border-[#E4E4DF] text-[#5C606A] rounded">
              ACID TX
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#5C606A] hover:text-[#111318] cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-[54fr_46fr] gap-6">
          {/* Left: Product Picker */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#111318]">
                Seleccionar productos del catálogo
              </span>
              <span className="font-mono text-[11px] text-[#5C606A]">
                {pickerProducts.length} SKUs
              </span>
            </div>

            <div className="relative">
              <span className="material-symbols-outlined text-[16px] text-[#5C606A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                search
              </span>
              <input
                type="text"
                value={pickerQuery}
                onChange={(e) => setPickerQuery(e.target.value)}
                placeholder="Buscar producto o SKU..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#F7F7F4] border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
              />
            </div>

            <div className="border border-[#E4E4DF] rounded-[6px] divide-y divide-[#E4E4DF] max-h-80 overflow-y-auto">
              {pickerProducts.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#5C606A]">
                  No hay productos disponibles.
                </div>
              ) : (
                pickerProducts.map((product) => {
                  const stock = Number(product.stock)
                  return (
                    <div
                      key={product.id}
                      className="p-3 flex items-center justify-between gap-3 hover:bg-[#F7F7F4]/60"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {product.image_url ? (
                          <img
                            src={product.image_url}
                            alt={product.name}
                            className="w-10 h-7 rounded object-cover border border-[#E4E4DF] shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-7 rounded border border-[#E4E4DF] bg-[#F7F7F4] flex items-center justify-center text-[#5C606A] shrink-0">
                            <span className="material-symbols-outlined text-[14px]">
                              devices
                            </span>
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#111318] truncate">
                            {product.name}
                          </p>
                          <p className="font-mono text-[11px] text-[#5C606A]">
                            {product.sku} · {formatCurrency(product.price)} ·{' '}
                            <span
                              className={
                                stock === 0
                                  ? 'text-red-600'
                                  : stock <= 5
                                    ? 'text-amber-700'
                                    : 'text-emerald-700'
                              }
                            >
                              {stock} uds
                            </span>
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => addToCart(product)}
                        className="px-2.5 py-1 text-xs font-medium text-[#1D4ED8] hover:bg-blue-50 border border-[#E4E4DF] hover:border-[#1D4ED8] rounded-[6px] shrink-0 cursor-pointer"
                      >
                        + Añadir
                      </button>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          {/* Right: Customer + Cart Summary */}
          <form
            onSubmit={handleConfirmManualOrder}
            className="space-y-4 flex flex-col justify-between"
          >
            <div className="space-y-4">
              {orderError && (
                <div className="flex items-start gap-2 rounded-[6px] border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                  <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5">
                    error
                  </span>
                  <span>{orderError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="manual-order-customer"
                  className="block text-xs font-medium text-[#5C606A]"
                >
                  Nombre del cliente
                </label>
                <input
                  id="manual-order-customer"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ej. Roberto Silva"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E4E4DF] rounded-[6px] text-[#111318] focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#5C606A]">
                    Ítems del pedido
                  </span>
                  <span className="font-mono text-xs text-[#5C606A]">
                    {cartItems.length}{' '}
                    {cartItems.length === 1 ? 'línea' : 'líneas'}
                  </span>
                </div>

                {cartItems.length === 0 ? (
                  <div className="p-5 text-center rounded-[6px] border border-dashed border-[#E4E4DF] bg-[#F7F7F4]/50 text-xs text-[#5C606A]">
                    Selecciona uno o más productos de la lista de la izquierda.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E4E4DF] border border-[#E4E4DF] rounded-[6px] bg-[#F7F7F4]/40 max-h-48 overflow-y-auto">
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
                          className="p-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#111318] truncate">
                              {item.name}
                            </p>
                            <p className="font-mono text-xs font-semibold text-[#111318] tabular-nums">
                              {formatCurrency(item.price * item.quantity)}
                              {exceedsStock && (
                                <span className="ml-1.5 text-[10px] text-amber-700 font-normal">
                                  (supera stock: {availableStock})
                                </span>
                              )}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <div className="inline-flex items-center border border-[#E4E4DF] rounded bg-white">
                              <button
                                type="button"
                                onClick={() =>
                                  updateCartQty(
                                    item.product_id,
                                    item.quantity - 1,
                                  )
                                }
                                className="px-2 py-0.5 text-xs text-[#5C606A] hover:text-[#111318] cursor-pointer"
                              >
                                −
                              </button>
                              <input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) =>
                                  updateCartQty(item.product_id, e.target.value)
                                }
                                className="w-10 text-center text-xs font-mono focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateCartQty(
                                    item.product_id,
                                    item.quantity + 1,
                                  )
                                }
                                className="px-2 py-0.5 text-xs text-[#5C606A] hover:text-[#111318] cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeCartItem(item.product_id)}
                              className="p-1 text-[#5C606A] hover:text-red-600 cursor-pointer"
                              aria-label="Quitar ítem"
                            >
                              <span className="material-symbols-outlined text-[15px]">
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

              <div className="flex items-start gap-2 p-2.5 rounded-[6px] bg-[#F7F7F4] border border-[#E4E4DF]">
                <span className="material-symbols-outlined text-[15px] text-[#1D4ED8] mt-0.5 shrink-0">
                  lock
                </span>
                <p className="text-[11px] text-[#5C606A] leading-relaxed">
                  Descuenta stock de forma atómica con bloqueo de fila y encola
                  la notificación. Si falta stock, PostgreSQL hace rollback.
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E4E4DF] space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-[#5C606A]">
                  Total del pedido
                </span>
                <span className="font-display font-bold text-2xl tabular-nums text-[#111318]">
                  {formatCurrency(cartTotal)}
                </span>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-[#5C606A] hover:text-[#111318] border border-[#E4E4DF] rounded-[6px] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingOrder || cartItems.length === 0}
                  className="px-4 py-2 bg-[#1D4ED8] hover:bg-[#1e40af] disabled:opacity-50 text-white text-xs font-semibold rounded-[6px] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    check_circle
                  </span>
                  <span>
                    {submittingOrder
                      ? 'Procesando...'
                      : 'Confirmar Pedido Transaccional'}
                  </span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
