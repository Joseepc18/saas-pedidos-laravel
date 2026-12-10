import { getTenantHostLabel } from '../../utils/tenantHost'

export default function CustomerAccountView({
  tenant,
  customer,
  ordersCount,
  onGoToOrders,
  onGoToShop,
  onLogout,
}) {
  return (
    <section className="max-w-md mx-auto space-y-4">
      <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center text-[#1D4ED8] shrink-0">
            <span className="material-symbols-outlined text-[24px]">person</span>
          </div>
          <div className="min-w-0">
            <h1 className="font-display font-bold text-base text-[#111318] truncate">
              {customer.name}
            </h1>
            <p className="font-mono text-xs text-[#5C606A] truncate">
              {customer.email}
            </p>
          </div>
        </div>

        <div className="p-3 rounded-[6px] bg-[#F7F7F4] border border-[#E4E4DF] flex items-center justify-between gap-2 text-xs">
          <span className="text-[#5C606A]">Tienda activa</span>
          <span className="font-mono text-[#111318] truncate">
            {getTenantHostLabel(tenant.slug)}
          </span>
        </div>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={onGoToOrders}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-[6px] bg-[#F7F7F4] hover:bg-blue-50 border border-[#E4E4DF] hover:border-[#1D4ED8] text-sm font-medium text-[#111318] transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2.5">
              <span className="material-symbols-outlined text-[18px] text-[#1D4ED8]">
                receipt_long
              </span>
              <span>Mis Pedidos</span>
            </span>
            <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-white border border-[#E4E4DF] text-[#5C606A]">
              {ordersCount}
            </span>
          </button>

          <button
            type="button"
            onClick={onGoToShop}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-[6px] bg-[#F7F7F4] hover:bg-blue-50 border border-[#E4E4DF] hover:border-[#1D4ED8] text-sm font-medium text-[#111318] transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2.5">
              <span className="material-symbols-outlined text-[18px] text-[#5C606A]">
                storefront
              </span>
              <span>Seguir comprando</span>
            </span>
            <span className="material-symbols-outlined text-[17px] text-[#5C606A]">
              chevron_right
            </span>
          </button>
        </div>

        <div className="pt-3 border-t border-[#E4E4DF]">
          <button
            type="button"
            onClick={onLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[6px] bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">logout</span>
            <span>Cerrar sesión</span>
          </button>
        </div>
      </div>
    </section>
  )
}
