import React, { useState } from 'react';
import { ArrowLeftRight, Banknote, Calendar as CalendarIcon, Check, Clock, CreditCard, DollarSign, X } from 'lucide-react';
import { useVindexStore } from '../context/VindexStoreContext';
import type { Pago, Pedido } from '../types/vindex';
import { formatCurrency, formatShortDate, getInitials, getLocalTodayIso } from '../utils/formatters';

interface ConvertirCotizacionModalProps {
  quote: Pedido | null;
  open: boolean;
  onClose: () => void;
  onConverted?: (newPedido: Pedido) => void;
}

export const ConvertirCotizacionModal: React.FC<ConvertirCotizacionModalProps> = ({
  quote,
  open,
  onClose,
  onConverted,
}) => {
  const { convertirCotizacionAPedido } = useVindexStore();
  const today = getLocalTodayIso();

  const [fechaPedido, setFechaPedido] = useState(today);
  const [fechaEntrega, setFechaEntrega] = useState(quote?.fechaEntrega || today);
  const [horaEntrega, setHoraEntrega] = useState(quote?.horaEntrega || '17:00');
  const [anticipo, setAnticipo] = useState<number | ''>(
    quote ? Math.round(quote.total * 0.5) : 0
  );
  const [metodoAnticipo, setMetodoAnticipo] = useState<Pago['metodo']>('Efectivo');

  // Reset fields when quote changes
  React.useEffect(() => {
    if (quote) {
      setFechaPedido(today);
      if (quote.fechaEntrega && quote.fechaEntrega < today) {
        const nextDate = new Date();
        nextDate.setDate(nextDate.getDate() + 5);
        const y = nextDate.getFullYear();
        const m = String(nextDate.getMonth() + 1).padStart(2, '0');
        const d = String(nextDate.getDate()).padStart(2, '0');
        setFechaEntrega(`${y}-${m}-${d}`);
      } else {
        setFechaEntrega(quote.fechaEntrega || today);
      }
      setHoraEntrega(quote.horaEntrega || '17:00');
      setAnticipo(Math.round(quote.total * 0.5));
      setMetodoAnticipo('Efectivo');
    }
  }, [quote, today]);

  if (!open || !quote) return null;

  const isPastDelivery = quote.fechaEntrega && quote.fechaEntrega < today;
  const parsedAnticipo = Number(anticipo) || 0;
  const saldoResultante = Math.max(0, quote.total - parsedAnticipo);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fechaEntrega) return;

    const created = convertirCotizacionAPedido(quote.id, {
      fechaPedido,
      fechaEntrega,
      horaEntrega: horaEntrega || '17:00',
      anticipo: parsedAnticipo,
      metodoAnticipo,
    });

    if (created) {
      onConverted?.(created);
    }
    onClose();
  };

  const initials = getInitials(quote.clienteNombre || 'Cliente');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-lg bg-white rounded-3xl border border-neutral-200 shadow-2xl overflow-hidden flex flex-col relative animate-in fade-in zoom-in-95 duration-150 my-auto max-h-[92vh]">
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-full cursor-pointer z-10"
        >
          <X className="w-5 h-5 text-rose-500" />
        </button>

        <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-4 overflow-y-auto">
          {/* Top Green Icon */}
          <div className="flex justify-center pt-1">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-xs">
              <ArrowLeftRight className="w-6 h-6" />
            </div>
          </div>

          {/* Heading */}
          <div className="text-center space-y-1">
            <h3 className="font-display text-xl font-bold text-[#282829]">
              ¿Convertir {quote.folio} en pedido?
            </h3>
            <p className="text-xs text-neutral-500">
              Registra las fechas y define si el cliente dio anticipo o liquidó el total.
            </p>
          </div>

          {/* Quote Summary Box */}
          <div className="p-3.5 rounded-2xl bg-[#F8F9FA] border border-neutral-200/80 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 font-bold text-xs flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#282829] flex items-center gap-1.5 truncate">
                  <span className="text-rose-600 font-black">{quote.folio}</span>
                  <span className="truncate">{quote.clienteNombre}</span>
                </div>
                <div className="text-xs text-neutral-500 truncate uppercase">
                  {quote.tituloTrabajo || quote.productoNombre} ({quote.cantidad} pzs)
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[10px] uppercase font-bold text-neutral-400 tracking-wider">
                TOTAL
              </div>
              <div className="text-base font-extrabold font-mono-num text-[#282829]">
                {formatCurrency(quote.total)}
              </div>
            </div>
          </div>

          {/* Dates Fields */}
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1.5">
                  Fecha de pedido <span className="text-rose-500">*</span>
                </label>
                <input
                  required
                  type="date"
                  value={fechaPedido}
                  onChange={(e) => setFechaPedido(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 text-xs font-semibold text-[#282829] focus:outline-none focus:border-emerald-600 bg-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 mb-1.5">
                  Fecha de entrega <span className="text-rose-500">*</span>
                </label>
                <input
                  required
                  type="date"
                  value={fechaEntrega}
                  onChange={(e) => setFechaEntrega(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-amber-300 bg-amber-50/20 text-xs font-semibold text-[#282829] focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-semibold text-neutral-700">Hora de entrega</label>
                <span className="text-[11px] text-neutral-400">Opcional</span>
              </div>
              <div className="relative">
                <Clock className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="time"
                  value={horaEntrega}
                  onChange={(e) => setHoraEntrega(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-neutral-300 text-xs font-semibold text-[#282829] focus:outline-none focus:border-emerald-600 bg-white"
                />
              </div>
            </div>

            {/* Warning if original quote date is past */}
            {isPastDelivery && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                <CalendarIcon className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  La entrega de la cotización ({formatShortDate(quote.fechaEntrega)}) ya pasó.
                  Se ajustó a una nueva fecha estimada.
                </span>
              </div>
            )}

            {/* SECTION: ANTICIPO Y PAGO matching user request */}
            <div className="p-4 rounded-2xl bg-emerald-50/40 border border-emerald-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#282829] text-xs flex items-center gap-1.5">
                  <Banknote className="w-4 h-4 text-emerald-600" />
                  <span>Anticipo o liquidación del pedido</span>
                </span>
                <span className="text-[11px] font-semibold text-emerald-800">
                  Total: {formatCurrency(quote.total)}
                </span>
              </div>

              {/* Fast buttons */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setAnticipo(0)}
                  className={`py-1.5 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                    anticipo === 0
                      ? 'bg-neutral-800 text-white border-neutral-800 shadow-2xs'
                      : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
                  }`}
                >
                  Sin anticipo ($0)
                </button>
                <button
                  type="button"
                  onClick={() => setAnticipo(Math.round(quote.total * 0.5))}
                  className={`py-1.5 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                    anticipo === Math.round(quote.total * 0.5)
                      ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                      : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                  }`}
                >
                  50% ({formatCurrency(quote.total * 0.5)})
                </button>
                <button
                  type="button"
                  onClick={() => setAnticipo(quote.total)}
                  className={`py-1.5 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                    anticipo === quote.total
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                      : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                  }`}
                >
                  100% Liquidado
                </button>
              </div>

              {/* Custom input */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-neutral-600 mb-1">
                    Monto de anticipo (MXN)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={quote.total}
                    step={10}
                    placeholder="0"
                    value={anticipo === 0 ? '' : anticipo}
                    onFocus={(e) => {
                      e.target.select();
                      if (anticipo === 0) setAnticipo('');
                    }}
                    onBlur={() => {
                      if (anticipo === '' || Number.isNaN(Number(anticipo))) {
                        setAnticipo(0);
                      }
                    }}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAnticipo(val === '' ? '' : Number(val));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-mono-num font-bold bg-white focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-neutral-600 mb-1">
                    Método de pago
                  </label>
                  <select
                    value={metodoAnticipo}
                    onChange={(e) => setMetodoAnticipo(e.target.value as Pago['metodo'])}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-semibold bg-white focus:outline-none focus:border-emerald-600"
                  >
                    <option value="Efectivo">Efectivo</option>
                    <option value="Transferencia">Transferencia</option>
                    <option value="Tarjeta">Tarjeta de débito / crédito</option>
                  </select>
                </div>
              </div>

              {/* Balance Result Box */}
              <div className="p-2.5 rounded-xl bg-white border border-neutral-200 flex items-center justify-between text-xs">
                <span className="text-neutral-500 font-medium">Saldo pendiente resultante:</span>
                <span className="font-mono-num font-bold text-sm text-[#282829]">
                  {saldoResultante > 0 ? (
                    <span className="text-rose-600">{formatCurrency(saldoResultante)} MXN</span>
                  ) : (
                    <span className="text-emerald-700">LIQUIDADO (100%)</span>
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              className="py-3 px-4 rounded-xl border border-neutral-300 bg-white text-xs font-bold text-neutral-700 hover:bg-neutral-50 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-sm"
            >
              <Check className="w-4 h-4" />
              <span>Confirmar y convertir</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
