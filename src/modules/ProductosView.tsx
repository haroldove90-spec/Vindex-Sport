import React, { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Shirt, Trash2, X } from 'lucide-react';
import { BulkActionBar } from '../components/BulkActionBar';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useVindexStore } from '../context/VindexStoreContext';
import { useMultiSelect } from '../hooks/useMultiSelect';
import type { Producto } from '../types/vindex';
import { downloadCSV, formatCurrency } from '../utils/formatters';

const TECHNIQUES: Producto['tecnica'][] = [
  'Sublimación',
  'Bordados',
  'DTF',
  'Corte y Costura',
  'Vinil Textil',
];

export const ProductosView: React.FC = () => {
  const {
    data,
    activeRole,
    activeAuthorName,
    addProducto,
    updateProducto,
    deleteProducto,
    deleteProductos,
  } = useVindexStore();
  const [search, setSearch] = useState('');
  const [techFilter, setTechFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'Sobre pedido' | 'Venta rápida'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Producto | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Producto | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const isReadOnly = activeRole === 'cliente' || activeRole === 'diseno' || activeRole === 'produccion';

  const [form, setForm] = useState<{
    nombre: string;
    variantesText: string;
    tecnica: Producto['tecnica'];
    tipo: Producto['tipo'];
    precio: number;
    piezasDesde: number;
    estado: Producto['estado'];
  }>({
    nombre: '',
    variantesText: '',
    tecnica: 'Sublimación',
    tipo: 'Sobre pedido',
    precio: 240,
    piezasDesde: 1,
    estado: 'Disponible',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.productos.filter((p) => {
      if (typeFilter !== 'ALL' && p.tipo !== typeFilter) return false;
      if (techFilter !== 'ALL' && p.tecnica !== techFilter) return false;
      if (!q) return true;
      return (
        p.nombre.toLowerCase().includes(q) ||
        p.tecnica.toLowerCase().includes(q) ||
        p.variantesText.toLowerCase().includes(q)
      );
    });
  }, [data.productos, search, techFilter, typeFilter]);

  const filteredIds = useMemo(() => filtered.map((p) => p.id), [filtered]);
  const selection = useMultiSelect(filteredIds);

  const sobrePedidoCount = data.productos.filter((p) => p.tipo === 'Sobre pedido').length;
  const ventaRapidaCount = data.productos.filter((p) => p.tipo === 'Venta rápida').length;

  const openNew = () => {
    setEditing(null);
    setForm({
      nombre: '',
      variantesText: '1 variante',
      tecnica: 'Sublimación',
      tipo: 'Sobre pedido',
      precio: 240,
      piezasDesde: 1,
      estado: 'Disponible',
    });
    setModalOpen(true);
  };

  const openEdit = (p: Producto) => {
    setEditing(p);
    setForm({
      nombre: p.nombre,
      variantesText: p.variantesText,
      tecnica: p.tecnica,
      tipo: p.tipo,
      precio: p.precio,
      piezasDesde: p.piezasDesde,
      estado: p.estado,
    });
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nombre.trim()) return;
    if (editing) {
      updateProducto(editing.id, form);
    } else {
      addProducto({ ...form, registradoPor: activeAuthorName });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#282829] tracking-tight">
            Productos{' '}
            <span className="text-neutral-400 font-medium text-lg tabular-nums">
              ({data.productos.length})
            </span>
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Catálogo de prendas, uniformes y artículos disponibles en Vindex Sport.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              downloadCSV(
                'vindex-productos.csv',
                ['Producto', 'Variantes', 'Técnica', 'Tipo', 'Precio', 'Piezas desde', 'Estado'],
                filtered.map((p) => [
                  p.nombre,
                  p.variantesText,
                  p.tecnica,
                  p.tipo,
                  p.precio,
                  p.piezasDesde,
                  p.estado,
                ])
              )
            }
            className="min-h-[42px] px-4 py-2 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-[#282829] hover:bg-neutral-50 flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Descargar productos</span>
          </button>

          {!isReadOnly && (
            <button
              type="button"
              onClick={openNew}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#282829] text-white text-sm font-medium hover:bg-black flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Agregar producto</span>
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre de producto o técnica..."
              className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#282829]"
            />
          </div>

          <select
            value={techFilter}
            onChange={(e) => setTechFilter(e.target.value)}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 bg-white text-sm text-[#282829] focus:outline-none focus:border-[#282829]"
          >
            <option value="ALL">Todas las técnicas</option>
            {TECHNIQUES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center p-1 bg-[#F6F7F9] rounded-xl self-start">
            {(
              [
                { id: 'ALL', label: `Todos (${data.productos.length})` },
                { id: 'Sobre pedido', label: `Sobre pedido (${sobrePedidoCount})` },
                { id: 'Venta rápida', label: `Venta rápida (${ventaRapidaCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === tab.id
                    ? 'bg-white text-[#282829] shadow-xs'
                    : 'text-neutral-500 hover:text-[#282829]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {!isReadOnly && (
          <BulkActionBar
            selectedCount={selection.selectedCount}
            visibleCount={filteredIds.length}
            allVisibleSelected={selection.allSelected(filteredIds)}
            onSelectAllVisible={() => selection.toggleAll(filteredIds)}
            onClear={selection.clear}
            onDelete={() => setConfirmBulkDelete(true)}
            entityLabel="productos"
          />
        )}

        {filtered.length === 0 ? (
          <div className="py-12 text-center border-t border-neutral-100">
            <Shirt className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-[#282829]">No hay productos registrados</p>
            <p className="text-xs text-neutral-500 mt-1">
              Agrega tus prendas o artículos deportivos para cotizar y vender.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto border-t border-neutral-100">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-100 text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                    {!isReadOnly && (
                      <th className="py-3 pr-2 w-9">
                        <input
                          type="checkbox"
                          checked={selection.allSelected(filteredIds)}
                          onChange={() => selection.toggleAll(filteredIds)}
                          className="w-4 h-4 accent-[#282829] rounded cursor-pointer"
                          aria-label="Seleccionar todos los productos"
                        />
                      </th>
                    )}
                    <th className="py-3 pr-4">Producto</th>
                    <th className="py-3 px-4">Técnica</th>
                    <th className="py-3 px-4">Tipo</th>
                    <th className="py-3 px-4 text-right">Precio</th>
                    <th className="py-3 px-4">Piezas desde</th>
                    <th className="py-3 px-4">Estado</th>
                    {!isReadOnly && <th className="py-3 pl-4 text-right">Acciones</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-sm">
                  {filtered.map((p) => (
                    <tr
                      key={p.id}
                      className={`transition-colors ${
                        selection.isSelected(p.id) ? 'bg-neutral-100/80' : 'hover:bg-neutral-50/80'
                      }`}
                    >
                      {!isReadOnly && (
                        <td className="py-3.5 pr-2">
                          <input
                            type="checkbox"
                            checked={selection.isSelected(p.id)}
                            onChange={() => selection.toggle(p.id)}
                            className="w-4 h-4 accent-[#282829] rounded cursor-pointer"
                            aria-label={`Seleccionar ${p.nombre}`}
                          />
                        </td>
                      )}
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-[#F1F2F4] text-[#282829] flex items-center justify-center shrink-0">
                            <Shirt className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-semibold text-[#282829]">{p.nombre}</div>
                            <div className="text-xs text-neutral-500">{p.variantesText}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium text-neutral-700">
                        {p.tecnica}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-neutral-600">{p.tipo}</td>
                      <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#282829]">
                        {formatCurrency(p.precio)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-neutral-600 tabular-nums">
                        {p.piezasDesde} {p.piezasDesde === 1 ? 'pza' : 'pzas'}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium">
                        <span
                          className={
                            p.estado === 'Disponible' ? 'text-emerald-700' : 'text-red-600'
                          }
                        >
                          {p.estado}
                        </span>
                      </td>
                      {!isReadOnly && (
                        <td className="py-3.5 pl-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-[#282829] cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(p)}
                              className="p-2 rounded-lg text-neutral-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-neutral-100 border-t border-neutral-100">
              {!isReadOnly && (
                <label className="py-2.5 flex items-center gap-2 text-xs font-semibold text-neutral-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selection.allSelected(filteredIds)}
                    onChange={() => selection.toggleAll(filteredIds)}
                    className="w-4 h-4 accent-[#282829] rounded"
                  />
                  <span>Seleccionar todos ({filteredIds.length})</span>
                </label>
              )}
              {filtered.map((p) => (
                <div key={p.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {!isReadOnly && (
                      <input
                        type="checkbox"
                        checked={selection.isSelected(p.id)}
                        onChange={() => selection.toggle(p.id)}
                        className="w-4 h-4 accent-[#282829] rounded shrink-0"
                        aria-label={`Seleccionar ${p.nombre}`}
                      />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[#282829] truncate">{p.nombre}</div>
                      <div className="text-xs text-neutral-500 mt-0.5">
                        {p.tecnica} · {p.tipo} · Desde {p.piezasDesde} pza
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-num text-sm font-bold text-[#282829]">
                      {formatCurrency(p.precio)}
                    </div>
                    {!isReadOnly && (
                      <div className="flex items-center justify-end gap-1 mt-1">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="p-1.5 text-neutral-500 hover:text-[#282829]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(p)}
                          className="p-1.5 text-neutral-500 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
              <h3 className="font-display text-base font-bold text-[#282829]">
                {editing ? 'Editar producto' : 'Agregar producto'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  Nombre del producto *
                </label>
                <input
                  required
                  type="text"
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#282829]"
                  placeholder="Ej. JERSEY DEPORTIVO SUBLIMADO"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  Variantes / Detalle
                </label>
                <input
                  type="text"
                  value={form.variantesText}
                  onChange={(e) => setForm({ ...form, variantesText: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#282829]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Técnica
                  </label>
                  <select
                    value={form.tecnica}
                    onChange={(e) =>
                      setForm({ ...form, tecnica: e.target.value as Producto['tecnica'] })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-sm"
                  >
                    {TECHNIQUES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">Tipo</label>
                  <select
                    value={form.tipo}
                    onChange={(e) =>
                      setForm({ ...form, tipo: e.target.value as Producto['tipo'] })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-sm"
                  >
                    <option value="Sobre pedido">Sobre pedido</option>
                    <option value="Venta rápida">Venta rápida</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Precio base (MXN)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.precio}
                    onChange={(e) => setForm({ ...form, precio: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Mínimo piezas
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.piezasDesde}
                    onChange={(e) => setForm({ ...form, piezasDesde: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm font-mono-num"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  Estado (controla disponibilidad en POS)
                </label>
                <select
                  value={form.estado}
                  onChange={(e) =>
                    setForm({ ...form, estado: e.target.value as Producto['estado'] })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-sm"
                >
                  <option value="Disponible">Disponible</option>
                  <option value="Agotado">Agotado</option>
                </select>
              </div>
            </div>
            <div className="px-5 py-3.5 bg-neutral-50 border-t border-neutral-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-neutral-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#282829] text-white text-sm font-medium hover:bg-black cursor-pointer"
              >
                {editing ? 'Guardar cambios' : 'Agregar producto'}
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Eliminar producto"
        description={`¿Seguro que deseas eliminar ${confirmDelete?.nombre} del catálogo?`}
        onConfirm={() => {
          if (confirmDelete) deleteProducto(confirmDelete.id);
        }}
        onClose={() => setConfirmDelete(null)}
      />
      <ConfirmDialog
        open={confirmBulkDelete}
        title={`Eliminar ${selection.selectedCount} productos`}
        description={`¿Seguro que deseas eliminar los ${selection.selectedCount} productos seleccionados del catálogo?`}
        confirmLabel={`Eliminar (${selection.selectedCount})`}
        onConfirm={() => {
          deleteProductos(selection.selectedIds);
          selection.clear();
        }}
        onClose={() => setConfirmBulkDelete(false)}
      />
    </div>
  );
};
