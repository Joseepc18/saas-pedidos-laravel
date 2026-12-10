export default function Sidebar({
  brandIcon = 'terminal',
  brandBadge = 'SaaS',
  brandBadgeClassName = 'bg-white/10 text-zinc-300',
  contextCard = null,
  sectionLabel = 'Operación',
  navItems = [],
  activeTab,
  onSelectTab,
  user,
  userIcon = 'account_circle',
  onLogout,
  onCloseMobile = null,
}) {
  return (
    <div className="flex flex-col justify-between h-full px-4 py-5 overflow-y-auto">
      <div className="space-y-5">
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-2 px-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-[6px] bg-[#1D4ED8] flex items-center justify-center text-white shrink-0">
              <span className="material-symbols-outlined text-[17px]">
                {brandIcon}
              </span>
            </div>
            <span className="text-lg font-display font-bold text-white tracking-tight truncate">
              TechOrders
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${brandBadgeClassName}`}
            >
              {brandBadge}
            </span>
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Cerrar menú"
                className="lg:hidden p-1 rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            )}
          </div>
        </div>

        {/* Context Card (Tenant or Platform Console) */}
        {contextCard}

        {/* Navigation */}
        <div className="space-y-1.5">
          <p className="px-3 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            {sectionLabel}
          </p>
          <nav aria-label="Navegación principal" className="space-y-1">
            {navItems.map((item) => {
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(item.id)
                    onCloseMobile?.()
                  }}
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
                  {item.count !== null && item.count !== undefined && (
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

      {/* Bottom: User Profile */}
      <div className="pt-3 mt-6 border-t border-white/10 space-y-3">
        <div className="flex items-center gap-3 px-2">
          <span className="material-symbols-outlined text-[26px] text-zinc-400 shrink-0">
            {userIcon}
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
          onClick={() => {
            onCloseMobile?.()
            onLogout()
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[6px] text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]">logout</span>
          <span>Cerrar sesión</span>
        </button>
      </div>
    </div>
  )
}
