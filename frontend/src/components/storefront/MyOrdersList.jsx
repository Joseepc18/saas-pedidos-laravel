import { ORDER_FLOW_STEPS, ORDER_STATUS_META } from '../../constants/orderStatus'
import {
  formatCurrency,
  formatDateTime,
  formatOrderCode,
} from '../../utils/formatters'

export default function MyOrdersList({
  tenantName,
  orders,
  loading,
  onRefresh,
  onGoToShop,
}) {
  return (
    <section className="max-w-4xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#111318]">
            Mis Pedidos en {tenantName}
          </h1>
          <p className="text-sm text-[#5C606A]">
            Solo tú puedes ver el historial y estado de tus pedidos en esta tienda.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center self-start sm:self-auto gap-1.5 px-3 py-1.5 rounded-[6px] bg-white border border-[#E4E4DF] text-xs font-medium text-[#5C606A] hover:text-[#111318] cursor-pointer shrink-0"
        >
          <span className={`material-symbols-outlined text-[16px] ${loading ? 'animate-spin' : ''}`}>
            refresh
          </span>
          <span>Actualizar</span>
        </button>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-10 text-center space-y-3">
          <p className="text-sm text-[#5C606A]">
            Todavía no has realizado pedidos en {tenantName}.
          </p>
          <button
            type="button"
            onClick={onGoToShop}
            className="px-4 py-2 rounded-[6px] bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
          >
            Ir al catálogo
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const meta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.pendiente
            const currentIdx = ORDER_FLOW_STEPS.indexOf(order.status)

            return (
              <article
                key={order.id}
                className="bg-white border border-[#E4E4DF] rounded-[8px] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4DF] pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono font-bold text-sm text-[#1D4ED8]">
                      {formatOrderCode(order.id)}
                    </span>
                    {order.payment_reference && (
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#F7F7F4] border border-[#E4E4DF] text-[#5C606A]">
                        {order.payment_reference}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded text-xs font-medium border ${meta.badge}`}
                    >
                      {meta.label}
                    </span>
                    <span className="font-display font-bold text-base tabular-nums">
                      {formatCurrency(order.total)}
                    </span>
                  </div>
                </div>

                {order.status === 'cancelado' ? (
                  <div className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-700">
                    Pedido cancelado.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                    {ORDER_FLOW_STEPS.map((step, idx) => (
                      <div
                        key={step}
                        className={`p-2 rounded-[6px] border text-xs font-medium ${
                          idx === currentIdx
                            ? 'bg-blue-50 border-[#1D4ED8] text-[#1D4ED8] font-semibold'
                            : idx < currentIdx
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-[#F7F7F4] border-[#E4E4DF] text-[#5C606A]'
                        }`}
                      >
                        {ORDER_STATUS_META[step].label}
                      </div>
                    ))}
                  </div>
                )}

                <div className="divide-y divide-[#E4E4DF] border border-[#E4E4DF] rounded-[6px]">
                  {(order.items || []).map((it) => (
                    <div
                      key={it.id}
                      className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="min-w-0 break-words">
                        <strong>{it.product_name}</strong>{' '}
                        <span className="font-mono text-[#5C606A]">
                          ({it.product_sku}) ×{it.quantity}
                        </span>
                      </span>
                      <span className="font-mono font-medium tabular-nums shrink-0">
                        {formatCurrency(it.subtotal)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C606A]">
                  <span>
                    Método:{' '}
                    <strong>
                      {order.payment_method === 'tarjeta_simulada'
                        ? 'Tarjeta'
                        : 'Contra entrega'}
                    </strong>
                  </span>
                  <span>
                    Notificación:{' '}
                    {order.notified_at ? (
                      <strong className="text-emerald-700">
                        Enviada ({formatDateTime(order.notified_at)})
                      </strong>
                    ) : (
                      <strong>Pendiente</strong>
                    )}
                  </span>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
