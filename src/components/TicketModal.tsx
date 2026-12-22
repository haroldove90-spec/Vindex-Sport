import React from 'react';
import { Printer, X } from 'lucide-react';
import { VINDEX_LOGO_FALLBACK, VINDEX_LOGO_URL } from '../data/seedData';
import type { BusinessConfig, VentaPos } from '../types/vindex';
import { formatCurrency, formatShortDate } from '../utils/formatters';
import { printTicketElement } from '../utils/printTicket';

interface TicketModalProps {
  venta: VentaPos | null;
  config: BusinessConfig;
  onClose: () => void;
}

export const TicketModal: React.FC<TicketModalProps> = ({ venta, config, onClose }) => {
  if (!venta) return null;

  return (
    <div
      className="vindex-print-ticket-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 print:bg-white print:p-0"
      onClick={onClose}
    >
      <div
        className="vindex-print-ticket w-full max-w-sm bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden print:shadow-none print:border-0 print:rounded-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-100 print:hidden">
          <h3 className="font-display text-sm font-bold text-[#282829]">
            Ticket de venta · {venta.folio}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div id="vindex-pos-ticket-printable" className="p-6 space-y-4 text-xs text-[#282829]">
          <div className="text-center space-y-1.5 pb-3 border-b border-dashed border-neutral-300">
            {config.mostrarLogoEnTicket && (
              <img
                src={VINDEX_LOGO_URL}
                onError={(e) => {
                  e.currentTarget.src = VINDEX_LOGO_FALLBACK;
                }}
                referrerPolicy="no-referrer"
                alt={config.nombreComercial}
                className="h-12 w-auto object-contain mx-auto"
              />
            )}
            <div className="font-display text-sm font-bold">{config.nombreComercial}</div>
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

          <div className="space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span className="text-neutral-500">Folio:</span>
              <span className="font-mono-num font-bold">{venta.folio}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Fecha:</span>
              <span className="tabular-nums">{formatShortDate(venta.fecha)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Cliente:</span>
              <span className="font-medium truncate max-w-[190px]">{venta.clienteNombre}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Método de pago:</span>
              <span className="font-medium">{venta.metodoPago}</span>
            </div>
          </div>

          <div className="border-t border-b border-dashed border-neutral-300 py-3 space-y-2">
            {venta.items.map((item) => (
              <div key={item.productoId} className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-[11px]">{item.nombre}</div>
                  <div className="text-[10px] text-neutral-500 font-mono-num">
                    {item.cantidad} x {formatCurrency(item.precio)}
                  </div>
                </div>
                <span className="font-mono-num font-semibold shrink-0">
                  {formatCurrency(item.cantidad * item.precio)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-neutral-600">
              <span>Subtotal</span>
              <span className="font-mono-num">{formatCurrency(venta.subtotal)}</span>
            </div>
            {venta.requiereFactura && (
              <div className="flex justify-between text-neutral-600">
                <span>IVA ({config.ivaPorcentaje}%)</span>
                <span className="font-mono-num">{formatCurrency(venta.iva)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold pt-1">
              <span>TOTAL</span>
              <span className="font-mono-num">{formatCurrency(venta.total)}</span>
            </div>
          </div>

          {config.mensajeTicket && (
            <p className="text-center text-[10px] text-neutral-500 pt-2 border-t border-dashed border-neutral-300 leading-relaxed">
              {config.mensajeTicket}
            </p>
          )}
        </div>

        <div className="px-5 py-3.5 bg-neutral-50 border-t border-neutral-100 flex justify-end gap-2 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-neutral-700 cursor-pointer"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={() => printTicketElement('vindex-pos-ticket-printable')}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#282829] text-white text-sm font-semibold hover:bg-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir ticket</span>
          </button>
        </div>
      </div>
    </div>
  );
};
