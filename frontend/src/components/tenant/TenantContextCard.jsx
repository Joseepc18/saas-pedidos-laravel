import { getStorefrontUrl, getTenantHostLabel } from '../../utils/tenantHost'

export default function TenantContextCard({ tenant, onEditTenant }) {
  return (
    <div className="p-3 rounded-[8px] bg-white/[0.04] border border-white/10 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {tenant?.logo_url ? (
            <img
              src={tenant.logo_url}
              alt={tenant.name}
              className="w-8 h-8 rounded-[6px] object-contain bg-white p-0.5 border border-white/15 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-[6px] bg-[#1D4ED8]/25 border border-[#1D4ED8]/40 flex items-center justify-center text-blue-300 shrink-0">
              <span className="material-symbols-outlined text-[16px]">
                storefront
              </span>
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              <span className="text-xs font-semibold text-white truncate">
                {tenant?.name}
              </span>
            </div>
            <span className="font-mono text-[10px] text-blue-300 truncate block">
              {getTenantHostLabel(tenant?.slug)}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onEditTenant}
          title="Editar nombre o logo de la tienda"
          className="p-1 rounded hover:bg-white/10 text-zinc-400 hover:text-white transition-colors cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-[15px]">edit</span>
        </button>
      </div>
      {tenant?.slug && (
        <a
          href={getStorefrontUrl(tenant.slug)}
          target="_blank"
          rel="noreferrer"
          className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[5px] bg-[#1D4ED8]/20 hover:bg-[#1D4ED8]/35 border border-[#1D4ED8]/40 text-[11px] font-medium text-blue-200 transition-colors"
        >
          <span>Abrir tienda pública</span>
          <span className="material-symbols-outlined text-[14px]">open_in_new</span>
        </a>
      )}
    </div>
  )
}
