import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  api,
  formatCurrency,
  formatDateTime,
  formatOrderCode,
} from '../api/client'
import { getCentralAppUrl, getTenantAdminUrl } from '../utils/tenantHost'

const STATUS_META = {
  pendiente: { label: 'Pendiente', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
  pagado: { label: 'Pagado', badge: 'bg-blue-50 text-blue-800 border-blue-200' },
  procesando: { label: 'Procesando', badge: 'bg-teal-50 text-teal-800 border-teal-200' },
  enviado: { label: 'Enviado', badge: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  cancelado: { label: 'Cancelado', badge: 'bg-red-50 text-red-700 border-red-200' },
}

const FLOW_STEPS = ['pendiente', 'pagado', 'procesando', 'enviado']

export default function StorefrontView({ slug }) {
  const [store, setStore] = useState(null)
  const [notFoundError, setNotFoundError] = useState('')
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('shop')
  const [searchQuery, setSearchQuery] = useState('')

  // Cart & Checkout
  const [cart, setCart] = useState([])
  const [customerName, setCustomerName] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('tarjeta_simulada')
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242')
  const [submitting, setSubmitting] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const [lastCreatedOrder, setLastCreatedOrder] = useState(null)

  // Tracking
  const [trackEmail, setTrackEmail] = useState('')
  const [trackedOrders, setTrackedOrders] = useState(null)
  const [trackingLoading, setTrackingLoading] = useState(false)
  const [trackingError, setTrackingError] = useState('')

  const loadStore = useCallback(async () => {
    setLoading(true)
    setNotFoundError('')
    try {
      const data = await api.getStorefront(slug)
      setStore(data)
    } catch (err) {
      setNotFoundError(err.message || `No se encontró la tienda "${slug}".`)
    } finally {
      setLoading(false)
    }
  }, [slug])

  useEffect(() => {
    loadStore()
  }, [loadStore])

  const products = store?.products || []
  const demoCustomers = store?.customers || []

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q),
    )
  }, [products, searchQuery])

  const cartTotal = useMemo(
    () => cart.reduce((sum, it) => sum + Number(it.price) * Number(it.quantity), 0),
    [cart],
  )

  function addToCart(product) {
    setCheckoutError('')
    setLastCreatedOrder(null)
    setCart((prev) => {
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

  function updateQty(productId, qty) {
    setCheckoutError('')
    const parsed = Math.max(1, Number(qty) || 1)
    setCart((prev) =>
      prev.map((it) =>
        it.product_id === productId ? { ...it, quantity: parsed } : it,
      ),
    )
  }

  function removeItem(productId) {
    setCheckoutError('')
    setCart((prev) => prev.filter((it) => it.product_id !== productId))
  }

  const runTrackOrders = useCallback(
    async (emailToQuery) => {
      const cleanEmail = emailToQuery.trim()
      if (!cleanEmail) return
      setTrackingError('')
      setTrackingLoading(true)
      try {
        const res = await api.trackStorefrontOrders(slug, cleanEmail)
        setTrackedOrders(res.data || [])
      } catch (err) {
        setTrackingError(err.message || 'No se pudieron consultar los pedidos.')
      } finally {
        setTrackingLoading(false)
      }
    },
    [slug],
  )

  async function handleCheckout(e) {
    e.preventDefault()
    if (cart.length === 0) {
      setCheckoutError('Agrega al menos un producto al carrito.')
      return
    }
    setCheckoutError('')
    setSubmitting(true)
    try {
      const res = await api.placeStorefrontOrder(slug, {
        customer_name: customerName.trim(),
        customer_email: customerEmail.trim(),
        payment_method: paymentMethod,
        card_number: paymentMethod === 'tarjeta_simulada' ? cardNumber : null,
        items: cart.map((it) => ({
          product_id: it.product_id,
          quantity: it.quantity,
        })),
      })
      setLastCreatedOrder(res.data)
      setCart([])
      setTrackEmail(customerEmail.trim())
      await loadStore()
    } catch (err) {
      setCheckoutError(err.message || 'No se pudo completar el pedido.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading && !store) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F7F4] font-mono text-sm text-[#5C606A]">
        Cargando tienda {slug}.localhost...
      </div>
    )
  }

  if (notFoundError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F7F4] p-6">
        <div className="max-w-md w-full bg-white border border-[#E4E4DF] rounded-[8px] p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-[8px] bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
            <span className="material-symbols-outlined">storefront</span>
          </div>
          <h1 className="font-display text-xl font-bold text-[#111318]">
            Tienda no encontrada
          </h1>
          <p className="text-sm text-[#5C606A]">{notFoundError}</p>
          <p className="font-mono text-xs text-zinc-500">
            Subdominio consultado: {slug}.localhost
          </p>
          <a
            href={getCentralAppUrl()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[6px] bg-[#111318] text-white text-xs font-semibold hover:bg-[#1f232c]"
          >
            Ir a la plataforma central
          </a>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#111318] flex flex-col">
      {/* Top Storefront Navbar */}
      <header className="sticky top-0 z-20 bg-[#111318] text-white border-b border-[#232730]">
        <div className="max-w-[1380px] mx-auto px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-[6px] bg-[#1D4ED8] flex items-center justify-center">
              <span className="material-symbols-outlined text-[18px]">storefront</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display font-bold text-base tracking-tight">
                  {store.tenant.name}
                </span>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white/10 text-blue-300">
                  {store.tenant.slug}.localhost
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Tienda pública de clientes · Pago simulado y seguimiento en vivo
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex p-1 rounded-[6px] bg-white/5 border border-white/10">
              <button
                type="button"
                onClick={() => setTab('shop')}
                className={`px-3 py-1.5 rounded-[4px] text-xs font-medium transition-colors cursor-pointer ${
                  tab === 'shop'
                    ? 'bg-[#1D4ED8] text-white'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                Tienda ({products.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('track')
                  if (trackEmail) runTrackOrders(trackEmail)
                }}
                className={`px-3 py-1.5 rounded-[4px] text-xs font-medium transition-colors cursor-pointer ${
                  tab === 'track'
                    ? 'bg-[#1D4ED8] text-white'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                Mis Pedidos
              </button>
            </div>

            <a
              href={getTenantAdminUrl(store.tenant.slug)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[6px] border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-zinc-200 transition-colors"
            >
              <span className="material-symbols-outlined text-[15px]">
                admin_panel_settings
              </span>
              <span>Panel del dueño</span>
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-[1380px] w-full mx-auto px-6 py-7 flex-1">
        {tab === 'shop' ? (
          <div className="grid grid-cols-1 lg:grid-cols-[62fr_38fr] gap-6 items-start">
            {/* Catalog Grid */}
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#111318]">
                    Catálogo de {store.tenant.name}
                  </h1>
                  <p className="text-sm text-[#5C606A]">
                    Stock verificado en tiempo real en PostgreSQL
                  </p>
                </div>
                <div className="relative w-full sm:w-64">
                  <span className="material-symbols-outlined text-[18px] text-[#5C606A] absolute left-3 top-1/2 -translate-y-1/2">
                    search
                  </span>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar producto o SKU..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-10 text-center text-sm text-[#5C606A]">
                  Esta tienda todavía no tiene productos publicados. Agrega productos desde el{' '}
                  <a
                    href={getCentralAppUrl()}
                    className="text-[#1D4ED8] font-medium hover:underline"
                  >
                    Panel del dueño
                  </a>
                  .
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {filteredProducts.map((product) => {
                    const stock = Number(product.stock)
                    const badgeStyle =
                      stock === 0
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : stock <= 5
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200'

                    return (
                      <article
                        key={product.id}
                        className="bg-white border border-[#E4E4DF] rounded-[8px] p-5 flex flex-col justify-between gap-4 hover:border-[#1D4ED8]/60 transition-colors"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] text-[#5C606A] bg-[#F7F7F4] border border-[#E4E4DF] px-2 py-0.5 rounded">
                              {product.sku}
                            </span>
                            <span
                              className={`text-[11px] font-medium px-2 py-0.5 rounded border ${badgeStyle}`}
                            >
                              {stock === 0 ? 'Agotado' : `${stock} disponibles`}
                            </span>
                          </div>
                          <h2 className="font-display font-semibold text-base text-[#111318]">
                            {product.name}
                          </h2>
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-[#E4E4DF]">
                          <span className="font-display font-bold text-xl tabular-nums text-[#111318]">
                            {formatCurrency(product.price)}
                          </span>
                          <button
                            type="button"
                            disabled={stock === 0}
                            onClick={() => addToCart(product)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[6px] bg-[#111318] hover:bg-[#1D4ED8] disabled:opacity-40 text-white text-xs font-medium transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]">
                              add_shopping_cart
                            </span>
                            <span>Agregar</span>
                          </button>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </section>

            {/* Checkout + Simulated Payment */}
            <aside className="bg-white border border-[#E4E4DF] rounded-[8px] p-5 space-y-5 sticky top-24">
              <div className="flex items-center justify-between border-b border-[#E4E4DF] pb-4">
                <div>
                  <h2 className="font-display font-bold text-lg text-[#111318]">
                    Tu Carrito y Pago
                  </h2>
                  <p className="text-xs text-[#5C606A]">
                    Checkout con pasarela de pago simulada
                  </p>
                </div>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#F7F7F4] border border-[#E4E4DF] text-[#5C606A]">
                  {cart.reduce((s, i) => s + i.quantity, 0)} uds
                </span>
              </div>

              {lastCreatedOrder && (
                <div className="rounded-[6px] border border-emerald-200 bg-emerald-50 p-4 space-y-2 text-xs text-emerald-900">
                  <div className="flex items-center gap-1.5 font-semibold text-sm">
                    <span className="material-symbols-outlined text-[18px] text-emerald-700">
                      verified
                    </span>
                    <span>
                      Pedido {formatOrderCode(lastCreatedOrder.id)} confirmado
                    </span>
                  </div>
                  <p>
                    Estado: <strong className="uppercase">{lastCreatedOrder.status}</strong>{' '}
                    · Total: <strong>{formatCurrency(lastCreatedOrder.total)}</strong>
                  </p>
                  {lastCreatedOrder.payment_reference && (
                    <p className="font-mono text-[11px]">
                      Ref. Pago: {lastCreatedOrder.payment_reference}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setTab('track')
                      runTrackOrders(lastCreatedOrder.customer_email || trackEmail)
                    }}
                    className="mt-1 inline-flex items-center gap-1 font-semibold text-emerald-800 underline cursor-pointer"
                  >
                    Ver seguimiento y notificación en Mis Pedidos →
                  </button>
                </div>
              )}

              {checkoutError && (
                <div className="flex items-start gap-2 rounded-[6px] border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                  <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5">
                    error
                  </span>
                  <span>{checkoutError}</span>
                </div>
              )}

              {/* Cart Items */}
              {cart.length === 0 ? (
                <div className="p-5 text-center rounded-[6px] border border-dashed border-[#E4E4DF] bg-[#F7F7F4]/50 text-xs text-[#5C606A]">
                  Agrega productos del catálogo para realizar tu pedido.
                </div>
              ) : (
                <div className="divide-y divide-[#E4E4DF] border border-[#E4E4DF] rounded-[6px] bg-[#F7F7F4]/40">
                  {cart.map((item) => (
                    <div
                      key={item.product_id}
                      className="p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#111318] truncate">
                          {item.name}
                        </p>
                        <p className="font-mono text-xs text-[#5C606A] tabular-nums">
                          {formatCurrency(item.price * item.quantity)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="inline-flex items-center border border-[#E4E4DF] rounded bg-white">
                          <button
                            type="button"
                            onClick={() => updateQty(item.product_id, item.quantity - 1)}
                            className="px-2 py-0.5 text-xs text-[#5C606A] hover:text-[#111318] cursor-pointer"
                          >
                            −
                          </button>
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => updateQty(item.product_id, e.target.value)}
                            className="w-10 text-center text-xs font-mono focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => updateQty(item.product_id, item.quantity + 1)}
                            className="px-2 py-0.5 text-xs text-[#5C606A] hover:text-[#111318] cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.product_id)}
                          className="p-1 text-[#5C606A] hover:text-red-600 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">close</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleCheckout} className="space-y-4">
                {demoCustomers.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-mono uppercase text-[#5C606A]">
                      Autocompletar cliente existente:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {demoCustomers.slice(0, 3).map((c) => (
                        <button
                          key={c.email}
                          type="button"
                          onClick={() => {
                            setCustomerName(c.name)
                            setCustomerEmail(c.email)
                          }}
                          className="px-2 py-1 rounded text-[11px] bg-[#F7F7F4] hover:bg-blue-50 border border-[#E4E4DF] hover:border-[#1D4ED8] text-[#111318] cursor-pointer"
                        >
                          {c.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#5C606A] mb-1">
                      Tu nombre
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Juan Pérez"
                      className="w-full px-3 py-2 text-sm border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C606A] mb-1">
                      Tu correo (seguimiento)
                    </label>
                    <input
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="juan@cliente.test"
                      className="w-full px-3 py-2 text-sm border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                </div>

                {/* Payment Method */}
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-[#5C606A]">
                    Método de pago
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('tarjeta_simulada')}
                      className={`p-2.5 rounded-[6px] border text-left text-xs transition-colors cursor-pointer ${
                        paymentMethod === 'tarjeta_simulada'
                          ? 'border-[#1D4ED8] bg-blue-50/50 text-[#111318] font-semibold'
                          : 'border-[#E4E4DF] text-[#5C606A]'
                      }`}
                    >
                      Tarjeta (Simulada)
                      <span className="block font-normal text-[10px] text-[#5C606A] mt-0.5">
                        Aprueba y marca Pagado
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('contra_entrega')}
                      className={`p-2.5 rounded-[6px] border text-left text-xs transition-colors cursor-pointer ${
                        paymentMethod === 'contra_entrega'
                          ? 'border-[#1D4ED8] bg-blue-50/50 text-[#111318] font-semibold'
                          : 'border-[#E4E4DF] text-[#5C606A]'
                      }`}
                    >
                      Contra entrega
                      <span className="block font-normal text-[10px] text-[#5C606A] mt-0.5">
                        Entra como Pendiente
                      </span>
                    </button>
                  </div>
                </div>

                {paymentMethod === 'tarjeta_simulada' && (
                  <div className="p-3 rounded-[6px] bg-[#F7F7F4] border border-[#E4E4DF] space-y-2">
                    <label className="block text-[11px] font-mono uppercase text-[#5C606A]">
                      Número de tarjeta demo
                    </label>
                    <input
                      type="text"
                      required
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCardNumber('4242 4242 4242 4242')}
                        className="px-2 py-0.5 rounded text-[11px] bg-emerald-50 border border-emerald-200 text-emerald-800 cursor-pointer"
                      >
                        Aprobada (4242)
                      </button>
                      <button
                        type="button"
                        onClick={() => setCardNumber('4242 4242 4242 0000')}
                        className="px-2 py-0.5 rounded text-[11px] bg-red-50 border border-red-200 text-red-700 cursor-pointer"
                      >
                        Rechazada (0000)
                      </button>
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-[#E4E4DF] space-y-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-medium text-[#5C606A]">Total a pagar</span>
                    <span className="font-display font-bold text-2xl tabular-nums text-[#111318]">
                      {formatCurrency(cartTotal)}
                    </span>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting || cart.length === 0}
                    className="w-full py-3 px-4 rounded-[6px] bg-[#1D4ED8] hover:bg-[#1e40af] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {submitting
                      ? 'Procesando...'
                      : paymentMethod === 'tarjeta_simulada'
                        ? 'Pagar y Confirmar Pedido'
                        : 'Confirmar Pedido'}
                  </button>
                </div>
              </form>
            </aside>
          </div>
        ) : (
          /* Customer Order Tracking Tab */
          <section className="max-w-4xl mx-auto space-y-6">
            <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-6 space-y-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#111318]">
                  Seguimiento de Pedidos — {store.tenant.name}
                </h1>
                <p className="text-sm text-[#5C606A] mt-0.5">
                  Ingresa tu correo para consultar el estado en vivo de tus pedidos en esta tienda.
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  runTrackOrders(trackEmail)
                }}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <input
                  type="email"
                  required
                  value={trackEmail}
                  onChange={(e) => setTrackEmail(e.target.value)}
                  placeholder="Ej. juan@cliente.test"
                  className="flex-1 px-3.5 py-2.5 text-sm border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                />
                <button
                  type="submit"
                  disabled={trackingLoading}
                  className="px-5 py-2.5 rounded-[6px] bg-[#111318] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {trackingLoading ? 'Buscando...' : 'Consultar pedidos'}
                </button>
              </form>

              {demoCustomers.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="font-mono text-[11px] text-[#5C606A]">
                    Clientes en esta tienda:
                  </span>
                  {demoCustomers.map((c) => (
                    <button
                      key={c.email}
                      type="button"
                      onClick={() => {
                        setTrackEmail(c.email)
                        runTrackOrders(c.email)
                      }}
                      className="px-2.5 py-1 rounded-[5px] text-xs bg-[#F7F7F4] hover:bg-blue-50 border border-[#E4E4DF] hover:border-[#1D4ED8] text-[#111318] cursor-pointer"
                    >
                      {c.name} <span className="font-mono text-[11px] text-[#5C606A]">({c.email})</span>
                    </button>
                  ))}
                </div>
              )}

              {trackingError && (
                <div className="rounded-[6px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {trackingError}
                </div>
              )}
            </div>

            {trackedOrders !== null && (
              <div className="space-y-4">
                {trackedOrders.length === 0 ? (
                  <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-8 text-center text-sm text-[#5C606A]">
                    No se encontraron pedidos para <strong>{trackEmail}</strong> en{' '}
                    {store.tenant.name}.
                  </div>
                ) : (
                  trackedOrders.map((order) => {
                    const meta = STATUS_META[order.status] || STATUS_META.pendiente
                    const currentIdx = FLOW_STEPS.indexOf(order.status)

                    return (
                      <article
                        key={order.id}
                        className="bg-white border border-[#E4E4DF] rounded-[8px] p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4DF] pb-3">
                          <div className="flex items-center gap-2.5">
                            <span className="font-mono font-bold text-sm text-[#1D4ED8]">
                              {formatOrderCode(order.id)}
                            </span>
                            <span className="font-semibold text-sm text-[#111318]">
                              {order.customer_name}
                            </span>
                            {order.payment_reference && (
                              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#F7F7F4] border border-[#E4E4DF] text-[#5C606A]">
                                {order.payment_reference}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2.5 py-0.5 rounded text-xs font-medium border ${meta.badge}`}
                            >
                              {meta.label}
                            </span>
                            <span className="font-display font-bold text-base tabular-nums">
                              {formatCurrency(order.total)}
                            </span>
                          </div>
                        </div>

                        {order.status === 'cancelado' ? (
                          <div className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-700">
                            Pedido cancelado.
                          </div>
                        ) : (
                          <div className="grid grid-cols-4 gap-2 text-center">
                            {FLOW_STEPS.map((step, idx) => (
                              <div
                                key={step}
                                className={`p-2 rounded-[6px] border text-xs font-medium ${
                                  idx === currentIdx
                                    ? 'bg-blue-50 border-[#1D4ED8] text-[#1D4ED8] font-semibold'
                                    : idx < currentIdx
                                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                      : 'bg-[#F7F7F4] border-[#E4E4DF] text-[#5C606A]'
                                }`}
                              >
                                {STATUS_META[step].label}
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="divide-y divide-[#E4E4DF] border border-[#E4E4DF] rounded-[6px]">
                          {(order.items || []).map((it) => (
                            <div
                              key={it.id}
                              className="px-3 py-2 flex items-center justify-between text-xs"
                            >
                              <span>
                                <strong>{it.product_name}</strong>{' '}
                                <span className="font-mono text-[#5C606A]">
                                  ({it.product_sku}) ×{it.quantity}
                                </span>
                              </span>
                              <span className="font-mono font-medium tabular-nums">
                                {formatCurrency(it.subtotal)}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="flex items-center justify-between text-xs text-[#5C606A]">
                          <span>
                            Método:{' '}
                            <strong>
                              {order.payment_method === 'tarjeta_simulada'
                                ? 'Tarjeta simulada'
                                : 'Contra entrega'}
                            </strong>
                          </span>
                          <span>
                            Notificación:{' '}
                            {order.notified_at ? (
                              <strong className="text-emerald-700">
                                Enviada ({formatDateTime(order.notified_at)})
                              </strong>
                            ) : (
                              <strong>En cola de envío</strong>
                            )}
                          </span>
                        </div>
                      </article>
                    )
                  })
                )}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  )
}
