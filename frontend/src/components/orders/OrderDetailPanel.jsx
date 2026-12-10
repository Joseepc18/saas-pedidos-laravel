import { ORDER_FLOW_STEPS, ORDER_STATUS_META } from '../../constants/orderStatus'
import {
  formatCurrency,
  formatDateTime,
  formatOrderCode,
} from '../../utils/formatters'

function getForwardTransition(order) {
  return (order.allowed_transitions || []).find((s) => s !== 'cancelado') || null
}

function canCancel(order) {
  return (order.allowed_transitions || []).includes('cancelado')
}

export default function OrderDetailPanel({
  order,
  updatingOrderId,
  onTransitionStatus,
}) {
  if (!order) {
    return (
      <aside className="w-full bg-white border border-[#E4E4DF] rounded-[8px] p-5 space-y-5">
        <div className="py-12 text-center text-sm text-[#5C606A]">
          Selecciona un pedido de la tabla para ver su detalle y acciones disponibles.
        </div>
      </aside>
    )
  }

  const nextTransition = getForwardTransition(order)
  const cancellable = canCancel(order)

  return (
    <aside className="w-full bg-white border border-[#E4E4DF] rounded-[8px] p-5 space-y-5">
      <div className="flex items-start justify-between gap-2 border-b border-[#E4E4DF] pb-4">
        <div>
          <span className="font-mono text-xs text-[#1D4ED8] font-semibold">
            Detalle del Pedido {formatOrderCode(order.id)}
          </span>
          <h2 className="text-lg font-display font-bold text-[#111318] mt-0.5">
            {order.customer_name}
          </h2>
          {order.customer_email && (
            <p className="font-mono text-[11px] text-[#5C606A] mt-0.5">
              {order.customer_email}
            </p>
          )}
        </div>
        <span
          className={`inline-flex items-center px-2.5 py-1 rounded text-xs font-medium border ${
            ORDER_STATUS_META[order.status]?.badge || ''
          }`}
        >
          {ORDER_STATUS_META[order.status]?.label || order.status}
        </span>
      </div>

      {/* State Machine Visual Stepper */}
      <div className="space-y-2">
        <p className="text-xs font-medium text-[#5C606A]">Progreso del Pedido</p>
        {order.status === 'cancelado' ? (
          <div className="p-3 rounded-[6px] bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
            <span className="material-symbols-outlined text-[16px]">cancel</span>
            <span>Pedido cancelado — el stock fue restaurado al inventario.</span>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-2 text-center">
            {ORDER_FLOW_STEPS.map((step, idx) => {
              const currentIdx = ORDER_FLOW_STEPS.indexOf(order.status)
              const isCurrent = idx === currentIdx
              const isCompleted = idx < currentIdx
              return (
                <div
                  key={step}
                  className={`px-2.5 py-2 rounded-[6px] border text-xs font-medium truncate ${
                    isCurrent
                      ? 'bg-blue-50 border-[#1D4ED8] text-[#1D4ED8] font-semibold'
                      : isCompleted
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-[#F7F7F4] border-[#E4E4DF] text-[#5C606A]'
                  }`}
                >
                  <span className="font-mono text-[10px] opacity-70 mr-1">
                    {idx + 1}.
                  </span>
                  {ORDER_STATUS_META[step].label}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Items List */}
      <div className="space-y-2.5">
        <p className="text-xs font-medium text-[#5C606A]">Ítems del Pedido</p>
        <div className="divide-y divide-[#E4E4DF] border border-[#E4E4DF] rounded-[6px]">
          {(order.items || []).map((item) => (
            <div
              key={item.id}
              className="p-3 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#111318] truncate">
                  {item.product_name}
                </p>
                <p className="font-mono text-[11px] text-[#5C606A]">
                  {item.product_sku} · {item.quantity} ×{' '}
                  {formatCurrency(item.unit_price)}
                </p>
              </div>
              <span className="font-mono text-sm font-semibold tabular-nums text-[#111318] shrink-0">
                {formatCurrency(item.subtotal)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Total */}
      <div className="flex items-center justify-between pt-2 border-t border-[#E4E4DF]">
        <span className="text-sm font-medium text-[#5C606A]">Total del Pedido</span>
        <span className="text-xl font-display font-bold tabular-nums text-[#111318]">
          {formatCurrency(order.total)}
        </span>
      </div>

      {/* Payment & Origin */}
      <div className="p-3 rounded-[6px] bg-[#F7F7F4] border border-[#E4E4DF] space-y-1.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="text-[#5C606A]">Origen / Pago</span>
          <span className="font-medium text-[#111318] text-right">
            {order.source === 'tienda_publica' ? 'Tienda pública' : 'Panel dueño'} ·{' '}
            {order.payment_method === 'tarjeta_simulada'
              ? 'Tarjeta simulada'
              : 'Contra entrega'}
          </span>
        </div>
        {order.payment_reference && (
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[#5C606A]">Referencia</span>
            <span className="font-mono text-[11px] text-[#1D4ED8] break-all">
              {order.payment_reference}
            </span>
          </div>
        )}
      </div>

      {/* Queue Notification Status */}
      <div className="p-3 rounded-[6px] bg-[#F7F7F4] border border-[#E4E4DF] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[16px] text-[#5C606A]">
            notifications_active
          </span>
          <span className="text-xs font-medium text-[#5C606A]">
            Notificación al cliente
          </span>
        </div>
        <span className="font-mono text-[11px] text-[#111318]">
          {order.notified_at
            ? formatDateTime(order.notified_at)
            : 'Pendiente'}
        </span>
      </div>

      {/* Detail Action Buttons */}
      {(nextTransition || cancellable) && (
        <div className="space-y-2 pt-1">
          {nextTransition && (
            <button
              type="button"
              disabled={updatingOrderId === order.id}
              onClick={() => onTransitionStatus(order.id, nextTransition)}
              className="w-full py-2.5 px-4 rounded-[6px] bg-[#1D4ED8] hover:bg-[#1e40af] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              Avanzar a {ORDER_STATUS_META[nextTransition].label}
            </button>
          )}
          {cancellable && (
            <button
              type="button"
              disabled={updatingOrderId === order.id}
              onClick={() => onTransitionStatus(order.id, 'cancelado')}
              className="w-full py-2.5 px-4 rounded-[6px] bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancelar y devolver stock
            </button>
          )}
        </div>
      )}
    </aside>
  )
}
