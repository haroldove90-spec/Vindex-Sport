import React, { useMemo, useState } from 'react';
import {
  CheckCheck,
  Clock,
  Layers,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { AnotacionesCard } from '../components/AnotacionesCard';
import { BulkActionBar } from '../components/BulkActionBar';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ReprintModal } from '../components/ReprintModal';
import { useVindexStore } from '../context/VindexStoreContext';
import { useMultiSelect } from '../hooks/useMultiSelect';
import type { Pedido } from '../types/vindex';
import { formatDateTime, formatShortDate, getLocalTodayIso } from '../utils/formatters';

export const ImpresoView: React.FC = () => {
  const { data, regresarAPorImprimir, deletePedidos } = useVindexStore();
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [reprintOrder, setReprintOrder] = useState<Pedido | null>(null);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);

  const todayIso = getLocalTodayIso();

  const printedOrders = useMemo(
    () =>
      data.pedidos.filter(
        (p) => p.sublimacionEstado !== 'Por imprimir' || Boolean(p.fechaImpresion)
      ),
    [data.pedidos]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return printedOrders
      .filter((p) => {
        if (stageFilter !== 'ALL' && p.etapa !== stageFilter) return false;
        if (!q) return true;
        return (
          p.folio.toLowerCase().includes(q) ||
          p.clienteNombre.toLowerCase().includes(q) ||
          p.tituloTrabajo.toLowerCase().includes(q) ||
          p.productoNombre.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.fechaImpresion || b.fechaEntrega).localeCompare(a.fechaImpresion || a.fechaEntrega));
  }, [printedOrders, search, stageFilter]);

  const filteredIds = useMemo(() => filtered.map((p) => p.id), [filtered]);
  const selection = useMultiSelect(filteredIds);

  const printedToday = printedOrders.filter(
    (p) => (p.fechaImpresion || '').startsWith(todayIso)
  ).length;
  const inSublimacion = printedOrders.filter((p) => p.etapa === 'Sublimación y corte').length;
  const completedAfter = printedOrders.filter(
    (p) => p.etapa === 'Terminado' || p.etapa === 'Entregado'
  ).length;

  const stages = Array.from(new Set(printedOrders.map((p) => p.etapa)));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#282829] tracking-tight">
          Impreso{' '}
          <span className="text-neutral-500 font-medium text-base tabular-nums">
            · {printedOrders.length} trabajos
          </span>
        </h1>
        <p className="text-sm text-neutral-500 mt-0.5">
          Historial sincronizado de trabajos ya impresos y su avance actual en planta.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-neutral-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
            <CheckCheck className="w-4 h-4" />
            <span>Total impresos</span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-[#282829] tabular-nums">
            {printedOrders.length}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#282829]">
            <Clock className="w-4 h-4" />
            <span>Impresos hoy</span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-[#282829] tabular-nums">
            {printedToday}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-amber-700">
            <Layers className="w-4 h-4" />
            <span>En plancha / corte</span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-[#282829] tabular-nums">
            {inSublimacion}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-blue-700">
            <Sparkles className="w-4 h-4" />
            <span>Terminados / Entregados</span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-[#282829] tabular-nums">
            {completedAfter}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por folio, cliente o trabajo..."
            className="w-full min-h-[40px] pl-10 pr-4 py-2 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#282829]"
          />
        </div>

        {stages.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-neutral-400 uppercase">Etapa actual:</span>
            <button
              type="button"
              onClick={() => setStageFilter('ALL')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                stageFilter === 'ALL' ? 'bg-[#282829] text-white' : 'bg-[#F6F7F9] text-neutral-600'
              }`}
            >
              Todas ({printedOrders.length})
            </button>
            {stages.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStageFilter(st)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  stageFilter === st ? 'bg-[#282829] text-white' : 'bg-[#F6F7F9] text-neutral-600'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}

        {filteredIds.length > 0 && (
          <div className="pt-2 border-t border-neutral-100">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={selection.allSelected(filteredIds)}
                onChange={() => selection.toggleAll(filteredIds)}
                className="w-4 h-4 accent-[#282829] rounded cursor-pointer"
              />
              <span>Seleccionar visibles ({filteredIds.length})</span>
            </label>
          </div>
        )}
      </div>

      <BulkActionBar
        selectedCount={selection.selectedCount}
        visibleCount={filteredIds.length}
        allVisibleSelected={selection.allSelected(filteredIds)}
        onSelectAllVisible={() => selection.toggleAll(filteredIds)}
        onClear={selection.clear}
        onDelete={() => setBulkConfirmOpen(true)}
        entityLabel="trabajos"
      />

      {/* Printed Jobs List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-2xl py-12 text-center">
          <CheckCheck className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#282829]">Sin trabajos impresos todavía</p>
          <p className="text-xs text-neutral-500 mt-1">
            Los trabajos confirmados desde Por imprimir aparecerán aquí con su avance en planta.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((ord) => {
            const checked = selection.isSelected(ord.id);
            return (
            <div
              key={ord.id}
              className={`bg-white border rounded-2xl p-4 sm:p-5 space-y-4 transition-colors ${
                checked ? 'border-[#282829] ring-1 ring-[#282829]' : 'border-neutral-200'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-neutral-100">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => selection.toggle(ord.id)}
                    aria-label={`Seleccionar trabajo ${ord.folio}`}
                    className="w-4 h-4 accent-[#282829] rounded cursor-pointer shrink-0"
                  />
                  <span className="font-mono-num font-bold text-[#282829] bg-[#F6F7F9] px-2 py-0.5 rounded-lg">
                    {ord.folio}
                  </span>
                  <span className="font-bold text-[#282829]">{ord.clienteNombre}</span>
                  <span className="text-neutral-400">·</span>
                  <span className="text-neutral-700 font-medium">{ord.tituloTrabajo}</span>
                </div>
                <div className="text-xs text-neutral-500 tabular-nums">
                  Impreso {formatDateTime(ord.fechaImpresion)} · Entrega {formatShortDate(ord.fechaEntrega)}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-[#F6F7F9] p-3 rounded-xl">
                <div>
                  <span className="text-neutral-500 block">Estado actual en taller</span>
                  <span className="font-bold text-[#282829]">
                    {ord.etapa} · {ord.sublimacionEstado}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 block">Impreso por / Rollo</span>
                  <span className="font-semibold text-[#282829]">
                    {ord.impresoPor || 'Diseño/Impresión'} · {ord.rolloPapel}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 block">Cantidad y tallas</span>
                  <span className="font-semibold text-[#282829]">
                    {ord.cantidad} pzas · {ord.tallasResumen}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-neutral-500">
                  {ord.etapa === 'Sublimación y corte'
                    ? `En proceso de sublimado y corte (${ord.piezasCortadas}/${ord.cantidad} cortadas).`
                    : ord.etapa === 'Costura y empaque'
                      ? `En confección y empaque (${ord.paquetes}/${ord.cantidad} empacadas).`
                      : `Etapa sincronizada: ${ord.etapa}.`}
                </span>

                {ord.etapa !== 'Entregado' && (
                  <button
                    type="button"
                    onClick={() => setReprintOrder(ord)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-[#282829] hover:bg-neutral-50 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Regresar a Por imprimir</span>
                  </button>
                )}
              </div>

              <AnotacionesCard pedido={ord} />
            </div>
            );
          })}
        </div>
      )}

      <ReprintModal
        open={Boolean(reprintOrder)}
        folio={reprintOrder?.folio || ''}
        tituloTrabajo={reprintOrder?.tituloTrabajo || ''}
        onConfirm={(motivo) => {
          if (reprintOrder) regresarAPorImprimir(reprintOrder.id, motivo);
        }}
        onClose={() => setReprintOrder(null)}
      />

      <ConfirmDialog
        open={bulkConfirmOpen}
        title={`Eliminar ${selection.selectedCount} ${
          selection.selectedCount === 1 ? 'pedido' : 'pedidos'
        }`}
        description={`Se eliminarán permanentemente ${selection.selectedCount} ${
          selection.selectedCount === 1 ? 'trabajo seleccionado' : 'trabajos seleccionados'
        } junto con sus pagos vinculados.`}
        confirmLabel={`Eliminar (${selection.selectedCount})`}
        onConfirm={() => {
          deletePedidos(selection.selectedIds);
          selection.clear();
        }}
        onClose={() => setBulkConfirmOpen(false)}
      />
    </div>
  );
};
