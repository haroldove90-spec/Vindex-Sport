import React from 'react';
import { Calendar, CheckCircle2, Clock, FileDown, Printer, Share2, X } from 'lucide-react';
import { useVindexStore } from '../context/VindexStoreContext';
import { VINDEX_LOGO_FALLBACK, VINDEX_LOGO_URL } from '../data/seedData';
import type { BusinessConfig, Pago, Pedido } from '../types/vindex';
import {
  formatCurrency,
  formatDateTime,
  formatDayAndDate,
  formatShortDate,
} from '../utils/formatters';
import { exportOrderPDF } from '../utils/pdfGenerator';
import { printTicketElement } from '../utils/printTicket';
import { shareOrderViaWhatsApp } from '../utils/whatsapp';

interface RemisionTicketModalProps {
  order: Pedido | null;
  config: BusinessConfig;
  pagos?: Pago[];
  onClose: () => void;
}

export const RemisionTicketModal: React.FC<RemisionTicketModalProps> = ({
  order: propOrder,
  config,
  pagos = [],
  onClose,
}) => {
  const { data, activeRole } = useVindexStore();
  if (!propOrder) return null;

  const order = data.pedidos.find((p) => p.id === propOrder.id) || propOrder;
  const canViewPrices = activeRole === 'admin' || activeRole === 'ventas';

  const cliente = data.clientes.find(
    (c) => c.id === order.clienteId || c.nombre.toLowerCase() === order.clienteNombre.toLowerCase()
  );

  const allPagos = (pagos.length > 0 ? pagos : data.pagos) || [];
  const orderPagos = allPagos
    .filter(
      (p) =>
        p.pedidoId === order.id ||
        (Boolean(p.folio && order.folio) &&
          p.folio === order.folio &&
          p.clienteNombre?.toLowerCase() === order.clienteNombre?.toLowerCase())
    )
    .sort((a, b) => a.fecha.localeCompare(b.fecha));

  const totalPagado = orderPagos.length > 0
    ? orderPagos.reduce((acc, p) => acc + (Number(p.monto) || 0), 0)
    : Number(order.pagado || 0);

  const saldo = Math.max(0, Number(order.total || 0) - totalPagado);

  const handlePrint = () => {
    printTicketElement('vindex-ticket-printable', () => {
      exportOrderPDF({ ...order, pagado: totalPagado }, { config, pagos: allPagos, canViewPrices });
    });
  };

  return (
    <div
      className="vindex-print-ticket-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 print:bg-white print:p-0 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="vindex-print-ticket w-full max-w-md bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden print:shadow-none print:border-0 print:rounded-none my-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header - Hidden when printing */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-100 print:hidden bg-neutral-50/60">
          <div className="flex items-center gap-2">
            <Printer className="w-4 h-4 text-[#282829]" />
            <h3 className="font-display text-sm font-bold text-[#282829]">
              {canViewPrices ? `Comprobante de Remisión · ${order.folio}` : `Ficha Técnica de Producción · ${order.folio}`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
            aria-label="Cerrar modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Printable Ticket Area */}
        <div id="vindex-ticket-printable" className="p-6 space-y-4 text-xs text-[#282829]">
          {/* Brand & Workshop Info */}
          <div className="text-center space-y-1.5 pb-4 border-b border-dashed border-neutral-300">
            {config.mostrarLogoEnTicket && (
              <img
                src={VINDEX_LOGO_URL}
                onError={(e) => {
                  e.currentTarget.src = VINDEX_LOGO_FALLBACK;
                }}
                referrerPolicy="no-referrer"
                alt={config.nombreComercial}
                className="h-14 w-auto object-contain mx-auto mix-blend-multiply"
              />
            )}
            <div className="font-display text-base font-bold text-[#282829] tracking-tight">
              {config.nombreComercial}
            </div>
            {config.razonSocial && (
              <div className="text-[11px] text-neutral-500">{config.razonSocial}</div>
            )}
            {config.direccion && (
              <div className="text-[11px] text-neutral-500 leading-snug">{config.direccion}</div>
            )}
            <div className="text-[11px] text-neutral-600 font-mono-num flex flex-wrap justify-center items-center gap-x-1.5">
              {config.telefono && <span>Tel. {config.telefono}</span>}
              {config.telefono && config.whatsapp && <span>·</span>}
              {config.whatsapp && <span>WhatsApp {config.whatsapp}</span>}
              {config.rfc ? (
                <>
                  <span>·</span>
                  <span>RFC {config.rfc}</span>
                </>
              ) : null}
            </div>
          </div>

          {/* Remisión Banner */}
          <div className="bg-[#282829] text-white p-3 rounded-xl flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase font-semibold tracking-wider text-neutral-300 block">
                {canViewPrices ? 'Remisión' : 'Ficha Técnica'}
              </span>
              <span className="font-mono-num font-bold text-xl">{order.folio}</span>
            </div>
            <div className="text-right">
              <span className="text-[10px] uppercase font-semibold tracking-wider text-neutral-300 block">
                Estado
              </span>
              <span className="font-semibold text-xs text-white">{order.etapa}</span>
            </div>
          </div>

          {/* Dates & Client Meta */}
          <div className="space-y-1.5 text-[11px] bg-[#F6F7F9] p-3 rounded-xl border border-neutral-200">
            <div className="flex justify-between items-baseline">
              <span className="text-neutral-500">Cliente:</span>
              <span className="font-bold text-[#282829] text-right truncate max-w-[220px]">
                {order.clienteNombre}
              </span>
            </div>
            <div className="flex justify-between items-baseline">
              <span className="text-neutral-500">Fecha de registro:</span>
              <span className="font-mono-num">{formatShortDate(order.fechaInicio)}</span>
            </div>
            <div className="flex justify-between items-baseline">
              <span className="text-neutral-500 font-semibold text-[#282829]">
                Entrega prometida:
              </span>
              <span className="font-bold text-[#282829] text-right">
                {formatDayAndDate(order.fechaEntrega)} · {order.horaEntrega || '17:00'} hrs
              </span>
            </div>
          </div>

          {/* Work & Item Details */}
          <div className="border-t border-b border-dashed border-neutral-300 py-3 space-y-2">
            <div>
              <div className="text-[10px] uppercase font-semibold text-neutral-400">Trabajo</div>
              <div className="font-bold text-sm text-[#282829] leading-snug break-words">
                {order.tituloTrabajo}
              </div>
              <div className="text-xs text-neutral-600 mt-0.5 break-words">
                {order.productoNombre} · {order.tecnica} · {order.cantidad} prendas
              </div>
            </div>

            <div className="pt-1">
              <div className="text-[10px] uppercase font-semibold text-neutral-400">
                Desglose de tallas
              </div>
              <div className="text-xs font-semibold text-[#282829] bg-white border border-neutral-200 rounded-lg px-2.5 py-1 mt-0.5 font-mono-num">
                {order.tallasResumen || 'Tallas estándar'}
              </div>
            </div>

            {order.especificaciones && (
              <div className="pt-1">
                <div className="text-[10px] uppercase font-semibold text-neutral-400">
                  Especificaciones
                </div>
                <div className="text-[11px] text-neutral-700 leading-snug mt-0.5">
                  {order.especificaciones}
                </div>
              </div>
            )}
          </div>

          {/* Payments & Financial Breakdown (Visible only for admin and ventas) */}
          {canViewPrices ? (
            <div className="space-y-1.5 pt-1 text-[11px]">
              <div className="flex justify-between text-neutral-600">
                <span>Total del pedido ({order.cantidad} pzas):</span>
                <span className="font-mono-num font-semibold text-[#282829]">
                  {formatCurrency(order.total)}
                </span>
              </div>

              {orderPagos.length > 0 && (
                <div className="py-1 border-t border-dotted border-neutral-200 space-y-1">
                  <span className="text-[10px] uppercase font-semibold text-neutral-400 block">
                    Abonos y pagos registrados:
                  </span>
                  {orderPagos.map((p) => (
                    <div key={p.id} className="flex justify-between text-neutral-500 pl-1 text-[10px]">
                      <span>
                        {formatShortDate(p.fecha)} · {p.tipo} ({p.metodo})
                      </span>
                      <span className="font-mono-num font-semibold text-emerald-700">
                        +{formatCurrency(p.monto)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-between text-neutral-600 pt-1 border-t border-neutral-200">
                <span>Total pagado a la fecha:</span>
                <span className="font-mono-num font-semibold text-emerald-700">
                  {formatCurrency(totalPagado)}
                </span>
              </div>

              <div
                className={`flex justify-between items-baseline p-2.5 rounded-xl border ${
                  saldo > 0
                    ? 'bg-red-50 border-red-200 text-red-950'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                }`}
              >
                <div className="font-bold text-xs uppercase">
                  {saldo > 0 ? 'Saldo pendiente al recoger' : 'Estado de cuenta'}
                </div>
                <div className="font-mono-num text-base font-bold">
                  {saldo > 0 ? formatCurrency(saldo) : 'LIQUIDADO'}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5 pt-1 text-[11px] bg-neutral-50 p-3 rounded-xl border border-neutral-200">
              <div className="flex justify-between text-neutral-600">
                <span>Total prendas a confeccionar:</span>
                <span className="font-mono-num font-bold text-[#282829]">
                  {order.cantidad} pzas
                </span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>Técnica de producción:</span>
                <span className="font-bold text-[#282829]">
                  {order.tecnica}
                </span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>Estado del pedido:</span>
                <span className="font-bold text-[#282829]">
                  {order.etapa}
                </span>
              </div>
              <div className="flex justify-between items-baseline p-2 rounded-lg bg-white border border-neutral-200 mt-1">
                <span className="font-bold text-[10px] uppercase text-neutral-500">CONTROL DE PRODUCCIÓN</span>
                <span className="font-bold text-xs text-neutral-800">TALLER & DISEÑO</span>
              </div>
            </div>
          )}

          {/* Footer Terms */}
          <div className="text-center pt-2 border-t border-dashed border-neutral-300 space-y-1 text-[10px] text-neutral-500">
            <p>{config.mensajeTicket || 'Conserva tu comprobante de remisión para recoger tus prendas.'}</p>
            <p className="font-semibold text-[#282829]">{config.pieMembretada}</p>
          </div>
        </div>

        {/* Action Controls - Hidden when printing */}
        <div className="px-5 py-3.5 bg-neutral-50 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
          >
            Cerrar
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => shareOrderViaWhatsApp({ order: { ...order, pagado: totalPagado }, cliente, config })}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              title="Compartir comprobante por WhatsApp al cliente registrado"
            >
              <Share2 className="w-4 h-4" />
              <span>WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={() => exportOrderPDF({ ...order, pagado: totalPagado }, { config, pagos: allPagos, canViewPrices })}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              title={canViewPrices ? "Descargar comprobante en documento PDF" : "Descargar ficha técnica en documento PDF"}
            >
              <FileDown className="w-4 h-4" />
              <span>Descargar PDF</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#282829] hover:bg-black text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
              title="Imprimir comprobante"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
