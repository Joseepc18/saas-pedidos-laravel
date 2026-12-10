import { getTenantHostLabel } from '../../utils/tenantHost'

export default function StorefrontHeader({
  tenant,
  tab,
  productsCount,
  ordersCount,
  customer,
  onSelectShop,
  onSelectOrders,
  onOpenAuth,
  onLogout,
}) {
  return (
    <header className="sticky top-0 z-20 bg-[#111318] text-white border-b border-[#232730]">
      <div className="max-w-[1380px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2.5 sm:gap-4">
        {/* Brand */}
        <button
          type="button"
          onClick={onSelectShop}
          className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
        >
          {tenant.logo_url ? (
            <img
              src={tenant.logo_url}
              alt={tenant.name}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-[7px] object-contain bg-white p-0.5 border border-white/15 shrink-0"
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
                {tenant.name}
              </span>
              <span className="hidden lg:inline-block font-mono text-[11px] px-2 py-0.5 rounded bg-white/10 text-blue-300 shrink-0">
                {getTenantHostLabel(tenant.slug)}
              </span>
            </div>
            <p className="hidden sm:block text-[11px] text-zinc-400 leading-tight">
              Tienda oficial en línea
            </p>
          </div>
        </button>

        {/* Mobile / Tablet Status (< lg): clean header since nav lives in BottomNav */}
        <div className="flex lg:hidden items-center gap-2 shrink-0">
          {customer ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-xs text-zinc-200 max-w-[150px]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              <span className="truncate">{customer.name}</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[6px] bg-[#1D4ED8] hover:bg-[#1e40af] text-xs font-semibold text-white cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]">person</span>
              <span>Entrar</span>
            </button>
          )}
        </div>

        {/* Desktop Actions (>= lg) */}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          <div className="flex p-1 rounded-[6px] bg-white/5 border border-white/10">
            <button
              type="button"
              onClick={onSelectShop}
              className={`px-3 py-1.5 rounded-[4px] text-xs font-medium transition-colors cursor-pointer ${
                tab === 'shop'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              Catálogo ({productsCount})
            </button>
            <button
              type="button"
              onClick={onSelectOrders}
              className={`px-3 py-1.5 rounded-[4px] text-xs font-medium transition-colors cursor-pointer ${
                tab === 'orders'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              Mis Pedidos{customer ? ` (${ordersCount})` : ''}
            </button>
          </div>

          {customer ? (
            <div className="flex items-center gap-2.5 pl-2.5 border-l border-white/10">
              <div className="text-right">
                <p className="text-xs font-semibold text-white leading-tight">
                  {customer.name}
                </p>
                <p className="font-mono text-[10px] text-zinc-400">
                  {customer.email}
                </p>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] border border-white/15 bg-white/5 hover:bg-white/10 text-xs text-zinc-200 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]">logout</span>
                <span>Salir</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 pl-2.5 border-l border-white/10">
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-3 py-1.5 rounded-[6px] border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-zinc-200 cursor-pointer"
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="px-3 py-1.5 rounded-[6px] bg-[#1D4ED8] hover:bg-[#1e40af] text-xs font-semibold text-white cursor-pointer"
              >
                Crear cuenta
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
