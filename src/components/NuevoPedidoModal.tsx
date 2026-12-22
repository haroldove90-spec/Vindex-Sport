import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useVindexStore } from '../context/VindexStoreContext';
import type { Pago, Pedido } from '../types/vindex';
import { formatCurrency, getLocalDateOffsetIso, getLocalTodayIso } from '../utils/formatters';

interface NuevoPedidoModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (pedido: Pedido) => void;
  defaultClienteId?: string;
  sourceModule?: 'pedidos' | 'ventas';
}

export const NuevoPedidoModal: React.FC<NuevoPedidoModalProps> = ({
  open,
  onClose,
  onCreated,
  defaultClienteId,
  sourceModule = 'pedidos',
}) => {
  const { data, activeRole, activeAuthorName, activeClientId, addPedido } = useVindexStore();
  const isClient = activeRole === 'cliente';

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
    etapaInicial: 'Diseño' | 'Por imprimir' | 'Producción general';
    isCotizacion: boolean;
  }>({
    clienteId: '',
    productoId: '',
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
    etapaInicial: 'Diseño',
    isCotizacion: false,
  });

  useEffect(() => {
    if (!open) return;
    setForm((prev) => ({
      ...prev,
      clienteId: isClient
        ? activeClientId || data.clientes[0]?.id || ''
        : defaultClienteId && data.clientes.some((c) => c.id === defaultClienteId)
          ? defaultClienteId
          : data.clientes.some((c) => c.id === prev.clienteId)
            ? prev.clienteId
            : data.clientes[0]?.id || '',
      productoId: data.productos.some((p) => p.id === prev.productoId)
        ? prev.productoId
        : data.productos[0]?.id || '',
      fechaEntrega: getLocalDateOffsetIso(5),
    }));
  }, [open, isClient, activeClientId, defaultClienteId, data.clientes, data.productos]);

  if (!open) return null;

  const selectedProd = data.productos.find((p) => p.id === form.productoId);
  const estimatedUnit = selectedProd ? selectedProd.precio : 240;
  const estimatedTotal = estimatedUnit * Math.max(1, form.cantidad || 1);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveClienteId = isClient ? activeClientId : form.clienteId;
    const cli = data.clientes.find((c) => c.id === effectiveClienteId);
    const prod = data.productos.find((p) => p.id === form.productoId);
    const unitPrice = prod ? prod.precio : 240;
    const qty = Math.max(1, form.cantidad || 1);
    const total = unitPrice * qty;
    const today = getLocalTodayIso();

    const created = addPedido(
      {
        clienteId: cli?.id || 'cli-directo',
        clienteNombre: cli?.nombre || 'Cliente Directo',
        tituloTrabajo: form.tituloTrabajo.trim() || prod?.nombre || 'Pedido personalizado',
        productoId: prod?.id || 'prod-custom',
        productoNombre: prod?.nombre || 'Prenda deportiva',
        tecnica: prod?.tecnica || 'Sublimación',
        cantidad: qty,
        tallasResumen: form.tallasResumen,
        especificaciones: form.especificaciones || 'Sin observaciones adicionales.',
        fechaInicio: today,
        fechaEntrega: form.fechaEntrega,
        horaEntrega: form.horaEntrega,
        etapa: form.etapaInicial,
        total,
        pagado: form.anticipo,
        disenosSubidos: form.etapaInicial !== 'Diseño' ? 1 : 0,
        disenosRequeridos: form.etapaInicial !== 'Diseño' ? 1 : 2,
        disenoArchivos: [],
        sublimacionEstado:
          form.etapaInicial === 'Producción general' ? 'Listo' : 'Por imprimir',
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
                modulo: sourceModule,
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
    onClose();
    onCreated?.(created);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
          <div>
            <h3 className="font-display text-base font-bold text-[#282829]">
              {isClient ? 'Solicitar nuevo pedido' : 'Registrar nuevo pedido'}
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Se agrega automáticamente al calendario y a la relación de pedidos con número de remisión.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1">Cliente</label>
              <select
                value={form.clienteId}
                disabled={isClient}
                onChange={(e) => setForm({ ...form, clienteId: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-sm disabled:bg-neutral-50"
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
                      {p.categoria ? `[${p.categoria}] ` : ''}{p.nombre} ({formatCurrency(p.precio)})
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Acceso rápido a relación deportiva importada */}
            <div className="sm:col-span-2">
              <button
                type="button"
                onClick={() => {
                  const cocktailProd = data.productos.find((p) => p.nombre.includes('COCKTAIL'));
                  setForm((prev) => ({
                    ...prev,
                    productoId: cocktailProd?.id || prev.productoId,
                    tituloTrabajo: 'UNIFORME COCKTAIL-PALMAS 2027',
                    cantidad: 60,
                    tallasResumen: 'Campo: 53 (M:9, L:27, XL:12, XXL:5) · Portero: 3 · Adic: 4 (Total: 60)',
                    especificaciones: 'Relación oficial de 60 prendas según reporte de tallas, números y nombres.',
                  }));
                }}
                className="w-full py-1.5 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer"
              >
                <span>Cargar relación Cocktail-Palmas 2027</span>
                <span className="text-[11px] font-mono-num bg-blue-200/80 px-1.5 py-0.5 rounded text-blue-900">
                  60 prendas
                </span>
              </button>
            </div>
            {!isClient && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  Etapa de inicio en taller
                </label>
                <select
                  value={form.etapaInicial}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      etapaInicial: e.target.value as 'Diseño' | 'Por imprimir' | 'Producción general',
                    })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-[#282829]"
                >
                  <option value="Diseño">Diseño (Revisión o elaboración de arte)</option>
                  <option value="Por imprimir">Por imprimir (Arte listo · Enviar directo a plotter)</option>
                  <option value="Producción general">Producción directa (Sin plotter · Prenda lisa o bordado)</option>
                </select>
              </div>
            )}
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

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1">Piezas</label>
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
              <label className="block text-xs font-semibold text-neutral-600 mb-1">Hora</label>
              <input
                type="time"
                value={form.horaEntrega}
                onChange={(e) => setForm({ ...form, horaEntrega: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 text-sm font-mono-num"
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

          <div className="px-3.5 py-2.5 rounded-xl bg-[#F6F7F9] flex items-center justify-between text-xs">
            <span className="text-neutral-600">Total estimado ({Math.max(1, form.cantidad || 1)} pzas)</span>
            <span className="font-mono-num font-bold text-[#282829] text-sm">
              {formatCurrency(estimatedTotal)}
            </span>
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
            onClick={onClose}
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
  );
};
