import { useMemo, useState } from 'react'
import ProductModal from '../components/catalog/ProductModal'
import { formatCurrency } from '../utils/formatters'

export default function CatalogPage({
  products,
  searchQuery,
  onCreateProduct,
  onUpdateProduct,
}) {
  const [modalOpen, setModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q),
    )
  }, [products, searchQuery])

  const inventoryStats = useMemo(() => {
    const totalUnits = products.reduce((sum, p) => sum + Number(p.stock || 0), 0)
    const lowStockCount = products.filter((p) => Number(p.stock) <= 5).length
    const inventoryValue = products.reduce(
      (sum, p) => sum + Number(p.price || 0) * Number(p.stock || 0),
      0,
    )
    return {
      totalSkus: products.length,
      totalUnits,
      lowStockCount,
      inventoryValue,
    }
  }, [products])

  function openCreateModal() {
    setEditingProduct(null)
    setModalOpen(true)
  }

  function openEditModal(product) {
    setEditingProduct(product)
    setModalOpen(true)
  }

  function closeProductModal() {
    setModalOpen(false)
    setEditingProduct(null)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl tracking-tight text-[#111318]">
            Catálogo e Inventario
          </h1>
          <p className="text-sm text-[#5C606A] mt-0.5">
            Gestiona productos, precios, imágenes y existencias protegidas en PostgreSQL
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#111318] hover:bg-[#1f232c] text-white text-sm font-medium rounded-[8px] transition-colors cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          <span>Nuevo Producto</span>
        </button>
      </div>

      {/* Inventory KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-4">
          <p className="text-xs font-medium text-[#5C606A]">Productos en Catálogo</p>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-display font-bold tabular-nums text-[#111318]">
              {inventoryStats.totalSkus}
            </span>
            <span className="font-mono text-xs text-[#5C606A]">SKUs activos</span>
          </div>
        </div>

        <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-4">
          <p className="text-xs font-medium text-[#5C606A]">Unidades Disponibles</p>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-display font-bold tabular-nums text-[#111318]">
              {inventoryStats.totalUnits}
            </span>
            <span className="font-mono text-xs text-emerald-700">en stock</span>
          </div>
        </div>

        <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#5C606A]">Stock Bajo / Agotado</p>
            <span
              className={`w-2 h-2 rounded-full ${
                inventoryStats.lowStockCount > 0 ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
            />
          </div>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-display font-bold tabular-nums text-[#111318]">
              {inventoryStats.lowStockCount}
            </span>
            <span className="font-mono text-xs text-[#5C606A]">≤ 5 uds</span>
          </div>
        </div>

        <div className="bg-white border border-[#E4E4DF] rounded-[8px] p-4">
          <p className="text-xs font-medium text-[#5C606A]">Valor del Inventario</p>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-display font-bold tabular-nums text-[#111318]">
              {formatCurrency(inventoryStats.inventoryValue)}
            </span>
            <span className="font-mono text-xs text-[#1D4ED8]">USD</span>
          </div>
        </div>
      </section>

      {/* Full-Width Product Inventory Table */}
      <section className="bg-white border border-[#E4E4DF] rounded-[8px] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E4DF] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-display font-bold text-base text-[#111318]">
              Productos disponibles
            </h2>
            <span className="px-2 py-0.5 text-xs font-mono bg-[#F7F7F4] border border-[#E4E4DF] text-[#5C606A] rounded">
              {filteredProducts.length} SKUs
            </span>
          </div>
          <span className="text-xs font-mono text-[#5C606A]">
            SELECT ... FOR UPDATE
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E4DF] bg-[#F7F7F4] text-[11px] font-mono uppercase tracking-wider text-[#5C606A]">
                <th className="py-3 px-4 font-medium">SKU</th>
                <th className="py-3 px-4 font-medium">Producto</th>
                <th className="py-3 px-4 font-medium text-right">Precio Unitario</th>
                <th className="py-3 px-4 font-medium">Stock</th>
                <th className="py-3 px-4 font-medium text-right">Valor en Stock</th>
                <th className="py-3 px-4 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4DF] text-sm">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-[#5C606A]">
                    No se encontraron productos en el catálogo.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => {
                  const stock = Number(product.stock)
                  const stockValue = Number(product.price) * stock
                  const stockStyle =
                    stock === 0
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : stock <= 5
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  const dotStyle =
                    stock === 0
                      ? 'bg-red-600'
                      : stock <= 5
                        ? 'bg-amber-500'
                        : 'bg-emerald-600'

                  return (
                    <tr
                      key={product.id}
                      className="hover:bg-[#F7F7F4]/60 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono text-xs font-medium text-[#5C606A] whitespace-nowrap">
                        {product.sku}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[#111318]">
                        <div className="flex items-center gap-3">
                          {product.image_url ? (
                            <img
                              src={product.image_url}
                              alt={product.name}
                              className="w-12 h-9 rounded-[5px] object-cover border border-[#E4E4DF] bg-[#F7F7F4] shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-9 rounded-[5px] border border-[#E4E4DF] bg-[#F7F7F4] flex items-center justify-center text-[#5C606A] shrink-0">
                              <span className="material-symbols-outlined text-[16px]">
                                devices
                              </span>
                            </div>
                          )}
                          <span>{product.name}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-display font-semibold text-[#111318] text-right tabular-nums whitespace-nowrap">
                        {formatCurrency(product.price)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium border ${stockStyle}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${dotStyle}`} />
                          {stock === 0
                            ? 'Sin stock'
                            : stock <= 5
                              ? `${stock} uds · Bajo`
                              : `${stock} uds`}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#5C606A] text-right tabular-nums whitespace-nowrap">
                        {formatCurrency(stockValue)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(product)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111318] hover:text-[#1D4ED8] hover:bg-blue-50 border border-[#E4E4DF] hover:border-[#1D4ED8] rounded-[6px] transition-colors cursor-pointer"
                          title="Editar producto"
                        >
                          <span className="material-symbols-outlined text-[15px]">
                            edit
                          </span>
                          <span>Editar</span>
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalOpen && (
        <ProductModal
          editingProduct={editingProduct}
          onCreateProduct={onCreateProduct}
          onUpdateProduct={onUpdateProduct}
          onClose={closeProductModal}
        />
      )}
    </div>
  )
}
