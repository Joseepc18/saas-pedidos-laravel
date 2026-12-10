import { formatCurrency } from '../../utils/formatters'

export default function ProductCard({ product, cartQuantity = 0, onAddToCart }) {
  const stock = Number(product.stock)
  const badgeStyle =
    stock === 0
      ? 'bg-red-50/95 text-red-700 border-red-200'
      : stock <= 5
        ? 'bg-amber-50/95 text-amber-800 border-amber-200'
        : 'bg-white/95 text-emerald-800 border-emerald-200/80'

  const stockLabel =
    stock === 0
      ? 'Agotado'
      : stock <= 5
        ? `Últimas ${stock}`
        : `${stock} disp.`

  return (
    <article className="group bg-white border border-[#E4E4DF] rounded-[8px] overflow-hidden flex flex-col justify-between hover:border-[#1D4ED8]/60 hover:shadow-[0_2px_10px_rgba(17,19,24,0.06)] transition-all">
      {/* Product Image + Subtle Overlay Badges */}
      <div className="relative aspect-[4/3] w-full bg-[#F1F5F9] border-b border-[#E4E4DF] flex items-center justify-center overflow-hidden">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
          />
        ) : (
          <span className="material-symbols-outlined text-[36px] text-slate-400">
            devices
          </span>
        )}

        <span
          className={`absolute top-2 right-2 text-[10px] sm:text-[11px] font-medium px-1.5 sm:px-2 py-0.5 rounded-full border backdrop-blur-[2px] shadow-xs ${badgeStyle}`}
        >
          {stockLabel}
        </span>

        {cartQuantity > 0 && (
          <span className="absolute top-2 left-2 text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-full bg-[#1D4ED8] text-white shadow-xs">
            ×{cartQuantity}
          </span>
        )}
      </div>

      {/* Compact Content */}
      <div className="p-2.5 sm:p-3.5 flex flex-col justify-between gap-2.5 flex-1">
        <div className="space-y-1">
          <p className="font-mono text-[10px] text-[#5C606A] truncate">
            {product.sku}
          </p>
          <h2 className="font-display font-semibold text-xs sm:text-sm text-[#111318] leading-snug line-clamp-2 min-h-[2.1rem] sm:min-h-[2.45rem]">
            {product.name}
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-2.5 border-t border-[#E4E4DF]">
          <span className="font-display font-bold text-base sm:text-lg tabular-nums text-[#111318] leading-none">
            {formatCurrency(product.price)}
          </span>
          <button
            type="button"
            disabled={stock === 0}
            onClick={() => onAddToCart(product)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-[6px] bg-[#111318] hover:bg-[#1D4ED8] disabled:opacity-40 text-white text-xs font-medium transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]">
              add_shopping_cart
            </span>
            <span>Agregar</span>
          </button>
        </div>
      </div>
    </article>
  )
}
