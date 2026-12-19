import React, { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  List,
  MessageSquareText,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AnotacionesCard } from '../components/AnotacionesCard';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useVindexStore } from '../context/VindexStoreContext';
import type { EtapaPedido, Pago, Pedido } from '../types/vindex';
import {
  downloadCSV,
  formatCurrency,
  formatDateTime,
  formatShortDate,
  getLocalDateOffsetIso,
  getLocalTodayIso,
} from '../utils/formatters';

const STAGES: EtapaPedido[] = [
  'Diseño',
  'Por imprimir',
  'Sublimación y corte',
  'Producción general',
  'Costura y empaque',
  'Terminado',
  'Entregado',
];

const STAGE_STYLE: Record<EtapaPedido, string> = {
  Diseño: 'bg-violet-50 text-violet-800 border-violet-200',
  'Por imprimir': 'bg-orange-50 text-orange-800 border-orange-200',
  'Sublimación y corte': 'bg-amber-50 text-amber-800 border-amber-200',
  'Producción general': 'bg-sky-50 text-sky-800 border-sky-200',
  'Costura y empaque': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Terminado: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Entregado: 'bg-neutral-100 text-neutral-700 border-neutral-200',
};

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
  const {
    data,
    activeRole,
    activeAuthorName,
    activeClientId,
    setActiveClientId,
    addPedido,
    cambiarEtapaPedido,
    deletePedido,
  } = useVindexStore();
  const now = new Date();
  const [search, setSearch] = useState('');
  const [hideDelivered, setHideDelivered] = useState(true);
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [confirmDeleteOrder, setConfirmDeleteOrder] = useState<Pedido | null>(null);

  const selectedOrder: Pedido | null = useMemo(
    () => (selectedOrderId ? data.pedidos.find((p) => p.id === selectedOrderId) || null : null),
    [selectedOrderId, data.pedidos]
  );

  const isClient = activeRole === 'cliente';
  const canCreate = activeRole === 'admin' || activeRole === 'ventas' || isClient;
  const canEditStage = !isClient;

  const visibleOrders = useMemo(() => {
    if (!isClient) return data.pedidos;
    if (!activeClientId) return [];
    return data.pedidos.filter((p) => p.clienteId === activeClientId);
  }, [data.pedidos, isClient, activeClientId]);

  const [form, setForm] = useState<{
    clienteId: string;
    productoId: string;
    tituloTrabajo: string;
    cantidad: number;
    tallasResumen: string;
    especificaciones: string;
    anotacionInicial: string;
    anotacionEspecial: boolean;
    fechaEntrega: string;
    horaEntrega: string;
    anticipo: number;
    metodoAnticipo: Pago['metodo'];
    isCotizacion: boolean;
  }>({
    clienteId: data.clientes[0]?.id || '',
    productoId: data.productos[0]?.id || '',
    tituloTrabajo: '',
    cantidad: 15,
    tallasResumen: 'CH: 3 · M: 6 · G: 4 · XG: 2',
    especificaciones: '',
    anotacionInicial: '',
    anotacionEspecial: false,
    fechaEntrega: getLocalDateOffsetIso(5),
    horaEntrega: '17:00',
    anticipo: 0,
    metodoAnticipo: 'Efectivo',
    isCotizacion: false,
  });

  const openCreateModal = () => {
    setForm((prev) => ({
      ...prev,
      clienteId: isClient
        ? activeClientId || data.clientes[0]?.id || ''
        : data.clientes.some((c) => c.id === prev.clienteId)
          ? prev.clienteId
          : data.clientes[0]?.id || '',
      productoId: data.productos.some((p) => p.id === prev.productoId)
        ? prev.productoId
        : data.productos[0]?.id || '',
      fechaEntrega: getLocalDateOffsetIso(5),
    }));
    setCreateOpen(true);
  };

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

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveClienteId = isClient ? activeClientId : form.clienteId;
    const cli = data.clientes.find((c) => c.id === effectiveClienteId);
    const prod = data.productos.find((p) => p.id === form.productoId);
    const unitPrice = prod ? prod.precio : 240;
    const total = unitPrice * form.cantidad;
    const today = getLocalTodayIso();

    addPedido(
      {
        clienteId: cli?.id || 'cli-directo',
        clienteNombre: cli?.nombre || 'Cliente Directo',
        tituloTrabajo: form.tituloTrabajo.trim() || prod?.nombre || 'Pedido personalizado',
        productoId: prod?.id || 'prod-custom',
        productoNombre: prod?.nombre || 'Prenda deportiva',
        tecnica: prod?.tecnica || 'Sublimación',
        cantidad: form.cantidad,
        tallasResumen: form.tallasResumen,
        especificaciones: form.especificaciones || 'Sin observaciones adicionales.',
        fechaInicio: today,
        fechaEntrega: form.fechaEntrega,
        horaEntrega: form.horaEntrega,
        etapa: 'Diseño',
        total,
        pagado: form.anticipo,
        disenosSubidos: 0,
        disenosRequeridos: 2,
        disenoArchivos: [],
        sublimacionEstado: 'Por imprimir',
        rolloPapel: 'Rollo 1.60m · 100g',
        temperatura: '205°C · 42 seg',
        piezasCortadas: 0,
        costuraEstado: 'En espera',
        paquetes: 0,
        responsableCostura: 'Por asignar',
        anotaciones: form.anotacionInicial.trim()
          ? [
              {
                id: `note-${Date.now()}`,
                texto: form.anotacionInicial.trim(),
                autor: activeAuthorName,
                rol: activeRole || 'admin',
                modulo: 'pedidos',
                fechaHora: new Date().toISOString(),
                especial: form.anotacionEspecial,
                interna: false,
              },
            ]
          : [],
        isCotizacion: form.isCotizacion,
      },
      form.metodoAnticipo
    );
    setForm((prev) => ({
      ...prev,
      tituloTrabajo: '',
      especificaciones: '',
      anotacionInicial: '',
      anotacionEspecial: false,
      anticipo: 0,
    }));
    setCreateOpen(false);
  };

  const handleExportCSV = () => {
    downloadCSV(
      'vindex-pedidos.csv',
      ['Folio', 'Cliente', 'Trabajo', 'Técnica', 'Piezas', 'Etapa', 'Entrega', 'Total', 'Pagado', 'Saldo'],
      filtered.map((o) => [
        o.folio,
        o.clienteNombre,
        o.tituloTrabajo,
        o.tecnica,
        o.cantidad,
        o.etapa,
        o.fechaEntrega,
        o.total,
        o.pagado,
        Math.max(0, o.total - o.pagado),
      ])
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#282829] tracking-tight">
            {activeRole === 'cliente' ? 'Mis Pedidos' : 'Pedidos'}{' '}
            <span className="text-neutral-400 font-medium text-lg tabular-nums">
              ({activosCount})
            </span>
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            {activeRole === 'cliente'
              ? 'Sigue el avance en tiempo real desde diseño hasta empaque y entrega.'
              : 'Planea entregas y sigue cada pedido desde diseño hasta entrega.'}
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

          {!isClient && (
            <button
              type="button"
              onClick={handleExportCSV}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-[#282829] hover:bg-neutral-50 flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Exportar</span>
            </button>
          )}

          {canCreate && (
            <button
              type="button"
              onClick={openCreateModal}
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

      {/* Filter & Calendar Controls */}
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
                placeholder="Buscar folio, cliente o trabajo..."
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
          <div className="py-12 text-center border-t border-neutral-100">
            <Package className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-[#282829]">Sin pedidos activos</p>
            <p className="text-xs text-neutral-500 mt-1">
              Crea un nuevo pedido para planificar entregas y comenzar producción.
            </p>
          </div>
        ) : viewMode === 'calendar' ? (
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
                                  STAGE_STYLE[ord.etapa]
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

            {/* Mobile/Tablet Friendly Agenda List inside Calendar Mode */}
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
                      <span className="font-mono-num font-bold text-[#282829]">{ord.folio}</span>
                      <span>·</span>
                      <span>Entrega {formatShortDate(ord.fechaEntrega)}</span>
                    </div>
                    <div className="font-semibold text-sm text-[#282829] truncate mt-0.5">
                      {ord.clienteNombre} · {ord.tituloTrabajo}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-neutral-500 mt-0.5">
                      <span>{ord.etapa} · {ord.cantidad} pzas</span>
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
        ) : (
          /* List View */
          <div className="overflow-x-auto border-t border-neutral-100">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-100 text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                  <th className="py-3 pr-4">Folio / Trabajo</th>
                  <th className="py-3 px-4">Cliente</th>
                  <th className="py-3 px-4">Entrega</th>
                  <th className="py-3 px-4">Etapa actual</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {filtered.map((ord) => (
                  <tr
                    key={ord.id}
                    onClick={() => setSelectedOrderId(ord.id)}
                    className="hover:bg-neutral-50 cursor-pointer"
                  >
                    <td className="py-3.5 pr-4">
                      <div className="font-semibold text-[#282829] flex items-center gap-2">
                        <span>
                          <span className="font-mono-num">{ord.folio}</span> · {ord.tituloTrabajo}
                        </span>
                        {(() => {
                          const visibleCount = (ord.anotaciones || []).filter((n) =>
                            isClient ? !n.interna : true
                          ).length;
                          return visibleCount > 0 ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                              <MessageSquareText className="w-3.5 h-3.5" />
                              <span className="tabular-nums">{visibleCount}</span>
                            </span>
                          ) : null;
                        })()}
                      </div>
                      <div className="text-xs text-neutral-500">
                        {ord.productoNombre} · {ord.cantidad} pzas
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-neutral-700">{ord.clienteNombre}</td>
                    <td className="py-3.5 px-4 text-xs text-neutral-600 tabular-nums">
                      {formatShortDate(ord.fechaEntrega)} · {ord.horaEntrega}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-lg border text-xs font-medium ${
                          STAGE_STYLE[ord.etapa]
                        }`}
                      >
                        {ord.etapa}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#282829]">
                      {formatCurrency(ord.total)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-xs font-semibold text-red-600">
                      {formatCurrency(Math.max(0, ord.total - ord.pagado))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100 shrink-0">
              <div>
                <div className="text-xs font-mono-num font-semibold text-neutral-500">
                  Folio {selectedOrder.folio} · Entrega {formatShortDate(selectedOrder.fechaEntrega)}
                </div>
                <h3 className="font-display text-lg font-bold text-[#282829]">
                  {selectedOrder.tituloTrabajo}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderId(null)}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm overflow-y-auto">
              <div className="grid grid-cols-2 gap-3 bg-[#F6F7F9] p-3.5 rounded-xl">
                <div>
                  <div className="text-xs text-neutral-500">Cliente</div>
                  <div className="font-semibold text-[#282829]">{selectedOrder.clienteNombre}</div>
                </div>
                <div>
                  <div className="text-xs text-neutral-500">Producto y cantidad</div>
                  <div className="font-semibold text-[#282829]">
                    {selectedOrder.cantidad} pzas · {selectedOrder.tecnica}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-neutral-500">Tallas</div>
                  <div className="text-xs font-medium text-[#282829]">
                    {selectedOrder.tallasResumen}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-neutral-500">Estado de impresión</div>
                  <div className="text-xs font-semibold text-[#282829]">
                    {selectedOrder.fechaImpresion
                      ? `Impreso · ${formatDateTime(selectedOrder.fechaImpresion)}`
                      : selectedOrder.etapa === 'Por imprimir'
                        ? 'Por imprimir (en cola de plotter)'
                        : selectedOrder.sublimacionEstado}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-neutral-500">Financiero</div>
                  <div className="font-mono-num text-xs font-semibold text-[#282829]">
                    Total {formatCurrency(selectedOrder.total)} · Pagado{' '}
                    {formatCurrency(selectedOrder.pagado)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-neutral-500">Saldo pendiente</div>
                  <div className="font-mono-num text-xs font-semibold text-red-600">
                    {formatCurrency(Math.max(0, selectedOrder.total - selectedOrder.pagado))}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-neutral-500 mb-1">Especificaciones</div>
                <p className="text-xs text-neutral-700 leading-relaxed">
                  {selectedOrder.especificaciones}
                </p>
              </div>

              <div>
                <div className="text-xs font-semibold text-neutral-500 mb-2">Etapa del pedido</div>
                {canEditStage ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {STAGES.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => cambiarEtapaPedido(selectedOrder.id, st)}
                        className={`px-3 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                          selectedOrder.etapa === st
                            ? 'bg-[#282829] text-white border-[#282829]'
                            : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="px-3.5 py-2.5 rounded-xl bg-[#282829] text-white text-xs font-semibold inline-block">
                    Etapa actual: {selectedOrder.etapa}
                  </div>
                )}
              </div>

              {/* Shared Annotations Card inside Pedidos detail modal */}
              <AnotacionesCard pedido={selectedOrder} defaultExpanded />
            </div>

            <div className="px-5 py-3.5 bg-neutral-50 border-t border-neutral-100 flex items-center justify-between shrink-0">
              {canEditStage ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOrder(selectedOrder)}
                  className="px-3 py-2 rounded-xl text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Eliminar</span>
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setSelectedOrderId(null)}
                className="px-4 py-2 rounded-xl bg-[#282829] text-white text-sm font-medium hover:bg-black cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Order Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-lg bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
              <h3 className="font-display text-base font-bold text-[#282829]">
                {activeRole === 'cliente' ? 'Solicitar nuevo pedido' : 'Registrar nuevo pedido'}
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Cliente
                  </label>
                  <select
                    value={form.clienteId}
                    onChange={(e) => setForm({ ...form, clienteId: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-sm"
                  >
                    {data.clientes.length === 0 ? (
                      <option value="">Cliente Directo</option>
                    ) : (
                      data.clientes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nombre}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Producto base
                  </label>
                  <select
                    value={form.productoId}
                    onChange={(e) => setForm({ ...form, productoId: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-sm"
                  >
                    {data.productos.length === 0 ? (
                      <option value="">Prenda personalizada</option>
                    ) : (
                      data.productos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre} ({formatCurrency(p.precio)})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  Título del trabajo *
                </label>
                <input
                  required
                  type="text"
                  value={form.tituloTrabajo}
                  onChange={(e) => setForm({ ...form, tituloTrabajo: e.target.value })}
                  placeholder="Ej. UNIFORMES LIGA PREMIER"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Piezas
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.cantidad}
                    onChange={(e) => setForm({ ...form, cantidad: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Fecha entrega
                  </label>
                  <input
                    type="date"
                    value={form.fechaEntrega}
                    onChange={(e) => setForm({ ...form, fechaEntrega: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Anticipo (MXN)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.anticipo}
                    onChange={(e) => setForm({ ...form, anticipo: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 text-sm font-mono-num"
                  />
                </div>
              </div>
              {form.anticipo > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Método de pago del anticipo
                  </label>
                  <select
                    value={form.metodoAnticipo}
                    onChange={(e) =>
                      setForm({ ...form, metodoAnticipo: e.target.value as Pago['metodo'] })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-sm"
                  >
                    <option value="Efectivo">Efectivo</option>
                    <option value="Transferencia">Transferencia</option>
                    <option value="Tarjeta">Tarjeta</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  Desglose de tallas
                </label>
                <input
                  type="text"
                  value={form.tallasResumen}
                  onChange={(e) => setForm({ ...form, tallasResumen: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  Especificaciones de diseño y confección
                </label>
                <textarea
                  rows={2}
                  value={form.especificaciones}
                  onChange={(e) => setForm({ ...form, especificaciones: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm"
                />
              </div>
              <div className="p-3 rounded-xl bg-[#F6F7F9] border border-neutral-200 space-y-2">
                <label className="block text-xs font-semibold text-[#282829]">
                  Anotación especial inicial (visible en todos los roles)
                </label>
                <input
                  type="text"
                  value={form.anotacionInicial}
                  onChange={(e) => setForm({ ...form, anotacionInicial: e.target.value })}
                  placeholder="Ej. Verificar tono de logo o cambio de talla..."
                  className="w-full px-3 py-2 rounded-lg bg-white border border-neutral-200 text-sm"
                />
                <label className="inline-flex items-center gap-2 text-xs text-neutral-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.anotacionEspecial}
                    onChange={(e) => setForm({ ...form, anotacionEspecial: e.target.checked })}
                    className="w-3.5 h-3.5 accent-amber-600 rounded"
                  />
                  <span>Resaltar como nota especial / urgente</span>
                </label>
              </div>
            </div>
            <div className="px-5 py-3.5 bg-neutral-50 border-t border-neutral-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-neutral-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#282829] text-white text-sm font-medium hover:bg-black cursor-pointer"
              >
                Crear pedido
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmDeleteOrder)}
        title="Eliminar pedido"
        description={`¿Seguro que deseas eliminar ${confirmDeleteOrder?.folio} (${confirmDeleteOrder?.tituloTrabajo})? También se eliminarán sus pagos asociados para mantener el corte cuadrado.`}
        onConfirm={() => {
          if (confirmDeleteOrder) {
            deletePedido(confirmDeleteOrder.id);
            setSelectedOrderId(null);
          }
        }}
        onClose={() => setConfirmDeleteOrder(null)}
      />
    </div>
  );
};
