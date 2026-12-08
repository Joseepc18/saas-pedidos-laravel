import { getStorefrontUrl, getTenantHostLabel } from '../../utils/tenantHost'

export default function Sidebar({
  tenant,
  user,
  activeTab,
  onSelectTab,
  ordersCount,
  productsCount,
  customersCount,
  onEditTenant,
  onLogout,
}) {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: 'space_dashboard', count: null },
    { id: 'orders', label: 'Pedidos', icon: 'receipt_long', count: ordersCount },
    { id: 'catalog', label: 'Catálogo e Inventario', icon: 'inventory_2', count: productsCount },
    { id: 'customers', label: 'Clientes', icon: 'group', count: customersCount },
  ]

  return (
    <aside className="fixed left-0 top-0 h-screen w-60 bg-[#111318] border-r border-[#232730] z-30">
      <div className="flex flex-col justify-between h-full px-4 py-5">
        <div className="space-y-5">
          {/* Logo */}
          <div className="flex items-center justify-between px-2">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-[6px] bg-[#1D4ED8] flex items-center justify-center text-white">
                <span className="material-symbols-outlined text-[17px]">terminal</span>
              </div>
              <span className="text-lg font-display font-bold text-white tracking-tight">
                TechOrders
              </span>
            </div>
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-zinc-300">
              SaaS
            </span>
          </div>

          {/* Active Tenant Isolation Card */}
          <div className="p-3 rounded-[8px] bg-white/[0.04] border border-white/10 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                {tenant?.logo_url ? (
                  <img
                    src={tenant.logo_url}
                    alt={tenant.name}
                    className="w-8 h-8 rounded-[6px] object-cover border border-white/15 bg-white/5 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-[6px] bg-[#1D4ED8]/25 border border-[#1D4ED8]/40 flex items-center justify-center text-blue-300 shrink-0">
                    <span className="material-symbols-outlined text-[16px]">
                      storefront
                    </span>
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                    <span className="text-xs font-semibold text-white truncate">
                      {tenant?.name}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-blue-300 truncate block">
                    {getTenantHostLabel(tenant?.slug)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onEditTenant}
                title="Editar nombre o logo de la tienda"
                className="p-1 rounded hover:bg-white/10 text-zinc-400 hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-[15px]">edit</span>
              </button>
            </div>
            {tenant?.slug && (
              <a
                href={getStorefrontUrl(tenant.slug)}
                target="_blank"
                rel="noreferrer"
                className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[5px] bg-[#1D4ED8]/20 hover:bg-[#1D4ED8]/35 border border-[#1D4ED8]/40 text-[11px] font-medium text-blue-200 transition-colors"
              >
                <span>Abrir tienda pública</span>
                <span className="material-symbols-outlined text-[14px]">open_in_new</span>
              </a>
            )}
          </div>

          {/* Navigation */}
          <div className="space-y-1.5">
            <p className="px-3 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              Operación
            </p>
            <nav aria-label="Navegación principal" className="space-y-1">
              {navItems.map((item) => {
                const active = activeTab === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-r-lg text-sm transition-colors duration-150 cursor-pointer ${
                      active
                        ? 'text-white font-semibold border-l-2 border-[#1D4ED8] bg-white/[0.07]'
                        : 'text-zinc-400 hover:text-white border-l-2 border-transparent hover:bg-white/[0.03]'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span
                        className={`material-symbols-outlined text-[19px] shrink-0 ${
                          active ? 'text-blue-400' : ''
                        }`}
                      >
                        {item.icon}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.count !== null && (
                      <span
                        className={`font-mono text-xs px-2 py-0.5 rounded-full shrink-0 ${
                          active
                            ? 'bg-[#1D4ED8] text-white'
                            : 'bg-white/10 text-zinc-300'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                )
              })}
            </nav>
          </div>
        </div>

        {/* Bottom: System Status + User Profile */}
        <div className="space-y-4">
          <div className="p-3 rounded-[8px] bg-white/[0.03] border border-white/10 space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              Estado del sistema
            </p>
            <div className="space-y-1.5 text-[11px] font-mono text-zinc-300">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  PostgreSQL
                </span>
                <span className="text-zinc-400">Tenant #{tenant?.id}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                  Queue Worker
                </span>
                <span className="text-emerald-400">Activo</span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 space-y-3">
            <div className="flex items-center gap-3 px-2">
              <span className="material-symbols-outlined text-[26px] text-zinc-400">
                account_circle
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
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
      </div>
    </aside>
  )
}
