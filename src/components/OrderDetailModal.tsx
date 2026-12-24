import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Banknote,
  BarChart3,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileDown,
  Image as ImageIcon,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Printer,
  Share2,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { AnotacionesCard } from './AnotacionesCard';
import { ConfirmDialog } from './ConfirmDialog';
import { ImageViewerModal } from './ImageViewerModal';
import { MetricasTallasModal } from './MetricasTallasModal';
import { RemisionTicketModal } from './RemisionTicketModal';
import { useVindexStore } from '../context/VindexStoreContext';
import type { EtapaPedido, Pago, Pedido } from '../types/vindex';
import {
  formatCurrency,
  formatDateTime,
  formatDayAndDate,
  formatShortDate,
  getLocalTodayIso,
} from '../utils/formatters';
import { exportOrderPDF } from '../utils/pdfGenerator';
import { shareOrderViaWhatsApp } from '../utils/whatsapp';
import { compressImageFile } from '../utils/imageCompressor';

const STAGES: EtapaPedido[] = [
  'Diseño',
  'Por imprimir',
  'Sublimación y corte',
  'Producción general',
  'Costura y empaque',
  'Terminado',
  'Entregado',
];

interface OrderDetailModalProps {
  order: Pedido | null;
  onClose: () => void;
  onEditOrder?: (order: Pedido) => void;
}

export const OrderDetailModal: React.FC<OrderDetailModalProps> = ({ order: initialOrder, onClose, onEditOrder }) => {
  const {
    data,
    activeRole,
    activeAuthorName,
    cambiarEtapaPedido,
    deletePedido,
    liquidarYEntregarPedido,
    updatePedido,
    addPago,
    deletePago,
  } = useVindexStore();

  const order = useMemo(
    () => (initialOrder?.id ? data.pedidos.find((p) => p.id === initialOrder.id) || initialOrder : initialOrder),
    [data.pedidos, initialOrder]
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [remisionOpen, setRemisionOpen] = useState(false);
  const [showCobroForm, setShowCobroForm] = useState(false);
  const [cobroMonto, setCobroMonto] = useState<number | ''>(0);
  const [cobroMetodo, setCobroMetodo] = useState<Pago['metodo']>('Efectivo');
  const [cobroTipo, setCobroTipo] = useState<Pago['tipo']>('Abono');
  const [cobroFecha, setCobroFecha] = useState<string>(getLocalTodayIso());
  const [cobroEntregar, setCobroEntregar] = useState<boolean>(false);
  const [paymentFeedback, setPaymentFeedback] = useState<string | null>(null);
  const [pagoToDelete, setPagoToDelete] = useState<Pago | null>(null);
  const [showMetricas, setShowMetricas] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isEditingSpecs, setIsEditingSpecs] = useState(false);
  const [specsInput, setSpecsInput] = useState('');
  const [isEditingMetrics, setIsEditingMetrics] = useState(false);
  const [editCantidad, setEditCantidad] = useState<number | ''>('');
  const [editTotal, setEditTotal] = useState<number | ''>('');
  const [editTallas, setEditTallas] = useState('');
  const [orderUploadProgress, setOrderUploadProgress] = useState<{
    name: string;
    size: string;
    progress: number;
    status: 'uploading' | 'completed';
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (order) {
      setSpecsInput(order.especificaciones || '');
      setIsEditingSpecs(false);
      setEditCantidad(order.cantidad || '');
      setEditTotal(order.total || '');
      setEditTallas(order.tallasResumen || '');
      setIsEditingMetrics(false);
    }
  }, [order?.id, order?.especificaciones, order?.cantidad, order?.total, order?.tallasResumen]);

  const handleSaveSpecs = () => {
    if (!order) return;
    updatePedido(order.id, { especificaciones: specsInput.trim() });
    setIsEditingSpecs(false);
  };

  const handleAttachImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!order || !e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    const sizeFormatted =
      file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;

    setOrderUploadProgress({
      name: file.name,
      size: sizeFormatted,
      progress: 20,
      status: 'uploading',
    });

    const progressTimer = setInterval(() => {
      setOrderUploadProgress((prev) => {
        if (!prev || prev.status !== 'uploading') return prev;
        const next = Math.min(92, prev.progress + 15);
        return { ...prev, progress: next };
      });
    }, 85);

    try {
      const dataUrl = await compressImageFile(file);
      clearInterval(progressTimer);
      const current = order.disenoArchivos || [];
      const nextFiles = [...current, dataUrl];

      setOrderUploadProgress({
        name: file.name,
        size: sizeFormatted,
        progress: 100,
        status: 'completed',
      });

      updatePedido(order.id, {
        disenoArchivos: nextFiles,
        disenosSubidos: nextFiles.length,
      });

      setTimeout(() => {
        setOrderUploadProgress(null);
      }, 2500);
    } catch {
      clearInterval(progressTimer);
      setOrderUploadProgress(null);
    }
    e.target.value = '';
  };

  const orderId = order?.id;
  const orderPagos = useMemo(
    () =>
      orderId
        ? data.pagos
            .filter(
              (p) =>
                p.pedidoId === orderId ||
                (p.folio && order.folio && p.folio === order.folio && p.clienteNombre === order.clienteNombre)
            )
            .sort((a, b) => a.fecha.localeCompare(b.fecha))
        : [],
    [data.pagos, orderId, order?.folio, order?.clienteNombre]
  );

  const totalPagado = useMemo(() => {
    if (orderPagos.length > 0) {
      return orderPagos.reduce((sum, p) => sum + (Number(p.monto) || 0), 0);
    }
    return Number(order?.pagado || 0);
  }, [orderPagos, order?.pagado]);

  if (!order) return null;

  const isClient = activeRole === 'cliente';
  const canViewPrices = activeRole === 'admin' || activeRole === 'ventas';
  const canEditStage = !isClient;
  const saldo = Math.max(0, Number(order.total || 0) - totalPagado);

  const handleOpenCobro = (montoInicial: number, tipo: Pago['tipo'] = 'Abono') => {
    setCobroMonto(montoInicial);
    setCobroMetodo('Efectivo');
    setCobroTipo(tipo);
    setCobroFecha(getLocalTodayIso());
    setCobroEntregar(false);
    setPaymentFeedback(null);
    setShowCobroForm(true);
  };

  const handleConfirmCobro = (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    const parsedMonto = Number(cobroMonto) || 0;
    if (parsedMonto <= 0 && !cobroEntregar) return;

    if (cobroEntregar && parsedMonto >= saldo) {
      liquidarYEntregarPedido(order.id, parsedMonto, cobroMetodo, true);
    } else {
      if (parsedMonto > 0) {
        addPago({
          pedidoId: order.id,
          folio: order.folio,
          clienteNombre: order.clienteNombre,
          trabajo: order.tituloTrabajo || order.productoNombre,
          tipo: cobroTipo,
          metodo: cobroMetodo,
          monto: parsedMonto,
          fecha: cobroFecha || getLocalTodayIso(),
          registradoPor: activeAuthorName || 'admin',
        });
      }
      if (cobroEntregar) {
        cambiarEtapaPedido(order.id, 'Entregado');
      }
    }

    setPaymentFeedback(
      parsedMonto > 0
        ? `¡Pago de ${formatCurrency(parsedMonto)} registrado con éxito! Folio: ${order.folio}.`
        : 'Pedido actualizado.'
    );
    setShowCobroForm(false);
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
        <div className="w-full max-w-2xl bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100 shrink-0">
            <div>
              <div className="text-xs font-mono-num font-semibold text-neutral-500">
                Remisión {order.folio} · Entrega {formatDayAndDate(order.fechaEntrega)}
              </div>
              <h3 className="font-display text-lg font-bold text-[#282829]">
                {order.tituloTrabajo}
              </h3>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  const cli = data.clientes.find(
                    (c) =>
                      c.id === order.clienteId ||
                      c.nombre.toLowerCase() === order.clienteNombre.toLowerCase()
                  );
                  shareOrderViaWhatsApp({ order: { ...order, pagado: totalPagado }, cliente: cli, config: data.config });
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-emerald-800 flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
                title="Compartir comprobante por WhatsApp al cliente registrado"
              >
                <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                <span className="hidden sm:inline">WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => exportOrderPDF({ ...order, pagado: totalPagado }, { config: data.config, pagos: data.pagos, canViewPrices })}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
                title={canViewPrices ? "Descargar comprobante en documento PDF" : "Descargar ficha técnica en PDF"}
              >
                <FileDown className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{canViewPrices ? 'Descargar PDF' : 'Ficha Técnica PDF'}</span>
              </button>

              <button
                type="button"
                onClick={() => setRemisionOpen(true)}
                className="min-h-[36px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#282829] flex items-center gap-1.5 cursor-pointer shadow-2xs"
                title="Ver e imprimir ticket de comprobante"
              >
                <Printer className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Ver comprobante</span>
              </button>

              {canViewPrices && onEditOrder && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditOrder(order);
                  }}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#282829] flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
                  title="Editar pedido completo en formulario"
                >
                  <Pencil className="w-3.5 h-3.5 text-neutral-600" />
                  <span className="hidden sm:inline">Editar</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
                aria-label="Cerrar modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="p-5 space-y-4 text-sm overflow-y-auto">
            {/* Quick Metrics Editor (Prendas, Total, Tallas) */}
            {isEditingMetrics && (
              <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-3">
                <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Modificar prendas, total y desglose de tallas</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-neutral-700 mb-1">
                      Prendas (Cantidad)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={editCantidad}
                      onChange={(e) => setEditCantidad(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-mono-num font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-neutral-700 mb-1">
                      Total del pedido ($ MXN)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={editTotal}
                      onChange={(e) => setEditTotal(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-mono-num font-bold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-neutral-700 mb-1">
                      Desglose de tallas
                    </label>
                    <input
                      type="text"
                      value={editTallas}
                      onChange={(e) => setEditTallas(e.target.value)}
                      placeholder="Ej. CH: 5 · M: 5 · G: 5 · XG: 5"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-medium bg-white"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsEditingMetrics(false)}
                    className="px-3 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-neutral-600 hover:bg-neutral-50 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const newCant = Number(editCantidad) || order.cantidad;
                      const newTot = editTotal !== '' ? Number(editTotal) : order.total;
                      updatePedido(order.id, {
                        cantidad: newCant,
                        total: newTot,
                        tallasResumen: editTallas.trim(),
                      });
                      setIsEditingMetrics(false);
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Guardar cambios</span>
                  </button>
                </div>
              </div>
            )}

            {/* Main Info Card */}
            <div className="grid grid-cols-2 gap-3 bg-[#F6F7F9] p-3.5 rounded-xl">
              <div>
                <div className="text-xs text-neutral-500">Cliente</div>
                <div className="font-semibold text-[#282829]">{order.clienteNombre}</div>
              </div>
              <div>
                <div className="text-xs text-neutral-500">Fecha de registro</div>
                <div className="font-medium text-[#282829] text-xs">
                  {formatShortDate(order.fechaInicio)}
                </div>
              </div>
              <div>
                <div className="text-xs text-neutral-500">Producto y cantidad</div>
                <div className="font-semibold text-[#282829] flex items-center justify-between">
                  <span>{order.cantidad} pzas · {order.tecnica}</span>
                  {canViewPrices && !isEditingMetrics && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditCantidad(order.cantidad);
                        setEditTotal(order.total);
                        setEditTallas(order.tallasResumen || '');
                        setIsEditingMetrics(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-2 py-0.5 rounded cursor-pointer transition-colors"
                      title="Editar prendas, total o tallas"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Editar</span>
                    </button>
                  )}
                </div>
              </div>
              <div>
                <div className="text-xs text-neutral-500">Tallas</div>
                <div className="text-xs font-medium text-[#282829] flex flex-wrap items-center gap-2">
                  <span>{order.tallasResumen}</span>
                  <button
                    type="button"
                    onClick={() => setShowMetricas(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 px-2 py-0.5 rounded cursor-pointer transition-colors"
                  >
                    <BarChart3 className="w-3 h-3" />
                    <span>Ver resumen por talla y gráfica</span>
                  </button>
                </div>
              </div>
              <div>
                <div className="text-xs text-neutral-500">Estado de impresión</div>
                <div className="text-xs font-semibold text-[#282829]">
                  {order.fechaImpresion
                    ? `Impreso · ${formatDateTime(order.fechaImpresion)}`
                    : order.etapa === 'Por imprimir'
                      ? 'Por imprimir (en cola de plotter)'
                      : order.sublimacionEstado}
                </div>
              </div>
              <div>
                <div className="text-xs text-neutral-500">Hora de entrega</div>
                <div className="font-mono-num text-xs font-semibold text-[#282829]">
                  {order.horaEntrega || '17:00'} hrs
                </div>
              </div>
              {canViewPrices ? (
                <>
                  <div>
                    <div className="text-xs text-neutral-500">Financiero</div>
                    <div className="font-mono-num text-xs font-semibold text-[#282829]">
                      Total {formatCurrency(order.total)} · Pagado {formatCurrency(totalPagado)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-neutral-500">Saldo pendiente</div>
                    <div className="font-mono-num text-xs font-semibold text-red-600">
                      {saldo > 0 ? formatCurrency(saldo) : 'Liquidado'}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <div className="text-xs text-neutral-500">Técnica y arte</div>
                    <div className="text-xs font-semibold text-[#282829]">
                      {order.tecnica} · {order.disenosSubidos ? `${order.disenosSubidos} archivo(s)` : 'Sin archivos'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-neutral-500">Especificaciones</div>
                    <div className="text-xs font-semibold text-[#282829] truncate">
                      {order.especificaciones ? 'Con observaciones' : 'Estándar de taller'}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Quick Balance Collection & Delivery Action Bar (Only for admin and ventas) */}
            {paymentFeedback && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between gap-2 shadow-2xs animate-in fade-in">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{paymentFeedback}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPaymentFeedback(null)}
                  className="text-emerald-700 hover:text-emerald-900 text-xs font-bold px-1.5 py-0.5 rounded cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}

            {canEditStage && canViewPrices && (
              <div className="p-3.5 rounded-xl border border-neutral-200 bg-white space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <div className="text-xs font-bold text-[#282829] flex items-center gap-1.5">
                      <Banknote className="w-4 h-4 text-emerald-700" />
                      <span>Gestión de anticipos, abonos y cobro de saldo</span>
                    </div>
                    <div className="text-[11px] text-neutral-500 mt-0.5">
                      {saldo > 0
                        ? `Saldo por cobrar: ${formatCurrency(saldo)} · Registra abonos parciales, anticipo o liquidación.`
                        : order.etapa === 'Entregado'
                          ? 'Pedido completamente liquidado y entregado al cliente.'
                          : 'Pedido liquidado al 100%. Listo para entregar en mostrador.'}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {saldo > 0 && (
                      <button
                        type="button"
                        onClick={() => handleOpenCobro(saldo, 'Liquidación')}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <Banknote className="w-3.5 h-3.5" />
                        <span>Liquidar total ({formatCurrency(saldo)})</span>
                      </button>
                    )}
                    {saldo > 0 && (
                      <button
                        type="button"
                        onClick={() => handleOpenCobro(Math.min(500, saldo), totalPagado === 0 ? 'Anticipo' : 'Abono')}
                        className="px-3 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-[#282829] text-xs font-semibold cursor-pointer"
                      >
                        {totalPagado === 0 ? '+ Registrar anticipo' : '+ Registrar abono'}
                      </button>
                    )}
                    {saldo === 0 && (
                      <button
                        type="button"
                        onClick={() => handleOpenCobro(100, 'Abono')}
                        className="px-3 py-1.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-[#282829] text-xs font-medium cursor-pointer"
                      >
                        + Registrar pago adicional
                      </button>
                    )}
                    {saldo === 0 && order.etapa !== 'Entregado' && (
                      <button
                        type="button"
                        onClick={() => liquidarYEntregarPedido(order.id, 0, 'Efectivo', true)}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Marcar como entregado</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Fast Cobro Form */}
                {showCobroForm && (
                  <form
                    onSubmit={handleConfirmCobro}
                    className="p-4 bg-[#F8F9FA] rounded-2xl border border-neutral-200 space-y-3 pt-3 shadow-2xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#282829] flex items-center gap-1.5">
                        <Banknote className="w-4 h-4 text-emerald-600" />
                        <span>Registrar pago / abono para remisión {order.folio}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowCobroForm(false)}
                        className="text-xs text-neutral-400 hover:text-neutral-700 cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>

                    {/* Quick Preset Buttons */}
                    {saldo > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[11px] font-semibold text-neutral-500 mr-1">Rápido:</span>
                        <button
                          type="button"
                          onClick={() => {
                            setCobroMonto(Math.round(saldo * 0.5));
                            setCobroTipo('Abono');
                            setCobroEntregar(false);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white border border-neutral-200 hover:border-neutral-300 text-[11px] font-semibold text-neutral-700 cursor-pointer"
                        >
                          50% ({formatCurrency(Math.round(saldo * 0.5))})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCobroMonto(saldo);
                            setCobroTipo('Liquidación');
                            setCobroEntregar(true);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-[11px] font-bold text-emerald-800 cursor-pointer"
                        >
                          100% Liquidar ({formatCurrency(saldo)})
                        </button>
                        {saldo > 200 && (
                          <button
                            type="button"
                            onClick={() => {
                              setCobroMonto(200);
                              setCobroTipo('Abono');
                              setCobroEntregar(false);
                            }}
                            className="px-2 py-1 rounded-lg bg-white border border-neutral-200 text-[11px] font-medium text-neutral-600 cursor-pointer"
                          >
                            $200
                          </button>
                        )}
                        {saldo > 500 && (
                          <button
                            type="button"
                            onClick={() => {
                              setCobroMonto(500);
                              setCobroTipo('Abono');
                              setCobroEntregar(false);
                            }}
                            className="px-2 py-1 rounded-lg bg-white border border-neutral-200 text-[11px] font-medium text-neutral-600 cursor-pointer"
                          >
                            $500
                          </button>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <label className="block text-neutral-600 font-semibold mb-1">
                          Monto a cobrar (MXN)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={Math.max(saldo, 999999)}
                          placeholder="0.00"
                          value={cobroMonto === 0 ? '' : cobroMonto}
                          onFocus={(e) => {
                            e.target.select();
                            if (cobroMonto === 0) setCobroMonto('');
                          }}
                          onBlur={() => {
                            if (cobroMonto === '' || Number.isNaN(Number(cobroMonto))) setCobroMonto(0);
                          }}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCobroMonto(val === '' ? '' : Number(val));
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-neutral-300 text-sm font-mono-num font-bold focus:outline-none focus:border-emerald-600"
                        />
                        <span className="text-[10px] text-neutral-400 block mt-0.5">
                          Saldo restante actual: {formatCurrency(saldo)}
                        </span>
                      </div>

                      <div>
                        <label className="block text-neutral-600 font-semibold mb-1">
                          Tipo de pago
                        </label>
                        <select
                          value={cobroTipo}
                          onChange={(e) => setCobroTipo(e.target.value as Pago['tipo'])}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-neutral-300 text-xs font-semibold focus:outline-none focus:border-emerald-600"
                        >
                          <option value="Abono">Abono a cuenta</option>
                          <option value="Anticipo">Anticipo</option>
                          <option value="Liquidación">Liquidación total</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-neutral-600 font-semibold mb-1">
                          Método de pago
                        </label>
                        <select
                          value={cobroMetodo}
                          onChange={(e) => setCobroMetodo(e.target.value as Pago['metodo'])}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-neutral-300 text-xs font-semibold focus:outline-none focus:border-emerald-600"
                        >
                          <option value="Efectivo">Efectivo</option>
                          <option value="Transferencia">Transferencia</option>
                          <option value="Tarjeta">Tarjeta de débito / crédito</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-neutral-200/60">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#282829] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={cobroEntregar}
                          onChange={(e) => setCobroEntregar(e.target.checked)}
                          className="w-4 h-4 accent-[#282829] rounded"
                        />
                        <span>Marcar pedido como Entregado al cliente</span>
                      </label>

                      <div className="flex items-center gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => setShowCobroForm(false)}
                          className="px-3.5 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-neutral-600 hover:bg-neutral-50 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shadow-xs transition-colors"
                        >
                          Confirmar pago ({formatCurrency(Number(cobroMonto) || 0)})
                        </button>
                      </div>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Past Payment Breakdown (Only for admin and ventas) */}
            {canViewPrices && (
              <div>
                <div className="text-xs font-semibold text-neutral-500 mb-1.5 flex items-center justify-between">
                  <span>Historial de pagos y abonos registrados ({orderPagos.length})</span>
                  <span className="font-mono-num font-bold text-emerald-700">
                    Total pagado: {formatCurrency(totalPagado)}
                  </span>
                </div>
                {orderPagos.length > 0 ? (
                  <div className="bg-[#F6F7F9] rounded-xl border border-neutral-200 divide-y divide-neutral-200/70 overflow-hidden text-xs">
                    {orderPagos.map((p: Pago) => (
                      <div
                        key={p.id}
                        className="px-3.5 py-2.5 flex items-center justify-between text-neutral-700 font-mono-num hover:bg-neutral-100/60 transition-colors"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                              p.tipo === 'Liquidación'
                                ? 'bg-emerald-100 text-emerald-800'
                                : p.tipo === 'Anticipo'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {p.tipo}
                          </span>
                          <span className="text-xs text-[#282829] font-medium">{formatShortDate(p.fecha)}</span>
                          <span className="text-neutral-400">·</span>
                          <span className="text-xs text-neutral-600 font-semibold">{p.metodo}</span>
                          {p.registradoPor && (
                            <span className="text-neutral-400 text-[10px] hidden sm:inline">
                              por {p.registradoPor}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="font-bold text-emerald-700 text-xs">+{formatCurrency(p.monto)}</span>
                          {canEditStage && (
                            <button
                              type="button"
                              onClick={() => setPagoToDelete(p)}
                              className="p-1 rounded text-neutral-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                              title="Eliminar este abono y recalcular saldo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 text-xs text-neutral-500 flex items-center justify-between">
                    <span>No se han registrado abonos previos para este pedido.</span>
                    <span className="font-mono-num font-bold text-rose-600">Saldo pendiente: {formatCurrency(saldo)}</span>
                  </div>
                )}
              </div>
            )}

            {/* Uploaded Design Files / Links / Images */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-neutral-500 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-rose-500" />
                  <span>Archivos y muestras de diseño ({(order.disenoArchivos || []).length})</span>
                </span>
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={handleAttachImage}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Adjuntar imagen</span>
                  </button>
                </div>
              </div>

              {/* Indicador de subida con porcentaje */}
              {orderUploadProgress && (
                <div className="p-3 bg-rose-50/80 border border-rose-200/90 rounded-xl space-y-2 animate-in fade-in duration-150 shadow-2xs">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-rose-900">
                      {orderUploadProgress.status === 'completed' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Loader2 className="w-4 h-4 text-rose-600 animate-spin shrink-0" />
                      )}
                      <span className="truncate max-w-[200px]">{orderUploadProgress.name}</span>
                      <span className="text-[10px] text-neutral-400 shrink-0">
                        ({orderUploadProgress.size})
                      </span>
                    </div>
                    <span className="text-[11px] font-bold font-mono text-rose-700 shrink-0">
                      {orderUploadProgress.progress}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-150 ${
                        orderUploadProgress.progress === 100 ? 'bg-emerald-500' : 'bg-rose-500'
                      }`}
                      style={{ width: `${orderUploadProgress.progress}%` }}
                    />
                  </div>
                </div>
              )}

              {(order.disenoArchivos || []).length > 0 && (

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {order.disenoArchivos.map((file, idx) => {
                    const isDataImage = file.startsWith('data:image/');
                    const isHttp = file.startsWith('http://') || file.startsWith('https://');
                    const isImageExtension = /\.(png|jpe?g|webp|svg|gif)($|\?)/i.test(file);

                    if (isDataImage || (isHttp && isImageExtension)) {
                      return (
                        <div
                          key={idx}
                          className="group relative rounded-2xl border border-neutral-200 bg-white p-1.5 overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col gap-1"
                        >
                          <div
                            onClick={() => setPreviewImage(file)}
                            className="relative w-full h-24 rounded-xl bg-neutral-100 overflow-hidden flex items-center justify-center cursor-pointer"
                            title="Clic para ver en pantalla completa"
                          >
                            <img
                              src={file}
                              alt={`Muestra ${idx + 1}`}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                            />
                            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                              <Eye className="w-5 h-5 drop-shadow" />
                            </div>
                          </div>
                          <div className="px-1 py-0.5 flex items-center justify-between text-[11px] font-semibold text-neutral-600">
                            <span className="truncate">Muestra #{idx + 1}</span>
                            <button
                              type="button"
                              onClick={async (e) => {
                                e.stopPropagation();
                                try {
                                  if (file.startsWith('data:')) {
                                    const link = document.createElement('a');
                                    link.href = file;
                                    link.download = `${order.folio}_muestra_${idx + 1}.png`;
                                    document.body.appendChild(link);
                                    link.click();
                                    document.body.removeChild(link);
                                    return;
                                  }
                                  const res = await fetch(file);
                                  const blob = await res.blob();
                                  const blobUrl = URL.createObjectURL(blob);
                                  const link = document.createElement('a');
                                  link.href = blobUrl;
                                  link.download = `${order.folio}_muestra_${idx + 1}.png`;
                                  document.body.appendChild(link);
                                  link.click();
                                  document.body.removeChild(link);
                                  URL.revokeObjectURL(blobUrl);
                                } catch {
                                  window.open(file, '_blank');
                                }
                              }}
                              className="p-1 rounded-md text-neutral-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Descargar imagen"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <a
                        key={idx}
                        href={isHttp ? file : '#'}
                        target={isHttp ? '_blank' : undefined}
                        rel={isHttp ? 'noopener noreferrer' : undefined}
                        className="p-2.5 rounded-2xl border border-neutral-200 bg-[#F8F9FA] hover:bg-white hover:border-neutral-300 text-xs font-medium text-[#282829] flex items-center gap-2 transition-all truncate"
                        title={file}
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                        <span className="truncate">{file}</span>
                      </a>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-[#F6F7F9] p-3.5 rounded-2xl border border-neutral-200/80 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-neutral-600 uppercase tracking-wider text-[11px]">
                  Especificaciones del trabajo
                </span>
                {!isEditingSpecs ? (
                  <button
                    type="button"
                    onClick={() => setIsEditingSpecs(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-2 py-0.5 rounded-lg cursor-pointer transition-colors"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Editar especificaciones</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSpecsInput(order.especificaciones || '');
                        setIsEditingSpecs(false);
                      }}
                      className="text-[11px] font-medium text-neutral-500 hover:text-neutral-700 px-2 py-0.5 rounded cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveSpecs}
                      className="text-[11px] font-bold text-white bg-rose-600 hover:bg-rose-700 px-2.5 py-0.5 rounded-lg cursor-pointer shadow-2xs"
                    >
                      Guardar
                    </button>
                  </div>
                )}
              </div>

              {isEditingSpecs ? (
                <textarea
                  rows={3}
                  value={specsInput}
                  onChange={(e) => setSpecsInput(e.target.value)}
                  placeholder="Escribe las especificaciones detalladas..."
                  className="w-full p-2.5 rounded-xl border border-neutral-300 bg-white text-xs font-medium text-[#282829] focus:outline-none focus:border-rose-500 shadow-2xs"
                />
              ) : order.especificaciones &&
                order.especificaciones.trim().toLowerCase() !== 'sin observaciones.' &&
                order.especificaciones.trim().toLowerCase() !== 'sin observaciones' ? (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-600 leading-relaxed whitespace-pre-wrap uppercase tracking-wide">
                  ⚠️ {order.especificaciones}
                </div>
              ) : (
                <p className="text-xs text-neutral-400 italic leading-relaxed whitespace-pre-wrap">
                  Sin observaciones adicionales.
                </p>
              )}
            </div>

            <div>
              <div className="text-xs font-semibold text-neutral-500 mb-2">Etapa del pedido</div>
              {canEditStage ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {STAGES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => cambiarEtapaPedido(order.id, st)}
                      className={`px-3 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                        order.etapa === st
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
                  Etapa actual: {order.etapa}
                </div>
              )}
            </div>

            <AnotacionesCard pedido={order} defaultExpanded />
          </div>

          <div className="px-5 py-3.5 bg-neutral-50 border-t border-neutral-100 flex items-center justify-between shrink-0">
            {canEditStage ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="px-3 py-2 rounded-xl text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Eliminar</span>
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const cli = data.clientes.find(
                    (c) =>
                      c.id === order.clienteId ||
                      c.nombre.toLowerCase() === order.clienteNombre.toLowerCase()
                  );
                  shareOrderViaWhatsApp({ order: { ...order, pagado: totalPagado }, cliente: cli, config: data.config });
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
                title="Compartir comprobante por WhatsApp al cliente registrado"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Enviar WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={() => exportOrderPDF({ ...order, pagado: totalPagado }, { config: data.config, pagos: data.pagos, canViewPrices })}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
                title={canViewPrices ? "Descargar comprobante en documento PDF" : "Descargar ficha técnica en PDF"}
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>{canViewPrices ? 'Descargar PDF' : 'Ficha Técnica PDF'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[#282829] text-white text-sm font-medium hover:bg-black cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      </div>

      <RemisionTicketModal
        order={remisionOpen ? { ...order, pagado: totalPagado } : null}
        config={data.config}
        pagos={data.pagos}
        onClose={() => setRemisionOpen(false)}
      />

      <MetricasTallasModal
        open={showMetricas}
        onClose={() => setShowMetricas(false)}
        titulo={order.tituloTrabajo || 'RESUMEN DE PRENDAS POR TALLA'}
        subtitulo={`Remisión ${order.folio} · ${order.clienteNombre}`}
      />

      <ConfirmDialog
        open={confirmDelete}
        title="Eliminar pedido"
        description={`¿Seguro que deseas eliminar la remisión ${order.folio} (${order.tituloTrabajo})? También se eliminarán sus pagos asociados para mantener el corte cuadrado.`}
        onConfirm={() => {
          deletePedido(order.id);
          setConfirmDelete(false);
          onClose();
        }}
        onClose={() => setConfirmDelete(false)}
      />

      <ConfirmDialog
        open={Boolean(pagoToDelete)}
        title="Eliminar abono / pago"
        description={`¿Deseas eliminar el registro de pago de ${pagoToDelete ? formatCurrency(pagoToDelete.monto) : ''} (${pagoToDelete?.metodo})? El saldo del pedido se actualizará automáticamente.`}
        onConfirm={() => {
          if (pagoToDelete) deletePago(pagoToDelete.id);
          setPagoToDelete(null);
        }}
        onClose={() => setPagoToDelete(null)}
      />

      {/* Full-screen Image Viewer / Lightbox Modal */}
      {previewImage && (
        <ImageViewerModal
          open={Boolean(previewImage)}
          onClose={() => setPreviewImage(null)}
          images={(order.disenoArchivos || []).filter(
            (f) =>
              f.startsWith('data:image/') ||
              /\.(png|jpe?g|webp|svg|gif)($|\?)/i.test(f)
          )}
          initialIndex={
            (order.disenoArchivos || [])
              .filter(
                (f) =>
                  f.startsWith('data:image/') ||
                  /\.(png|jpe?g|webp|svg|gif)($|\?)/i.test(f)
              )
              .indexOf(previewImage) >= 0
              ? (order.disenoArchivos || [])
                  .filter(
                    (f) =>
                      f.startsWith('data:image/') ||
                      /\.(png|jpe?g|webp|svg|gif)($|\?)/i.test(f)
                  )
                  .indexOf(previewImage)
              : 0
          }
          orderInfo={{
            folio: order.folio,
            cliente: order.clienteNombre,
            trabajo: order.tituloTrabajo,
          }}
        />
      )}
    </>
  );
};

