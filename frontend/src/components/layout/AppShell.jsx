import { useCallback, useEffect, useState } from 'react'
import Toast from './Toast'

export default function AppShell({
  renderSidebar,
  headerLeading,
  headerActions = null,
  searchValue = '',
  onSearchChange = null,
  searchPlaceholder = 'Buscar...',
  toast = null,
  mainClassName = '',
  children,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const closeMobileMenu = useCallback(() => {
    setMobileMenuOpen(false)
  }, [])

  useEffect(() => {
    if (!mobileMenuOpen) return undefined

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false)
      }
    }

    const mediaQuery = window.matchMedia('(min-width: 1024px)')
    const handleViewportChange = (event) => {
      if (event.matches) {
        setMobileMenuOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    mediaQuery.addEventListener('change', handleViewportChange)

    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', handleKeyDown)
      mediaQuery.removeEventListener('change', handleViewportChange)
    }
  }, [mobileMenuOpen])

  const hasSearch = typeof onSearchChange === 'function'

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#111318]">
      {/* Mobile drawer backdrop */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={closeMobileMenu}
          className="fixed inset-0 bg-black/50 backdrop-blur-[1px] z-30 lg:hidden"
        />
      )}

      {/* Responsive Sidebar: slide-in drawer on <lg, fixed rail on >=lg */}
      <aside
        aria-label="Menú lateral"
        className={`fixed inset-y-0 left-0 z-40 w-64 max-w-[85vw] lg:w-60 bg-[#111318] border-r border-[#232730] transform transition-transform duration-200 ease-out lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        {renderSidebar({ closeMobileMenu })}
      </aside>

      {/* Main Content Area */}
      <div className="lg:pl-60 min-h-screen flex flex-col min-w-0">
        <header className="sticky top-0 w-full bg-white/95 backdrop-blur-sm border-b border-[#E4E4DF] z-20">
          <div className="flex items-center justify-between gap-3 w-full px-4 sm:px-6 py-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Abrir menú de navegación"
                aria-expanded={mobileMenuOpen}
                className="lg:hidden inline-flex items-center justify-center w-9 h-9 -ml-1 rounded-[6px] text-[#111318] hover:bg-[#F7F7F4] border border-[#E4E4DF] shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">menu</span>
              </button>
              <div className="min-w-0 flex items-center gap-2.5 sm:gap-3 flex-1">
                {headerLeading}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {hasSearch && (
                <div className="hidden md:block relative w-56 lg:w-64">
                  <span className="material-symbols-outlined text-[18px] text-[#5C606A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                    search
                  </span>
                  <input
                    type="text"
                    value={searchValue}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#F7F7F4] border border-[#E4E4DF] rounded-[6px] text-[#111318] placeholder:text-[#5C606A] focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
                  />
                </div>
              )}
              {headerActions}
            </div>
          </div>

          {hasSearch && (
            <div className="md:hidden px-4 pb-3">
              <div className="relative w-full">
                <span className="material-symbols-outlined text-[18px] text-[#5C606A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  search
                </span>
                <input
                  type="text"
                  value={searchValue}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#F7F7F4] border border-[#E4E4DF] rounded-[6px] text-[#111318] placeholder:text-[#5C606A] focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
                />
              </div>
            </div>
          )}
        </header>

        <Toast toast={toast} />

        <main
          className={`p-4 sm:p-6 lg:p-8 max-w-[1520px] w-full mx-auto flex-1 min-w-0 ${mainClassName}`.trim()}
        >
          {children}
        </main>
      </div>
    </div>
  )
}
