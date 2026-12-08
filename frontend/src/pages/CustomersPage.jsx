import { useMemo } from 'react'
import { formatCurrency, formatDateTime } from '../utils/formatters'

export default function CustomersPage({ customers, searchQuery }) {
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return customers
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q),
    )
  }, [customers, searchQuery])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold tracking-tight text-[#111318]">
          Clientes de la Tienda
        </h1>
        <p className="text-sm text-[#5C606A] mt-0.5">
          Cuentas de cliente registradas exclusivamente en este subdominio
        </p>
      </div>

      <section className="bg-white border border-[#E4E4DF] rounded-[8px] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E4DF] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-display font-bold text-base text-[#111318]">
              Directorio aislado
            </h2>
            <span className="px-2 py-0.5 text-xs font-mono bg-[#F7F7F4] border border-[#E4E4DF] text-[#5C606A] rounded">
              {filtered.length} clientes
            </span>
          </div>
          <span className="font-mono text-xs text-[#5C606A]">
            role: customer
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E4E4DF] bg-[#F7F7F4] text-[11px] font-mono uppercase tracking-wider text-[#5C606A]">
                <th className="py-3 px-4">Cliente</th>
                <th className="py-3 px-4">Correo</th>
                <th className="py-3 px-4 text-center">Pedidos</th>
                <th className="py-3 px-4 text-right">Total comprado</th>
                <th className="py-3 px-4 text-right">Último pedido</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4DF]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-[#5C606A]">
                    Aún no hay clientes registrados en esta tienda.
                  </td>
                </tr>
              ) : (
                filtered.map((customer) => (
                  <tr key={customer.id} className="hover:bg-[#F7F7F4]/60">
                    <td className="py-3.5 px-4 font-medium text-[#111318]">
                      {customer.name}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#5C606A]">
                      {customer.email}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono text-xs">
                      <span className="px-2 py-0.5 rounded bg-[#F7F7F4] border border-[#E4E4DF] text-[#111318]">
                        {customer.orders_count}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-[#111318]">
                      {formatCurrency(customer.total_spent)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-[#5C606A]">
                      {customer.last_order_at
                        ? formatDateTime(customer.last_order_at)
                        : 'Sin pedidos'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
