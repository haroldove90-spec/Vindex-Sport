import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Calendar,
  CheckCircle2,
  Eye,
  FileDown,
  FileText,
  Hourglass,
  Pencil,
  Plus,
  Search,
  Share2,
  Trash2,
  User,
} from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';
import { ConvertirCotizacionModal } from './ConvertirCotizacionModal';
import { useVindexStore } from '../context/VindexStoreContext';
import type { Pedido } from '../types/vindex';
import {
  formatCurrency,
  formatShortDate,
  getInitials,
  getLocalTodayIso,
} from '../utils/formatters';
import { exportOrderPDF } from '../utils/pdfGenerator';
import { shareOrderViaWhatsApp } from '../utils/whatsapp';

interface CotizacionesViewProps {
  onBackToPedidos: () => void;
  onOpenNuevoPedido: (asCotizacion?: boolean, quoteToEdit?: Pedido) => void;
  onSelectPedido?: (pedidoId: string) => void;
  onConvertedToPedido?: (newPedido: Pedido) => void;
}

export const CotizacionesView: React.FC<CotizacionesViewProps> = ({
  onBackToPedidos,
  onOpenNuevoPedido,
  onSelectPedido,
  onConvertedToPedido,
}) => {
  const { data, updatePedido, deletePedido } = useVindexStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Pendiente' | 'Convertida'>('ALL');
  const [convertingQuote, setConvertingQuote] = useState<Pedido | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Pedido | null>(null);

  const today = getLocalTodayIso();

  // All quotes in the system
  const allCotizaciones = useMemo(
    () => data.pedidos.filter((p) => p.isCotizacion || p.folio.startsWith('C')),
    [data.pedidos]
  );

  // Filtered quotes
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allCotizaciones.filter((c) => {
      const estado = c.cotizacionEstado || 'Pendiente';
      if (statusFilter !== 'ALL' && estado !== statusFilter) return false;
      if (!q) return true;
      return (
        c.folio.toLowerCase().includes(q) ||
        c.clienteNombre.toLowerCase().includes(q) ||
        c.tituloTrabajo.toLowerCase().includes(q) ||
        (c.pedidoFolioConvertido && c.pedidoFolioConvertido.toLowerCase().includes(q))
      );
    });
  }, [allCotizaciones, search, statusFilter]);

  // KPIs
  const pendientes = allCotizaciones.filter((c) => (c.cotizacionEstado || 'Pendiente') === 'Pendiente');
  const convertidas = allCotizaciones.filter((c) => c.cotizacionEstado === 'Convertida');

  const totalPendienteMonto = pendientes.reduce((acc, c) => acc + (c.total || 0), 0);
  const totalCotizadoMonto = allCotizaciones.reduce((acc, c) => acc + (c.total || 0), 0);

  const conversionPercentage =
    allCotizaciones.length > 0
      ? Math.round((convertidas.length / allCotizaciones.length) * 100)
      : 0;

  // Relative days calculation helper
  const getRelativeDaysText = (dateIso: string) => {
    if (!dateIso) return '';
    const target = new Date(dateIso);
    const now = new Date(today);
    const diffDays = Math.round((now.getTime() - target.getTime()) / 86400000);
    if (diffDays === 0) return 'Hoy';
    if (diffDays === 1) return 'Ayer';
    if (diffDays > 1) return `Hace ${diffDays} días`;
    if (diffDays === -1) return 'Mañana';
    return `En ${Math.abs(diffDays)} días`;
  };

  const getDeliveryStatus = (dateIso: string, isConverted: boolean) => {
    if (!dateIso) return null;
    const target = new Date(dateIso);
    const now = new Date(today);
    const diffDays = Math.round((now.getTime() - target.getTime()) / 86400000);

    if (diffDays > 0 && !isConverted) {
      return { text: `Venció hace ${diffDays} días`, isAlert: true };
    }
    return { text: getRelativeDaysText(dateIso), isAlert: false };
  };

  const toggleFactura = (c: Pedido) => {
    updatePedido(c.id, { requiereFactura: !c.requiereFactura });
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-400">
            <button
              type="button"
              onClick={onBackToPedidos}
              className="hover:text-rose-600 transition-colors cursor-pointer flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Pedidos</span>
            </button>
            <span>&gt;</span>
            <span className="text-neutral-700">Cotizaciones</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 shadow-2xs">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl font-black text-[#282829] tracking-tight">
                  Cotizaciones
                </h1>
                <span className="w-6 h-6 rounded-full bg-rose-100 text-rose-700 text-xs font-bold flex items-center justify-center tabular-nums">
                  {allCotizaciones.length}
                </span>
              </div>
              <p className="text-xs text-neutral-500">
                Presupuestos que todavía no son pedidos. Conviértelos cuando el cliente confirme.
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={onBackToPedidos}
            className="px-4 py-2.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-bold text-[#282829] flex items-center gap-2 shadow-2xs cursor-pointer transition-colors"
          >
            <Calendar className="w-4 h-4 text-neutral-500" />
            <span>Ver pedidos</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenNuevoPedido(true)}
            className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-2 shadow-xs cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva cotización</span>
          </button>
        </div>
      </div>

      {/* 3 Metric Cards matching screenshot */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Pendientes */}
        <div className="bg-white border border-neutral-200 rounded-2xl p-5 flex items-center gap-4 shadow-2xs">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Hourglass className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-semibold text-neutral-500">Pendientes</div>
            <div className="font-display text-2xl font-black text-[#282829] font-mono-num">
              {formatCurrency(totalPendienteMonto)}
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">
              {pendientes.length} {pendientes.length === 1 ? 'cotización espera respuesta' : 'cotizaciones esperan respuesta'}
            </div>
          </div>
        </div>

        {/* Card 2: Convertidas en pedido */}
        <div className="bg-white border border-neutral-200 rounded-2xl p-5 flex items-center gap-4 shadow-2xs">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <div className="text-xs font-semibold text-neutral-500">Convertidas en pedido</div>
            <div className="font-display text-2xl font-black text-[#282829] tabular-nums">
              {convertidas.length} de {allCotizaciones.length}
            </div>
            {/* Progress bar */}
            <div className="w-full bg-neutral-100 rounded-full h-1.5 mt-2 overflow-hidden">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all duration-300"
                style={{ width: `${conversionPercentage}%` }}
              />
            </div>
          </div>
        </div>

        {/* Card 3: Total cotizado */}
        <div className="bg-white border border-neutral-200 rounded-2xl p-5 flex items-center gap-4 shadow-2xs">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-semibold text-neutral-500">Total cotizado</div>
            <div className="font-display text-2xl font-black text-[#282829] font-mono-num">
              {formatCurrency(totalCotizadoMonto)}
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">Todas las cotizaciones</div>
          </div>
        </div>
      </div>

      {/* Filter and Tab Section */}
      <div className="bg-white border border-neutral-200 rounded-3xl shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-neutral-100">
          {/* Search bar */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por folio, cliente o trabajo..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-neutral-200 text-xs focus:outline-none focus:border-[#282829] bg-[#F8F9FA]/60"
            />
          </div>

          {/* Filter Tabs */}
          <div className="inline-flex items-center p-1 bg-[#F6F7F9] rounded-2xl self-start">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                statusFilter === 'ALL'
                  ? 'bg-white text-[#282829] shadow-xs'
                  : 'text-neutral-500 hover:text-[#282829]'
              }`}
            >
              Todas <span className="tabular-nums font-mono-num text-[11px] ml-1">{allCotizaciones.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('Pendiente')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                statusFilter === 'Pendiente'
                  ? 'bg-white text-amber-800 shadow-xs'
                  : 'text-neutral-500 hover:text-[#282829]'
              }`}
            >
              <Hourglass className="w-3 h-3 text-amber-600" />
              <span>Pendientes</span>
              <span className="tabular-nums font-mono-num text-[11px] ml-0.5">{pendientes.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('Convertida')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                statusFilter === 'Convertida'
                  ? 'bg-white text-emerald-800 shadow-xs'
                  : 'text-neutral-500 hover:text-[#282829]'
              }`}
            >
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              <span>Convertidas</span>
              <span className="tabular-nums font-mono-num text-[11px] ml-0.5">{convertidas.length}</span>
            </button>
          </div>
        </div>

        {/* Table matching screenshots */}
        {filtered.length === 0 ? (
          <div className="py-16 text-center">
            <FileText className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
            <p className="text-sm font-bold text-[#282829]">No se encontraron cotizaciones</p>
            <p className="text-xs text-neutral-500 mt-1">
              Crea un presupuesto para tus clientes o cambia los filtros de búsqueda.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-100 text-[11px] font-bold text-neutral-400 uppercase tracking-wider bg-[#FAFAFA]/70">
                  <th className="py-3 px-4">FOLIO</th>
                  <th className="py-3 px-4">CLIENTE / TRABAJO</th>
                  <th className="py-3 px-4">FECHA</th>
                  <th className="py-3 px-4">ENTREGA</th>
                  <th className="py-3 px-4 text-right">TOTAL</th>
                  <th className="py-3 px-4 text-center">FACTURA</th>
                  <th className="py-3 px-4 text-center">ESTADO</th>
                  <th className="py-3 px-4 text-right">ACCIONES</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-xs">
                {filtered.map((c) => {
                  const isConverted = c.cotizacionEstado === 'Convertida';
                  const delivery = getDeliveryStatus(c.fechaEntrega, isConverted);
                  const initials = getInitials(c.clienteNombre || 'Cliente');

                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-neutral-50/70 transition-colors group"
                    >
                      {/* Folio */}
                      <td className="py-4 px-4 font-bold align-middle">
                        <div className="flex flex-col">
                          <span className="text-rose-600 font-black text-sm tracking-tight">
                            {c.folio}
                          </span>
                          {isConverted && c.pedidoFolioConvertido && (
                            <button
                              type="button"
                              onClick={() => {
                                if (c.pedidoIdConvertido && onSelectPedido) {
                                  onSelectPedido(c.pedidoIdConvertido);
                                }
                              }}
                              className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <span>→ {c.pedidoFolioConvertido}</span>
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Cliente / Trabajo */}
                      <td className="py-4 px-4 align-middle">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-2xl flex items-center justify-center font-bold text-xs shrink-0 ${
                              isConverted
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-[#282829] uppercase truncate">
                              {c.clienteNombre}
                            </div>
                            <div className="text-[11px] text-neutral-400 font-semibold uppercase truncate">
                              {c.tituloTrabajo || c.productoNombre}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Fecha de Registro */}
                      <td className="py-4 px-4 align-middle">
                        <div className="font-bold text-[#282829]">
                          {formatShortDate(c.fechaInicio)}
                        </div>
                        <div className="text-[11px] text-neutral-400">
                          {getRelativeDaysText(c.fechaInicio)}
                        </div>
                        <div className="text-[10px] text-neutral-400 flex items-center gap-1 mt-0.5">
                          <User className="w-2.5 h-2.5" />
                          <span>admin</span>
                        </div>
                      </td>

                      {/* Fecha de Entrega */}
                      <td className="py-4 px-4 align-middle">
                        <div className="font-bold text-[#282829]">
                          {formatShortDate(c.fechaEntrega)}
                        </div>
                        {delivery && (
                          <div
                            className={`text-[11px] font-semibold ${
                              delivery.isAlert ? 'text-rose-600 font-bold' : 'text-neutral-400'
                            }`}
                          >
                            {delivery.text}
                          </div>
                        )}
                      </td>

                      {/* Total */}
                      <td className="py-4 px-4 text-right align-middle">
                        <div className="font-mono-num font-extrabold text-sm text-[#282829]">
                          {formatCurrency(c.total)}
                        </div>
                      </td>

                      {/* Toggle Factura */}
                      <td className="py-4 px-4 text-center align-middle">
                        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={Boolean(c.requiereFactura)}
                            onChange={() => toggleFactura(c)}
                            className="sr-only peer"
                          />
                          <div className="w-9 h-5 bg-neutral-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-rose-600 relative"></div>
                          <span className="text-[11px] font-semibold text-neutral-500 w-4 text-left">
                            {c.requiereFactura ? 'Sí' : 'No'}
                          </span>
                        </label>
                      </td>

                      {/* Estado Badge */}
                      <td className="py-4 px-4 text-center align-middle">
                        {isConverted ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Convertida</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-bold">
                            <Hourglass className="w-3.5 h-3.5 text-amber-600" />
                            <span>Pendiente</span>
                          </span>
                        )}
                      </td>

                      {/* Acciones */}
                      <td className="py-4 px-4 text-right align-middle">
                        {isConverted ? (
                          <div className="inline-flex items-center gap-2">
                            <span className="text-[11px] font-bold text-neutral-400 mr-1">
                              En Pedidos
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const cli = data.clientes.find(
                                  (cliItem) =>
                                    cliItem.id === c.clienteId ||
                                    cliItem.nombre.toLowerCase() === c.clienteNombre.toLowerCase()
                                );
                                shareOrderViaWhatsApp({ order: c, cliente: cli, config: data.config });
                              }}
                              className="p-1.5 rounded-lg text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                              title="Compartir cotización por WhatsApp al cliente"
                            >
                              <Share2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => exportOrderPDF(c, { config: data.config })}
                              className="p-1.5 rounded-lg text-rose-600 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                              title="Descargar cotización en PDF"
                            >
                              <FileDown className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (c.pedidoIdConvertido && onSelectPedido) {
                                  onSelectPedido(c.pedidoIdConvertido);
                                }
                              }}
                              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                              title="Ver pedido"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(c)}
                              className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Eliminar registro"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const cli = data.clientes.find(
                                  (cliItem) =>
                                    cliItem.id === c.clienteId ||
                                    cliItem.nombre.toLowerCase() === c.clienteNombre.toLowerCase()
                                );
                                shareOrderViaWhatsApp({ order: c, cliente: cli, config: data.config });
                              }}
                              className="p-1.5 rounded-lg text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                              title="Compartir cotización por WhatsApp al cliente"
                            >
                              <Share2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => exportOrderPDF(c, { config: data.config })}
                              className="p-1.5 rounded-lg text-rose-600 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                              title="Descargar cotización en PDF"
                            >
                              <FileDown className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConvertingQuote(c)}
                              className="px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                              title="Convertir a pedido de producción"
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5 text-emerald-700" />
                              <span>Convertir</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectPedido?.(c.id)}
                              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                              title="Ver detalle"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenNuevoPedido(true, c)}
                              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                              title="Editar cotización"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(c)}
                              className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Eliminar cotización"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination bar matching screenshot */}
        <div className="p-4 sm:p-5 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-500">
          <div>
            Mostrando <strong>1–{filtered.length}</strong> de <strong>{allCotizaciones.length}</strong> cotizaciones
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled
              className="w-7 h-7 rounded-lg border border-neutral-200 flex items-center justify-center text-neutral-300 cursor-not-allowed"
            >
              &lt;
            </button>
            <span className="w-7 h-7 rounded-lg bg-rose-600 text-white font-bold text-xs flex items-center justify-center shadow-xs">
              1
            </span>
            <button
              type="button"
              disabled
              className="w-7 h-7 rounded-lg border border-neutral-200 flex items-center justify-center text-neutral-300 cursor-not-allowed"
            >
              &gt;
            </button>
          </div>
        </div>
      </div>

      {/* Modal Convertir Cotización */}
      <ConvertirCotizacionModal
        quote={convertingQuote}
        open={Boolean(convertingQuote)}
        onClose={() => setConvertingQuote(null)}
        onConverted={(newPedido) => {
          setConvertingQuote(null);
          if (onConvertedToPedido) {
            onConvertedToPedido(newPedido);
          } else if (onSelectPedido) {
            onSelectPedido(newPedido.id);
          }
        }}
      />

      {/* Modal Confirmar Eliminación */}
      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Eliminar cotización"
        description={`¿Seguro que deseas eliminar la cotización ${confirmDelete?.folio} de ${confirmDelete?.clienteNombre}?`}
        onConfirm={() => {
          if (confirmDelete) deletePedido(confirmDelete.id);
          setConfirmDelete(null);
        }}
        onClose={() => setConfirmDelete(null)}
      />
    </div>
  );
};
