import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '../api/client'
import Toast from '../components/layout/Toast'
import CreateTenantModal from '../components/superadmin/CreateTenantModal'
import PlatformOverviewSection from '../components/superadmin/PlatformOverviewSection'
import TenantAccessModal from '../components/superadmin/TenantAccessModal'
import TenantBrandingModal from '../components/tenant/TenantBrandingModal'
import { formatCurrency, formatDateTime } from '../utils/formatters'
import {
  getBaseDomain,
  getStorefrontUrl,
  getTenantAdminUrl,
  getTenantHostLabel,
} from '../utils/tenantHost'

export default function SuperAdminPage({ user, onLogout }) {
  const [tenants, setTenants] = useState([])
  const [recentOrders, setRecentOrders] = useState([])
  const [summary, setSummary] = useState({
    total_tenants: 0,
    active_tenants: 0,
    suspended_tenants: 0,
    total_products: 0,
    total_orders: 0,
    total_customers: 0,
    total_revenue: 0,
  })
  const [activeView, setActiveView] = useState('overview')
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editingTenant, setEditingTenant] = useState(null)
  const [accessModalState, setAccessModalState] = useState(null)
  const [togglingTenantId, setTogglingTenantId] = useState(null)
  const [toast, setToast] = useState(null)

  const showToast = useCallback((type, message) => {
    setToast({ type, message })
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(timer)
  }, [toast])

  const loadTenants = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.getAdminTenants()
      setTenants(res.data || [])
      setRecentOrders(res.recent_orders || [])
      if (res.summary) {
        setSummary(res.summary)
      }
    } catch (err) {
      if (err.status === 401) {
        onLogout()
      } else {
        showToast('error', err.message || 'No se pudieron cargar las tiendas.')
      }
    } finally {
      setLoading(false)
    }
  }, [onLogout, showToast])

  useEffect(() => {
    loadTenants()
  }, [loadTenants])

  const filteredTenants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return tenants.filter((t) => {
      if (statusFilter === 'active' && !t.is_active) return false
      if (statusFilter === 'suspended' && t.is_active) return false
      if (!q) return true
      return (
        t.name.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        (t.owner?.name || '').toLowerCase().includes(q) ||
        (t.owner?.email || '').toLowerCase().includes(q)
      )
    })
  }, [tenants, searchQuery, statusFilter])

  async function handleCreateTenant(formData, initialPassword = '') {
    const res = await api.createAdminTenant(formData)
    showToast(
      'success',
      `Tienda "${res.data.name}" creada y disponible en ${getTenantHostLabel(res.data.slug)}.`,
    )
    setAccessModalState({
      tenant: res.data,
      initialPassword,
      isNewlyCreated: true,
    })
    await loadTenants()
  }

  async function handleUpdateTenant(formData) {
    if (!editingTenant) return
    const res = await api.updateAdminTenant(editingTenant.id, formData)
    showToast('success', `Tienda "${res.data.name}" actualizada correctamente.`)
    await loadTenants()
  }

  async function handleToggleStatus(tenant) {
    setTogglingTenantId(tenant.id)
    try {
      const nextActive = !tenant.is_active
      await api.updateAdminTenantStatus(tenant.id, nextActive)
      showToast(
        'success',
        nextActive
          ? `Tienda "${tenant.name}" reactivada.`
          : `Tienda "${tenant.name}" suspendida temporalmente.`,
      )
      await loadTenants()
    } catch (err) {
      showToast('error', err.message || 'No se pudo cambiar el estado de la tienda.')
    } finally {
      setTogglingTenantId(null)
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#111318]">
      {/* Platform Admin Sidebar */}
      <aside className="fixed left-0 top-0 h-screen w-60 bg-[#111318] border-r border-[#232730] z-30">
        <div className="flex flex-col justify-between h-full px-4 py-5">
          <div className="space-y-6">
            <div className="flex items-center justify-between px-2">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-[6px] bg-[#1D4ED8] flex items-center justify-center text-white">
                  <span className="material-symbols-outlined text-[17px]">hub</span>
                </div>
                <span className="text-lg font-display font-bold text-white tracking-tight">
                  TechOrders
                </span>
              </div>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-400/30">
                Admin
              </span>
            </div>

            <div className="p-3 rounded-[8px] bg-white/[0.04] border border-white/10 space-y-1">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                <span className="text-xs font-semibold text-white">
                  Consola Central
                </span>
              </div>
              <p className="font-mono text-[10px] text-zinc-400 truncate">
                {getBaseDomain()}
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="px-3 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Plataforma
              </p>
              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => setActiveView('overview')}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-r-lg text-sm transition-colors cursor-pointer ${
                    activeView === 'overview'
                      ? 'text-white font-semibold border-l-2 border-[#1D4ED8] bg-white/[0.07]'
                      : 'text-zinc-400 hover:text-white hover:bg-white/[0.04] border-l-2 border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span
                      className={`material-symbols-outlined text-[19px] ${
                        activeView === 'overview' ? 'text-blue-400' : 'text-zinc-500'
                      }`}
                    >
                      dashboard
                    </span>
                    <span>Resumen</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('stores')}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-r-lg text-sm transition-colors cursor-pointer ${
                    activeView === 'stores'
                      ? 'text-white font-semibold border-l-2 border-[#1D4ED8] bg-white/[0.07]'
                      : 'text-zinc-400 hover:text-white hover:bg-white/[0.04] border-l-2 border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span
                      className={`material-symbols-outlined text-[19px] ${
                        activeView === 'stores' ? 'text-blue-400' : 'text-zinc-500'
                      }`}
                    >
                      storefront
                    </span>
                    <span>Tiendas</span>
                  </span>
                  <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-[#1D4ED8] text-white">
                    {summary.total_tenants}
                  </span>
                </button>
              </nav>
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 space-y-3">
            <div className="flex items-center gap-3 px-2">
              <span className="material-symbols-outlined text-[26px] text-zinc-400">
                admin_panel_settings
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {user?.name}
                </p>
                <p className="font-mono text-[11px] text-zinc-400 truncate">
                  {user?.email}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[6px] text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">logout</span>
              <span>Cerrar sesión</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="ml-60 min-h-screen flex flex-col">
        <header className="sticky top-0 w-full bg-white/95 backdrop-blur-sm border-b border-[#E4E4DF] z-20">
          <div className="flex justify-between items-center w-full px-6 py-3 gap-4">
            <div className="flex items-center gap-3">
              <span className="text-lg font-display font-bold text-[#111318] tracking-tight">
                Administración de Plataforma
              </span>
              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#F7F7F4] border border-[#E4E4DF] text-[#5C606A]">
                {summary.active_tenants} activas · {summary.suspended_tenants} suspendidas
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
                  onChange={(e) => {
                    setSearchQuery(e.target.value)
                    if (e.target.value.trim() && activeView !== 'stores') {
                      setActiveView('stores')
                    }
                  }}
                  placeholder="Buscar tienda, subdominio o dueño..."
                  className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#F7F7F4] border border-[#E4E4DF] rounded-[6px] text-[#111318] placeholder:text-[#5C606A] focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] bg-[#1D4ED8] hover:bg-[#1e40af] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-[16px]">add</span>
                <span>Nueva Tienda</span>
              </button>
            </div>
          </div>
        </header>

        <Toast toast={toast} />

        <main className="p-6 lg:p-8 max-w-[1520px] w-full mx-auto flex-1 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-2xl font-display font-bold tracking-tight text-[#111318]">
                {activeView === 'overview'
                  ? 'Resumen de Plataforma'
                  : 'Gestión de Tiendas'}
              </h1>
              <p className="text-sm text-[#5C606A] mt-0.5">
                {activeView === 'overview'
                  ? 'Supervisa ventas globales, actividad reciente y accesos rápidos de cada tienda'
                  : 'Crea nuevas tiendas, comparte los enlaces de acceso al dueño y administra su estado'}
              </p>
            </div>
            <button
              type="button"
              onClick={loadTenants}
              disabled={loading}
              className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1.5 rounded-[6px] text-xs font-medium text-[#5C606A] hover:text-[#111318] bg-white border border-[#E4E4DF] transition-colors cursor-pointer disabled:opacity-50"
            >
              <span className={`material-symbols-outlined text-[16px] ${loading ? 'animate-spin' : ''}`}>
                refresh
              </span>
              <span>Actualizar</span>
            </button>
          </div>

          {/* 4 Global KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-4">
              <p className="text-xs font-medium text-[#5C606A]">Tiendas Registradas</p>
              <div className="flex items-baseline justify-between mt-2">
                <span className="text-2xl font-display font-bold tabular-nums text-[#111318]">
                  {summary.total_tenants}
                </span>
                <span className="font-mono text-xs text-emerald-700">
                  {summary.active_tenants} activas
                </span>
              </div>
            </div>

            <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-4">
              <p className="text-xs font-medium text-[#5C606A]">Pedidos Totales</p>
              <div className="flex items-baseline justify-between mt-2">
                <span className="text-2xl font-display font-bold tabular-nums text-[#111318]">
                  {summary.total_orders}
                </span>
                <span className="font-mono text-xs text-[#5C606A]">
                  {summary.total_products} productos
                </span>
              </div>
            </div>

            <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-4">
              <p className="text-xs font-medium text-[#5C606A]">Clientes en Plataforma</p>
              <div className="flex items-baseline justify-between mt-2">
                <span className="text-2xl font-display font-bold tabular-nums text-[#111318]">
                  {summary.total_customers}
                </span>
                <span className="font-mono text-xs text-[#5C606A]">registrados</span>
              </div>
            </div>

            <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-4">
              <p className="text-xs font-medium text-[#5C606A]">Volumen de Ventas</p>
              <div className="flex items-baseline justify-between mt-2">
                <span className="text-2xl font-display font-bold tabular-nums text-[#111318]">
                  {formatCurrency(summary.total_revenue)}
                </span>
                <span className="font-mono text-xs text-[#1D4ED8]">USD</span>
              </div>
            </div>
          </section>

          {activeView === 'overview' ? (
            <PlatformOverviewSection
              tenants={tenants}
              recentOrders={recentOrders}
              totalRevenue={Number(summary.total_revenue || 0)}
              onOpenAccess={(tenant) =>
                setAccessModalState({
                  tenant,
                  initialPassword: '',
                  isNewlyCreated: false,
                })
              }
              onGoToStores={() => setActiveView('stores')}
            />
          ) : (
            <>
              {/* Filters */}
              <section className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {[
                    { id: 'all', label: `Todas (${summary.total_tenants})` },
                    { id: 'active', label: `Activas (${summary.active_tenants})` },
                    { id: 'suspended', label: `Suspendidas (${summary.suspended_tenants})` },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStatusFilter(opt.id)}
                      className={`px-3 py-1.5 rounded-[6px] text-xs transition-colors cursor-pointer ${
                        statusFilter === opt.id
                          ? 'font-semibold bg-[#111318] text-white'
                          : 'font-medium bg-white border border-[#E4E4DF] text-[#5C606A] hover:text-[#111318]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </section>

              {/* Stores Table */}
              <section className="bg-white border border-[#E4E4DF] rounded-[8px] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#E4E4DF] bg-[#F7F7F4] text-[11px] font-mono uppercase tracking-wider text-[#5C606A]">
                        <th className="py-3 px-4">Tienda y Enlaces</th>
                        <th className="py-3 px-4">Dueño</th>
                        <th className="py-3 px-4 text-center">Productos</th>
                        <th className="py-3 px-4 text-center">Pedidos</th>
                        <th className="py-3 px-4 text-center">Clientes</th>
                        <th className="py-3 px-4 text-right">Ventas</th>
                        <th className="py-3 px-4">Estado</th>
                        <th className="py-3 px-4 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E4DF]">
                      {filteredTenants.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-10 text-center text-sm text-[#5C606A]">
                            {loading ? 'Cargando tiendas...' : 'No se encontraron tiendas.'}
                          </td>
                        </tr>
                      ) : (
                        filteredTenants.map((tenant) => {
                          const busy = togglingTenantId === tenant.id
                          return (
                            <tr
                              key={tenant.id}
                              className="hover:bg-[#F7F7F4]/60 transition-colors"
                            >
                              <td className="py-3.5 px-4">
                                <div className="flex items-start gap-3">
                                  {tenant.logo_url ? (
                                    <img
                                      src={tenant.logo_url}
                                      alt={tenant.name}
                                      className="w-10 h-10 rounded-[7px] object-cover border border-[#E4E4DF] bg-[#F7F7F4] shrink-0 mt-0.5"
                                    />
                                  ) : (
                                    <div className="w-10 h-10 rounded-[7px] border border-[#E4E4DF] bg-[#F7F7F4] flex items-center justify-center text-[#5C606A] shrink-0 mt-0.5">
                                      <span className="material-symbols-outlined text-[18px]">
                                        storefront
                                      </span>
                                    </div>
                                  )}
                                  <div className="min-w-0 space-y-1">
                                    <p className="font-semibold text-[#111318] truncate">
                                      {tenant.name}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                      <a
                                        href={getTenantAdminUrl(tenant.slug)}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-[#1D4ED8] border border-blue-200 hover:bg-blue-100 font-medium transition-colors"
                                      >
                                        <span className="material-symbols-outlined text-[13px]">
                                          admin_panel_settings
                                        </span>
                                        <span>Panel dueño</span>
                                      </a>
                                      <a
                                        href={getStorefrontUrl(tenant.slug)}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F7F7F4] text-[#111318] border border-[#E4E4DF] hover:border-[#1D4ED8] font-medium transition-colors"
                                      >
                                        <span className="material-symbols-outlined text-[13px]">
                                          storefront
                                        </span>
                                        <span>Tienda pública</span>
                                      </a>
                                    </div>
                                    <p className="font-mono text-[10px] text-[#5C606A] truncate">
                                      {getTenantHostLabel(tenant.slug)}
                                      {tenant.created_at
                                        ? ` · Creada: ${formatDateTime(tenant.created_at)}`
                                        : ''}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                {tenant.owner ? (
                                  <div>
                                    <p className="text-sm font-medium text-[#111318]">
                                      {tenant.owner.name}
                                    </p>
                                    <p className="font-mono text-xs text-[#5C606A]">
                                      {tenant.owner.email}
                                    </p>
                                  </div>
                                ) : (
                                  <span className="text-xs text-[#5C606A]">Sin dueño</span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-center font-mono text-xs">
                                {tenant.products_count}
                              </td>
                              <td className="py-3.5 px-4 text-center font-mono text-xs">
                                {tenant.orders_count}
                              </td>
                              <td className="py-3.5 px-4 text-center font-mono text-xs">
                                {tenant.customers_count}
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-[#111318] whitespace-nowrap">
                                {formatCurrency(tenant.revenue)}
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                {tenant.is_active ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                                    Activa
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-medium bg-red-50 text-red-700 border border-red-200">
                                    <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
                                    Suspendida
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setAccessModalState({
                                        tenant,
                                        initialPassword: '',
                                        isNewlyCreated: false,
                                      })
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] text-xs font-medium text-[#1D4ED8] bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer"
                                  >
                                    <span className="material-symbols-outlined text-[14px]">
                                      key
                                    </span>
                                    <span>Accesos</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingTenant(tenant)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] text-xs font-medium text-[#111318] hover:text-[#1D4ED8] hover:bg-blue-50 border border-[#E4E4DF] hover:border-[#1D4ED8] transition-colors cursor-pointer"
                                  >
                                    <span className="material-symbols-outlined text-[14px]">
                                      edit
                                    </span>
                                    <span>Editar</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleToggleStatus(tenant)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] text-xs font-medium border transition-colors cursor-pointer disabled:opacity-50 ${
                                      tenant.is_active
                                        ? 'bg-red-50 hover:bg-red-100 text-red-700 border-red-200'
                                        : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                                    }`}
                                  >
                                    <span>
                                      {tenant.is_active ? 'Suspender' : 'Activar'}
                                    </span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </main>
      </div>

      {showCreateModal && (
        <CreateTenantModal
          onCreate={handleCreateTenant}
          onClose={() => setShowCreateModal(false)}
        />
      )}

      {editingTenant && (
        <TenantBrandingModal
          tenant={editingTenant}
          onSave={handleUpdateTenant}
          onClose={() => setEditingTenant(null)}
        />
      )}

      {accessModalState && (
        <TenantAccessModal
          tenant={accessModalState.tenant}
          initialPassword={accessModalState.initialPassword}
          isNewlyCreated={accessModalState.isNewlyCreated}
          onClose={() => setAccessModalState(null)}
        />
      )}
    </div>
  )
}
