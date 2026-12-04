import { useEffect, useMemo, useState } from 'react'
import { formatCurrency, formatDateTime, formatOrderCode } from '../api/client'

const STATUS_META = {
  pendiente: {
    label: 'Pendiente',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    nextActionLabel: 'Marcar Pagado',
  },
  pagado: {
    label: 'Pagado',
    badge: 'bg-blue-50 text-blue-800 border-blue-200',
    nextActionLabel: 'Procesar',
  },
  procesando: {
    label: 'Procesando',
    badge: 'bg-teal-50 text-teal-800 border-teal-200',
    nextActionLabel: 'Marcar Enviado',
  },
  enviado: {
    label: 'Enviado',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  cancelado: {
    label: 'Cancelado',
    badge: 'bg-red-50 text-red-700 border-red-200',
  },
}

const FLOW_STEPS = ['pendiente', 'pagado', 'procesando', 'enviado']
const FILTER_OPTIONS = ['all', 'pendiente', 'pagado', 'procesando', 'enviado', 'cancelado']

export default function OrdersView({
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

  // Modal state for creating a manual order from Pedidos
  const [showNewOrderModal, setShowNewOrderModal] = useState(false)
  const [customerName, setCustomerName] = useState('')
  const [pickerQuery, setPickerQuery] = useState('')
  const [cartItems, setCartItems] = useState([])
  const [submittingOrder, setSubmittingOrder] = useState(false)
  const [orderError, setOrderError] = useState('')

  const pickerProducts = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q),
    )
  }, [products, pickerQuery])

  const cartTotal = useMemo(
    () =>
      cartItems.reduce(
        (sum, it) => sum + Number(it.price) * Number(it.quantity),
        0,
      ),
    [cartItems],
  )

  function openNewOrderModal() {
    setCustomerName('')
    setPickerQuery('')
    setCartItems([])
    setOrderError('')
    setShowNewOrderModal(true)
  }

  function closeNewOrderModal() {
    setShowNewOrderModal(false)
    setOrderError('')
  }

  function addToCart(product) {
    setOrderError('')
    setCartItems((prev) => {
      const existing = prev.find((it) => it.product_id === product.id)
      if (existing) {
        return prev.map((it) =>
          it.product_id === product.id
            ? { ...it, quantity: it.quantity + 1 }
            : it,
        )
      }
      return [
        ...prev,
        {
          product_id: product.id,
          name: product.name,
          sku: product.sku,
          price: Number(product.price),
          stock: Number(product.stock),
          quantity: 1,
        },
      ]
    })
  }

  function updateCartQty(productId, nextQty) {
    setOrderError('')
    const parsed = Math.max(1, Number(nextQty) || 1)
    setCartItems((prev) =>
      prev.map((it) =>
        it.product_id === productId ? { ...it, quantity: parsed } : it,
      ),
    )
  }

  function removeCartItem(productId) {
    setOrderError('')
    setCartItems((prev) => prev.filter((it) => it.product_id !== productId))
  }

  async function handleConfirmManualOrder(e) {
    e.preventDefault()
    if (!customerName.trim()) {
      setOrderError('Ingresa el nombre del cliente.')
      return
    }
    if (cartItems.length === 0) {
      setOrderError('Añade al menos un producto al pedido.')
      return
    }

    setOrderError('')
    setSubmittingOrder(true)
    try {
      await onCreateOrder({
        customer_name: customerName.trim(),
        items: cartItems.map((it) => ({
          product_id: it.product_id,
          quantity: it.quantity,
        })),
      })
      setCustomerName('')
      setCartItems([])
      setShowNewOrderModal(false)
    } catch (err) {
      setOrderError(err.message || 'No se pudo procesar el pedido.')
    } finally {
      setSubmittingOrder(false)
    }
  }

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

  function getForwardTransition(order) {
    return (order.allowed_transitions || []).find((s) => s !== 'cancelado') || null
  }

  function canCancel(order) {
    return (order.allowed_transitions || []).includes('cancelado')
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
            Flujo transaccional y máquina de estados en tiempo real
          </p>
        </div>
        <button
          type="button"
          onClick={openNewOrderModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] bg-[#1D4ED8] hover:bg-[#1e40af] text-white text-sm font-semibold transition-colors cursor-pointer shrink-0"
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
            <span className="font-mono text-xs text-[#5C606A]">este tenant</span>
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
          <p className="text-xs font-medium text-[#5C606A]">Ingresos del Tenant</p>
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
          {FILTER_OPTIONS.map((key) => {
            const active = statusFilter === key
            const label = key === 'all' ? 'Todos' : STATUS_META[key].label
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
                    const meta = STATUS_META[order.status] || STATUS_META.pendiente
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
                              title="En cola de notificaciones"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-zinc-100 text-zinc-600 border border-zinc-200"
                            >
                              <span className="material-symbols-outlined text-[13px]">
                                schedule
                              </span>
                              <span>Cola</span>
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
                                  {meta.nextActionLabel || STATUS_META[nextStep].label}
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

        {/* Detail Drawer/Panel */}
        <aside className="w-full bg-white border border-[#E4E4DF] rounded-[8px] p-5 space-y-5">
          {!selectedOrder ? (
            <div className="py-12 text-center text-sm text-[#5C606A]">
              Selecciona un pedido de la tabla para ver su detalle y máquina de estados.
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2 border-b border-[#E4E4DF] pb-4">
                <div>
                  <span className="font-mono text-xs text-[#1D4ED8] font-semibold">
                    Detalle del Pedido {formatOrderCode(selectedOrder.id)}
                  </span>
                  <h2 className="text-lg font-display font-bold text-[#111318] mt-0.5">
                    {selectedOrder.customer_name}
                  </h2>
                  {selectedOrder.customer_email && (
                    <p className="font-mono text-[11px] text-[#5C606A] mt-0.5">
                      {selectedOrder.customer_email}
                    </p>
                  )}
                </div>
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded text-xs font-medium border ${
                    STATUS_META[selectedOrder.status]?.badge || ''
                  }`}
                >
                  {STATUS_META[selectedOrder.status]?.label || selectedOrder.status}
                </span>
              </div>

              {/* State Machine Visual Stepper */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#5C606A]">Máquina de Estados</p>
                {selectedOrder.status === 'cancelado' ? (
                  <div className="p-3 rounded-[6px] bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px]">cancel</span>
                    <span>Pedido cancelado — inventario restaurado mediante transacción SQL.</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-2 text-center">
                    {FLOW_STEPS.map((step, idx) => {
                      const currentIdx = FLOW_STEPS.indexOf(selectedOrder.status)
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
                          {STATUS_META[step].label}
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
                  {(selectedOrder.items || []).map((item) => (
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
                  {formatCurrency(selectedOrder.total)}
                </span>
              </div>

              {/* Payment & Origin */}
              <div className="p-3 rounded-[6px] bg-[#F7F7F4] border border-[#E4E4DF] space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#5C606A]">Origen / Pago</span>
                  <span className="font-medium text-[#111318]">
                    {selectedOrder.source === 'tienda_publica' ? 'Tienda pública' : 'Panel dueño'} ·{' '}
                    {selectedOrder.payment_method === 'tarjeta_simulada'
                      ? 'Tarjeta simulada'
                      : 'Contra entrega'}
                  </span>
                </div>
                {selectedOrder.payment_reference && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#5C606A]">Referencia</span>
                    <span className="font-mono text-[11px] text-[#1D4ED8]">
                      {selectedOrder.payment_reference}
                    </span>
                  </div>
                )}
              </div>

              {/* Queue Notification Status */}
              <div className="p-3 rounded-[6px] bg-[#F7F7F4] border border-[#E4E4DF] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px] text-[#5C606A]">
                    notifications_active
                  </span>
                  <span className="text-xs font-medium text-[#5C606A]">
                    Notificación en cola
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[#111318]">
                  {selectedOrder.notified_at
                    ? formatDateTime(selectedOrder.notified_at)
                    : 'pendiente (worker)'}
                </span>
              </div>

              {/* Detail Action Buttons */}
              {(getForwardTransition(selectedOrder) || canCancel(selectedOrder)) && (
                <div className="space-y-2 pt-1">
                  {getForwardTransition(selectedOrder) && (
                    <button
                      type="button"
                      disabled={updatingOrderId === selectedOrder.id}
                      onClick={() =>
                        onTransitionStatus(
                          selectedOrder.id,
                          getForwardTransition(selectedOrder),
                        )
                      }
                      className="w-full py-2.5 px-4 rounded-[6px] bg-[#1D4ED8] hover:bg-[#1e40af] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      Avanzar a{' '}
                      {STATUS_META[getForwardTransition(selectedOrder)].label}
                    </button>
                  )}
                  {canCancel(selectedOrder) && (
                    <button
                      type="button"
                      disabled={updatingOrderId === selectedOrder.id}
                      onClick={() =>
                        onTransitionStatus(selectedOrder.id, 'cancelado')
                      }
                      className="w-full py-2.5 px-4 rounded-[6px] bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      Cancelar y devolver stock
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </aside>
      </section>

      {/* Modal: Nuevo Pedido Manual */}
      {showNewOrderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-4xl bg-white border border-[#E4E4DF] rounded-[8px] shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-[#E4E4DF] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <h3 className="font-display font-bold text-lg text-[#111318]">
                  Nuevo Pedido Manual
                </h3>
                <span className="px-2 py-0.5 text-[11px] font-mono bg-[#F7F7F4] border border-[#E4E4DF] text-[#5C606A] rounded">
                  ACID TX
                </span>
              </div>
              <button
                type="button"
                onClick={closeNewOrderModal}
                className="p-1 text-[#5C606A] hover:text-[#111318] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-[54fr_46fr] gap-6">
              {/* Left: Product Picker */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#111318]">
                    Seleccionar productos del catálogo
                  </span>
                  <span className="font-mono text-[11px] text-[#5C606A]">
                    {pickerProducts.length} SKUs
                  </span>
                </div>

                <div className="relative">
                  <span className="material-symbols-outlined text-[16px] text-[#5C606A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                    search
                  </span>
                  <input
                    type="text"
                    value={pickerQuery}
                    onChange={(e) => setPickerQuery(e.target.value)}
                    placeholder="Buscar producto o SKU..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-[#F7F7F4] border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
                  />
                </div>

                <div className="border border-[#E4E4DF] rounded-[6px] divide-y divide-[#E4E4DF] max-h-80 overflow-y-auto">
                  {pickerProducts.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[#5C606A]">
                      No hay productos disponibles.
                    </div>
                  ) : (
                    pickerProducts.map((product) => {
                      const stock = Number(product.stock)
                      return (
                        <div
                          key={product.id}
                          className="p-3 flex items-center justify-between gap-3 hover:bg-[#F7F7F4]/60"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {product.image_url ? (
                              <img
                                src={product.image_url}
                                alt={product.name}
                                className="w-10 h-7 rounded object-cover border border-[#E4E4DF] shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-7 rounded border border-[#E4E4DF] bg-[#F7F7F4] flex items-center justify-center text-[#5C606A] shrink-0">
                                <span className="material-symbols-outlined text-[14px]">
                                  devices
                                </span>
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-[#111318] truncate">
                                {product.name}
                              </p>
                              <p className="font-mono text-[11px] text-[#5C606A]">
                                {product.sku} · {formatCurrency(product.price)} ·{' '}
                                <span
                                  className={
                                    stock === 0
                                      ? 'text-red-600'
                                      : stock <= 5
                                        ? 'text-amber-700'
                                        : 'text-emerald-700'
                                  }
                                >
                                  {stock} uds
                                </span>
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => addToCart(product)}
                            className="px-2.5 py-1 text-xs font-medium text-[#1D4ED8] hover:bg-blue-50 border border-[#E4E4DF] hover:border-[#1D4ED8] rounded-[6px] shrink-0 cursor-pointer"
                          >
                            + Añadir
                          </button>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>

              {/* Right: Customer + Cart Summary */}
              <form onSubmit={handleConfirmManualOrder} className="space-y-4 flex flex-col justify-between">
                <div className="space-y-4">
                  {orderError && (
                    <div className="flex items-start gap-2 rounded-[6px] border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                      <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5">
                        error
                      </span>
                      <span>{orderError}</span>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label
                      htmlFor="manual-order-customer"
                      className="block text-xs font-medium text-[#5C606A]"
                    >
                      Nombre del cliente
                    </label>
                    <input
                      id="manual-order-customer"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Ej. Roberto Silva"
                      className="w-full px-3 py-2 text-sm bg-white border border-[#E4E4DF] rounded-[6px] text-[#111318] focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[#5C606A]">
                        Ítems del pedido
                      </span>
                      <span className="font-mono text-xs text-[#5C606A]">
                        {cartItems.length}{' '}
                        {cartItems.length === 1 ? 'línea' : 'líneas'}
                      </span>
                    </div>

                    {cartItems.length === 0 ? (
                      <div className="p-5 text-center rounded-[6px] border border-dashed border-[#E4E4DF] bg-[#F7F7F4]/50 text-xs text-[#5C606A]">
                        Selecciona uno o más productos de la lista de la izquierda.
                      </div>
                    ) : (
                      <div className="divide-y divide-[#E4E4DF] border border-[#E4E4DF] rounded-[6px] bg-[#F7F7F4]/40 max-h-48 overflow-y-auto">
                        {cartItems.map((item) => {
                          const currentProduct = products.find(
                            (p) => p.id === item.product_id,
                          )
                          const availableStock = currentProduct
                            ? Number(currentProduct.stock)
                            : item.stock
                          const exceedsStock = item.quantity > availableStock

                          return (
                            <div
                              key={item.product_id}
                              className="p-2.5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-[#111318] truncate">
                                  {item.name}
                                </p>
                                <p className="font-mono text-xs font-semibold text-[#111318] tabular-nums">
                                  {formatCurrency(item.price * item.quantity)}
                                  {exceedsStock && (
                                    <span className="ml-1.5 text-[10px] text-amber-700 font-normal">
                                      (supera stock: {availableStock})
                                    </span>
                                  )}
                                </p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <div className="inline-flex items-center border border-[#E4E4DF] rounded bg-white">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateCartQty(
                                        item.product_id,
                                        item.quantity - 1,
                                      )
                                    }
                                    className="px-2 py-0.5 text-xs text-[#5C606A] hover:text-[#111318] cursor-pointer"
                                  >
                                    −
                                  </button>
                                  <input
                                    type="number"
                                    min="1"
                                    value={item.quantity}
                                    onChange={(e) =>
                                      updateCartQty(
                                        item.product_id,
                                        e.target.value,
                                      )
                                    }
                                    className="w-10 text-center text-xs font-mono focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateCartQty(
                                        item.product_id,
                                        item.quantity + 1,
                                      )
                                    }
                                    className="px-2 py-0.5 text-xs text-[#5C606A] hover:text-[#111318] cursor-pointer"
                                  >
                                    +
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => removeCartItem(item.product_id)}
                                  className="p-1 text-[#5C606A] hover:text-red-600 cursor-pointer"
                                  aria-label="Quitar ítem"
                                >
                                  <span className="material-symbols-outlined text-[15px]">
                                    close
                                  </span>
                                </button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  <div className="flex items-start gap-2 p-2.5 rounded-[6px] bg-[#F7F7F4] border border-[#E4E4DF]">
                    <span className="material-symbols-outlined text-[15px] text-[#1D4ED8] mt-0.5 shrink-0">
                      lock
                    </span>
                    <p className="text-[11px] text-[#5C606A] leading-relaxed">
                      Descuenta stock de forma atómica con bloqueo de fila y encola
                      la notificación. Si falta stock, PostgreSQL hace rollback.
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E4E4DF] space-y-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-medium text-[#5C606A]">
                      Total del pedido
                    </span>
                    <span className="font-display font-bold text-2xl tabular-nums text-[#111318]">
                      {formatCurrency(cartTotal)}
                    </span>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={closeNewOrderModal}
                      className="px-4 py-2 text-xs font-medium text-[#5C606A] hover:text-[#111318] border border-[#E4E4DF] rounded-[6px] cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={submittingOrder || cartItems.length === 0}
                      className="px-4 py-2 bg-[#1D4ED8] hover:bg-[#1e40af] disabled:opacity-50 text-white text-xs font-semibold rounded-[6px] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        check_circle
                      </span>
                      <span>
                        {submittingOrder
                          ? 'Procesando...'
                          : 'Confirmar Pedido Transaccional'}
                      </span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
