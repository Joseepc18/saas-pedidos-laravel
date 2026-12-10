import { useCallback, useEffect, useState } from 'react'
import { api, getStoredToken, setStoredToken } from './api/client'
import AppShell from './components/layout/AppShell'
import Sidebar from './components/layout/Sidebar'
import TenantBrandingModal from './components/tenant/TenantBrandingModal'
import TenantContextCard from './components/tenant/TenantContextCard'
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

  const ownerNavItems = [
    { id: 'dashboard', label: 'Dashboard', icon: 'space_dashboard', count: null },
    { id: 'orders', label: 'Pedidos', icon: 'receipt_long', count: orders.length },
    { id: 'catalog', label: 'Catálogo e Inventario', icon: 'inventory_2', count: products.length },
    { id: 'customers', label: 'Clientes', icon: 'group', count: customers.length },
  ]

  const searchPlaceholder =
    activeTab === 'orders'
      ? 'Buscar pedido, cliente o SKU...'
      : activeTab === 'customers'
        ? 'Buscar cliente o correo...'
        : activeTab === 'catalog'
          ? 'Buscar SKU o producto...'
          : 'Filtrar vista actual...'

  return (
    <>
      <AppShell
        sidebar={
          <Sidebar
            brandIcon="terminal"
            brandBadge="SaaS"
            sectionLabel="Operación"
            contextCard={
              <TenantContextCard
                tenant={session.tenant}
                onEditTenant={() => setShowTenantModal(true)}
              />
            }
            navItems={ownerNavItems}
            activeTab={activeTab}
            onSelectTab={(tab) => {
              setActiveTab(tab)
              setSearchQuery('')
            }}
            user={session.user}
            onLogout={handleLogout}
          />
        }
        getBottomNavItems={({ mobileSheetOpen, closeMobileSheet, toggleMobileSheet }) => [
          {
            id: 'dashboard',
            label: 'Inicio',
            icon: 'space_dashboard',
            active: !mobileSheetOpen && activeTab === 'dashboard',
            onClick: () => {
              closeMobileSheet()
              setActiveTab('dashboard')
              setSearchQuery('')
            },
          },
          {
            id: 'orders',
            label: 'Pedidos',
            icon: 'receipt_long',
            badge: orders.length,
            active: !mobileSheetOpen && activeTab === 'orders',
            onClick: () => {
              closeMobileSheet()
              setActiveTab('orders')
              setSearchQuery('')
            },
          },
          {
            id: 'catalog',
            label: 'Catálogo',
            icon: 'inventory_2',
            active: !mobileSheetOpen && activeTab === 'catalog',
            onClick: () => {
              closeMobileSheet()
              setActiveTab('catalog')
              setSearchQuery('')
            },
          },
          {
            id: 'customers',
            label: 'Clientes',
            icon: 'group',
            active: !mobileSheetOpen && activeTab === 'customers',
            onClick: () => {
              closeMobileSheet()
              setActiveTab('customers')
              setSearchQuery('')
            },
          },
          {
            id: 'store-sheet',
            label: 'Tienda',
            icon: 'storefront',
            active: mobileSheetOpen,
            onClick: toggleMobileSheet,
          },
        ]}
        renderMobileSheet={({ closeMobileSheet }) => (
          <>
            <TenantContextCard
              tenant={session.tenant}
              onEditTenant={() => {
                closeMobileSheet()
                setShowTenantModal(true)
              }}
            />
            <div className="pt-3 border-t border-white/10 space-y-3">
              <div className="flex items-center gap-3 px-1">
                <span className="material-symbols-outlined text-[26px] text-zinc-400 shrink-0">
                  account_circle
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">
                    {session.user?.name}
                  </p>
                  <p className="font-mono text-[11px] text-zinc-400 truncate">
                    {session.user?.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  closeMobileSheet()
                  handleLogout()
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-[6px] bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">logout</span>
                <span>Cerrar sesión</span>
              </button>
            </div>
          </>
        )}
        headerLeading={
          <>
            {session.tenant?.logo_url && (
              <img
                src={session.tenant.logo_url}
                alt={session.tenant.name}
                className="w-7 h-7 rounded-[6px] object-contain bg-white p-0.5 border border-[#E4E4DF] shrink-0"
              />
            )}
            <span className="text-base sm:text-lg font-display font-bold text-[#111318] tracking-tight truncate">
              {session.tenant?.name}
            </span>
            <span className="hidden sm:inline-block font-mono text-[11px] px-2 py-0.5 rounded bg-[#F7F7F4] border border-[#E4E4DF] text-[#5C606A] truncate max-w-[220px]">
              {getTenantHostLabel(session.tenant?.slug)}/admin
            </span>
          </>
        }
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={searchPlaceholder}
        toast={toast}
      >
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
      </AppShell>

      {showTenantModal && (
        <TenantBrandingModal
          tenant={session.tenant}
          onSave={handleSaveTenant}
          onClose={() => setShowTenantModal(false)}
        />
      )}
    </>
  )
}
