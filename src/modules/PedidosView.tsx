import React, { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileText,
  List,
  MessageSquareText,
  Package,
  Plus,
  Search,
} from 'lucide-react';
import { CotizacionesView } from '../components/CotizacionesView';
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
  const [activeSection, setActiveSection] = useState<'pedidos' | 'cotizaciones'>('pedidos');
  const [search, setSearch] = useState('');
  const [hideDelivered, setHideDelivered] = useState(false);
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createAsCotizacion, setCreateAsCotizacion] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Pedido | null>(null);

  const selectedOrder: Pedido | null = useMemo(
    () => (selectedOrderId ? data.pedidos.find((p) => p.id === selectedOrderId) || null : null),
    [selectedOrderId, data.pedidos]
  );

  const isClient = activeRole === 'cliente';
  const canViewPrices = activeRole === 'admin' || activeRole === 'ventas';
  const canCreate = activeRole === 'admin' || activeRole === 'ventas' || isClient;

  // Real orders only (quotations stay strictly in Cotizaciones view)
  const visibleOrders = useMemo(() => {
    const baseOrders = data.pedidos.filter(
      (p) => !p.isCotizacion && !p.folio.startsWith('C')
    );
    if (!isClient) return baseOrders;
    if (!activeClientId) return [];
    return baseOrders.filter((p) => p.clienteId === activeClientId);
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

  // Total quotes count
  const cotizacionesCount = useMemo(
    () => data.pedidos.filter((p) => p.isCotizacion || p.folio.startsWith('C')).length,
    [data.pedidos]
  );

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

  if (activeSection === 'cotizaciones') {
    return (
      <div className="space-y-4">
        {/* Selector de Sección: Pedidos vs Cotizaciones */}
        <div className="flex items-center gap-2 p-1 bg-neutral-100 rounded-2xl border border-neutral-200/80 w-fit">
          <button
            type="button"
            onClick={() => setActiveSection('pedidos')}
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer text-neutral-600 hover:text-[#282829] hover:bg-white/60"
          >
            <Package className="w-4 h-4" />
            <span>Pedidos de producción</span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-neutral-200 text-neutral-700">
              {activosCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('cotizaciones')}
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer bg-rose-600 text-white shadow-xs"
          >
            <FileText className="w-4 h-4" />
            <span>Historial de Cotizaciones</span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-white/20 text-white">
              {cotizacionesCount}
            </span>
          </button>
        </div>

        <CotizacionesView
          onBackToPedidos={() => setActiveSection('pedidos')}
          onOpenNuevoPedido={(asCot, quoteToEdit) => {
            setCreateAsCotizacion(Boolean(asCot));
            setEditingOrder(quoteToEdit || null);
            setCreateOpen(true);
          }}
          onSelectPedido={(id) => setSelectedOrderId(id)}
          onConvertedToPedido={(newPedido) => {
            setActiveSection('pedidos');
            setSelectedOrderId(newPedido.id);
          }}
        />

        <OrderDetailModal
          order={selectedOrder}
          onClose={() => setSelectedOrderId(null)}
          onEditOrder={(ord) => {
            setEditingOrder(ord);
            setCreateAsCotizacion(Boolean(ord.isCotizacion));
            setCreateOpen(true);
          }}
        />

        <NuevoPedidoModal
          open={createOpen}
          onClose={() => {
            setCreateOpen(false);
            setEditingOrder(null);
          }}
          sourceModule="pedidos"
          initialAsCotizacion={createAsCotizacion}
          editingOrder={editingOrder}
          onCreated={(created) => {
            setEditingOrder(null);
            if (created.isCotizacion) {
              setActiveSection('cotizaciones');
            } else {
              setActiveSection('pedidos');
              setSelectedOrderId(created.id);
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Selector de Sección: Pedidos vs Cotizaciones */}
      <div className="flex items-center gap-2 p-1 bg-neutral-100 rounded-2xl border border-neutral-200/80 w-fit">
        <button
          type="button"
          onClick={() => setActiveSection('pedidos')}
          className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer bg-[#282829] text-white shadow-xs"
        >
          <Package className="w-4 h-4" />
          <span>Pedidos de producción</span>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-white/20 text-white">
            {activosCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('cotizaciones')}
          className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer text-neutral-600 hover:text-rose-600 hover:bg-rose-50/50"
        >
          <FileText className="w-4 h-4 text-rose-500" />
          <span>Historial de Cotizaciones</span>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-rose-100 text-rose-700">
            {cotizacionesCount}
          </span>
        </button>
      </div>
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
              : 'Planea entregas y sigue cada pedido de diseño a entrega.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center p-1 bg-white border border-neutral-200 rounded-2xl shadow-2xs">
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === 'calendar' ? 'bg-[#282829] text-white shadow-2xs' : 'text-neutral-600 hover:text-[#282829]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Calendario</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === 'list' ? 'bg-[#282829] text-white shadow-2xs' : 'text-neutral-600 hover:text-[#282829]'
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
              className="min-h-[42px] px-3.5 py-2 rounded-2xl border border-neutral-200 bg-white text-xs sm:text-sm font-semibold text-[#282829]"
              aria-label="Seleccionar cliente"
            >
              {data.clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          )}

          {/* Botón Cotizaciones matching screenshots 1 & 2 */}
          <button
            type="button"
            onClick={() => setActiveSection('cotizaciones')}
            className="min-h-[42px] px-4 py-2 rounded-2xl border border-rose-200 hover:border-rose-300 bg-white hover:bg-rose-50/50 text-xs sm:text-sm font-bold text-rose-600 flex items-center gap-2 whitespace-nowrap cursor-pointer shadow-2xs transition-colors"
          >
            <FileText className="w-4 h-4 text-rose-600" />
            <span>Cotizaciones</span>
            {cotizacionesCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-700 text-[11px] font-extrabold flex items-center justify-center">
                {cotizacionesCount}
              </span>
            )}
          </button>

          {canCreate && (
            <button
              type="button"
              onClick={() => {
                setEditingOrder(null);
                setCreateAsCotizacion(false);
                setCreateOpen(true);
              }}
              className="min-h-[42px] px-4 py-2 rounded-2xl bg-rose-600 text-white text-xs sm:text-sm font-bold hover:bg-rose-700 flex items-center gap-2 whitespace-nowrap cursor-pointer shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{isClient ? 'Solicitar pedido' : 'Nuevo pedido'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Pipeline Summary Strip */}
      <div className="bg-white border border-neutral-200 rounded-3xl p-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 shadow-2xs">
        {STAGES.map((st) => {
          const count = visibleOrders.filter((p) => p.etapa === st).length;
          const style = PEDIDO_STAGE_STYLE[st];
          return (
            <div
              key={st}
              className={`p-3 rounded-2xl border ${style} flex items-center justify-between gap-2`}
            >
              <div>
                <div className="text-[11px] font-bold">{st}</div>
                <div className="font-mono-num text-lg font-bold text-[#282829]">{count}</div>
              </div>
              <span className="w-2.5 h-2.5 rounded-full bg-current opacity-70" />
            </div>
          );
        })}
      </div>

      {viewMode === 'calendar' ? (
        <>
          {/* Calendar Controls & Month Grid */}
          <div className="bg-white border border-neutral-200 rounded-3xl p-4 sm:p-5 space-y-4 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="p-2 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-neutral-600 cursor-pointer"
                  aria-label="Mes anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="font-display font-bold text-base text-[#282829] min-w-[150px] text-center">
                  {MONTH_NAMES[month]} {year}
                </div>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="p-2 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-neutral-600 cursor-pointer"
                  aria-label="Mes siguiente"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setYear(now.getFullYear());
                    setMonth(now.getMonth());
                  }}
                  className="px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-semibold hover:bg-neutral-50 text-neutral-700 cursor-pointer"
                >
                  Hoy
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar por folio, cliente o trabajo..."
                    className="pl-9 pr-3 py-1.5 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#282829] w-full sm:w-64"
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hideDelivered}
                    onChange={(e) => setHideDelivered(e.target.checked)}
                    className="w-4 h-4 accent-rose-600 rounded"
                  />
                  <span>Ocultar entregados</span>
                </label>
              </div>
            </div>

            {/* Calendar Grid */}
            <div className="grid grid-cols-7 gap-px bg-neutral-200 rounded-2xl overflow-hidden border border-neutral-200">
              {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map((d) => (
                <div
                  key={d}
                  className="bg-[#F8F9FA] py-2 text-center text-[11px] font-bold text-neutral-500 uppercase tracking-wider"
                >
                  {d}
                </div>
              ))}
              {calendarDays.map((cell, idx) => {
                if (!cell.day || !cell.iso) {
                  return <div key={`empty-${idx}`} className="bg-white/60 min-h-[90px] p-1.5" />;
                }
                const isToday =
                  cell.day === now.getDate() &&
                  month === now.getMonth() &&
                  year === now.getFullYear();
                const dayOrders = filtered.filter((p) => p.fechaEntrega === cell.iso);

                return (
                  <div
                    key={cell.iso}
                    className={`bg-white min-h-[95px] sm:min-h-[110px] p-1.5 flex flex-col transition-colors ${
                      isToday ? 'bg-rose-50/20 ring-1 ring-rose-400 inset-0' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span
                        className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center tabular-nums ${
                          isToday ? 'bg-rose-600 text-white shadow-2xs' : 'text-neutral-700'
                        }`}
                      >
                        {cell.day}
                      </span>
                      {dayOrders.length > 0 && (
                        <span className="text-[10px] font-mono-num font-bold text-neutral-400">
                          {dayOrders.length} {dayOrders.length === 1 ? 'ped' : 'peds'}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1 overflow-y-auto max-h-[80px] sm:max-h-[90px]">
                      {dayOrders.map((ord) => {
                        const style = PEDIDO_STAGE_STYLE[ord.etapa];
                        const noteCount = ord.anotaciones?.length || 0;
                        return (
                          <button
                            key={ord.id}
                            type="button"
                            onClick={() => setSelectedOrderId(ord.id)}
                            className={`w-full text-left p-1 rounded-lg border ${style} hover:brightness-95 transition-all text-[11px] font-semibold cursor-pointer block truncate`}
                            title={`${ord.folio} · ${ord.clienteNombre} · ${ord.tituloTrabajo}`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-bold truncate">
                                {ord.folio} {ord.clienteNombre}
                              </span>
                              {noteCount > 0 && (
                                <span className="inline-flex items-center text-[10px] text-neutral-500 shrink-0">
                                  <MessageSquareText className="w-2.5 h-2.5" />
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-neutral-600 truncate">
                              {ord.tituloTrabajo}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Upcoming / Filtered Orders List Preview */}
            {filtered.length > 0 && (
              <>
                <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-500 font-semibold">
                  <span>Listado rápido de pedidos mostrados ({filtered.length})</span>
                  <span>Clic para ver remisión, cobrar saldo o actualizar etapa</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[300px] overflow-y-auto">
                  {filtered.map((ord) => {
                    const linked = (data.pagos || []).filter(
                      (p) =>
                        p.pedidoId === ord.id ||
                        (Boolean(p.folio && ord.folio) &&
                          p.folio === ord.folio &&
                          p.clienteNombre?.toLowerCase() === ord.clienteNombre?.toLowerCase())
                    );
                    const cardPagado = linked.length > 0
                      ? linked.reduce((sum, p) => sum + (Number(p.monto) || 0), 0)
                      : Number(ord.pagado || 0);
                    const cardTotal = Number(ord.total || 0);
                    const cardSaldo = Math.max(0, cardTotal - cardPagado);

                    return (
                      <button
                        key={ord.id}
                        type="button"
                        onClick={() => setSelectedOrderId(ord.id)}
                        className="p-3 rounded-2xl border border-neutral-200 hover:border-neutral-400 bg-white hover:bg-neutral-50/80 text-left transition-colors flex items-center justify-between gap-3 cursor-pointer shadow-2xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num font-bold text-xs text-[#282829]">
                              {ord.folio}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${PEDIDO_STAGE_STYLE[ord.etapa]}`}
                            >
                              {ord.etapa}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-[#282829] truncate mt-1">
                            {ord.clienteNombre}
                          </div>
                          <div className="text-[11px] text-neutral-500 truncate">
                            {ord.tituloTrabajo} · {ord.cantidad} pzas
                          </div>
                          <div className="text-[10px] text-neutral-400 mt-0.5">
                            Entrega: {formatShortDate(ord.fechaEntrega)} ({ord.horaEntrega || '17:00'})
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          {canViewPrices ? (
                            <>
                              <div className="font-mono-num text-sm font-bold text-[#282829]">
                                {formatCurrency(cardTotal)}
                              </div>
                              <div className="text-[11px] text-emerald-700 font-semibold tabular-nums">
                                Pagado: {formatCurrency(cardPagado)}
                              </div>
                              <div
                                className={`text-[11px] tabular-nums font-semibold ${
                                  cardSaldo > 0 ? 'text-rose-600' : 'text-emerald-700'
                                }`}
                              >
                                {cardSaldo > 0 ? `Saldo: ${formatCurrency(cardSaldo)}` : '✓ Liquidado'}
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="text-xs font-bold text-[#282829]">
                                {ord.tecnica}
                              </div>
                              <div className="text-[11px] text-neutral-500">
                                {ord.tallasResumen || 'Tallas estándar'}
                              </div>
                            </>
                          )}
                        </div>
                      </button>
                    );
                  })}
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

      <OrderDetailModal
        order={selectedOrder}
        onClose={() => setSelectedOrderId(null)}
        onEditOrder={(ord) => {
          setEditingOrder(ord);
          setCreateAsCotizacion(Boolean(ord.isCotizacion));
          setCreateOpen(true);
        }}
      />

      <NuevoPedidoModal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setEditingOrder(null);
        }}
        sourceModule="pedidos"
        initialAsCotizacion={createAsCotizacion}
        editingOrder={editingOrder}
        onCreated={(created) => {
          setEditingOrder(null);
          if (created.isCotizacion) {
            setActiveSection('cotizaciones');
          } else {
            setActiveSection('pedidos');
            setSelectedOrderId(created.id);
          }
        }}
      />
    </div>
  );
};
