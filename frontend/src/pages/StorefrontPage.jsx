import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, getCustomerToken, setCustomerToken } from '../api/client'
import BottomNav from '../components/layout/BottomNav'
import CartPanel from '../components/storefront/CartPanel'
import CustomerAccountView from '../components/storefront/CustomerAccountView'
import CustomerAuthModal from '../components/storefront/CustomerAuthModal'
import MyOrdersList from '../components/storefront/MyOrdersList'
import ProductCard from '../components/storefront/ProductCard'
import StorefrontHeader from '../components/storefront/StorefrontHeader'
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

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 1024px)')
    const handleViewportChange = (event) => {
      if (event.matches) {
        setTab((current) =>
          current === 'cart' || current === 'account' ? 'shop' : current,
        )
      }
    }
    mediaQuery.addEventListener('change', handleViewportChange)
    return () => mediaQuery.removeEventListener('change', handleViewportChange)
  }, [])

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

  const cartCount = useMemo(
    () => cart.reduce((sum, it) => sum + Number(it.quantity), 0),
    [cart],
  )

  const cartQuantityByProductId = useMemo(() => {
    const map = new Map()
    for (const item of cart) {
      map.set(item.product_id, Number(item.quantity))
    }
    return map
  }, [cart])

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

  const openOrdersTab = () => {
    if (!customer) {
      setAuthModalMode('login')
      return
    }
    setTab('orders')
    loadMyOrders()
  }

  const storefrontBottomNavItems = [
    {
      id: 'shop',
      label: 'Inicio',
      icon: 'storefront',
      active: tab === 'shop',
      onClick: () => setTab('shop'),
    },
    {
      id: 'cart',
      label: 'Carrito',
      icon: 'shopping_cart',
      badge: cartCount,
      active: tab === 'cart',
      onClick: () => setTab('cart'),
    },
    {
      id: 'orders',
      label: 'Pedidos',
      icon: 'receipt_long',
      badge: customer ? myOrders.length : 0,
      active: tab === 'orders',
      onClick: openOrdersTab,
    },
    {
      id: 'account',
      label: customer ? 'Cuenta' : 'Entrar',
      icon: 'person',
      active: tab === 'account',
      onClick: () => {
        if (!customer) {
          setAuthModalMode('login')
          return
        }
        setTab('account')
      },
    },
  ]

  const cartPanelNode = (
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
      onGoToMyOrders={openOrdersTab}
      onCheckout={handleCheckout}
    />
  )

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#111318] flex flex-col">
      <StorefrontHeader
        tenant={store.tenant}
        tab={tab}
        productsCount={products.length}
        ordersCount={myOrders.length}
        customer={customer}
        onSelectShop={() => setTab('shop')}
        onSelectOrders={openOrdersTab}
        onOpenAuth={setAuthModalMode}
        onLogout={handleCustomerLogout}
      />

      <main className="max-w-[1380px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 flex-1 pb-24 lg:pb-8">
        {tab === 'shop' && (
          <div className="grid grid-cols-1 lg:grid-cols-[65fr_35fr] gap-5 sm:gap-6 items-start">
            {/* Compact Catalog Grid */}
            <section className="space-y-3.5 sm:space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
                <div className="flex items-baseline justify-between sm:block">
                  <h1 className="font-display text-lg sm:text-xl font-bold text-[#111318] tracking-tight">
                    Catálogo
                  </h1>
                  <p className="text-xs text-[#5C606A]">
                    {filteredProducts.length}{' '}
                    {filteredProducts.length === 1 ? 'producto' : 'productos'} · Stock en vivo
                  </p>
                </div>
                <div className="relative w-full sm:w-64">
                  <span className="material-symbols-outlined text-[18px] text-[#5C606A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                    search
                  </span>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar producto o SKU..."
                    className="w-full pl-9 pr-3 py-1.5 sm:py-2 text-sm bg-white border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-8 sm:p-10 text-center text-sm text-[#5C606A]">
                  {searchQuery.trim()
                    ? 'No encontramos productos que coincidan con tu búsqueda.'
                    : 'Esta tienda aún no tiene productos publicados.'}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-4">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      cartQuantity={cartQuantityByProductId.get(product.id) || 0}
                      onAddToCart={addToCart}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Desktop side-by-side CartPanel (>= lg) */}
            <div className="hidden lg:block">{cartPanelNode}</div>
          </div>
        )}

        {tab === 'cart' && (
          <div className="max-w-xl mx-auto space-y-4">
            <div className="flex items-center justify-between">
              <h1 className="font-display text-lg font-bold text-[#111318]">
                Tu Carrito
              </h1>
              <button
                type="button"
                onClick={() => setTab('shop')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]">
                  arrow_back
                </span>
                <span>Seguir comprando</span>
              </button>
            </div>
            {cartPanelNode}
          </div>
        )}

        {tab === 'orders' && (
          <MyOrdersList
            tenantName={store.tenant.name}
            orders={myOrders}
            loading={loadingOrders}
            onRefresh={loadMyOrders}
            onGoToShop={() => setTab('shop')}
          />
        )}

        {tab === 'account' && customer && (
          <CustomerAccountView
            tenant={store.tenant}
            customer={customer}
            ordersCount={myOrders.length}
            onGoToOrders={openOrdersTab}
            onGoToShop={() => setTab('shop')}
            onLogout={handleCustomerLogout}
          />
        )}
      </main>

      <BottomNav
        items={storefrontBottomNavItems}
        ariaLabel="Navegación de tienda"
      />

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
