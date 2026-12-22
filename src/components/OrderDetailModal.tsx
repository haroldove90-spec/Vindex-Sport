import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Banknote,
  BarChart3,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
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
import { MetricasTallasModal } from './MetricasTallasModal';
import { RemisionTicketModal } from './RemisionTicketModal';
import { useVindexStore } from '../context/VindexStoreContext';
import type { EtapaPedido, Pago, Pedido } from '../types/vindex';
import {
  formatCurrency,
  formatDateTime,
  formatDayAndDate,
  formatShortDate,
} from '../utils/formatters';
import { shareOrderViaWhatsApp } from '../utils/whatsapp';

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
}

export const OrderDetailModal: React.FC<OrderDetailModalProps> = ({ order, onClose }) => {
  const {
    data,
    activeRole,
    cambiarEtapaPedido,
    deletePedido,
    liquidarYEntregarPedido,
    updatePedido,
  } = useVindexStore();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [remisionOpen, setRemisionOpen] = useState(false);
  const [showCobroForm, setShowCobroForm] = useState(false);
  const [cobroMonto, setCobroMonto] = useState<number | ''>(0);
  const [cobroMetodo, setCobroMetodo] = useState<Pago['metodo']>('Efectivo');
  const [cobroEntregar, setCobroEntregar] = useState<boolean>(true);
  const [showMetricas, setShowMetricas] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isEditingSpecs, setIsEditingSpecs] = useState(false);
  const [specsInput, setSpecsInput] = useState('');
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
    }
  }, [order?.id, order?.especificaciones]);

  const handleSaveSpecs = () => {
    if (!order) return;
    updatePedido(order.id, { especificaciones: specsInput.trim() });
    setIsEditingSpecs(false);
  };

  const handleAttachImage = (e: React.ChangeEvent<HTMLInputElement>) => {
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

    const reader = new FileReader();
    const progressTimer = setInterval(() => {
      setOrderUploadProgress((prev) => {
        if (!prev || prev.status !== 'uploading') return prev;
        const next = Math.min(92, prev.progress + 15);
        return { ...prev, progress: next };
      });
    }, 85);

    reader.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        const percent = Math.min(95, Math.round((ev.loaded / ev.total) * 95));
        setOrderUploadProgress((prev) =>
          prev ? { ...prev, progress: Math.max(prev.progress, percent) } : null
        );
      }
    };

    reader.onload = (ev) => {
      clearInterval(progressTimer);
      const dataUrl = ev.target?.result as string;
      const current = order.disenoArchivos || [];
      const entry =
        dataUrl && (file.type.startsWith('image/') || file.name.match(/\.(png|jpe?g|webp|svg)$/i))
          ? dataUrl
          : `Archivo: ${file.name}`;
      const nextFiles = [...current, entry];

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
    };

    reader.onerror = () => {
      clearInterval(progressTimer);
      setOrderUploadProgress(null);
    };

    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const orderId = order?.id;
  const orderPagos = useMemo(
    () =>
      orderId
        ? data.pagos
            .filter((p) => p.pedidoId === orderId)
            .sort((a, b) => a.fecha.localeCompare(b.fecha))
        : [],
    [data.pagos, orderId]
  );

  if (!order) return null;

  const isClient = activeRole === 'cliente';
  const canEditStage = !isClient;
  const saldo = Math.max(0, order.total - order.pagado);

  const handleOpenCobro = (montoInicial: number) => {
    setCobroMonto(montoInicial);
    setCobroMetodo('Efectivo');
    setCobroEntregar(montoInicial >= saldo);
    setShowCobroForm(true);
  };

  const handleConfirmCobro = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedMonto = Number(cobroMonto) || 0;
    if (parsedMonto <= 0 && !cobroEntregar) return;
    liquidarYEntregarPedido(order.id, parsedMonto, cobroMetodo, cobroEntregar);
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
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const cli = data.clientes.find(
                    (c) =>
                      c.id === order.clienteId ||
                      c.nombre.toLowerCase() === order.clienteNombre.toLowerCase()
                  );
                  shareOrderViaWhatsApp({ order, cliente: cli, config: data.config });
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-emerald-800 flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
                title="Compartir comprobante por WhatsApp al cliente registrado"
              >
                <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                <span className="hidden sm:inline">WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={() => setRemisionOpen(true)}
                className="min-h-[36px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-[#282829] flex items-center gap-1.5 cursor-pointer shadow-2xs"
                title="Ver o imprimir remisión"
              >
                <Printer className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Imprimir remisión</span>
              </button>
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
                <div className="font-semibold text-[#282829]">
                  {order.cantidad} pzas · {order.tecnica}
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
              <div>
                <div className="text-xs text-neutral-500">Financiero</div>
                <div className="font-mono-num text-xs font-semibold text-[#282829]">
                  Total {formatCurrency(order.total)} · Pagado {formatCurrency(order.pagado)}
                </div>
              </div>
              <div>
                <div className="text-xs text-neutral-500">Saldo pendiente</div>
                <div className="font-mono-num text-xs font-semibold text-red-600">
                  {saldo > 0 ? formatCurrency(saldo) : 'Liquidado'}
                </div>
              </div>
            </div>

            {/* Quick Balance Collection & Delivery Action Bar */}
            {canEditStage && (
              <div className="p-3.5 rounded-xl border border-neutral-200 bg-white space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <div className="text-xs font-bold text-[#282829] flex items-center gap-1.5">
                      <Banknote className="w-4 h-4 text-emerald-700" />
                      <span>Cobro de saldo y Entrega de pedido</span>
                    </div>
                    <div className="text-[11px] text-neutral-500 mt-0.5">
                      {saldo > 0
                        ? `Saldo por cobrar: ${formatCurrency(saldo)} · Registra abono o liquidación directa.`
                        : order.etapa === 'Entregado'
                          ? 'Pedido completamente liquidado y entregado al cliente.'
                          : 'Pedido liquidado al 100%. Listo para entregar en mostrador.'}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {saldo > 0 && (
                      <button
                        type="button"
                        onClick={() => handleOpenCobro(saldo)}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <Banknote className="w-3.5 h-3.5" />
                        <span>Liquidar y entregar ({formatCurrency(saldo)})</span>
                      </button>
                    )}
                    {saldo > 0 && (
                      <button
                        type="button"
                        onClick={() => handleOpenCobro(Math.min(500, saldo))}
                        className="px-3 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-[#282829] text-xs font-semibold cursor-pointer"
                      >
                        Registrar abono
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
                    className="p-3.5 bg-[#F6F7F9] rounded-xl border border-neutral-200 space-y-3 pt-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#282829]">
                        Registrar cobro para remisión {order.folio}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowCobroForm(false)}
                        className="text-xs text-neutral-400 hover:text-neutral-700 cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block text-neutral-600 font-semibold mb-1">
                          Monto a cobrar (MXN)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={saldo}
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
                          className="w-full px-3 py-2 rounded-lg bg-white border border-neutral-200 text-sm font-mono-num font-bold"
                        />
                        <span className="text-[10px] text-neutral-400 block mt-0.5">
                          Saldo total: {formatCurrency(saldo)}
                        </span>
                      </div>

                      <div>
                        <label className="block text-neutral-600 font-semibold mb-1">
                          Método de pago
                        </label>
                        <select
                          value={cobroMetodo}
                          onChange={(e) => setCobroMetodo(e.target.value as Pago['metodo'])}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-neutral-200 text-xs font-medium"
                        >
                          <option value="Efectivo">Efectivo</option>
                          <option value="Transferencia">Transferencia</option>
                          <option value="Tarjeta">Tarjeta</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-neutral-200/60">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#282829] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={cobroEntregar}
                          onChange={(e) => setCobroEntregar(e.target.checked)}
                          className="w-4 h-4 accent-[#282829] rounded"
                        />
                        <span>Marcar pedido como Entregado al cliente</span>
                      </label>

                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-[#282829] hover:bg-black text-white text-xs font-bold cursor-pointer"
                      >
                        Confirmar cobro ({formatCurrency(Number(cobroMonto) || 0)})
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Past Payment Breakdown */}
            {orderPagos.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-neutral-500 mb-1.5 flex items-center justify-between">
                  <span>Historial de abonos y pagos registrados</span>
                  <span className="font-mono-num font-bold text-emerald-700">
                    Total pagado: {formatCurrency(order.pagado)}
                  </span>
                </div>
                <div className="bg-[#F6F7F9] rounded-xl border border-neutral-200 divide-y divide-neutral-200/70 overflow-hidden text-xs">
                  {orderPagos.map((p: Pago) => (
                    <div
                      key={p.id}
                      className="px-3.5 py-2 flex items-center justify-between text-neutral-700 font-mono-num"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-[#282829]">{p.tipo}</span>
                        <span className="text-neutral-400 mx-1.5">·</span>
                        <span>{formatShortDate(p.fecha)}</span>
                        <span className="text-neutral-400 mx-1.5">·</span>
                        <span className="text-neutral-500">{p.metodo}</span>
                        {p.registradoPor && (
                          <span className="text-neutral-400 text-[11px] ml-1">
                            ({p.registradoPor})
                          </span>
                        )}
                      </div>
                      <div className="font-bold text-emerald-700">+{formatCurrency(p.monto)}</div>
                    </div>
                  ))}
                </div>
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
                          onClick={() => setPreviewImage(file)}
                          className="group relative rounded-2xl border border-neutral-200 bg-white p-1.5 overflow-hidden shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col gap-1"
                        >
                          <div className="relative w-full h-24 rounded-xl bg-neutral-100 overflow-hidden flex items-center justify-center">
                            <img
                              src={file}
                              alt={`Muestra ${idx + 1}`}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                            />
                            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                              <Eye className="w-5 h-5 drop-shadow" />
                            </div>
                          </div>
                          <div className="px-1 py-0.5 text-[10px] font-semibold text-neutral-600 truncate">
                            Muestra de arte {idx + 1}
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
              ) : (
                <p className="text-xs text-neutral-700 leading-relaxed whitespace-pre-wrap">
                  {order.especificaciones || 'Sin observaciones adicionales.'}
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
                  shareOrderViaWhatsApp({ order, cliente: cli, config: data.config });
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
                title="Compartir comprobante por WhatsApp al cliente registrado"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Enviar WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={() => setRemisionOpen(true)}
                className="px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-100 text-xs font-semibold text-[#282829] flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Comprobante</span>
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
        order={remisionOpen ? order : null}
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

      {/* Lightbox Modal */}
      {previewImage && (
        <div
          className="fixed inset-0 z-60 bg-black/80 flex items-center justify-center p-4 backdrop-blur-xs"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-w-3xl max-h-[90vh] bg-neutral-900 rounded-3xl overflow-hidden shadow-2xl p-2 flex flex-col items-center">
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors z-10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewImage}
              alt="Muestra de diseño"
              className="max-h-[82vh] w-auto object-contain rounded-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </>
  );
};

