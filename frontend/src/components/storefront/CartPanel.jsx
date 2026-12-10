import { formatCurrency, formatOrderCode } from '../../utils/formatters'

export default function CartPanel({
  tenantName,
  customer,
  cart,
  cartTotal,
  paymentMethod,
  cardNumber,
  submitting,
  checkoutError,
  lastCreatedOrder,
  onUpdateQty,
  onRemoveItem,
  onPaymentMethodChange,
  onCardNumberChange,
  onOpenAuthModal,
  onGoToMyOrders,
  onCheckout,
}) {
  return (
    <aside
      id="storefront-cart"
      className="bg-white border border-[#E4E4DF] rounded-[8px] p-4 sm:p-5 space-y-5 lg:sticky lg:top-24 scroll-mt-24"
    >
      <div className="flex items-center justify-between border-b border-[#E4E4DF] pb-4">
        <div>
          <h2 className="font-display font-bold text-lg text-[#111318]">
            Tu Carrito y Pago
          </h2>
          <p className="text-xs text-[#5C606A]">
            Finaliza tu compra de forma rápida y segura
          </p>
        </div>
        <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#F7F7F4] border border-[#E4E4DF] text-[#5C606A]">
          {cart.reduce((s, i) => s + i.quantity, 0)} uds
        </span>
      </div>

      {lastCreatedOrder && (
        <div className="rounded-[6px] border border-emerald-200 bg-emerald-50 p-4 space-y-2 text-xs text-emerald-900">
          <div className="flex items-center gap-1.5 font-semibold text-sm">
            <span className="material-symbols-outlined text-[18px] text-emerald-700">
              verified
            </span>
            <span>
              Pedido {formatOrderCode(lastCreatedOrder.id)} confirmado
            </span>
          </div>
          <p>
            Estado: <strong className="uppercase">{lastCreatedOrder.status}</strong>{' '}
            · Total: <strong>{formatCurrency(lastCreatedOrder.total)}</strong>
          </p>
          {lastCreatedOrder.payment_reference && (
            <p className="font-mono text-[11px]">
              Ref. Pago: {lastCreatedOrder.payment_reference}
            </p>
          )}
          <button
            type="button"
            onClick={onGoToMyOrders}
            className="mt-1 inline-flex items-center gap-1 font-semibold text-emerald-800 underline cursor-pointer"
          >
            Ver en Mis Pedidos →
          </button>
        </div>
      )}

      {checkoutError && (
        <div className="flex items-start gap-2 rounded-[6px] border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
          <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5">
            error
          </span>
          <span>{checkoutError}</span>
        </div>
      )}

      {/* Cart Items */}
      {cart.length === 0 ? (
        <div className="p-5 text-center rounded-[6px] border border-dashed border-[#E4E4DF] bg-[#F7F7F4]/50 text-xs text-[#5C606A]">
          Agrega productos del catálogo para realizar tu pedido.
        </div>
      ) : (
        <div className="divide-y divide-[#E4E4DF] border border-[#E4E4DF] rounded-[6px] bg-[#F7F7F4]/40">
          {cart.map((item) => (
            <div
              key={item.product_id}
              className="p-3 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#111318] truncate">
                  {item.name}
                </p>
                <p className="font-mono text-xs text-[#5C606A] tabular-nums">
                  {formatCurrency(item.price * item.quantity)}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <div className="inline-flex items-center border border-[#E4E4DF] rounded bg-white">
                  <button
                    type="button"
                    onClick={() => onUpdateQty(item.product_id, item.quantity - 1)}
                    className="px-2 py-0.5 text-xs text-[#5C606A] hover:text-[#111318] cursor-pointer"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min="1"
                    value={item.quantity}
                    onChange={(e) => onUpdateQty(item.product_id, e.target.value)}
                    className="w-10 text-center text-xs font-mono focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => onUpdateQty(item.product_id, item.quantity + 1)}
                    className="px-2 py-0.5 text-xs text-[#5C606A] hover:text-[#111318] cursor-pointer"
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveItem(item.product_id)}
                  className="p-1 text-[#5C606A] hover:text-red-600 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Account Identity Banner */}
      {customer ? (
        <div className="p-3 rounded-[6px] bg-blue-50/50 border border-blue-200/80 flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <span className="text-[#5C606A]">Comprando como</span>
            <p className="font-semibold text-[#111318] break-words">
              {customer.name}{' '}
              <span className="font-mono font-normal text-[#5C606A] break-all">
                ({customer.email})
              </span>
            </p>
          </div>
          <span className="material-symbols-outlined text-[18px] text-[#1D4ED8] shrink-0">
            verified_user
          </span>
        </div>
      ) : (
        <div className="p-3.5 rounded-[6px] bg-[#F7F7F4] border border-[#E4E4DF] space-y-2.5 text-xs">
          <p className="text-[#5C606A]">
            Inicia sesión o crea tu cuenta en{' '}
            <strong className="text-[#111318]">{tenantName}</strong> para comprar y
            ver tus pedidos de forma privada.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onOpenAuthModal('login')}
              className="flex-1 py-2 rounded-[5px] bg-[#111318] text-white font-medium cursor-pointer"
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => onOpenAuthModal('register')}
              className="flex-1 py-2 rounded-[5px] bg-white border border-[#E4E4DF] hover:border-[#1D4ED8] text-[#111318] font-medium cursor-pointer"
            >
              Crear cuenta
            </button>
          </div>
        </div>
      )}

      <form onSubmit={onCheckout} className="space-y-4">
        <div className="space-y-2">
          <span className="block text-xs font-medium text-[#5C606A]">
            Método de pago
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onPaymentMethodChange('tarjeta_simulada')}
              className={`p-2.5 rounded-[6px] border text-left text-xs transition-colors cursor-pointer ${
                paymentMethod === 'tarjeta_simulada'
                  ? 'border-[#1D4ED8] bg-blue-50/50 text-[#111318] font-semibold'
                  : 'border-[#E4E4DF] text-[#5C606A]'
              }`}
            >
              Tarjeta de crédito / débito
              <span className="block font-normal text-[10px] text-[#5C606A] mt-0.5">
                Confirmación inmediata
              </span>
            </button>
            <button
              type="button"
              onClick={() => onPaymentMethodChange('contra_entrega')}
              className={`p-2.5 rounded-[6px] border text-left text-xs transition-colors cursor-pointer ${
                paymentMethod === 'contra_entrega'
                  ? 'border-[#1D4ED8] bg-blue-50/50 text-[#111318] font-semibold'
                  : 'border-[#E4E4DF] text-[#5C606A]'
              }`}
            >
              Contra entrega
              <span className="block font-normal text-[10px] text-[#5C606A] mt-0.5">
                Pagas al recibir tu pedido
              </span>
            </button>
          </div>
        </div>

        {paymentMethod === 'tarjeta_simulada' && (
          <div className="p-3 rounded-[6px] bg-[#F7F7F4] border border-[#E4E4DF] space-y-2">
            <label className="block text-[11px] font-mono uppercase text-[#5C606A]">
              Número de tarjeta de prueba
            </label>
            <input
              type="text"
              required
              value={cardNumber}
              onChange={(e) => onCardNumberChange(e.target.value)}
              className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-[#E4E4DF] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
            />
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onCardNumberChange('4242 4242 4242 4242')}
                className="px-2 py-0.5 rounded text-[11px] bg-emerald-50 border border-emerald-200 text-emerald-800 cursor-pointer"
              >
                Aprobada (4242)
              </button>
              <button
                type="button"
                onClick={() => onCardNumberChange('4242 4242 4242 0000')}
                className="px-2 py-0.5 rounded text-[11px] bg-red-50 border border-red-200 text-red-700 cursor-pointer"
              >
                Rechazada (0000)
              </button>
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-[#E4E4DF] space-y-3">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium text-[#5C606A]">Total a pagar</span>
            <span className="font-display font-bold text-2xl tabular-nums text-[#111318]">
              {formatCurrency(cartTotal)}
            </span>
          </div>
          <button
            type="submit"
            disabled={submitting || cart.length === 0}
            className="w-full py-3 px-4 rounded-[6px] bg-[#1D4ED8] hover:bg-[#1e40af] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {submitting
              ? 'Procesando...'
              : !customer
                ? 'Iniciar sesión para comprar'
                : paymentMethod === 'tarjeta_simulada'
                  ? 'Pagar y Confirmar Pedido'
                  : 'Confirmar Pedido'}
          </button>
        </div>
      </form>
    </aside>
  )
}
