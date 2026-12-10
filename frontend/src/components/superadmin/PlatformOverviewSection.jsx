import { useMemo } from 'react'
import { ORDER_STATUS_META } from '../../constants/orderStatus'
import {
  formatCurrency,
  formatDateTime,
  formatOrderCode,
} from '../../utils/formatters'
import { getStorefrontUrl, getTenantAdminUrl } from '../../utils/tenantHost'

export default function PlatformOverviewSection({
  tenants,
  recentOrders,
  totalRevenue,
  onOpenAccess,
  onGoToStores,
}) {
  const rankedTenants = useMemo(() => {
    return [...tenants].sort((a, b) => Number(b.revenue || 0) - Number(a.revenue || 0))
  }, [tenants])

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Revenue & Store Ranking */}
      <section className="bg-white border border-[#E4E4DF] rounded-[8px] p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[#E4E4DF] pb-3">
          <div>
            <h2 className="font-display font-bold text-base text-[#111318]">
              Rendimiento por Tienda
            </h2>
            <p className="text-xs text-[#5C606A]">
              Participación en ventas y accesos rápidos de cada comercio
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToStores}
            className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
          >
            Ver todas →
          </button>
        </div>

        {rankedTenants.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#5C606A]">
            Aún no hay tiendas registradas en la plataforma.
          </p>
        ) : (
          <div className="space-y-4">
            {rankedTenants.map((tenant) => {
              const revenue = Number(tenant.revenue || 0)
              const share =
                totalRevenue > 0 ? Math.round((revenue / totalRevenue) * 100) : 0

              return (
                <div key={tenant.id} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          tenant.is_active ? 'bg-emerald-500' : 'bg-red-500'
                        }`}
                      />
                      <span className="text-sm font-semibold text-[#111318] truncate">
                        {tenant.name}
                      </span>
                      <span className="font-mono text-[11px] text-[#5C606A] shrink-0">
                        {tenant.orders_count} pedidos
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#111318]">
                        {formatCurrency(revenue)}
                      </span>
                      <span className="font-mono text-[11px] text-[#5C606A]">
                        ({share}%)
                      </span>
                    </div>
                  </div>

                  <div className="h-2 rounded-full bg-[#F7F7F4] overflow-hidden border border-[#E4E4DF]/70">
                    <div
                      className={`h-full rounded-full transition-all ${
                        tenant.is_active ? 'bg-[#1D4ED8]' : 'bg-zinc-400'
                      }`}
                      style={{ width: `${Math.max(share, revenue > 0 ? 4 : 0)}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
                    <span className="text-[#5C606A] truncate">
                      Dueño: {tenant.owner?.name || 'Sin asignar'} · {tenant.products_count} productos · {tenant.customers_count} clientes
                    </span>
                    <div className="inline-flex items-center gap-2 shrink-0">
                      <a
                        href={getTenantAdminUrl(tenant.slug)}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-[#1D4ED8] hover:underline"
                      >
                        Panel dueño ↗
                      </a>
                      <a
                        href={getStorefrontUrl(tenant.slug)}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-[#5C606A] hover:text-[#111318] hover:underline"
                      >
                        Tienda ↗
                      </a>
                      <button
                        type="button"
                        onClick={() => onOpenAccess(tenant)}
                        className="font-medium text-[#111318] hover:text-[#1D4ED8] cursor-pointer"
                      >
                        Copiar accesos
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Global Recent Orders */}
      <section className="bg-white border border-[#E4E4DF] rounded-[8px] p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[#E4E4DF] pb-3">
          <div>
            <h2 className="font-display font-bold text-base text-[#111318]">
              Últimos Pedidos en la Plataforma
            </h2>
            <p className="text-xs text-[#5C606A]">
              Actividad reciente consolidada de todas las tiendas
            </p>
          </div>
          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#F7F7F4] border border-[#E4E4DF] text-[#5C606A]">
            {recentOrders.length} recientes
          </span>
        </div>

        {recentOrders.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#5C606A]">
            Todavía no hay pedidos registrados en ninguna tienda.
          </p>
        ) : (
          <div className="divide-y divide-[#E4E4DF]">
            {recentOrders.map((order) => {
              const statusMeta =
                ORDER_STATUS_META[order.status] || ORDER_STATUS_META.pendiente

              return (
                <div
                  key={order.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-semibold text-[#111318]">
                        {formatOrderCode(order.id)}
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#F7F7F4] border border-[#E4E4DF] text-[#5C606A] truncate max-w-[160px]">
                        {order.tenant_name || order.tenant_slug}
                      </span>
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded border ${statusMeta.badge}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <p className="text-xs text-[#5C606A] mt-0.5 truncate">
                      {order.customer_name} · {formatDateTime(order.created_at)}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#111318] shrink-0">
                    {formatCurrency(order.total)}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
