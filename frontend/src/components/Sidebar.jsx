import { getStorefrontUrl } from '../utils/tenantHost'

export default function Sidebar({
  tenant,
  user,
  activeTab,
  onSelectTab,
  ordersCount,
  productsCount,
  onLogout,
}) {
  return (
    <aside className="fixed left-0 top-0 h-screen w-60 bg-[#111318] border-r border-[#232730] z-30">
      <div className="flex flex-col justify-between h-full px-4 py-5">
        <div className="space-y-6">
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
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                <span className="text-xs font-semibold text-white truncate">
                  {tenant?.name}
                </span>
              </div>
              <span className="material-symbols-outlined text-[15px] text-zinc-400 shrink-0">
                lock
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-blue-300 truncate">
                {tenant?.slug}.localhost
              </span>
              <span className="text-[10px] text-zinc-400 shrink-0">Aislado</span>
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
          <nav aria-label="Navegación principal" className="space-y-1">
            <button
              type="button"
              onClick={() => onSelectTab('orders')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-r-lg text-sm transition-colors duration-150 cursor-pointer ${
                activeTab === 'orders'
                  ? 'text-white font-semibold border-l-2 border-[#1D4ED8] bg-white/[0.07]'
                  : 'text-zinc-400 hover:text-white border-l-2 border-transparent hover:bg-white/[0.03]'
              }`}
            >
              <span className="flex items-center gap-3">
                <span
                  className={`material-symbols-outlined text-[19px] ${
                    activeTab === 'orders' ? 'text-blue-400' : ''
                  }`}
                >
                  receipt_long
                </span>
                <span>Pedidos</span>
              </span>
              <span
                className={`font-mono text-xs px-2 py-0.5 rounded-full ${
                  activeTab === 'orders'
                    ? 'bg-[#1D4ED8] text-white'
                    : 'bg-white/10 text-zinc-300'
                }`}
              >
                {ordersCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('catalog')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-r-lg text-sm transition-colors duration-150 cursor-pointer ${
                activeTab === 'catalog'
                  ? 'text-white font-semibold border-l-2 border-[#1D4ED8] bg-white/[0.07]'
                  : 'text-zinc-400 hover:text-white border-l-2 border-transparent hover:bg-white/[0.03]'
              }`}
            >
              <span className="flex items-center gap-3">
                <span
                  className={`material-symbols-outlined text-[19px] ${
                    activeTab === 'catalog' ? 'text-blue-400' : ''
                  }`}
                >
                  inventory_2
                </span>
                <span>Catálogo e Inventario</span>
              </span>
              <span
                className={`font-mono text-xs px-2 py-0.5 rounded-full ${
                  activeTab === 'catalog'
                    ? 'bg-[#1D4ED8] text-white'
                    : 'bg-white/10 text-zinc-300'
                }`}
              >
                {productsCount}
              </span>
            </button>
          </nav>
        </div>

        {/* User Footer */}
        <div className="pt-4 border-t border-white/10 space-y-3">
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
    </aside>
  )
}
