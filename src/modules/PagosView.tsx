import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Building2,
  Calculator,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { BulkActionBar } from '../components/BulkActionBar';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useVindexStore } from '../context/VindexStoreContext';
import { useMultiSelect } from '../hooks/useMultiSelect';
import type { Pago } from '../types/vindex';
import { downloadCSV, formatCurrency, formatShortDate, getLocalTodayIso } from '../utils/formatters';

const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export const PagosView: React.FC = () => {
  const {
    data,
    activeRole,
    activeAuthorName,
    activeClientId,
    setActiveClientId,
    addPago,
    deletePago,
    deletePagos,
  } = useVindexStore();
  const now = new Date();
  const [search, setSearch] = useState('');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [filterByMonth, setFilterByMonth] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [corteOpen, setCorteOpen] = useState(false);
  const [confirmDeletePago, setConfirmDeletePago] = useState<Pago | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const isClient = activeRole === 'cliente';
  const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;

  const [form, setForm] = useState<{
    pedidoId: string;
    tipo: Pago['tipo'];
    metodo: Pago['metodo'];
    monto: number;
  }>({
    pedidoId: data.pedidos[0]?.id || '',
    tipo: 'Abono',
    metodo: 'Efectivo',
    monto: 500,
  });

  const activeClientObj = useMemo(
    () => data.clientes.find((c) => c.id === activeClientId) || null,
    [data.clientes, activeClientId]
  );

  const clientPedidoIds = useMemo(() => {
    if (!isClient) return null;
    return new Set(data.pedidos.filter((p) => p.clienteId === activeClientId).map((p) => p.id));
  }, [isClient, data.pedidos, activeClientId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.pagos.filter((p) => {
      if (isClient) {
        const matchesPed = clientPedidoIds?.has(p.pedidoId);
        const matchesName =
          activeClientObj && p.clienteNombre.toLowerCase() === activeClientObj.nombre.toLowerCase();
        if (!matchesPed && !matchesName) return false;
      }
      if (filterByMonth && !p.fecha.startsWith(monthKey)) return false;
      if (!q) return true;
      return (
        p.folio.toLowerCase().includes(q) ||
        p.clienteNombre.toLowerCase().includes(q) ||
        p.trabajo.toLowerCase().includes(q)
      );
    });
  }, [data.pagos, isClient, clientPedidoIds, activeClientObj, search, filterByMonth, monthKey]);

  const filteredIds = useMemo(() => filtered.map((p) => p.id), [filtered]);
  const selection = useMultiSelect(filteredIds);

  const totals = useMemo(() => {
    const total = filtered.reduce((s, p) => s + p.monto, 0);
    const efectivo = filtered
      .filter((p) => p.metodo === 'Efectivo')
      .reduce((s, p) => s + p.monto, 0);
    const transfer = filtered
      .filter((p) => p.metodo === 'Transferencia')
      .reduce((s, p) => s + p.monto, 0);
    const tarjeta = filtered
      .filter((p) => p.metodo === 'Tarjeta')
      .reduce((s, p) => s + p.monto, 0);

    return {
      total,
      efectivo,
      transfer,
      tarjeta,
      efPct: total > 0 ? Math.round((efectivo / total) * 100) : 0,
      trPct: total > 0 ? Math.round((transfer / total) * 100) : 0,
      taPct: total > 0 ? Math.round((tarjeta / total) * 100) : 0,
    };
  }, [filtered]);

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  const selectedPedidoForPago = useMemo(
    () => data.pedidos.find((p) => p.id === form.pedidoId) || null,
    [data.pedidos, form.pedidoId]
  );

  const selectedPedidoSaldo = selectedPedidoForPago
    ? Math.max(0, selectedPedidoForPago.total - selectedPedidoForPago.pagado)
    : null;

  const openAddModal = () => {
    const pendingOrder = data.pedidos.find((p) => p.total - p.pagado > 0) || data.pedidos[0];
    const defaultSaldo = pendingOrder ? Math.max(0, pendingOrder.total - pendingOrder.pagado) : 500;
    setForm({
      pedidoId: pendingOrder?.id || '',
      tipo: 'Abono',
      metodo: 'Efectivo',
      monto: defaultSaldo > 0 ? defaultSaldo : 500,
    });
    setAddOpen(true);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const ped = data.pedidos.find((p) => p.id === form.pedidoId);
    const maxAllowed = ped ? Math.max(0, ped.total - ped.pagado) : form.monto;
    const montoFinal = ped && maxAllowed > 0 ? Math.min(form.monto, maxAllowed) : form.monto;
    if (montoFinal <= 0) return;

    addPago({
      fecha: getLocalTodayIso(),
      pedidoId: ped?.id || 'directo',
      folio: ped?.folio || 'DIRECTO',
      clienteNombre: ped?.clienteNombre || 'Cliente Mostrador',
      trabajo: ped?.tituloTrabajo || 'Pago directo',
      tipo: ped && montoFinal >= maxAllowed && maxAllowed > 0 ? 'Liquidación' : form.tipo,
      metodo: form.metodo,
      monto: montoFinal,
      registradoPor: activeAuthorName,
    });
    setAddOpen(false);
  };

  const handleExportCSV = () => {
    downloadCSV(
      'vindex-pagos.csv',
      ['Fecha', 'Folio', 'Cliente', 'Trabajo', 'Tipo', 'Método', 'Monto', 'Saldo restante', 'Registrado por'],
      filtered.map((p) => [
        p.fecha,
        p.folio,
        p.clienteNombre,
        p.trabajo,
        p.tipo,
        p.metodo,
        p.monto,
        p.saldoRestante,
        p.registradoPor,
      ])
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#282829] tracking-tight">
            {isClient ? 'Historial de Pagos' : 'Pagos'}{' '}
            <span className="text-neutral-400 font-medium text-lg tabular-nums">
              ({filtered.length})
            </span>
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            {isClient
              ? 'Consulta tus anticipos, abonos y saldos pendientes.'
              : 'Registra y consulta los pagos, anticipos y cortes de caja.'}
          </p>
        </div>

        {isClient ? (
          data.clientes.length > 0 && (
            <select
              value={activeClientId}
              onChange={(e) => setActiveClientId(e.target.value)}
              className="min-h-[42px] px-3 py-2 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-[#282829] self-start sm:self-auto"
              aria-label="Seleccionar cliente"
            >
              {data.clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          )
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportCSV}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-[#282829] hover:bg-neutral-50 flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Exportar</span>
            </button>
            <button
              type="button"
              onClick={() => setCorteOpen(true)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-[#282829] hover:bg-neutral-50 flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Calculator className="w-4 h-4" />
              <span>Corte de caja</span>
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#282829] text-white text-sm font-medium hover:bg-black flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Agregar pago</span>
            </button>
          </div>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#282829] text-white rounded-2xl p-5">
          <div className="text-xs text-neutral-300 font-medium">
            Total recibido {filterByMonth ? `· ${MONTH_NAMES[month]} ${year}` : '· Histórico'}
          </div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums">
            {formatCurrency(totals.total)}
          </div>
          <div className="mt-1 text-xs text-neutral-400 tabular-nums">
            {filtered.length} pagos registrados
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-neutral-500">
            <Banknote className="w-4 h-4 text-emerald-600" />
            <span>Efectivo</span>
          </div>
          <div className="mt-2 font-display text-xl font-bold text-[#282829] tabular-nums">
            {formatCurrency(totals.efectivo)}
          </div>
          <div className="mt-1 text-xs text-neutral-400 tabular-nums">{totals.efPct}% del total</div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-neutral-500">
            <Building2 className="w-4 h-4 text-blue-600" />
            <span>Transferencia</span>
          </div>
          <div className="mt-2 font-display text-xl font-bold text-[#282829] tabular-nums">
            {formatCurrency(totals.transfer)}
          </div>
          <div className="mt-1 text-xs text-neutral-400 tabular-nums">{totals.trPct}% del total</div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-neutral-500">
            <CreditCard className="w-4 h-4 text-violet-600" />
            <span>Tarjeta</span>
          </div>
          <div className="mt-2 font-display text-xl font-bold text-[#282829] tabular-nums">
            {formatCurrency(totals.tarjeta)}
          </div>
          <div className="mt-1 text-xs text-neutral-400 tabular-nums">{totals.taPct}% del total</div>
        </div>
      </div>

      {/* Filters & Table */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por folio, cliente o trabajo..."
              className="w-full min-h-[40px] pl-10 pr-4 py-2 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#282829]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 bg-[#F6F7F9] rounded-xl">
              <button
                type="button"
                onClick={() => setFilterByMonth(false)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  !filterByMonth ? 'bg-white text-[#282829] shadow-xs' : 'text-neutral-500'
                }`}
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() => setFilterByMonth(true)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  filterByMonth ? 'bg-white text-[#282829] shadow-xs' : 'text-neutral-500'
                }`}
              >
                Por mes
              </button>
            </div>

            {filterByMonth && (
              <div className="inline-flex items-center border border-neutral-200 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="p-1.5 rounded-lg text-neutral-600 hover:bg-neutral-100 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2.5 text-xs font-semibold text-[#282829] tabular-nums whitespace-nowrap">
                  {MONTH_NAMES[month]} {year}
                </span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="p-1.5 rounded-lg text-neutral-600 hover:bg-neutral-100 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {!isClient && (
          <BulkActionBar
            selectedCount={selection.selectedCount}
            visibleCount={filteredIds.length}
            allVisibleSelected={selection.allSelected(filteredIds)}
            onSelectAllVisible={() => selection.toggleAll(filteredIds)}
            onClear={selection.clear}
            onDelete={() => setConfirmBulkDelete(true)}
            entityLabel="pagos"
          />
        )}

        {filtered.length === 0 ? (
          <div className="py-12 text-center border-t border-neutral-100">
            <CreditCard className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-[#282829]">No hay pagos registrados</p>
            <p className="text-xs text-neutral-500 mt-1">
              Los abonos, anticipos y ventas en mostrador aparecerán aquí.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-neutral-100">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-100 text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                  {!isClient && (
                    <th className="py-3 pr-2 w-9">
                      <input
                        type="checkbox"
                        checked={selection.allSelected(filteredIds)}
                        onChange={() => selection.toggleAll(filteredIds)}
                        className="w-4 h-4 accent-[#282829] rounded cursor-pointer"
                        aria-label="Seleccionar todos los pagos"
                      />
                    </th>
                  )}
                  <th className="py-3 pr-4">Fecha</th>
                  <th className="py-3 px-4">Pedido / Cliente</th>
                  <th className="py-3 px-4">Tipo</th>
                  <th className="py-3 px-4">Método</th>
                  <th className="py-3 px-4 text-right">Monto</th>
                  <th className="py-3 px-4 text-right">Saldo del pedido</th>
                  {!isClient && <th className="py-3 pl-4 text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {filtered.map((p) => (
                  <tr
                    key={p.id}
                    className={
                      selection.isSelected(p.id) ? 'bg-neutral-100/80' : 'hover:bg-neutral-50/80'
                    }
                  >
                    {!isClient && (
                      <td className="py-3.5 pr-2">
                        <input
                          type="checkbox"
                          checked={selection.isSelected(p.id)}
                          onChange={() => selection.toggle(p.id)}
                          className="w-4 h-4 accent-[#282829] rounded cursor-pointer"
                          aria-label={`Seleccionar pago ${p.folio}`}
                        />
                      </td>
                    )}
                    <td className="py-3.5 pr-4 text-xs text-neutral-600 tabular-nums whitespace-nowrap">
                      <div className="font-medium text-[#282829]">{formatShortDate(p.fecha)}</div>
                      <div className="text-neutral-400">{p.registradoPor}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#282829]">{p.clienteNombre}</div>
                      <div className="text-xs text-neutral-500">
                        <span className="font-mono-num font-semibold text-[#282829]">
                          {p.folio}
                        </span>{' '}
                        · {p.trabajo}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium text-neutral-700">{p.tipo}</td>
                    <td className="py-3.5 px-4 text-xs text-neutral-600">{p.metodo}</td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-bold text-emerald-700">
                      {formatCurrency(p.monto)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-xs font-semibold text-red-600">
                      {formatCurrency(p.saldoRestante)}
                    </td>
                    {!isClient && (
                      <td className="py-3.5 pl-4 text-right">
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePago(p)}
                          className="p-2 rounded-lg text-neutral-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          title="Eliminar pago"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Payment Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleAdd}
            className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
              <h3 className="font-display text-base font-bold text-[#282829]">Registrar pago</h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  Pedido asociado
                </label>
                <select
                  value={form.pedidoId}
                  onChange={(e) => setForm({ ...form, pedidoId: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-sm"
                >
                  {data.pedidos.length === 0 ? (
                    <option value="">Pago directo</option>
                  ) : (
                    data.pedidos.map((ped) => (
                      <option key={ped.id} value={ped.id}>
                        {ped.folio} · {ped.clienteNombre} (Resta{' '}
                        {formatCurrency(Math.max(0, ped.total - ped.pagado))})
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">Tipo</label>
                  <select
                    value={form.tipo}
                    onChange={(e) => setForm({ ...form, tipo: e.target.value as Pago['tipo'] })}
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-sm"
                  >
                    <option value="Anticipo">Anticipo</option>
                    <option value="Abono">Abono</option>
                    <option value="Liquidación">Liquidación</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Método
                  </label>
                  <select
                    value={form.metodo}
                    onChange={(e) =>
                      setForm({ ...form, metodo: e.target.value as Pago['metodo'] })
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
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-neutral-600">
                    Monto recibido (MXN)
                  </label>
                  {selectedPedidoSaldo !== null && selectedPedidoSaldo > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, tipo: 'Liquidación', monto: selectedPedidoSaldo })
                      }
                      className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer tabular-nums"
                    >
                      Liquidar saldo ({formatCurrency(selectedPedidoSaldo)})
                    </button>
                  )}
                </div>
                <input
                  required
                  type="number"
                  min={1}
                  max={selectedPedidoSaldo !== null && selectedPedidoSaldo > 0 ? selectedPedidoSaldo : undefined}
                  step="0.01"
                  placeholder="0.00"
                  value={form.monto === 0 ? '' : form.monto}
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
                onClick={() => setAddOpen(false)}
                className="px-4 py-2 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-neutral-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#282829] text-white text-sm font-medium hover:bg-black cursor-pointer"
              >
                Registrar pago
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Corte de caja Modal */}
      {corteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
              <h3 className="font-display text-base font-bold text-[#282829]">
                Resumen · Corte de caja
              </h3>
              <button
                type="button"
                onClick={() => setCorteOpen(false)}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b border-neutral-100">
                <span className="text-neutral-600">Efectivo en caja</span>
                <span className="font-mono-num font-bold text-[#282829]">
                  {formatCurrency(totals.efectivo)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-neutral-100">
                <span className="text-neutral-600">Transferencias bancarias</span>
                <span className="font-mono-num font-bold text-[#282829]">
                  {formatCurrency(totals.transfer)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-neutral-100">
                <span className="text-neutral-600">Cobros con tarjeta</span>
                <span className="font-mono-num font-bold text-[#282829]">
                  {formatCurrency(totals.tarjeta)}
                </span>
              </div>
              <div className="flex justify-between pt-2 text-base">
                <span className="font-bold text-[#282829]">Total del periodo</span>
                <span className="font-mono-num font-bold text-emerald-700">
                  {formatCurrency(totals.total)}
                </span>
              </div>
            </div>
            <div className="px-5 py-3.5 bg-neutral-50 border-t border-neutral-100 flex justify-end">
              <button
                type="button"
                onClick={() => setCorteOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#282829] text-white text-sm font-medium cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmDeletePago)}
        title="Eliminar pago"
        description={`¿Seguro que deseas eliminar el pago de ${formatCurrency(confirmDeletePago?.monto || 0)} (${confirmDeletePago?.folio})? Los saldos del pedido se recalcularán automáticamente.`}
        onConfirm={() => {
          if (confirmDeletePago) deletePago(confirmDeletePago.id);
        }}
        onClose={() => setConfirmDeletePago(null)}
      />
      <ConfirmDialog
        open={confirmBulkDelete}
        title={`Eliminar ${selection.selectedCount} pagos`}
        description={`¿Seguro que deseas eliminar los ${selection.selectedCount} pagos seleccionados? Los saldos de los pedidos afectados se recalcularán automáticamente.`}
        confirmLabel={`Eliminar (${selection.selectedCount})`}
        onConfirm={() => {
          deletePagos(selection.selectedIds);
          selection.clear();
        }}
        onClose={() => setConfirmBulkDelete(false)}
      />
    </div>
  );
};
