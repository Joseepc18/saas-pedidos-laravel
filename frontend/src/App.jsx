import { useCallback, useEffect, useState } from 'react'
import { api, getStoredToken, setStoredToken } from './api/client'
import Sidebar from './components/layout/Sidebar'
import Toast from './components/layout/Toast'
import TenantBrandingModal from './components/tenant/TenantBrandingModal'
import CatalogPage from './pages/CatalogPage'
import CustomersPage from './pages/CustomersPage'
import DashboardPage from './pages/DashboardPage'
import LoginPage from './pages/LoginPage'
import OrdersPage from './pages/OrdersPage'
import StorefrontPage from './pages/StorefrontPage'
import SuperAdminPage from './pages/SuperAdminPage'
import {
  consumeTokenFromHash,
  getCentralAppUrl,
  getSubdomainSlug,
  getTenantAdminUrl,
  getTenantHostLabel,
  isAdminPath,
} from './utils/tenantHost'

export default function App() {
  const subdomainSlug = getSubdomainSlug()
  const adminMode = isAdminPath()

  if (subdomainSlug && !adminMode) {
    return <StorefrontPage slug={subdomainSlug} />
  }

  return <AdminApp expectedSlug={subdomainSlug} />
}

function AdminApp({ expectedSlug }) {
  const [session, setSession] = useState(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [activeTab, setActiveTab] = useState('dashboard')
  const [searchQuery, setSearchQuery] = useState('')
  const [orders, setOrders] = useState([])
  const [products, setProducts] = useState([])
  const [customers, setCustomers] = useState([])
  const [loadingData, setLoadingData] = useState(false)
  const [updatingOrderId, setUpdatingOrderId] = useState(null)
  const [toast, setToast] = useState(null)
  const [showTenantModal, setShowTenantModal] = useState(false)

  const showToast = useCallback((type, message) => {
    setToast({ type, message })
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(timer)
  }, [toast])

  const loadWorkspaceData = useCallback(async () => {
    setLoadingData(true)
    try {
      const [ordersRes, productsRes, customersRes] = await Promise.all([
        api.getOrders(),
        api.getProducts(),
        api.getCustomers(),
      ])
      setOrders(ordersRes.data || [])
      setProducts(productsRes.data || [])
      setCustomers(customersRes.data || [])
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        setStoredToken(null)
        setSession(null)
      } else {
        showToast('error', err.message || 'Error al cargar los datos.')
      }
    } finally {
      setLoadingData(false)
    }
  }, [showToast])

  useEffect(() => {
    const hashToken = consumeTokenFromHash()
    if (hashToken) {
      setStoredToken(hashToken)
    }

    const token = hashToken || getStoredToken()
    if (!token) {
      setCheckingSession(false)
      return
    }

    api
      .session()
      .then((data) => {
        if (data.user?.role === 'super_admin') {
          if (expectedSlug) {
            setStoredToken(null)
            window.location.href = `${getCentralAppUrl()}#token=${encodeURIComponent(token)}`
            return
          }
          setSession({ user: data.user, tenant: null })
          return
        }

        const tenantSlug = data.tenant?.slug
        if (tenantSlug && expectedSlug !== tenantSlug) {
          setStoredToken(null)
          window.location.href = getTenantAdminUrl(tenantSlug, token)
          return
        }
        setSession({ user: data.user, tenant: data.tenant })
      })
      .catch(() => {
        setStoredToken(null)
        setSession(null)
      })
      .finally(() => setCheckingSession(false))
  }, [expectedSlug])

  useEffect(() => {
    if (session && session.user?.role === 'owner') {
      loadWorkspaceData()
    }
  }, [session, loadWorkspaceData])

  function handleLoginSuccess(data) {
    if (data.user?.role === 'super_admin') {
      setStoredToken(data.token)
      setSession({ user: data.user, tenant: null })
      return
    }

    const tenantSlug = data.tenant?.slug
    if (tenantSlug && expectedSlug !== tenantSlug) {
      setStoredToken(null)
      window.location.href = getTenantAdminUrl(tenantSlug, data.token)
      return
    }
    setStoredToken(data.token)
    setSession({ user: data.user, tenant: data.tenant })
    setActiveTab('dashboard')
    setSearchQuery('')
  }

  async function handleLogout() {
    try {
      await api.logout()
    } catch {
      // Token may already be expired or revoked
    } finally {
      setStoredToken(null)
      setSession(null)
      setOrders([])
      setProducts([])
      setCustomers([])
      if (expectedSlug) {
        window.location.href = getCentralAppUrl()
      }
    }
  }

  async function handleCreateOrder(payload) {
    const res = await api.createOrder(payload)
    showToast(
      'success',
      `Pedido #${String(res.data.id).padStart(3, '0')} creado y stock actualizado.`,
    )
    await loadWorkspaceData()
    setActiveTab('orders')
    setTimeout(() => {
      loadWorkspaceData()
    }, 2500)
  }

  async function handleCreateProduct(payload) {
    const res = await api.createProduct(payload)
    showToast('success', `Producto ${res.data.sku} agregado al catálogo.`)
    await loadWorkspaceData()
  }

  async function handleUpdateProduct(productId, payload) {
    const res = await api.updateProduct(productId, payload)
    showToast('success', `Producto ${res.data.sku} actualizado correctamente.`)
    await loadWorkspaceData()
  }

  async function handleSaveTenant(formData) {
    const res = await api.updateTenant(formData)
    setSession((prev) => (prev ? { ...prev, tenant: res.tenant } : prev))
    showToast('success', 'Identidad y logo de la tienda actualizados.')
  }

  async function handleTransitionStatus(orderId, nextStatus) {
    setUpdatingOrderId(orderId)
    try {
      await api.updateOrderStatus(orderId, nextStatus)
      showToast(
        'success',
        nextStatus === 'cancelado'
          ? 'Pedido cancelado y stock restaurado al inventario.'
          : `Pedido actualizado a estado "${nextStatus}".`,
      )
      await loadWorkspaceData()
      setTimeout(() => {
        loadWorkspaceData()
      }, 2500)
    } catch (err) {
      showToast('error', err.message || 'No se pudo cambiar el estado.')
    } finally {
      setUpdatingOrderId(null)
    }
  }

  if (checkingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F7F4] text-sm font-mono text-[#5C606A]">
        Verificando sesión...
      </div>
    )
  }

  if (!session) {
    return (
      <LoginPage
        expectedSlug={expectedSlug}
        onLoginSuccess={handleLoginSuccess}
      />
    )
  }

  if (session.user?.role === 'super_admin') {
    return <SuperAdminPage user={session.user} onLogout={handleLogout} />
  }

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#111318]">
      <Sidebar
        tenant={session.tenant}
        user={session.user}
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab)
          setSearchQuery('')
        }}
        ordersCount={orders.length}
        productsCount={products.length}
        customersCount={customers.length}
        onEditTenant={() => setShowTenantModal(true)}
        onLogout={handleLogout}
      />

      <div className="ml-60 min-h-screen flex flex-col">
        <header className="sticky top-0 w-full bg-white/95 backdrop-blur-sm border-b border-[#E4E4DF] z-20">
          <div className="flex justify-between items-center w-full px-6 py-3">
            <div className="flex items-center gap-3">
              {session.tenant?.logo_url && (
                <img
                  src={session.tenant.logo_url}
                  alt={session.tenant.name}
                  className="w-7 h-7 rounded-[6px] object-cover border border-[#E4E4DF] bg-[#F7F7F4]"
                />
              )}
              <span className="text-lg font-display font-bold text-[#111318] tracking-tight">
                {session.tenant?.name}
              </span>
              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#F7F7F4] border border-[#E4E4DF] text-[#5C606A]">
                {getTenantHostLabel(session.tenant?.slug)}/admin
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative w-64">
                <span className="material-symbols-outlined text-[18px] text-[#5C606A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  search
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    activeTab === 'orders'
                      ? 'Buscar pedido, cliente o SKU...'
                      : activeTab === 'customers'
                        ? 'Buscar cliente o correo...'
                        : activeTab === 'catalog'
                          ? 'Buscar SKU o producto...'
                          : 'Filtrar vista actual...'
                  }
                  className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#F7F7F4] border border-[#E4E4DF] rounded-[6px] text-[#111318] placeholder:text-[#5C606A] focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
                />
              </div>
            </div>
          </div>
        </header>

        <Toast toast={toast} />

        <main className="p-6 lg:p-8 max-w-[1520px] w-full mx-auto flex-1">
          {activeTab === 'dashboard' && (
            <DashboardPage
              tenant={session.tenant}
              orders={orders}
              products={products}
              customers={customers}
              onNavigate={(tab) => {
                setActiveTab(tab)
                setSearchQuery('')
              }}
            />
          )}
          {activeTab === 'orders' && (
            <OrdersPage
              orders={orders}
              products={products}
              searchQuery={searchQuery}
              loading={loadingData}
              updatingOrderId={updatingOrderId}
              onRefresh={loadWorkspaceData}
              onTransitionStatus={handleTransitionStatus}
              onCreateOrder={handleCreateOrder}
            />
          )}
          {activeTab === 'catalog' && (
            <CatalogPage
              products={products}
              searchQuery={searchQuery}
              onCreateProduct={handleCreateProduct}
              onUpdateProduct={handleUpdateProduct}
            />
          )}
          {activeTab === 'customers' && (
            <CustomersPage
              customers={customers}
              searchQuery={searchQuery}
            />
          )}
        </main>
      </div>

      {showTenantModal && (
        <TenantBrandingModal
          tenant={session.tenant}
          onSave={handleSaveTenant}
          onClose={() => setShowTenantModal(false)}
        />
      )}
    </div>
  )
}
