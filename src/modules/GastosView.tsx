import React, { useMemo, useState } from 'react';
import { Download, Plus, Receipt, Search, Trash2, X } from 'lucide-react';
import { BulkActionBar } from '../components/BulkActionBar';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useVindexStore } from '../context/VindexStoreContext';
import { useMultiSelect } from '../hooks/useMultiSelect';
import type { Gasto } from '../types/vindex';
import { downloadCSV, formatCurrency, formatShortDate, getLocalTodayIso } from '../utils/formatters';

const CATEGORIES: Gasto['categoria'][] = [
  'Insumos / Tinturas',
  'Telas y Textiles',
  'Servicios / Luz',
  'Nómina / Maquila',
  'Mantenimiento',
  'Otros',
];

export const GastosView: React.FC = () => {
  const { data, activeAuthorName, addGasto, deleteGasto, deleteGastos } = useVindexStore();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Gasto | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const [form, setForm] = useState<{
    concepto: string;
    categoria: Gasto['categoria'];
    metodo: Gasto['metodo'];
    monto: number;
  }>({
    concepto: '',
    categoria: 'Insumos / Tinturas',
    metodo: 'Efectivo',
    monto: 0,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.gastos.filter((g) => {
      if (catFilter !== 'ALL' && g.categoria !== catFilter) return false;
      if (!q) return true;
      return (
        g.concepto.toLowerCase().includes(q) || g.categoria.toLowerCase().includes(q)
      );
    });
  }, [data.gastos, search, catFilter]);

  const filteredIds = useMemo(() => filtered.map((g) => g.id), [filtered]);
  const selection = useMultiSelect(filteredIds);

  const totalGastos = filtered.reduce((s, g) => s + g.monto, 0);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.concepto.trim() || form.monto <= 0) return;
    addGasto({
      ...form,
      fecha: getLocalTodayIso(),
      registradoPor: activeAuthorName,
    });
    setModalOpen(false);
    setForm({
      concepto: '',
      categoria: 'Insumos / Tinturas',
      metodo: 'Efectivo',
      monto: 0,
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#282829] tracking-tight">
            Gastos{' '}
            <span className="text-neutral-400 font-medium text-lg tabular-nums">
              ({filtered.length})
            </span>
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Controla insumos de sublimación, telas, nómina y gastos de operación.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() =>
              downloadCSV(
                'vindex-gastos.csv',
                ['Fecha', 'Concepto', 'Categoría', 'Método', 'Monto', 'Registrado por'],
                filtered.map((g) => [
                  g.fecha,
                  g.concepto,
                  g.categoria,
                  g.metodo,
                  g.monto,
                  g.registradoPor,
                ])
              )
            }
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-[#282829] hover:bg-neutral-50 flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Exportar</span>
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#282829] text-white text-sm font-medium hover:bg-black flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar gasto</span>
          </button>
        </div>
      </div>

      <div className="bg-[#282829] text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="text-xs text-neutral-300">Total egresos filtrados</div>
          <div className="font-display text-2xl font-bold font-mono-num mt-1">
            {formatCurrency(totalGastos)}
          </div>
        </div>
        <div className="text-xs text-neutral-300">
          Se descuenta automáticamente de la utilidad mensual en Dashboard.
        </div>
      </div>

      <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar concepto de gasto..."
              className="w-full min-h-[40px] pl-10 pr-4 py-2 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#282829]"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-neutral-200 bg-white text-sm"
          >
            <option value="ALL">Todas las categorías</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <BulkActionBar
          selectedCount={selection.selectedCount}
          visibleCount={filteredIds.length}
          allVisibleSelected={selection.allSelected(filteredIds)}
          onSelectAllVisible={() => selection.toggleAll(filteredIds)}
          onClear={selection.clear}
          onDelete={() => setConfirmBulkDelete(true)}
          entityLabel="gastos"
        />

        {filtered.length === 0 ? (
          <div className="py-12 text-center border-t border-neutral-100">
            <Receipt className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-[#282829]">No hay gastos registrados</p>
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-neutral-100">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-100 text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                  <th className="py-3 pr-2 w-9">
                    <input
                      type="checkbox"
                      checked={selection.allSelected(filteredIds)}
                      onChange={() => selection.toggleAll(filteredIds)}
                      className="w-4 h-4 accent-[#282829] rounded cursor-pointer"
                      aria-label="Seleccionar todos los gastos"
                    />
                  </th>
                  <th className="py-3 pr-4">Fecha</th>
                  <th className="py-3 px-4">Concepto</th>
                  <th className="py-3 px-4">Categoría</th>
                  <th className="py-3 px-4">Método</th>
                  <th className="py-3 px-4 text-right">Monto</th>
                  <th className="py-3 pl-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {filtered.map((g) => (
                  <tr
                    key={g.id}
                    className={
                      selection.isSelected(g.id) ? 'bg-neutral-100/80' : 'hover:bg-neutral-50/80'
                    }
                  >
                    <td className="py-3.5 pr-2">
                      <input
                        type="checkbox"
                        checked={selection.isSelected(g.id)}
                        onChange={() => selection.toggle(g.id)}
                        className="w-4 h-4 accent-[#282829] rounded cursor-pointer"
                        aria-label={`Seleccionar gasto ${g.concepto}`}
                      />
                    </td>
                    <td className="py-3.5 pr-4 text-xs text-neutral-600 tabular-nums">
                      {formatShortDate(g.fecha)}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#282829]">{g.concepto}</td>
                    <td className="py-3.5 px-4 text-xs text-neutral-600">{g.categoria}</td>
                    <td className="py-3.5 px-4 text-xs text-neutral-600">{g.metodo}</td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-bold text-red-600">
                      -{formatCurrency(g.monto)}
                    </td>
                    <td className="py-3.5 pl-4 text-right">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(g)}
                        className="p-2 rounded-lg text-neutral-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
              <h3 className="font-display text-base font-bold text-[#282829]">Registrar gasto</h3>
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
                  Concepto *
                </label>
                <input
                  required
                  type="text"
                  value={form.concepto}
                  onChange={(e) => setForm({ ...form, concepto: e.target.value })}
                  placeholder="Ej. Tinta sublimación CMYK 1L"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Categoría
                  </label>
                  <select
                    value={form.categoria}
                    onChange={(e) =>
                      setForm({ ...form, categoria: e.target.value as Gasto['categoria'] })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Método
                  </label>
                  <select
                    value={form.metodo}
                    onChange={(e) =>
                      setForm({ ...form, metodo: e.target.value as Gasto['metodo'] })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-sm"
                  >
                    <option value="Efectivo">Efectivo</option>
                    <option value="Transferencia">Transferencia</option>
                    <option value="Tarjeta">Tarjeta</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  Monto (MXN) *
                </label>
                <input
                  required
                  type="number"
                  min={1}
                  step="0.01"
                  placeholder="0.00"
                  value={form.monto === 0 ? '' : form.monto || ''}
                  onFocus={(e) => {
                    e.target.select();
                    if (form.monto === 0) setForm((prev) => ({ ...prev, monto: '' as any }));
                  }}
                  onBlur={() => {
                    if ((form.monto as unknown) === '' || Number.isNaN(Number(form.monto))) {
                      setForm((prev) => ({ ...prev, monto: 0 }));
                    }
                  }}
                  onChange={(e) => {
                    const val = e.target.value;
                    setForm({ ...form, monto: val === '' ? ('' as any) : Number(val) });
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm font-mono-num font-bold text-[#282829]"
                />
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
                Guardar gasto
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Eliminar gasto"
        description={`¿Seguro que deseas eliminar el gasto "${confirmDelete?.concepto}" por ${formatCurrency(confirmDelete?.monto || 0)}?`}
        onConfirm={() => {
          if (confirmDelete) deleteGasto(confirmDelete.id);
        }}
        onClose={() => setConfirmDelete(null)}
      />
      <ConfirmDialog
        open={confirmBulkDelete}
        title={`Eliminar ${selection.selectedCount} gastos`}
        description={`¿Seguro que deseas eliminar los ${selection.selectedCount} gastos seleccionados? La utilidad mensual en Dashboard se actualizará automáticamente.`}
        confirmLabel={`Eliminar (${selection.selectedCount})`}
        onConfirm={() => {
          deleteGastos(selection.selectedIds);
          selection.clear();
        }}
        onClose={() => setConfirmBulkDelete(false)}
      />
    </div>
  );
};
