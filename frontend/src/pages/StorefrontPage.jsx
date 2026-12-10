import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, getCustomerToken, setCustomerToken } from '../api/client'
import CartPanel from '../components/storefront/CartPanel'
import CustomerAuthModal from '../components/storefront/CustomerAuthModal'
import MyOrdersList from '../components/storefront/MyOrdersList'
import { formatCurrency } from '../utils/formatters'
import { getTenantHostLabel } from '../utils/tenantHost'

export default function StorefrontPage({ slug }) {
  const [store, setStore] = useState(null)
  const [notFoundError, setNotFoundError] = useState('')
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('shop')
  const [searchQuery, setSearchQuery] = useState('')

  // Customer session isolated to this subdomain
  const [customer, setCustomer] = useState(null)
  const [authModalMode, setAuthModalMode] = useState(null) // 'login' | 'register' | null

  // Cart & Simulated Payment
  const [cart, setCart] = useState([])
  const [paymentMethod, setPaymentMethod] = useState('tarjeta_simulada')
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242')
  const [submitting, setSubmitting] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const [lastCreatedOrder, setLastCreatedOrder] = useState(null)

  // Customer's own orders
  const [myOrders, setMyOrders] = useState([])
  const [loadingOrders, setLoadingOrders] = useState(false)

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

  const loadMyOrders = useCallback(async () => {
    if (!getCustomerToken()) {
      setMyOrders([])
      return
    }
    setLoadingOrders(true)
    try {
      const res = await api.getCustomerOrders(slug)
      setMyOrders(res.data || [])
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        setCustomerToken(null)
        setCustomer(null)
        setMyOrders([])
        setLastCreatedOrder(null)
      }
    } finally {
      setLoadingOrders(false)
    }
  }, [slug])

  useEffect(() => {
    loadStore()
  }, [loadStore])

  useEffect(() => {
    if (!getCustomerToken()) return
    api
      .customerMe(slug)
      .then((data) => {
        setCustomer(data.user)
        loadMyOrders()
      })
      .catch(() => {
        setCustomerToken(null)
        setCustomer(null)
      })
  }, [slug, loadMyOrders])

  const products = store?.products || []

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

  async function handleSubmitAuth(mode, credentials) {
    const data =
      mode === 'register'
        ? await api.customerRegister(slug, credentials)
        : await api.customerLogin(slug, credentials.email, credentials.password)

    setCustomerToken(data.token)
    setCustomer(data.user)
    setLastCreatedOrder(null)
    setCheckoutError('')
    await loadMyOrders()
  }

  async function handleCustomerLogout() {
    try {
      await api.customerLogout(slug)
    } catch {
      // ignore if already revoked
    } finally {
      setCustomerToken(null)
      setCustomer(null)
      setMyOrders([])
      setLastCreatedOrder(null)
      setCart([])
      setCheckoutError('')
      setTab('shop')
    }
  }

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

  async function handleCheckout(e) {
    e.preventDefault()
    if (!customer) {
      setAuthModalMode('login')
      return
    }
    if (cart.length === 0) {
      setCheckoutError('Agrega al menos un producto al carrito.')
      return
    }
    setCheckoutError('')
    setSubmitting(true)
    try {
      const res = await api.placeCustomerOrder(slug, {
        payment_method: paymentMethod,
        card_number: paymentMethod === 'tarjeta_simulada' ? cardNumber : null,
        items: cart.map((it) => ({
          product_id: it.product_id,
          quantity: it.quantity,
        })),
      })
      setLastCreatedOrder(res.data)
      setCart([])
      await Promise.all([loadStore(), loadMyOrders()])
      setTimeout(() => {
        loadMyOrders()
      }, 2500)
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        setCustomerToken(null)
        setCustomer(null)
        setLastCreatedOrder(null)
        setAuthModalMode('login')
      } else {
        setCheckoutError(err.message || 'No se pudo completar el pedido.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (loading && !store) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F7F4] font-mono text-sm text-[#5C606A]">
        Cargando tienda {getTenantHostLabel(slug)}...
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
            Tienda no disponible
          </h1>
          <p className="text-sm text-[#5C606A]">{notFoundError}</p>
          <p className="font-mono text-xs text-zinc-500">
            {getTenantHostLabel(slug)}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#111318] flex flex-col">
      {/* Top Storefront Navbar (pure customer view — zero admin links) */}
      <header className="sticky top-0 z-20 bg-[#111318] text-white border-b border-[#232730]">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            {store.tenant.logo_url ? (
              <img
                src={store.tenant.logo_url}
                alt={store.tenant.name}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-[7px] object-cover border border-white/15 bg-white/10 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-[7px] bg-[#1D4ED8] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px] sm:text-[19px]">
                  storefront
                </span>
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display font-bold text-sm sm:text-base tracking-tight truncate">
                  {store.tenant.name}
                </span>
                <span className="hidden md:inline-block font-mono text-[11px] px-2 py-0.5 rounded bg-white/10 text-blue-300 shrink-0">
                  {getTenantHostLabel(store.tenant.slug)}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">Tienda oficial en línea</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto justify-between sm:justify-end">
            <div className="flex p-1 rounded-[6px] bg-white/5 border border-white/10">
              <button
                type="button"
                onClick={() => setTab('shop')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-[4px] text-xs font-medium transition-colors cursor-pointer ${
                  tab === 'shop'
                    ? 'bg-[#1D4ED8] text-white'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                Catálogo ({products.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!customer) {
                    setAuthModalMode('login')
                    return
                  }
                  setTab('orders')
                  loadMyOrders()
                }}
                className={`px-2.5 sm:px-3 py-1.5 rounded-[4px] text-xs font-medium transition-colors cursor-pointer ${
                  tab === 'orders'
                    ? 'bg-[#1D4ED8] text-white'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                Mis Pedidos{customer ? ` (${myOrders.length})` : ''}
              </button>
            </div>

            {customer ? (
              <div className="flex items-center gap-2 sm:gap-2.5 sm:pl-2 sm:border-l sm:border-white/10">
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-semibold text-white leading-tight">
                    {customer.name}
                  </p>
                  <p className="font-mono text-[10px] text-zinc-400">
                    {customer.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCustomerLogout}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] border border-white/15 bg-white/5 hover:bg-white/10 text-xs text-zinc-200 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[15px]">logout</span>
                  <span>Salir</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2 sm:pl-2 sm:border-l sm:border-white/10">
                <button
                  type="button"
                  onClick={() => setAuthModalMode('login')}
                  className="px-2.5 sm:px-3 py-1.5 rounded-[6px] border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-zinc-200 cursor-pointer"
                >
                  Iniciar sesión
                </button>
                <button
                  type="button"
                  onClick={() => setAuthModalMode('register')}
                  className="px-2.5 sm:px-3 py-1.5 rounded-[6px] bg-[#1D4ED8] hover:bg-[#1e40af] text-xs font-semibold text-white cursor-pointer"
                >
                  Crear cuenta
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 flex-1">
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
                    Stock actualizado en tiempo real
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
                  Esta tienda aún no tiene productos publicados.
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
                        className="bg-white border border-[#E4E4DF] rounded-[8px] overflow-hidden flex flex-col justify-between hover:border-[#1D4ED8]/60 transition-colors"
                      >
                        <div className="aspect-[16/10] w-full bg-[#F1F5F9] border-b border-[#E4E4DF] flex items-center justify-center overflow-hidden">
                          {product.image_url ? (
                            <img
                              src={product.image_url}
                              alt={product.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="material-symbols-outlined text-[42px] text-slate-400">
                              devices
                            </span>
                          )}
                        </div>

                        <div className="p-4 flex flex-col justify-between gap-4 flex-1">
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
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </section>

            <CartPanel
              tenantName={store.tenant.name}
              customer={customer}
              cart={cart}
              cartTotal={cartTotal}
              paymentMethod={paymentMethod}
              cardNumber={cardNumber}
              submitting={submitting}
              checkoutError={checkoutError}
              lastCreatedOrder={lastCreatedOrder}
              onUpdateQty={updateQty}
              onRemoveItem={removeItem}
              onPaymentMethodChange={setPaymentMethod}
              onCardNumberChange={setCardNumber}
              onOpenAuthModal={setAuthModalMode}
              onGoToMyOrders={() => {
                setTab('orders')
                loadMyOrders()
              }}
              onCheckout={handleCheckout}
            />
          </div>
        ) : (
          <MyOrdersList
            tenantName={store.tenant.name}
            orders={myOrders}
            loading={loadingOrders}
            onRefresh={loadMyOrders}
            onGoToShop={() => setTab('shop')}
          />
        )}
      </main>

      {tab === 'shop' && cart.length > 0 && (
        <div className="lg:hidden fixed bottom-4 left-4 right-4 z-30">
          <a
            href="#storefront-cart"
            className="w-full flex items-center justify-between px-4 py-3 rounded-[8px] bg-[#111318] text-white shadow-xl border border-[#232730] text-xs font-semibold"
          >
            <span className="inline-flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-blue-400">
                shopping_cart
              </span>
              <span>
                Ver carrito ({cart.reduce((sum, item) => sum + item.quantity, 0)} uds)
              </span>
            </span>
            <span className="font-mono text-sm font-bold tabular-nums">
              {formatCurrency(cartTotal)}
            </span>
          </a>
        </div>
      )}

      {authModalMode && (
        <CustomerAuthModal
          tenant={store.tenant}
          initialMode={authModalMode}
          onSubmitAuth={handleSubmitAuth}
          onClose={() => setAuthModalMode(null)}
        />
      )}
    </div>
  )
}
