import { useMemo } from 'react'
import { formatCurrency, formatOrderCode } from '../api/client'

const STATUS_ROWS = [
  { key: 'pendiente', label: 'Pendiente', bar: 'bg-amber-500', pill: 'bg-amber-50 text-amber-800 border-amber-200' },
  { key: 'pagado', label: 'Pagado', bar: 'bg-blue-600', pill: 'bg-blue-50 text-blue-800 border-blue-200' },
  { key: 'procesando', label: 'Procesando', bar: 'bg-teal-600', pill: 'bg-teal-50 text-teal-800 border-teal-200' },
  { key: 'enviado', label: 'Enviado', bar: 'bg-emerald-600', pill: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  { key: 'cancelado', label: 'Cancelado', bar: 'bg-red-500', pill: 'bg-red-50 text-red-700 border-red-200' },
]

export default function DashboardView({
  tenant,
  orders,
  products,
  customers,
  onNavigate,
}) {
  const stats = useMemo(() => {
    const revenue = orders
      .filter((o) => o.status !== 'cancelado')
      .reduce((sum, o) => sum + Number(o.total || 0), 0)
    const totalUnits = products.reduce((sum, p) => sum + Number(p.stock || 0), 0)
    const notifiedCount = orders.filter((o) => Boolean(o.notified_at)).length
    const lowStock = products.filter((p) => Number(p.stock) <= 5)

    return {
      revenue,
      totalUnits,
      notifiedCount,
      lowStock,
    }
  }, [orders, products])

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-[#111318]">
            Dashboard — {tenant?.name}
          </h1>
          <p className="text-sm text-[#5C606A] mt-0.5">
            Resumen operativo, inventario y estado de notificaciones en segundo plano
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className="px-3.5 py-2 rounded-[8px] bg-white border border-[#E4E4DF] hover:border-[#1D4ED8] text-xs font-semibold text-[#111318] transition-colors cursor-pointer"
          >
            Gestionar Catálogo
          </button>
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="px-4 py-2 rounded-[8px] bg-[#1D4ED8] hover:bg-[#1e40af] text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            Ir a Pedidos
          </button>
        </div>
      </div>

      {/* 4 Executive KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-4">
          <p className="text-xs font-medium text-[#5C606A]">Ingresos del Tenant</p>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-display font-bold tabular-nums text-[#111318]">
              {formatCurrency(stats.revenue)}
            </span>
            <span className="font-mono text-xs text-[#1D4ED8]">USD</span>
          </div>
        </div>

        <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-4">
          <p className="text-xs font-medium text-[#5C606A]">Pedidos Procesados</p>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-display font-bold tabular-nums text-[#111318]">
              {orders.length}
            </span>
            <span className="font-mono text-xs text-emerald-700">
              {stats.notifiedCount} notificados
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-4">
          <p className="text-xs font-medium text-[#5C606A]">Inventario Activo</p>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-display font-bold tabular-nums text-[#111318]">
              {stats.totalUnits} uds
            </span>
            <span className="font-mono text-xs text-[#5C606A]">
              {products.length} SKUs
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-4">
          <p className="text-xs font-medium text-[#5C606A]">Clientes Registrados</p>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-display font-bold tabular-nums text-[#111318]">
              {customers.length}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('customers')}
              className="font-mono text-xs text-[#1D4ED8] hover:underline cursor-pointer"
            >
              Ver lista →
            </button>
          </div>
        </div>
      </section>

      {/* Two-column analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* State machine distribution */}
        <section className="bg-white border border-[#E4E4DF] rounded-[8px] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E4E4DF] pb-3">
            <div>
              <h2 className="font-display font-bold text-base text-[#111318]">
                Máquina de Estados
              </h2>
              <p className="text-xs text-[#5C606A]">
                Distribución actual de pedidos por estado
              </p>
            </div>
            <span className="font-mono text-xs text-[#5C606A]">
              {orders.length} total
            </span>
          </div>

          <div className="space-y-3">
            {STATUS_ROWS.map((row) => {
              const count = orders.filter((o) => o.status === row.key).length
              const pct = orders.length ? Math.round((count / orders.length) * 100) : 0
              return (
                <div key={row.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#111318]">{row.label}</span>
                    <span className="font-mono text-[#5C606A]">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F7F7F4] overflow-hidden border border-[#E4E4DF]">
                    <div
                      className={`h-full rounded-full transition-all ${row.bar}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {/* Low stock alerts */}
        <section className="bg-white border border-[#E4E4DF] rounded-[8px] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E4E4DF] pb-3">
            <div>
              <h2 className="font-display font-bold text-base text-[#111318]">
                Alertas de Stock Bajo
              </h2>
              <p className="text-xs text-[#5C606A]">
                Productos con 5 unidades o menos en inventario
              </p>
            </div>
            <span className="font-mono text-xs px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800">
              {stats.lowStock.length} alertas
            </span>
          </div>

          {stats.lowStock.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#5C606A]">
              Todo tu catálogo tiene stock saludable (&gt; 5 unidades).
            </div>
          ) : (
            <div className="divide-y divide-[#E4E4DF] border border-[#E4E4DF] rounded-[6px]">
              {stats.lowStock.map((product) => (
                <div
                  key={product.id}
                  className="p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#111318] truncate">
                      {product.name}
                    </p>
                    <p className="font-mono text-[11px] text-[#5C606A]">
                      {product.sku} · {formatCurrency(product.price)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-mono text-xs px-2 py-0.5 rounded border ${
                        Number(product.stock) === 0
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {product.stock} uds
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate('catalog')}
                      className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      Reponer
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent orders & queue status */}
      <section className="bg-white border border-[#E4E4DF] rounded-[8px] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E4DF] flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-base text-[#111318]">
              Últimos Pedidos y Cola de Notificaciones
            </h2>
            <p className="text-xs text-[#5C606A]">
              Actividad reciente procesada en PostgreSQL y Laravel Queues
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
          >
            Ver todos →
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E4E4DF] bg-[#F7F7F4] text-[11px] font-mono uppercase text-[#5C606A]">
                <th className="py-2.5 px-4">ID</th>
                <th className="py-2.5 px-4">Cliente</th>
                <th className="py-2.5 px-4">Origen</th>
                <th className="py-2.5 px-4 text-right">Total</th>
                <th className="py-2.5 px-4">Estado</th>
                <th className="py-2.5 px-4">Worker Cola</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4DF]">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#5C606A]">
                    Aún no hay pedidos registrados en esta tienda.
                  </td>
                </tr>
              ) : (
                orders.slice(0, 5).map((order) => {
                  const rowMeta =
                    STATUS_ROWS.find((r) => r.key === order.status) || STATUS_ROWS[0]
                  return (
                    <tr key={order.id} className="hover:bg-[#F7F7F4]/60">
                      <td className="py-3 px-4 font-mono font-semibold text-[#1D4ED8]">
                        {formatOrderCode(order.id)}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#111318]">
                        {order.customer_name}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#5C606A]">
                        {order.source === 'tienda_publica' ? 'Tienda pública' : 'Panel dueño'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                        {formatCurrency(order.total)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-medium border ${rowMeta.pill}`}
                        >
                          {rowMeta.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {order.notified_at ? (
                          <span className="text-emerald-700 font-medium">Notificado</span>
                        ) : (
                          <span className="text-[#5C606A]">En cola</span>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
