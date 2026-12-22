import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  History,
  Minus,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { BulkActionBar } from '../components/BulkActionBar';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { NuevoPedidoModal } from '../components/NuevoPedidoModal';
import { OrderDetailModal } from '../components/OrderDetailModal';
import { PedidosRelacionList } from '../components/PedidosRelacionList';
import { TicketModal } from '../components/TicketModal';
import { useVindexStore } from '../context/VindexStoreContext';
import { useMultiSelect } from '../hooks/useMultiSelect';
import type { Pedido, VentaItem, VentaPos } from '../types/vindex';
import {
  formatCurrency,
  formatDayAndDate,
  formatShortDate,
  getLocalTodayIso,
} from '../utils/formatters';

interface PosTab {
  id: string;
  label: string;
  clienteNombre: string;
  requiereFactura: boolean;
  items: VentaItem[];
}

export const VentasPosView: React.FC = () => {
  const { data, addVenta, deleteVenta, deleteVentas, setActiveModule, effectiveRoleModules } =
    useVindexStore();
  const [tabs, setTabs] = useState<PosTab[]>([
    {
      id: 'tab-1',
      label: 'Venta 1',
      clienteNombre: 'Público en general',
      requiereFactura: false,
      items: [],
    },
  ]);
  const [activeTabId, setActiveTabId] = useState('tab-1');
  const [search, setSearch] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [metodoPago, setMetodoPago] = useState<VentaPos['metodoPago']>('Efectivo');
  const [ticketVenta, setTicketVenta] = useState<VentaPos | null>(null);
  const [confirmCancelVenta, setConfirmCancelVenta] = useState<VentaPos | null>(null);
  const [bulkCancelOpen, setBulkCancelOpen] = useState(false);
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [lastCreatedOrder, setLastCreatedOrder] = useState<Pedido | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const ventaIds = useMemo(() => data.ventas.map((v) => v.id), [data.ventas]);
  const ventaSelection = useMultiSelect(ventaIds);

  const selectedOrder = useMemo(
    () => (selectedOrderId ? data.pedidos.find((p) => p.id === selectedOrderId) || null : null),
    [selectedOrderId, data.pedidos]
  );
  const canOpenPedidosModule = effectiveRoleModules.includes('pedidos');

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'F9' && activeTab.items.length > 0) {
        e.preventDefault();
        setCheckoutOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab.items.length]);

  const matchingProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.productos.filter((p) => {
      if (p.estado !== 'Disponible') return false;
      if (!q) return p.tipo === 'Venta rápida';
      return (
        p.nombre.toLowerCase().includes(q) ||
        p.tecnica.toLowerCase().includes(q) ||
        (p.categoria && p.categoria.toLowerCase().includes(q))
      );
    });
  }, [data.productos, search]);

  const updateActiveTab = (updater: (tab: PosTab) => PosTab) => {
    setTabs((prev) => prev.map((t) => (t.id === activeTab.id ? updater(t) : t)));
  };

  const addProductToCart = (prodId: string, nombre: string, precio: number) => {
    updateActiveTab((tab) => {
      const existing = tab.items.find((i) => i.productoId === prodId);
      if (existing) {
        return {
          ...tab,
          items: tab.items.map((i) =>
            i.productoId === prodId ? { ...i, cantidad: i.cantidad + 1 } : i
          ),
        };
      }
      return {
        ...tab,
        items: [...tab.items, { productoId: prodId, nombre, precio, cantidad: 1 }],
      };
    });
  };

  const changeQty = (prodId: string, delta: number) => {
    updateActiveTab((tab) => ({
      ...tab,
      items: tab.items
        .map((i) => (i.productoId === prodId ? { ...i, cantidad: i.cantidad + delta } : i))
        .filter((i) => i.cantidad > 0),
    }));
  };

  const subtotal = activeTab.items.reduce((s, i) => s + i.precio * i.cantidad, 0);
  const iva = activeTab.requiereFactura ? subtotal * (data.config.ivaPorcentaje / 100) : 0;
  const total = subtotal + iva;

  const handleCheckout = () => {
    if (activeTab.items.length === 0) return;
    const created = addVenta({
      fecha: getLocalTodayIso(),
      clienteNombre: activeTab.clienteNombre,
      items: activeTab.items,
      requiereFactura: activeTab.requiereFactura,
      subtotal,
      iva,
      total,
      metodoPago,
    });
    updateActiveTab((tab) => ({ ...tab, items: [], requiereFactura: false }));
    setCheckoutOpen(false);
    setTicketVenta(created);
  };

  const addNewTab = () => {
    const n = tabs.length + 1;
    const id = `tab-${Date.now()}`;
    setTabs((prev) => [
      ...prev,
      {
        id,
        label: `Venta ${n}`,
        clienteNombre: 'Público en general',
        requiereFactura: false,
        items: [],
      },
    ]);
    setActiveTabId(id);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#282829] tracking-tight">Ventas</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Cobra en mostrador los productos de venta rápida y accesorios.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-[#282829] hover:bg-neutral-50 flex items-center gap-2 cursor-pointer"
          >
            <History className="w-4 h-4" />
            <span>Historial ({data.ventas.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setNewOrderOpen(true)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#282829] text-white text-sm font-medium hover:bg-black flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo pedido</span>
          </button>
        </div>
      </div>

      {lastCreatedOrder && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-emerald-950">
                Remisión <span className="font-mono-num">{lastCreatedOrder.folio}</span> registrada en el calendario y en la relación de pedidos
              </div>
              <div className="text-xs text-emerald-800 mt-0.5">
                {lastCreatedOrder.clienteNombre} · {lastCreatedOrder.tituloTrabajo} · Entrega{' '}
                {formatDayAndDate(lastCreatedOrder.fechaEntrega)}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedOrderId(lastCreatedOrder.id)}
              className="px-3 py-1.5 rounded-xl bg-white border border-emerald-200 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 cursor-pointer"
            >
              Ver remisión
            </button>
            {canOpenPedidosModule && (
              <button
                type="button"
                onClick={() => setActiveModule('pedidos')}
                className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 flex items-center gap-1.5 cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Calendario</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setLastCreatedOrder(null)}
              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 cursor-pointer"
              aria-label="Cerrar aviso"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* POS Ticket Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTabId(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              tab.id === activeTab.id
                ? 'bg-[#282829] text-white'
                : 'bg-white border border-neutral-200 text-neutral-600 hover:text-[#282829]'
            }`}
          >
            {tab.label} {tab.items.length > 0 ? `(${tab.items.length})` : ''}
          </button>
        ))}
        <button
          type="button"
          onClick={addNewTab}
          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl bg-white border border-neutral-200 text-[#282829] hover:bg-neutral-50 cursor-pointer"
          title="Nueva venta simultánea"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Main POS Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Product Picker + Cart */}
        <div className="lg:col-span-8 bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              ref={searchRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar producto por nombre... (F2)"
              className="w-full min-h-[44px] pl-10 pr-14 py-2.5 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#282829]"
            />
            <span className="hidden sm:inline-block absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-mono-num text-neutral-400 border border-neutral-200 px-1.5 py-0.5 rounded">
              F2
            </span>
          </div>

          {/* Quick-add Product Grid */}
          {matchingProducts.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {matchingProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addProductToCart(p.id, p.nombre, p.precio)}
                  className="p-3 rounded-xl border border-neutral-200 hover:border-[#282829] bg-[#F6F7F9]/60 hover:bg-white text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#282829] truncate">{p.nombre}</div>
                    <div className="text-[11px] text-neutral-500 truncate">
                      {p.categoria ? `${p.categoria} · ` : ''}{p.tecnica} · {p.tipo}
                    </div>
                  </div>
                  <div className="font-mono-num text-sm font-bold text-[#282829] shrink-0">
                    {formatCurrency(p.precio)}
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Active Cart */}
          <div className="border-t border-neutral-100 pt-4">
            {activeTab.items.length === 0 ? (
              <div className="py-10 text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#F6F7F9] text-[#282829] flex items-center justify-center mx-auto mb-3">
                  <ShoppingCart className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-[#282829]">
                  {activeTab.label} está vacía
                </p>
                <p className="text-xs text-neutral-500 mt-1">
                  Selecciona o busca un producto para agregarlo al carrito.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-neutral-100">
                {activeTab.items.map((item) => (
                  <div key={item.productoId} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-[#282829] truncate">
                        {item.nombre}
                      </div>
                      <div className="text-xs text-neutral-500 font-mono-num">
                        {formatCurrency(item.precio)} c/u
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => changeQty(item.productoId, -1)}
                        className="w-8 h-8 rounded-lg border border-neutral-200 flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-7 text-center font-mono-num text-sm font-bold">
                        {item.cantidad}
                      </span>
                      <button
                        type="button"
                        onClick={() => changeQty(item.productoId, 1)}
                        className="w-8 h-8 rounded-lg border border-neutral-200 flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <div className="w-24 text-right font-mono-num text-sm font-bold text-[#282829]">
                        {formatCurrency(item.precio * item.cantidad)}
                      </div>
                      <button
                        type="button"
                        onClick={() => changeQty(item.productoId, -item.cantidad)}
                        className="p-1.5 text-neutral-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Resumen */}
        <div className="lg:col-span-4 bg-white border border-neutral-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#282829] flex items-center gap-2">
              <ShoppingBag className="w-4 h-4" />
              <span>Resumen</span>
            </h2>
            <span className="text-xs text-neutral-500">{activeTab.label}</span>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-neutral-400 uppercase mb-1.5">
              Cliente
            </label>
            <select
              value={activeTab.clienteNombre}
              onChange={(e) =>
                updateActiveTab((tab) => ({ ...tab, clienteNombre: e.target.value }))
              }
              className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-sm"
            >
              <option value="Público en general">Público en general (opcional)</option>
              {data.clientes.map((c) => (
                <option key={c.id} value={c.nombre}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center justify-between p-3 rounded-xl bg-[#F6F7F9] cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-[#282829]">¿Requiere factura?</div>
              <div className="text-xs text-neutral-500">
                Se suma el {data.config.ivaPorcentaje}% de IVA
              </div>
            </div>
            <input
              type="checkbox"
              checked={activeTab.requiereFactura}
              onChange={(e) =>
                updateActiveTab((tab) => ({ ...tab, requiereFactura: e.target.checked }))
              }
              className="w-5 h-5 accent-[#282829]"
            />
          </label>

          <div className="space-y-2 pt-2 border-t border-neutral-100 text-sm">
            <div className="flex justify-between text-neutral-600">
              <span>Subtotal</span>
              <span className="font-mono-num">{formatCurrency(subtotal)}</span>
            </div>
            {activeTab.requiereFactura && (
              <div className="flex justify-between text-neutral-600">
                <span>IVA ({data.config.ivaPorcentaje}%)</span>
                <span className="font-mono-num">{formatCurrency(iva)}</span>
              </div>
            )}
            <div className="flex justify-between items-baseline pt-2">
              <span className="text-xs font-bold uppercase text-neutral-500">Total</span>
              <span className="font-display text-2xl font-bold text-[#282829] font-mono-num">
                {formatCurrency(total)}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={activeTab.items.length === 0}
            onClick={() => setCheckoutOpen(true)}
            className="w-full min-h-[46px] rounded-xl bg-[#282829] text-white text-sm font-semibold hover:bg-black disabled:bg-neutral-200 disabled:text-neutral-400 transition-colors cursor-pointer"
          >
            Cobrar (F9)
          </button>
        </div>
      </div>

      {/* Checkout Modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
              <h3 className="font-display text-base font-bold text-[#282829]">Confirmar cobro</h3>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="text-center py-3 bg-[#F6F7F9] rounded-xl">
                <div className="text-xs text-neutral-500">Total a cobrar</div>
                <div className="font-display text-3xl font-bold text-[#282829] font-mono-num mt-1">
                  {formatCurrency(total)}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-2">
                  Método de pago
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Efectivo', 'Transferencia', 'Tarjeta'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMetodoPago(m)}
                      className={`py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                        metodoPago === m
                          ? 'bg-[#282829] text-white border-[#282829]'
                          : 'bg-white text-neutral-700 border-neutral-200'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="px-5 py-3.5 bg-neutral-50 border-t border-neutral-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="px-4 py-2 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-neutral-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleCheckout}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer"
              >
                Finalizar venta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sales History Modal */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
              <h3 className="font-display text-base font-bold text-[#282829]">
                Historial de ventas en mostrador
              </h3>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 max-h-[65vh] overflow-y-auto space-y-3">
              {data.ventas.length === 0 ? (
                <p className="text-sm text-neutral-500 text-center py-8">
                  Aún no hay ventas de mostrador registradas.
                </p>
              ) : (
                <>
                  <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={ventaSelection.allSelected(ventaIds)}
                        onChange={() => ventaSelection.toggleAll(ventaIds)}
                        className="w-4 h-4 accent-[#282829] rounded cursor-pointer"
                      />
                      <span>Seleccionar todas ({data.ventas.length})</span>
                    </label>
                  </div>

                  <BulkActionBar
                    selectedCount={ventaSelection.selectedCount}
                    visibleCount={ventaIds.length}
                    allVisibleSelected={ventaSelection.allSelected(ventaIds)}
                    onSelectAllVisible={() => ventaSelection.toggleAll(ventaIds)}
                    onClear={ventaSelection.clear}
                    onDelete={() => setBulkCancelOpen(true)}
                    entityLabel="ventas"
                  />

                  <div className="divide-y divide-neutral-100">
                    {data.ventas.map((v) => {
                      const checked = ventaSelection.isSelected(v.id);
                      return (
                        <div
                          key={v.id}
                          className={`py-3 px-2 rounded-lg flex items-center justify-between gap-3 text-sm transition-colors ${
                            checked ? 'bg-neutral-100/80' : ''
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => ventaSelection.toggle(v.id)}
                              aria-label={`Seleccionar venta ${v.folio}`}
                              className="w-4 h-4 accent-[#282829] rounded cursor-pointer shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-[#282829] truncate">
                                <span className="font-mono-num">{v.folio}</span> · {v.clienteNombre}
                              </div>
                              <div className="text-xs text-neutral-500">
                                {formatShortDate(v.fecha)} · {v.metodoPago} · {v.items.length}{' '}
                                artículos
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <div className="font-mono-num font-bold text-emerald-700 mr-1">
                              {formatCurrency(v.total)}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setHistoryOpen(false);
                                setTicketVenta(v);
                              }}
                              className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-[#282829] cursor-pointer"
                              title="Ver / Imprimir ticket"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelVenta(v)}
                              className="p-2 rounded-lg text-neutral-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                              title="Cancelar venta"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Relación de pedidos sincronizada con el calendario */}
      <PedidosRelacionList
        pedidos={data.pedidos}
        title="Relación de pedidos"
        subtitle="Todos los pedidos registrados organizados por día, fecha y número de remisión."
        onSelectOrder={(ord) => setSelectedOrderId(ord.id)}
        onOpenCalendar={canOpenPedidosModule ? () => setActiveModule('pedidos') : undefined}
      />

      <NuevoPedidoModal
        open={newOrderOpen}
        onClose={() => setNewOrderOpen(false)}
        sourceModule="ventas"
        defaultClienteId={
          activeTab.clienteNombre !== 'Público en general'
            ? data.clientes.find((c) => c.nombre === activeTab.clienteNombre)?.id
            : undefined
        }
        onCreated={(created) => {
          setLastCreatedOrder(created);
        }}
      />

      <OrderDetailModal order={selectedOrder} onClose={() => setSelectedOrderId(null)} />

      <TicketModal
        venta={ticketVenta}
        config={data.config}
        onClose={() => setTicketVenta(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmCancelVenta)}
        title="Cancelar venta"
        description={`¿Seguro que deseas cancelar la venta ${confirmCancelVenta?.folio} por ${formatCurrency(confirmCancelVenta?.total || 0)}? También se eliminará el cobro registrado en Pagos y Dashboard.`}
        confirmLabel="Cancelar venta"
        onConfirm={() => {
          if (confirmCancelVenta) deleteVenta(confirmCancelVenta.id);
        }}
        onClose={() => setConfirmCancelVenta(null)}
      />

      <ConfirmDialog
        open={bulkCancelOpen}
        title={`Eliminar ${ventaSelection.selectedCount} ${
          ventaSelection.selectedCount === 1 ? 'venta' : 'ventas'
        }`}
        description={`Se eliminarán permanentemente ${ventaSelection.selectedCount} ${
          ventaSelection.selectedCount === 1 ? 'venta seleccionada' : 'ventas seleccionadas'
        } junto con sus cobros vinculados en Pagos y Dashboard.`}
        confirmLabel={`Eliminar (${ventaSelection.selectedCount})`}
        onConfirm={() => {
          deleteVentas(ventaSelection.selectedIds);
          ventaSelection.clear();
        }}
        onClose={() => setBulkCancelOpen(false)}
      />
    </div>
  );
};
