import { useEffect, useMemo, useState } from 'react'
import NewOrderModal from '../components/orders/NewOrderModal'
import OrderDetailPanel from '../components/orders/OrderDetailPanel'
import {
  ORDER_FILTER_OPTIONS,
  ORDER_STATUS_META,
} from '../constants/orderStatus'
import {
  formatCurrency,
  formatDateTime,
  formatOrderCode,
} from '../utils/formatters'

function getForwardTransition(order) {
  return (order.allowed_transitions || []).find((s) => s !== 'cancelado') || null
}

function canCancel(order) {
  return (order.allowed_transitions || []).includes('cancelado')
}

export default function OrdersPage({
  orders,
  products,
  searchQuery,
  loading,
  updatingOrderId,
  onRefresh,
  onTransitionStatus,
  onCreateOrder,
}) {
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedOrderId, setSelectedOrderId] = useState(null)
  const [showNewOrderModal, setShowNewOrderModal] = useState(false)

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return orders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false
      if (!q) return true
      const idStr = formatOrderCode(order.id).toLowerCase()
      const itemsText = (order.items || [])
        .map((it) => `${it.product_name || ''} ${it.product_sku || ''}`)
        .join(' ')
        .toLowerCase()
      return (
        idStr.includes(q) ||
        order.customer_name.toLowerCase().includes(q) ||
        itemsText.includes(q)
      )
    })
  }, [orders, statusFilter, searchQuery])

  useEffect(() => {
    if (filteredOrders.length === 0) {
      setSelectedOrderId(null)
      return
    }
    if (!filteredOrders.some((o) => o.id === selectedOrderId)) {
      setSelectedOrderId(filteredOrders[0].id)
    }
  }, [filteredOrders, selectedOrderId])

  const selectedOrder =
    filteredOrders.find((o) => o.id === selectedOrderId) || null

  const kpis = useMemo(() => {
    const pendingCount = orders.filter((o) => o.status === 'pendiente').length
    const totalUnits = products.reduce((sum, p) => sum + Number(p.stock || 0), 0)
    const revenue = orders
      .filter((o) => o.status !== 'cancelado')
      .reduce((sum, o) => sum + Number(o.total || 0), 0)

    return {
      totalOrders: orders.length,
      pendingCount,
      totalUnits,
      productsCount: products.length,
      revenue,
    }
  }, [orders, products])

  function countByStatus(status) {
    if (status === 'all') return orders.length
    return orders.filter((o) => o.status === status).length
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-[#111318]">
            Gestión de Pedidos
          </h1>
          <p className="text-sm text-[#5C606A] mt-0.5">
            Administra el estado, pagos y seguimiento de todos los pedidos
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewOrderModal(true)}
          className="inline-flex items-center justify-center self-start sm:self-auto gap-2 px-4 py-2.5 rounded-[8px] bg-[#1D4ED8] hover:bg-[#1e40af] text-white text-sm font-semibold transition-colors cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          <span>Nuevo Pedido</span>
        </button>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-4">
          <p className="text-xs font-medium text-[#5C606A]">Pedidos Totales</p>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-display font-bold tabular-nums text-[#111318]">
              {kpis.totalOrders}
            </span>
            <span className="font-mono text-xs text-[#5C606A]">registrados</span>
          </div>
        </div>

        <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#5C606A]">Pendientes</p>
            <span className="w-2 h-2 rounded-full bg-amber-500" />
          </div>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-display font-bold tabular-nums text-[#111318]">
              {kpis.pendingCount}
            </span>
            <span className="font-mono text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
              Requiere pago
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-4">
          <p className="text-xs font-medium text-[#5C606A]">Unidades en Stock</p>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-display font-bold tabular-nums text-[#111318]">
              {kpis.totalUnits}
            </span>
            <span className="font-mono text-xs text-[#5C606A]">
              {kpis.productsCount} productos
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-4">
          <p className="text-xs font-medium text-[#5C606A]">Ingresos Totales</p>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-display font-bold tabular-nums text-[#111318]">
              {formatCurrency(kpis.revenue)}
            </span>
            <span className="font-mono text-xs font-medium text-[#1D4ED8]">USD</span>
          </div>
        </div>
      </section>

      {/* Filter Pills */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {ORDER_FILTER_OPTIONS.map((key) => {
            const active = statusFilter === key
            const label = key === 'all' ? 'Todos' : ORDER_STATUS_META[key].label
            return (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-3 py-1.5 rounded-[6px] text-xs transition-colors cursor-pointer ${
                  active
                    ? 'font-semibold bg-[#111318] text-white'
                    : 'font-medium bg-white border border-[#E4E4DF] text-[#5C606A] hover:text-[#111318]'
                }`}
              >
                {label} ({countByStatus(key)})
              </button>
            )
          })}
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-xs font-medium text-[#5C606A] hover:text-[#111318] hover:bg-black/5 transition-colors cursor-pointer disabled:opacity-50"
        >
          <span className={`material-symbols-outlined text-[16px] ${loading ? 'animate-spin' : ''}`}>
            refresh
          </span>
          <span>Actualizar</span>
        </button>
      </section>

      {/* Split Content: Table + Detail Panel */}
      <section className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_330px] 2xl:grid-cols-[minmax(0,1fr)_370px] gap-5 items-start">
        <div className="min-w-0 bg-white border border-[#E4E4DF] rounded-[8px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E4DF] bg-[#F7F7F4] text-[11px] font-mono font-medium text-[#5C606A] uppercase tracking-wider">
                  <th className="py-3 px-2.5">ID</th>
                  <th className="py-3 px-2.5">Cliente</th>
                  <th className="py-3 px-2.5 hidden 2xl:table-cell">Productos</th>
                  <th className="py-3 px-2.5 text-right">Total</th>
                  <th className="py-3 px-2.5">Estado</th>
                  <th className="py-3 px-2.5">Notif.</th>
                  <th className="py-3 px-2.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4DF] text-sm">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-[#5C606A]">
                      No hay pedidos que coincidan con este filtro.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => {
                    const meta =
                      ORDER_STATUS_META[order.status] || ORDER_STATUS_META.pendiente
                    const isSelected = selectedOrder?.id === order.id
                    const nextStep = getForwardTransition(order)
                    const busy = updatingOrderId === order.id
                    const itemsSummary = (order.items || [])
                      .map((it) => `${it.product_name} ×${it.quantity}`)
                      .join(', ')

                    return (
                      <tr
                        key={order.id}
                        onClick={() => setSelectedOrderId(order.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-blue-50/50'
                            : 'hover:bg-[#F7F7F4]/80'
                        }`}
                      >
                        <td
                          className={`py-2.5 px-2.5 font-mono text-xs font-semibold whitespace-nowrap ${
                            isSelected ? 'text-[#1D4ED8]' : 'text-[#111318]'
                          }`}
                        >
                          {formatOrderCode(order.id)}
                        </td>
                        <td className="py-2.5 px-2.5 max-w-[140px]">
                          <p className="font-medium text-xs sm:text-sm text-[#111318] truncate">
                            {order.customer_name}
                          </p>
                          <p
                            className="text-[11px] text-[#5C606A] truncate 2xl:hidden"
                            title={itemsSummary}
                          >
                            {itemsSummary || '—'}
                          </p>
                        </td>
                        <td
                          className="py-2.5 px-2.5 text-xs text-[#5C606A] max-w-[165px] truncate hidden 2xl:table-cell"
                          title={itemsSummary}
                        >
                          {itemsSummary || '—'}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono text-xs font-medium tabular-nums text-[#111318] whitespace-nowrap">
                          {formatCurrency(order.total)}
                        </td>
                        <td className="py-2.5 px-2.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${meta.badge}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-2.5 px-2.5 whitespace-nowrap">
                          {order.notified_at ? (
                            <span
                              title={`Notificado: ${formatDateTime(order.notified_at)}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200"
                            >
                              <span className="material-symbols-outlined text-[13px]">
                                check_circle
                              </span>
                              <span className="hidden 2xl:inline">Notificado</span>
                              <span className="2xl:hidden">OK</span>
                            </span>
                          ) : (
                            <span
                              title="Notificación pendiente de envío"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-zinc-100 text-zinc-600 border border-zinc-200"
                            >
                              <span className="material-symbols-outlined text-[13px]">
                                schedule
                              </span>
                              <span>Pendiente</span>
                            </span>
                          )}
                        </td>
                        <td
                          className="py-2.5 px-2.5 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {nextStep || canCancel(order) ? (
                            <div className="inline-flex items-center gap-1">
                              {nextStep && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => onTransitionStatus(order.id, nextStep)}
                                  className="px-2 py-1 rounded text-[11px] font-medium bg-[#1D4ED8] hover:bg-[#1e40af] text-white transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  {meta.nextActionLabel ||
                                    ORDER_STATUS_META[nextStep].label}
                                </button>
                              )}
                              {canCancel(order) && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => onTransitionStatus(order.id, 'cancelado')}
                                  className="px-2 py-1 rounded text-[11px] font-medium bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  Cancelar
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="font-mono text-[11px] text-[#5C606A]">
                              Final
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <OrderDetailPanel
          order={selectedOrder}
          updatingOrderId={updatingOrderId}
          onTransitionStatus={onTransitionStatus}
        />
      </section>

      {showNewOrderModal && (
        <NewOrderModal
          products={products}
          onCreateOrder={onCreateOrder}
          onClose={() => setShowNewOrderModal(false)}
        />
      )}
    </div>
  )
}
