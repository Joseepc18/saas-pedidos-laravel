export default function BottomNav({ items = [], ariaLabel = 'Navegación móvil' }) {
  if (items.length === 0) return null

  return (
    <nav
      aria-label={ariaLabel}
      className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-white/95 backdrop-blur-md border-t border-[#E4E4DF] shadow-[0_-2px_12px_rgba(17,19,24,0.06)] pb-[env(safe-area-inset-bottom)]"
    >
      <div
        className="grid h-16 max-w-lg mx-auto"
        style={{
          gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
        }}
      >
        {items.map((item) => {
          const active = Boolean(item.active)
          const showBadge =
            item.badge !== null &&
            item.badge !== undefined &&
            Number(item.badge) > 0

          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 px-1 transition-colors cursor-pointer ${
                active
                  ? 'text-[#1D4ED8]'
                  : 'text-[#5C606A] hover:text-[#111318]'
              }`}
            >
              {active && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[#1D4ED8]" />
              )}

              <span className="relative inline-flex items-center justify-center">
                <span className="material-symbols-outlined text-[22px]">
                  {item.icon}
                </span>
                {showBadge && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#1D4ED8] text-white font-mono text-[10px] font-bold flex items-center justify-center leading-none">
                    {Number(item.badge) > 99 ? '99+' : item.badge}
                  </span>
                )}
              </span>

              <span
                className={`text-[10px] leading-tight truncate max-w-full ${
                  active ? 'font-semibold' : 'font-medium'
                }`}
              >
                {item.label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
