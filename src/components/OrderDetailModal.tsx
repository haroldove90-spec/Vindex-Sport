import React, { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { AnotacionesCard } from './AnotacionesCard';
import { ConfirmDialog } from './ConfirmDialog';
import { useVindexStore } from '../context/VindexStoreContext';
import type { EtapaPedido, Pedido } from '../types/vindex';
import {
  formatCurrency,
  formatDateTime,
  formatDayAndDate,
  formatShortDate,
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

interface OrderDetailModalProps {
  order: Pedido | null;
  onClose: () => void;
}

export const OrderDetailModal: React.FC<OrderDetailModalProps> = ({ order, onClose }) => {
  const { activeRole, cambiarEtapaPedido, deletePedido } = useVindexStore();
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!order) return null;

  const isClient = activeRole === 'cliente';
  const canEditStage = !isClient;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
        <div className="w-full max-w-2xl bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100 shrink-0">
            <div>
              <div className="text-xs font-mono-num font-semibold text-neutral-500">
                Remisión {order.folio} · Entrega {formatDayAndDate(order.fechaEntrega)}
              </div>
              <h3 className="font-display text-lg font-bold text-[#282829]">
                {order.tituloTrabajo}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 space-y-4 text-sm overflow-y-auto">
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
                <div className="text-xs font-medium text-[#282829]">{order.tallasResumen}</div>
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
                  {formatCurrency(Math.max(0, order.total - order.pagado))}
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-neutral-500 mb-1">Especificaciones</div>
              <p className="text-xs text-neutral-700 leading-relaxed">{order.especificaciones}</p>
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
    </>
  );
};
