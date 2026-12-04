import { useCallback, useEffect, useState } from 'react'
import { api, getStoredToken, setStoredToken } from './api/client'
import LoginView from './components/LoginView'
import Sidebar from './components/Sidebar'
import DashboardView from './components/DashboardView'
import OrdersView from './components/OrdersView'
import CatalogView from './components/CatalogView'
import CustomersView from './components/CustomersView'
import StorefrontView from './components/StorefrontView'
import {
  consumeTokenFromHash,
  getCentralAppUrl,
  getSubdomainSlug,
  getTenantAdminUrl,
  isAdminPath,
} from './utils/tenantHost'

export default function App() {
  const subdomainSlug = getSubdomainSlug()
  const adminMode = isAdminPath()

  if (subdomainSlug && !adminMode) {
    return <StorefrontView slug={subdomainSlug} />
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

  // Modal: Editar marca / logo del tenant
  const [showTenantModal, setShowTenantModal] = useState(false)
  const [tenantNameInput, setTenantNameInput] = useState('')
  const [tenantLogoMode, setTenantLogoMode] = useState('file')
  const [tenantLogoFile, setTenantLogoFile] = useState(null)
  const [tenantLogoUrlInput, setTenantLogoUrlInput] = useState('')
  const [tenantLogoPreview, setTenantLogoPreview] = useState('')
  const [removeTenantLogo, setRemoveTenantLogo] = useState(false)
  const [savingTenant, setSavingTenant] = useState(false)
  const [tenantModalError, setTenantModalError] = useState('')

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
      if (err.status === 401) {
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
      .me()
      .then((data) => {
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
    if (session) {
      loadWorkspaceData()
    }
  }, [session, loadWorkspaceData])

  function handleLoginSuccess(data) {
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
      // Token may already be expired or wiped after migrate:fresh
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
      `Pedido #${String(res.data.id).padStart(3, '0')} creado. Stock descontado y notificación en cola.`,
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

  function openTenantModal() {
    if (tenantLogoPreview && tenantLogoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(tenantLogoPreview)
    }
    setTenantNameInput(session?.tenant?.name || '')
    setTenantLogoMode('file')
    setTenantLogoFile(null)
    setTenantLogoUrlInput('')
    setTenantLogoPreview('')
    setRemoveTenantLogo(false)
    setTenantModalError('')
    setShowTenantModal(true)
  }

  function closeTenantModal() {
    if (tenantLogoPreview && tenantLogoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(tenantLogoPreview)
    }
    setShowTenantModal(false)
    setTenantLogoPreview('')
    setTenantLogoFile(null)
    setTenantModalError('')
  }

  function handleTenantLogoFileChange(e) {
    const file = e.target.files?.[0] || null
    setTenantLogoFile(file)
    setRemoveTenantLogo(false)
    if (tenantLogoPreview && tenantLogoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(tenantLogoPreview)
    }
    setTenantLogoPreview(file ? URL.createObjectURL(file) : '')
  }

  async function handleSaveTenant(e) {
    e.preventDefault()
    setTenantModalError('')
    setSavingTenant(true)
    try {
      const formData = new FormData()
      formData.append('name', tenantNameInput.trim())
      if (tenantLogoMode === 'file' && tenantLogoFile) {
        formData.append('logo', tenantLogoFile)
      } else if (tenantLogoMode === 'url' && tenantLogoUrlInput.trim()) {
        formData.append('logo_url', tenantLogoUrlInput.trim())
      } else if (removeTenantLogo) {
        formData.append('remove_logo', '1')
      }

      const res = await api.updateTenant(formData)
      setSession((prev) => (prev ? { ...prev, tenant: res.tenant } : prev))
      showToast('success', 'Identidad y logo de la tienda actualizados.')
      closeTenantModal()
    } catch (err) {
      setTenantModalError(err.message || 'No se pudo actualizar la tienda.')
    } finally {
      setSavingTenant(false)
    }
  }

  async function handleTransitionStatus(orderId, nextStatus) {
    setUpdatingOrderId(orderId)
    try {
      await api.updateOrderStatus(orderId, nextStatus)
      showToast(
        'success',
        nextStatus === 'cancelado'
          ? 'Pedido cancelado y stock restaurado en PostgreSQL.'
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
      <LoginView
        expectedSlug={expectedSlug}
        onLoginSuccess={handleLoginSuccess}
      />
    )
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
        onEditTenant={openTenantModal}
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
                {session.tenant?.slug}.localhost/admin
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

        {toast && (
          <div className="fixed bottom-5 right-5 z-50 max-w-md">
            <div
              className={`flex items-center gap-2.5 px-4 py-3 rounded-[8px] border shadow-lg text-sm font-medium ${
                toast.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-[#111318] border-[#232730] text-white'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">
                {toast.type === 'error' ? 'error' : 'check_circle'}
              </span>
              <span>{toast.message}</span>
            </div>
          </div>
        )}

        <main className="p-6 lg:p-8 max-w-[1520px] w-full mx-auto flex-1">
          {activeTab === 'dashboard' && (
            <DashboardView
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
            <OrdersView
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
            <CatalogView
              products={products}
              searchQuery={searchQuery}
              onCreateProduct={handleCreateProduct}
              onUpdateProduct={handleUpdateProduct}
            />
          )}
          {activeTab === 'customers' && (
            <CustomersView
              customers={customers}
              searchQuery={searchQuery}
            />
          )}
        </main>
      </div>

      {/* Modal: Editar identidad y logo de la tienda */}
      {showTenantModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white border border-[#E4E4DF] rounded-[8px] p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E4E4DF] pb-3">
              <h3 className="font-display font-bold text-lg text-[#111318]">
                Identidad de la Tienda
              </h3>
              <button
                type="button"
                onClick={closeTenantModal}
                className="p-1 text-[#5C606A] hover:text-[#111318] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {tenantModalError && (
              <div className="rounded-[6px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {tenantModalError}
              </div>
            )}

            <form onSubmit={handleSaveTenant} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5C606A] mb-1">
                  Nombre de la tienda
                </label>
                <input
                  type="text"
                  required
                  value={tenantNameInput}
                  onChange={(e) => setTenantNameInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-[#5C606A]">
                    Logo de la tienda
                  </label>
                  <div className="inline-flex p-0.5 rounded-[5px] bg-[#F7F7F4] border border-[#E4E4DF] text-[11px]">
                    <button
                      type="button"
                      onClick={() => setTenantLogoMode('file')}
                      className={`px-2 py-0.5 rounded-[4px] font-medium cursor-pointer ${
                        tenantLogoMode === 'file'
                          ? 'bg-white text-[#111318] shadow-xs'
                          : 'text-[#5C606A]'
                      }`}
                    >
                      Subir archivo
                    </button>
                    <button
                      type="button"
                      onClick={() => setTenantLogoMode('url')}
                      className={`px-2 py-0.5 rounded-[4px] font-medium cursor-pointer ${
                        tenantLogoMode === 'url'
                          ? 'bg-white text-[#111318] shadow-xs'
                          : 'text-[#5C606A]'
                      }`}
                    >
                      Desde URL
                    </button>
                  </div>
                </div>

                {tenantLogoMode === 'file' ? (
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleTenantLogoFileChange}
                    className="w-full text-xs text-[#5C606A] file:mr-3 file:py-1.5 file:px-3 file:rounded-[5px] file:border file:border-[#E4E4DF] file:bg-[#F7F7F4] file:text-xs file:font-medium file:text-[#111318] cursor-pointer"
                  />
                ) : (
                  <input
                    type="url"
                    value={tenantLogoUrlInput}
                    onChange={(e) => {
                      setTenantLogoUrlInput(e.target.value)
                      setRemoveTenantLogo(false)
                    }}
                    placeholder="https://ejemplo.com/logo.png"
                    className="w-full px-3 py-2 text-xs font-mono border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                  />
                )}

                {(() => {
                  const previewSrc =
                    tenantLogoMode === 'file' && tenantLogoPreview
                      ? tenantLogoPreview
                      : tenantLogoMode === 'url' &&
                          tenantLogoUrlInput.trim().startsWith('http')
                        ? tenantLogoUrlInput.trim()
                        : !removeTenantLogo
                          ? session.tenant?.logo_url
                          : null

                  return (
                    <div className="flex items-center justify-between gap-3 p-3 rounded-[6px] border border-[#E4E4DF] bg-[#F7F7F4]">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-[8px] border border-[#E4E4DF] bg-white flex items-center justify-center overflow-hidden shrink-0">
                          {previewSrc ? (
                            <img
                              src={previewSrc}
                              alt="Vista previa logo"
                              className="w-full h-full object-cover"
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
                      {session.tenant?.logo_url && !removeTenantLogo && !tenantLogoFile && !tenantLogoUrlInput.trim() && (
                        <button
                          type="button"
                          onClick={() => setRemoveTenantLogo(true)}
                          className="text-xs text-red-600 hover:underline shrink-0 cursor-pointer"
                        >
                          Quitar
                        </button>
                      )}
                    </div>
                  )
                })()}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeTenantModal}
                  className="px-4 py-2 text-xs font-medium text-[#5C606A] hover:text-[#111318] border border-[#E4E4DF] rounded-[6px] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingTenant}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1e40af] rounded-[6px] cursor-pointer disabled:opacity-50"
                >
                  {savingTenant ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
