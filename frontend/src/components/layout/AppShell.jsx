import { useCallback, useEffect, useState } from 'react'
import BottomNav from './BottomNav'
import Toast from './Toast'

export default function AppShell({
  sidebar,
  getBottomNavItems = null,
  renderMobileSheet = null,
  headerLeading,
  headerActions = null,
  searchValue = '',
  onSearchChange = null,
  searchPlaceholder = 'Buscar...',
  toast = null,
  mainClassName = '',
  children,
}) {
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false)

  const openMobileSheet = useCallback(() => {
    setMobileSheetOpen(true)
  }, [])

  const closeMobileSheet = useCallback(() => {
    setMobileSheetOpen(false)
  }, [])

  const toggleMobileSheet = useCallback(() => {
    setMobileSheetOpen((prev) => !prev)
  }, [])

  useEffect(() => {
    if (!mobileSheetOpen) return undefined

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileSheetOpen(false)
      }
    }

    const mediaQuery = window.matchMedia('(min-width: 1024px)')
    const handleViewportChange = (event) => {
      if (event.matches) {
        setMobileSheetOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    mediaQuery.addEventListener('change', handleViewportChange)

    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', handleKeyDown)
      mediaQuery.removeEventListener('change', handleViewportChange)
    }
  }, [mobileSheetOpen])

  const hasSearch = typeof onSearchChange === 'function'
  const bottomNavItems =
    typeof getBottomNavItems === 'function'
      ? getBottomNavItems({
          mobileSheetOpen,
          openMobileSheet,
          closeMobileSheet,
          toggleMobileSheet,
        })
      : []

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#111318]">
      {/* Desktop Sidebar Rail (>= lg) */}
      <aside
        aria-label="Menú lateral"
        className="hidden lg:block fixed inset-y-0 left-0 z-30 w-60 bg-[#111318] border-r border-[#232730]"
      >
        {sidebar}
      </aside>

      {/* Main Content Area */}
      <div className="lg:pl-60 min-h-screen flex flex-col min-w-0">
        <header className="sticky top-0 w-full bg-white/95 backdrop-blur-sm border-b border-[#E4E4DF] z-20">
          <div className="flex items-center justify-between gap-3 w-full px-4 sm:px-6 py-3">
            <div className="min-w-0 flex items-center gap-2.5 sm:gap-3 flex-1">
              {headerLeading}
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
          className={`p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-[1520px] w-full mx-auto flex-1 min-w-0 ${mainClassName}`.trim()}
        >
          {children}
        </main>
      </div>

      {/* Mobile Bottom Sheet for Account / Store Actions (< lg) */}
      {mobileSheetOpen && renderMobileSheet && (
        <div className="lg:hidden fixed inset-0 z-40 flex items-end justify-center">
          <div
            aria-hidden="true"
            onClick={closeMobileSheet}
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
          />
          <div className="relative z-10 w-full max-w-lg bg-[#111318] text-white border-t border-[#232730] rounded-t-[16px] p-5 pb-7 shadow-2xl space-y-4">
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />
            {renderMobileSheet({ closeMobileSheet })}
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar (< lg) */}
      <BottomNav items={bottomNavItems} />
    </div>
  )
}
