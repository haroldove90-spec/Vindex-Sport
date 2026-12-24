import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Minus,
  PackageCheck,
  Plus,
  Scissors,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { AnotacionesCard } from '../components/AnotacionesCard';
import { BulkActionBar } from '../components/BulkActionBar';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useVindexStore } from '../context/VindexStoreContext';
import { useMultiSelect } from '../hooks/useMultiSelect';
import type { CosturaEstado } from '../types/vindex';
import { formatShortDate, isPrintableTecnica } from '../utils/formatters';

const COSTURA_STEPS: CosturaEstado[] = [
  'En espera',
  'En confección',
  'Control calidad',
  'Empacado',
  'Listo',
];

export const CosturaEmpaqueView: React.FC = () => {
  const { data, updatePedido, cambiarEtapaPedido, deletePedidos } = useVindexStore();
  const [tab, setTab] = useState<'todo' | 'done'>('todo');
  const [search, setSearch] = useState('');
  const [stepFilter, setStepFilter] = useState<string>('ALL');
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);

  const activeQueue = useMemo(
    () => data.pedidos.filter((p) => p.etapa === 'Costura y empaque'),
    [data.pedidos]
  );

  const doneQueue = useMemo(
    () => data.pedidos.filter((p) => p.etapa === 'Terminado' || p.etapa === 'Entregado'),
    [data.pedidos]
  );

  const filtered = useMemo(() => {
    const base = tab === 'todo' ? activeQueue : doneQueue;
    const q = search.trim().toLowerCase();
    return base
      .filter((p) => {
        if (tab === 'todo' && stepFilter !== 'ALL' && p.costuraEstado !== stepFilter)
          return false;
        if (!q) return true;
        return (
          p.folio.toLowerCase().includes(q) ||
          p.clienteNombre.toLowerCase().includes(q) ||
          p.tituloTrabajo.toLowerCase().includes(q) ||
          (p.responsableCostura || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.fechaEntrega.localeCompare(b.fechaEntrega));
  }, [tab, activeQueue, doneQueue, search, stepFilter]);

  const filteredIds = useMemo(() => filtered.map((p) => p.id), [filtered]);
  const selection = useMultiSelect(filteredIds);

  const totalPaquetes = activeQueue.reduce((s, p) => s + (p.paquetes || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#282829] tracking-tight">
            Costura y empaque{' '}
            <span className="text-neutral-500 font-medium text-base tabular-nums">
              · {activeQueue.length} en confección
            </span>
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Ensamble por tallas, control de calidad, embolsado individual y liberación para entrega.
          </p>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-neutral-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-neutral-500">
            <Scissors className="w-4 h-4 text-[#282829]" />
            <span>En confección</span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-[#282829] tabular-nums">
            {activeQueue.filter((p) => p.costuraEstado === 'En confección').length}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-blue-700">
            <ShieldCheck className="w-4 h-4" />
            <span>Control de calidad</span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-[#282829] tabular-nums">
            {activeQueue.filter((p) => p.costuraEstado === 'Control calidad').length}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-violet-700">
            <PackageCheck className="w-4 h-4" />
            <span>Prendas empacadas</span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-[#282829] tabular-nums">
            {totalPaquetes}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="w-4 h-4" />
            <span>Listos para entrega</span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-[#282829] tabular-nums">
            {doneQueue.length}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar folio, cliente, prenda o costurero..."
              className="w-full min-h-[40px] pl-10 pr-4 py-2 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#282829]"
            />
          </div>

          <div className="inline-flex p-1 bg-[#F6F7F9] rounded-xl self-start">
            <button
              type="button"
              onClick={() => setTab('todo')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'todo' ? 'bg-white text-[#282829] shadow-xs' : 'text-neutral-500'
              }`}
            >
              Por confeccionar ({activeQueue.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('done')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'done' ? 'bg-white text-[#282829] shadow-xs' : 'text-neutral-500'
              }`}
            >
              Terminados ({doneQueue.length})
            </button>
          </div>
        </div>

        {tab === 'todo' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setStepFilter('ALL')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                stepFilter === 'ALL'
                  ? 'bg-[#282829] text-white'
                  : 'bg-[#F6F7F9] text-neutral-600'
              }`}
            >
              Todos
            </button>
            {COSTURA_STEPS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStepFilter(st)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  stepFilter === st
                    ? 'bg-[#282829] text-white'
                    : 'bg-[#F6F7F9] text-neutral-600'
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
        entityLabel="lotes"
      />

      {/* Queue Cards */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-2xl py-12 text-center">
          <Scissors className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#282829]">
            Sin lotes pendientes en Costura y empaque
          </p>
          <p className="text-xs text-neutral-500 mt-1">
            Las órdenes listas de sublimación y corte aparecerán aquí.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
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
                    aria-label={`Seleccionar lote ${ord.folio}`}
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
                  Entrega {formatShortDate(ord.fechaEntrega)} · {ord.cantidad} pzas
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs bg-[#F6F7F9] p-3 rounded-xl">
                <div>
                  <span className="text-neutral-500 block">Desglose de tallas</span>
                  <span className="font-semibold text-[#282829]">{ord.tallasResumen}</span>
                </div>
                <div>
                  <span className="text-neutral-500 block">Responsable de confección</span>
                  <input
                    type="text"
                    value={ord.responsableCostura || ''}
                    onChange={(e) =>
                      updatePedido(ord.id, { responsableCostura: e.target.value })
                    }
                    placeholder="Asignar costurero..."
                    className="mt-0.5 w-full bg-white border border-neutral-200 rounded-lg px-2 py-1 text-xs font-medium text-[#282829]"
                  />
                </div>
                <div>
                  <span className="text-neutral-500 block mb-0.5">Especificaciones</span>
                  {ord.especificaciones &&
                  ord.especificaciones.trim().toLowerCase() !== 'sin observaciones.' &&
                  ord.especificaciones.trim().toLowerCase() !== 'sin observaciones' ? (
                    <span className="inline-flex items-center gap-1 font-bold text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded text-xs uppercase tracking-wide">
                      ⚠️ {ord.especificaciones}
                    </span>
                  ) : (
                    <span className="text-neutral-500 italic text-xs">Sin observaciones.</span>
                  )}
                </div>
              </div>

              {tab === 'todo' &&
                isPrintableTecnica(ord.tecnica) &&
                ord.piezasCortadas < ord.cantidad && (
                  <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span className="tabular-nums">
                      Aviso de corte: solo se registran {ord.piezasCortadas}/{ord.cantidad} piezas cortadas.
                    </span>
                  </div>
                )}

              {tab === 'todo' ? (
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {COSTURA_STEPS.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => updatePedido(ord.id, { costuraEstado: st })}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                          ord.costuraEstado === st
                            ? 'bg-[#282829] text-white border-[#282829]'
                            : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <div className="flex items-center gap-2 bg-[#F6F7F9] px-3 py-1.5 rounded-xl">
                      <span className="text-xs text-neutral-600">Empacadas:</span>
                      <button
                        type="button"
                        onClick={() =>
                          updatePedido(ord.id, {
                            paquetes: Math.max(0, (ord.paquetes || 0) - 1),
                          })
                        }
                        className="w-7 h-7 rounded-lg bg-white border border-neutral-200 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-mono-num text-xs font-bold text-[#282829] min-w-[48px] text-center">
                        {ord.paquetes || 0}/{ord.cantidad}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updatePedido(ord.id, {
                            paquetes: Math.min(ord.cantidad, (ord.paquetes || 0) + 1),
                          })
                        }
                        className="w-7 h-7 rounded-lg bg-white border border-neutral-200 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => cambiarEtapaPedido(ord.id, 'Terminado')}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Terminar y empacar</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-700 font-semibold">
                      Empaque completado ({ord.cantidad}/{ord.cantidad} prendas)
                    </span>
                    <span className="text-neutral-400">·</span>
                    <span className="text-neutral-600 font-medium">Estado: {ord.etapa}</span>
                  </div>
                  {ord.etapa === 'Terminado' && (
                    <button
                      type="button"
                      onClick={() => cambiarEtapaPedido(ord.id, 'Entregado')}
                      className="px-3.5 py-1.5 rounded-xl bg-[#282829] hover:bg-black text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Entregar al cliente</span>
                    </button>
                  )}
                </div>
              )}

              <AnotacionesCard pedido={ord} />
            </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={bulkConfirmOpen}
        title={`Eliminar ${selection.selectedCount} ${
          selection.selectedCount === 1 ? 'lote' : 'lotes'
        }`}
        description={`Se eliminarán permanentemente ${selection.selectedCount} ${
          selection.selectedCount === 1 ? 'lote seleccionado' : 'lotes seleccionados'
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
