import React, { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  List,
  MessageSquareText,
  Package,
  Plus,
  Search,
} from 'lucide-react';
import { NuevoPedidoModal } from '../components/NuevoPedidoModal';
import { OrderDetailModal } from '../components/OrderDetailModal';
import { PEDIDO_STAGE_STYLE, PedidosRelacionList } from '../components/PedidosRelacionList';
import { useVindexStore } from '../context/VindexStoreContext';
import type { EtapaPedido, Pedido } from '../types/vindex';
import { formatCurrency, formatShortDate } from '../utils/formatters';

const STAGES: EtapaPedido[] = [
  'Diseño',
  'Por imprimir',
  'Sublimación y corte',
  'Producción general',
  'Costura y empaque',
  'Terminado',
  'Entregado',
];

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

export const PedidosView: React.FC = () => {
  const { data, activeRole, activeClientId, setActiveClientId } = useVindexStore();
  const now = new Date();
  const [search, setSearch] = useState('');
  const [hideDelivered, setHideDelivered] = useState(true);
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const selectedOrder: Pedido | null = useMemo(
    () => (selectedOrderId ? data.pedidos.find((p) => p.id === selectedOrderId) || null : null),
    [selectedOrderId, data.pedidos]
  );

  const isClient = activeRole === 'cliente';
  const canCreate = activeRole === 'admin' || activeRole === 'ventas' || isClient;

  const visibleOrders = useMemo(() => {
    if (!isClient) return data.pedidos;
    if (!activeClientId) return [];
    return data.pedidos.filter((p) => p.clienteId === activeClientId);
  }, [data.pedidos, isClient, activeClientId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleOrders.filter((p) => {
      if (hideDelivered && p.etapa === 'Entregado') return false;
      if (!q) return true;
      return (
        p.folio.toLowerCase().includes(q) ||
        p.clienteNombre.toLowerCase().includes(q) ||
        p.tituloTrabajo.toLowerCase().includes(q) ||
        p.productoNombre.toLowerCase().includes(q)
      );
    });
  }, [visibleOrders, search, hideDelivered]);

  const activosCount = visibleOrders.filter((p) => p.etapa !== 'Entregado').length;

  // Build calendar cells for current month
  const calendarDays = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay(); // 0=Dom
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { day: number | null; iso: string | null }[] = [];

    for (let i = 0; i < startWeekday; i++) {
      cells.push({ day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [year, month]);

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#282829] tracking-tight">
            {isClient ? 'Mis Pedidos' : 'Pedidos'}{' '}
            <span className="text-neutral-400 font-medium text-lg tabular-nums">
              ({activosCount})
            </span>
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            {isClient
              ? 'Consulta tu calendario y la relación de tus pedidos por día, fecha y remisión.'
              : 'Planea entregas en el calendario y consulta la relación organizada por día, fecha y remisión.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center p-1 bg-white border border-neutral-200 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'calendar' ? 'bg-[#282829] text-white' : 'text-neutral-600'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Calendario</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'list' ? 'bg-[#282829] text-white' : 'text-neutral-600'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Lista</span>
            </button>
          </div>

          {isClient && data.clientes.length > 0 && (
            <select
              value={activeClientId}
              onChange={(e) => setActiveClientId(e.target.value)}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs sm:text-sm font-medium text-[#282829]"
              aria-label="Seleccionar cliente"
            >
              {data.clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          )}

          {canCreate && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#282829] text-white text-sm font-medium hover:bg-black flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isClient ? 'Solicitar pedido' : 'Nuevo pedido'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Pipeline Summary Strip */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {STAGES.map((st) => {
          const count = visibleOrders.filter((p) => p.etapa === st).length;
          return (
            <div key={st} className="px-3 py-2 rounded-xl bg-[#F6F7F9]">
              <div className="text-[11px] font-medium text-neutral-500 truncate">{st}</div>
              <div className="mt-0.5 font-display text-lg font-bold text-[#282829] tabular-nums">
                {count}
              </div>
            </div>
          );
        })}
      </div>

      {viewMode === 'calendar' ? (
        <>
          {/* Calendar Panel */}
          <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-neutral-200 hover:bg-neutral-50 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const today = new Date();
                    setYear(today.getFullYear());
                    setMonth(today.getMonth());
                  }}
                  className="min-h-[38px] px-3 rounded-xl border border-neutral-200 text-xs font-semibold hover:bg-neutral-50 cursor-pointer"
                >
                  Hoy
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-neutral-200 hover:bg-neutral-50 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <h2 className="font-display text-base sm:text-lg font-bold text-[#282829] ml-2">
                  {MONTH_NAMES[month]} {year}
                </h2>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar remisión, cliente o trabajo..."
                    className="w-full sm:w-64 min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#282829]"
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-600 cursor-pointer select-none">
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

            {filtered.length === 0 ? (
              <div className="py-10 text-center border-t border-neutral-100">
                <Package className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
                <p className="text-sm font-semibold text-[#282829]">Sin pedidos en el calendario</p>
                <p className="text-xs text-neutral-500 mt-1">
                  Crea un nuevo pedido para planificar entregas y comenzar producción.
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Calendar Grid */}
                <div className="hidden md:block border border-neutral-200 rounded-xl overflow-hidden">
                  <div className="grid grid-cols-7 bg-[#F6F7F9] border-b border-neutral-200 text-[11px] font-semibold text-neutral-500 uppercase">
                    {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map((d) => (
                      <div key={d} className="px-3 py-2">
                        {d}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 divide-x divide-y divide-neutral-100">
                    {calendarDays.map((cell, idx) => {
                      const ordersForDay = cell.iso
                        ? filtered.filter(
                            (o) => o.fechaEntrega === cell.iso || o.fechaInicio === cell.iso
                          )
                        : [];
                      return (
                        <div
                          key={idx}
                          className={`min-h-[108px] p-2 ${cell.day ? 'bg-white' : 'bg-neutral-50/70'}`}
                        >
                          {cell.day && (
                            <>
                              <div className="text-xs font-semibold text-neutral-600 tabular-nums mb-1.5">
                                {cell.day}
                              </div>
                              <div className="space-y-1">
                                {ordersForDay.map((ord) => (
                                  <button
                                    key={ord.id}
                                    type="button"
                                    onClick={() => setSelectedOrderId(ord.id)}
                                    className={`w-full text-left px-2 py-1 rounded-lg border text-[11px] font-medium truncate transition-transform hover:scale-[1.01] cursor-pointer ${
                                      PEDIDO_STAGE_STYLE[ord.etapa]
                                    }`}
                                  >
                                    <span className="font-mono-num font-bold">{ord.folio}</span> ·{' '}
                                    {ord.clienteNombre} · {ord.tituloTrabajo}
                                  </button>
                                ))}
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Mobile Agenda inside Calendar Mode */}
                <div className="md:hidden divide-y divide-neutral-100 border-t border-neutral-100">
                  {filtered.map((ord) => (
                    <button
                      key={ord.id}
                      type="button"
                      onClick={() => setSelectedOrderId(ord.id)}
                      className="w-full py-3.5 text-left flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-neutral-500">
                          <span className="font-mono-num font-bold text-[#282829]">
                            {ord.folio}
                          </span>
                          <span>·</span>
                          <span>Entrega {formatShortDate(ord.fechaEntrega)}</span>
                        </div>
                        <div className="font-semibold text-sm text-[#282829] truncate mt-0.5">
                          {ord.clienteNombre} · {ord.tituloTrabajo}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-neutral-500 mt-0.5">
                          <span>
                            {ord.etapa} · {ord.cantidad} pzas
                          </span>
                          {(() => {
                            const visibleCount = (ord.anotaciones || []).filter((n) =>
                              isClient ? !n.interna : true
                            ).length;
                            return visibleCount > 0 ? (
                              <span className="inline-flex items-center gap-1 text-[#282829] font-semibold">
                                <MessageSquareText className="w-3 h-3" />
                                <span className="tabular-nums">{visibleCount}</span>
                              </span>
                            ) : null;
                          })()}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono-num text-sm font-bold text-[#282829]">
                          {formatCurrency(ord.total)}
                        </div>
                        <div className="text-[11px] text-neutral-500 tabular-nums">
                          Saldo {formatCurrency(Math.max(0, ord.total - ord.pagado))}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Relación de pedidos organizada por día, fecha y número de remisión */}
          <PedidosRelacionList
            pedidos={visibleOrders}
            isClient={isClient}
            title={isClient ? 'Relación de mis pedidos' : 'Relación de pedidos'}
            subtitle="Organizados por día, fecha de entrega, fecha de registro y número de remisión."
            onSelectOrder={(ord) => setSelectedOrderId(ord.id)}
          />
        </>
      ) : (
        <PedidosRelacionList
          pedidos={visibleOrders}
          isClient={isClient}
          title={isClient ? 'Relación de mis pedidos' : 'Relación de pedidos'}
          subtitle="Organizados por día, fecha de entrega, fecha de registro y número de remisión."
          onSelectOrder={(ord) => setSelectedOrderId(ord.id)}
          onOpenCalendar={() => setViewMode('calendar')}
        />
      )}

      <OrderDetailModal order={selectedOrder} onClose={() => setSelectedOrderId(null)} />

      <NuevoPedidoModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        sourceModule="pedidos"
      />
    </div>
  );
};
