import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Calendar,
  Download,
  ListChecks,
  MessageSquareText,
  Package,
  Printer,
  Search,
} from 'lucide-react';
import { BulkActionBar } from './BulkActionBar';
import { ConfirmDialog } from './ConfirmDialog';
import { RemisionTicketModal } from './RemisionTicketModal';
import { useVindexStore } from '../context/VindexStoreContext';
import { useMultiSelect } from '../hooks/useMultiSelect';
import type { EtapaPedido, Pedido } from '../types/vindex';
import {
  downloadCSV,
  formatCurrency,
  formatDayAndDate,
  formatShortDate,
  getWeekdayLabel,
  parseFolioNumber,
} from '../utils/formatters';

export const PEDIDO_STAGE_STYLE: Record<EtapaPedido, string> = {
  Diseño: 'bg-violet-50 text-violet-800 border-violet-200',
  'Por imprimir': 'bg-orange-50 text-orange-800 border-orange-200',
  'Sublimación y corte': 'bg-amber-50 text-amber-800 border-amber-200',
  'Producción general': 'bg-sky-50 text-sky-800 border-sky-200',
  'Costura y empaque': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Terminado: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Entregado: 'bg-neutral-100 text-neutral-700 border-neutral-200',
};

type SortMode = 'fecha_entrega' | 'fecha_inicio' | 'remision';

interface PedidosRelacionListProps {
  pedidos: Pedido[];
  isClient?: boolean;
  title?: string;
  subtitle?: string;
  onSelectOrder: (pedido: Pedido) => void;
  onOpenCalendar?: () => void;
  showInternalControls?: boolean;
  hideExport?: boolean;
}

export const PedidosRelacionList: React.FC<PedidosRelacionListProps> = ({
  pedidos,
  isClient = false,
  title = 'Relación de pedidos',
  subtitle = 'Organizados por día, fecha y número de remisión.',
  onSelectOrder,
  onOpenCalendar,
  showInternalControls = true,
  hideExport = false,
}) => {
  const { data, deletePedidos, activeRole } = useVindexStore();
  const canViewPrices = activeRole === 'admin' || activeRole === 'ventas';
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [hideDelivered, setHideDelivered] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('fecha_entrega');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [ticketOrder, setTicketOrder] = useState<Pedido | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = pedidos.filter((p) => {
      if (showInternalControls && hideDelivered && p.etapa === 'Entregado') return false;
      if (showInternalControls && dateFilter) {
        const keyDate = sortMode === 'fecha_inicio' ? p.fechaInicio : p.fechaEntrega;
        if (keyDate !== dateFilter) return false;
      }
      if (!q) return true;
      return (
        p.folio.toLowerCase().includes(q) ||
        p.clienteNombre.toLowerCase().includes(q) ||
        p.tituloTrabajo.toLowerCase().includes(q) ||
        p.productoNombre.toLowerCase().includes(q) ||
        p.fechaEntrega.includes(q) ||
        p.fechaInicio.includes(q) ||
        getWeekdayLabel(p.fechaEntrega).toLowerCase().includes(q)
      );
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortMode === 'remision') {
        return (parseFolioNumber(a.folio) - parseFolioNumber(b.folio)) * mult;
      }
      const dateA = sortMode === 'fecha_inicio' ? a.fechaInicio : a.fechaEntrega;
      const dateB = sortMode === 'fecha_inicio' ? b.fechaInicio : b.fechaEntrega;
      const cmp = (dateA || '').localeCompare(dateB || '');
      if (cmp !== 0) return cmp * mult;
      return (parseFolioNumber(a.folio) - parseFolioNumber(b.folio)) * mult;
    });
  }, [pedidos, search, dateFilter, hideDelivered, sortMode, sortDir, showInternalControls]);

  const filteredIds = useMemo(() => filtered.map((p) => p.id), [filtered]);
  const selection = useMultiSelect(filteredIds);

  const getOrderFinancials = (ord: Pedido) => {
    const linked = (data.pagos || []).filter(
      (p) =>
        p.pedidoId === ord.id ||
        (Boolean(p.folio && ord.folio) &&
          p.folio === ord.folio &&
          p.clienteNombre?.toLowerCase() === ord.clienteNombre?.toLowerCase())
    );
    const pagado = linked.length > 0
      ? linked.reduce((sum, p) => sum + (Number(p.monto) || 0), 0)
      : Number(ord.pagado || 0);
    const total = Number(ord.total || 0);
    const saldo = Math.max(0, total - pagado);
    return { total, pagado, saldo };
  };

  const groupedByDay = useMemo(() => {
    if (sortMode === 'remision') return [];
    const map = new Map<string, Pedido[]>();
    for (const ord of filtered) {
      const dateKey = (sortMode === 'fecha_inicio' ? ord.fechaInicio : ord.fechaEntrega) || 'Sin fecha';
      if (!map.has(dateKey)) map.set(dateKey, []);
      map.get(dateKey)!.push(ord);
    }
    return Array.from(map.entries()).map(([iso, items]) => ({
      iso,
      label: iso === 'Sin fecha' ? 'Sin fecha asignada' : formatDayAndDate(iso),
      totalDia: items.reduce((s, o) => s + Number(o.total || 0), 0),
      saldoDia: items.reduce((s, o) => s + getOrderFinancials(o).saldo, 0),
      piezasDia: items.reduce((s, o) => s + (Number(o.cantidad) || 0), 0),
      items,
      itemIds: items.map((o) => o.id),
    }));
  }, [filtered, sortMode, data.pagos]);

  const totalGeneral = filtered.reduce((s, o) => s + Number(o.total || 0), 0);
  const saldoGeneral = filtered.reduce((s, o) => s + getOrderFinancials(o).saldo, 0);

  const handleExport = () => {
    const headers = [
      'Remisión',
      'Día Entrega',
      'Fecha Entrega',
      'Hora Entrega',
      'Fecha Registro',
      'Cliente',
      'Trabajo',
      'Producto',
      'Técnica',
      'Piezas',
      'Etapa',
    ];
    if (canViewPrices) {
      headers.push('Total', 'Pagado', 'Saldo');
    }

    downloadCSV(
      'vindex-relacion-pedidos.csv',
      headers,
      filtered.map((o) => {
        const row: (string | number)[] = [
          o.folio,
          getWeekdayLabel(o.fechaEntrega),
          o.fechaEntrega,
          o.horaEntrega,
          o.fechaInicio,
          o.clienteNombre,
          o.tituloTrabajo,
          o.productoNombre,
          o.tecnica,
          o.cantidad,
          o.etapa,
        ];
        if (canViewPrices) {
          const fin = getOrderFinancials(o);
          row.push(fin.total, fin.pagado, fin.saldo);
        }
        return row;
      })
    );
  };

  const renderRowDesktop = (ord: Pedido) => {
    const visibleNotes = (ord.anotaciones || []).filter((n) =>
      isClient ? !n.interna : true
    ).length;
    const { total, pagado, saldo } = getOrderFinancials(ord);
    const checked = !isClient && selection.isSelected(ord.id);

    return (
      <tr
        key={ord.id}
        onClick={() => onSelectOrder(ord)}
        className={`transition-colors cursor-pointer ${
          checked ? 'bg-neutral-100/80' : 'hover:bg-neutral-50'
        }`}
      >
        {!isClient && (
          <td
            className="py-3 pr-2 w-9"
            onClick={(e) => {
              e.stopPropagation();
            }}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={() => selection.toggle(ord.id)}
              aria-label={`Seleccionar pedido ${ord.folio}`}
              className="w-4 h-4 accent-[#282829] rounded cursor-pointer align-middle"
            />
          </td>
        )}
        <td className="py-3 pr-3 whitespace-nowrap">
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#282829] text-white font-mono-num text-xs font-bold">
            {ord.folio}
          </span>
        </td>
        <td className="py-3 px-3 whitespace-nowrap">
          <div className="text-xs font-semibold text-[#282829]">
            {getWeekdayLabel(ord.fechaEntrega) || '—'} · {formatShortDate(ord.fechaEntrega)}
          </div>
          <div className="text-[11px] text-neutral-500 font-mono-num">
            {ord.horaEntrega || '17:00'} hrs · Reg. {formatShortDate(ord.fechaInicio)}
          </div>
        </td>
        <td className="py-3 px-3 min-w-[200px]">
          <div className="font-semibold text-sm text-[#282829] flex items-center gap-1.5">
            <span className="truncate">{ord.tituloTrabajo}</span>
            {visibleNotes > 0 && (
              <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-800 shrink-0">
                <MessageSquareText className="w-3.5 h-3.5" />
                <span className="tabular-nums">{visibleNotes}</span>
              </span>
            )}
          </div>
          <div className="text-xs text-neutral-500 truncate">
            {ord.clienteNombre} · {ord.cantidad} pzas · {ord.tecnica}
          </div>
        </td>
        <td className="py-3 px-3 whitespace-nowrap">
          <span
            className={`inline-block px-2.5 py-1 rounded-lg border text-xs font-medium ${
              PEDIDO_STAGE_STYLE[ord.etapa]
            }`}
          >
            {ord.etapa}
          </span>
        </td>
        {canViewPrices && (
          <>
            <td className="py-3 px-3 text-right font-mono-num text-sm font-semibold text-[#282829] whitespace-nowrap">
              {formatCurrency(total)}
            </td>
            <td className="py-3 px-3 text-right font-mono-num text-xs text-emerald-700 font-semibold whitespace-nowrap">
              {formatCurrency(pagado)}
            </td>
            <td className="py-3 px-3 text-right font-mono-num text-xs font-bold whitespace-nowrap">
              <span className={saldo > 0 ? 'text-rose-600' : 'text-emerald-700'}>
                {saldo > 0 ? formatCurrency(saldo) : '✓ Liquidado'}
              </span>
            </td>
          </>
        )}
        <td
          className="py-3 pl-2 pr-3 text-right whitespace-nowrap w-9"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setTicketOrder({ ...ord, pagado })}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-[#282829] hover:bg-neutral-200/60 cursor-pointer transition-colors"
            title="Imprimir remisión"
          >
            <Printer className="w-4 h-4" />
          </button>
        </td>
      </tr>
    );
  };

  const renderCardMobile = (ord: Pedido) => {
    const visibleNotes = (ord.anotaciones || []).filter((n) =>
      isClient ? !n.interna : true
    ).length;
    const { total, pagado, saldo } = getOrderFinancials(ord);
    const checked = !isClient && selection.isSelected(ord.id);

    return (
      <div
        key={ord.id}
        className={`py-3.5 px-1.5 flex items-start gap-2.5 rounded-lg transition-colors ${
          checked ? 'bg-neutral-100/80' : ''
        }`}
      >
        {!isClient && (
          <input
            type="checkbox"
            checked={checked}
            onChange={() => selection.toggle(ord.id)}
            aria-label={`Seleccionar pedido ${ord.folio}`}
            className="w-4 h-4 accent-[#282829] rounded cursor-pointer mt-1 shrink-0"
          />
        )}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onSelectOrder(ord)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectOrder(ord);
            }
          }}
          className="flex-1 min-w-0 text-left flex items-start justify-between gap-3 cursor-pointer"
        >
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="px-2 py-0.5 rounded-md bg-[#282829] text-white font-mono-num font-bold text-[11px]">
                {ord.folio}
              </span>
              <span className="text-neutral-600 font-medium">
                {getWeekdayLabel(ord.fechaEntrega)} · {formatShortDate(ord.fechaEntrega)}
              </span>
            </div>
            <div className="font-semibold text-sm text-[#282829] truncate flex items-center gap-1.5">
              <span className="truncate">{ord.tituloTrabajo}</span>
              {visibleNotes > 0 && (
                <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-800 shrink-0">
                  <MessageSquareText className="w-3 h-3" />
                  {visibleNotes}
                </span>
              )}
            </div>
            <div className="text-xs text-neutral-500 truncate">
              {ord.clienteNombre} · {ord.cantidad} pzas · Reg. {formatShortDate(ord.fechaInicio)}
            </div>
            {ord.especificaciones &&
              ord.especificaciones.trim().toLowerCase() !== 'sin observaciones.' &&
              ord.especificaciones.trim().toLowerCase() !== 'sin observaciones' && (
                <div className="text-[11px] font-bold text-red-600 truncate max-w-sm">
                  ⚠️ {ord.especificaciones}
                </div>
              )}
            <span
              className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-medium ${
                PEDIDO_STAGE_STYLE[ord.etapa]
              }`}
            >
              {ord.etapa}
            </span>
          </div>
          <div className="text-right shrink-0 flex flex-col items-end gap-1">
            {canViewPrices ? (
              <>
                <div className="font-mono-num text-sm font-bold text-[#282829]">
                  {formatCurrency(total)}
                </div>
                <div className="text-[11px] text-emerald-700 font-mono-num font-semibold">
                  Pagado {formatCurrency(pagado)}
                </div>
                <div
                  className={`text-[11px] font-mono-num font-semibold ${
                    saldo > 0 ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  {saldo > 0 ? `Saldo ${formatCurrency(saldo)}` : '✓ Liquidado'}
                </div>
              </>
            ) : (
              <>
                <div className="text-xs font-bold text-[#282829]">
                  {ord.cantidad} pzas
                </div>
                <div className="text-[11px] text-neutral-500">
                  {ord.tecnica}
                </div>
              </>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setTicketOrder(ord);
              }}
              className="mt-0.5 px-2 py-1 rounded-md border border-neutral-200 bg-white text-[11px] text-neutral-600 hover:text-[#282829] inline-flex items-center gap-1 cursor-pointer"
            >
              <Printer className="w-3 h-3" />
              <span>Remisión</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <section className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#282829] flex items-center gap-2">
            <ListChecks className="w-5 h-5 text-[#282829]" />
            <span>{title}</span>
            <span className="text-sm font-medium text-neutral-400 tabular-nums">
              ({filtered.length})
            </span>
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenCalendar && (
            <button
              type="button"
              onClick={onOpenCalendar}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-[#282829] hover:bg-neutral-50 flex items-center gap-1.5 cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Ver en calendario</span>
            </button>
          )}
          {!hideExport && !isClient && (
            <button
              type="button"
              onClick={handleExport}
              disabled={filtered.length === 0}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-[#282829] hover:bg-neutral-50 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar relación</span>
            </button>
          )}
        </div>
      </div>

      {/* Controls */}
      {showInternalControls && (
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por remisión (P1), día, fecha, cliente o trabajo..."
              className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#282829]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-[#282829]"
              aria-label="Ordenar relación de pedidos"
            >
              <option value="fecha_entrega">Organizar por día de entrega</option>
              <option value="fecha_inicio">Organizar por fecha de registro</option>
              <option value="remision">Organizar por núm. de remisión</option>
            </select>

            <button
              type="button"
              onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-[#282829] hover:bg-neutral-50 flex items-center gap-1.5 cursor-pointer"
              title="Cambiar orden ascendente o descendente"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>{sortDir === 'asc' ? 'Asc' : 'Desc'}</span>
            </button>

            {sortMode !== 'remision' && (
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs text-[#282829]"
                aria-label="Filtrar por fecha"
              />
            )}

            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="text-xs font-semibold text-neutral-500 hover:text-[#282829] px-2 cursor-pointer"
              >
                Limpiar fecha
              </button>
            )}

            <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-600 cursor-pointer select-none pl-1">
              <input
                type="checkbox"
                checked={hideDelivered}
                onChange={(e) => setHideDelivered(e.target.checked)}
                className="w-4 h-4 accent-[#282829] rounded"
              />
              <span>Ocultar entregados</span>
            </label>
          </div>
        </div>
      )}

      {/* Bulk action bar */}
      {!isClient && (
        <BulkActionBar
          selectedCount={selection.selectedCount}
          visibleCount={filteredIds.length}
          allVisibleSelected={selection.allSelected(filteredIds)}
          onSelectAllVisible={() => selection.toggleAll(filteredIds)}
          onClear={selection.clear}
          onDelete={() => setBulkConfirmOpen(true)}
          entityLabel="pedidos"
        />
      )}

      {/* Totals strip */}
      {filtered.length > 0 && (
        <div className="grid grid-cols-3 gap-2.5 pt-1">
          <div className="px-3 py-2 rounded-xl bg-[#F6F7F9]">
            <div className="text-[11px] font-medium text-neutral-500">Pedidos</div>
            <div className="font-display text-base font-bold text-[#282829] tabular-nums">
              {filtered.length}
            </div>
          </div>
          {canViewPrices ? (
            <>
              <div className="px-3 py-2 rounded-xl bg-[#F6F7F9]">
                <div className="text-[11px] font-medium text-neutral-500">Total relación</div>
                <div className="font-mono-num text-sm sm:text-base font-bold text-[#282829]">
                  {formatCurrency(totalGeneral)}
                </div>
              </div>
              <div className="px-3 py-2 rounded-xl bg-[#F6F7F9]">
                <div className="text-[11px] font-medium text-neutral-500">Por cobrar</div>
                <div className="font-mono-num text-sm sm:text-base font-bold text-red-600">
                  {formatCurrency(saldoGeneral)}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="px-3 py-2 rounded-xl bg-[#F6F7F9]">
                <div className="text-[11px] font-medium text-neutral-500">Prendas totales</div>
                <div className="font-mono-num text-sm sm:text-base font-bold text-[#282829]">
                  {filtered.reduce((sum, p) => sum + (p.cantidad || 0), 0)} pzas
                </div>
              </div>
              <div className="px-3 py-2 rounded-xl bg-[#F6F7F9]">
                <div className="text-[11px] font-medium text-neutral-500">En producción</div>
                <div className="font-mono-num text-sm sm:text-base font-bold text-neutral-700">
                  {filtered.filter((p) => p.etapa !== 'Entregado').length} pedidos
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Content */}
      {filtered.length === 0 ? (
        <div className="py-10 text-center border-t border-neutral-100">
          <Package className="w-9 h-9 text-neutral-300 mx-auto mb-2.5" />
          <p className="text-sm font-semibold text-[#282829]">Sin pedidos para mostrar</p>
          <p className="text-xs text-neutral-500 mt-0.5">
            Los pedidos nuevos aparecerán aquí organizados por día, fecha y número de remisión.
          </p>
        </div>
      ) : sortMode === 'remision' ? (
        <>
          <div className="hidden md:block overflow-x-auto border-t border-neutral-100">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-100 text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                  {!isClient && (
                    <th className="py-2.5 pr-2 w-9">
                      <input
                        type="checkbox"
                        checked={selection.allSelected(filteredIds)}
                        onChange={() => selection.toggleAll(filteredIds)}
                        aria-label="Seleccionar todos los pedidos visibles"
                        className="w-4 h-4 accent-[#282829] rounded cursor-pointer align-middle"
                      />
                    </th>
                  )}
                  <th className="py-2.5 pr-3">Remisión</th>
                  <th className="py-2.5 px-3">Día / Fecha</th>
                  <th className="py-2.5 px-3">Trabajo / Cliente</th>
                  <th className="py-2.5 px-3">Etapa</th>
                  {canViewPrices && (
                    <>
                      <th className="py-2.5 px-3 text-right">Total</th>
                      <th className="py-2.5 px-3 text-right">Pagado</th>
                      <th className="py-2.5 px-3 text-right">Saldo</th>
                    </>
                  )}
                  <th className="py-2.5 pl-2 pr-3 text-right w-9" />
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">{filtered.map(renderRowDesktop)}</tbody>
            </table>
          </div>
          <div className="md:hidden border-t border-neutral-100">
            {!isClient && filteredIds.length > 0 && (
              <div className="py-2.5 px-1.5 border-b border-neutral-100">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={selection.allSelected(filteredIds)}
                    onChange={() => selection.toggleAll(filteredIds)}
                    className="w-4 h-4 accent-[#282829] rounded cursor-pointer"
                  />
                  <span>Seleccionar todos ({filteredIds.length})</span>
                </label>
              </div>
            )}
            <div className="divide-y divide-neutral-100">{filtered.map(renderCardMobile)}</div>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          {!isClient && filteredIds.length > 0 && (
            <div className="flex items-center justify-between px-1">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={selection.allSelected(filteredIds)}
                  onChange={() => selection.toggleAll(filteredIds)}
                  className="w-4 h-4 accent-[#282829] rounded cursor-pointer"
                />
                <span>Seleccionar todos los visibles ({filteredIds.length})</span>
              </label>
            </div>
          )}
          {groupedByDay.map((group) => (
            <div key={group.iso} className="border border-neutral-200 rounded-xl overflow-hidden">
              <div className="bg-[#F6F7F9] px-4 py-2.5 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {!isClient && (
                    <input
                      type="checkbox"
                      checked={selection.allSelected(group.itemIds)}
                      onChange={() => selection.toggleAll(group.itemIds)}
                      aria-label={`Seleccionar pedidos del día ${group.label}`}
                      className="w-4 h-4 accent-[#282829] rounded cursor-pointer"
                    />
                  )}
                  <span className="font-display text-sm font-bold text-[#282829]">
                    {group.label}
                  </span>
                  <span className="text-xs text-neutral-500 tabular-nums">
                    {group.items.length} {group.items.length === 1 ? 'pedido' : 'pedidos'} ·{' '}
                    {group.piezasDia} pzas
                  </span>
                </div>
                {canViewPrices ? (
                  <div className="flex items-center gap-3 text-xs font-mono-num">
                    <span className="text-neutral-700 font-semibold">
                      Total {formatCurrency(group.totalDia)}
                    </span>
                    {group.saldoDia > 0 && (
                      <span className="text-red-600 font-semibold">
                        Saldo {formatCurrency(group.saldoDia)}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-3 text-xs font-medium text-neutral-600">
                    <span>{group.piezasDia} pzas en producción</span>
                  </div>
                )}
              </div>

              <div className="hidden md:block overflow-x-auto px-4">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-100 text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                      {!isClient && <th className="py-2 pr-2 w-9" />}
                      <th className="py-2 pr-3">Remisión</th>
                      <th className="py-2 px-3">Día / Fecha</th>
                      <th className="py-2 px-3">Trabajo / Cliente</th>
                      <th className="py-2 px-3">Etapa</th>
                      {canViewPrices && (
                        <>
                          <th className="py-2 px-3 text-right">Total</th>
                          <th className="py-2 px-3 text-right">Pagado</th>
                          <th className="py-2 px-3 text-right">Saldo</th>
                        </>
                      )}
                      <th className="py-2 pl-2 pr-3 text-right w-9" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {group.items.map(renderRowDesktop)}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden divide-y divide-neutral-100 px-3">
                {group.items.map(renderCardMobile)}
              </div>
            </div>
          ))}
        </div>
      )}

      {!isClient && (
        <ConfirmDialog
          open={bulkConfirmOpen}
          title={`Eliminar ${selection.selectedCount} ${
            selection.selectedCount === 1 ? 'pedido' : 'pedidos'
          }`}
          description={`Se eliminarán permanentemente ${selection.selectedCount} ${
            selection.selectedCount === 1 ? 'pedido seleccionado' : 'pedidos seleccionados'
          } junto con sus pagos vinculados en Pagos y Dashboard.`}
          confirmLabel={`Eliminar (${selection.selectedCount})`}
          onConfirm={() => {
            deletePedidos(selection.selectedIds);
            selection.clear();
          }}
          onClose={() => setBulkConfirmOpen(false)}
        />
      )}

      <RemisionTicketModal
        order={ticketOrder}
        config={data.config}
        pagos={data.pagos}
        onClose={() => setTicketOrder(null)}
      />
    </section>
  );
};
