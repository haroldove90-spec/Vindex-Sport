import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Layers, Search } from 'lucide-react';
import { AnotacionesCard } from '../components/AnotacionesCard';
import { BulkActionBar } from '../components/BulkActionBar';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useVindexStore } from '../context/VindexStoreContext';
import { useMultiSelect } from '../hooks/useMultiSelect';
import type { EtapaPedido, Pedido } from '../types/vindex';
import { formatShortDate, isPrintableTecnica } from '../utils/formatters';

const PIPELINE_ORDER: EtapaPedido[] = [
  'Diseño',
  'Por imprimir',
  'Sublimación y corte',
  'Producción general',
  'Costura y empaque',
  'Terminado',
  'Entregado',
];

function getNextStage(ord: Pedido): EtapaPedido | null {
  const printable = isPrintableTecnica(ord.tecnica);
  switch (ord.etapa) {
    case 'Diseño':
      return printable ? 'Por imprimir' : 'Producción general';
    case 'Por imprimir':
      return 'Sublimación y corte';
    case 'Sublimación y corte':
      return 'Costura y empaque';
    case 'Producción general':
      return 'Costura y empaque';
    case 'Costura y empaque':
      return 'Terminado';
    case 'Terminado':
      return 'Entregado';
    default:
      return null;
  }
}

function getPrevStage(ord: Pedido): EtapaPedido | null {
  const printable = isPrintableTecnica(ord.tecnica);
  switch (ord.etapa) {
    case 'Por imprimir':
      return 'Diseño';
    case 'Sublimación y corte':
      return 'Por imprimir';
    case 'Producción general':
      return 'Diseño';
    case 'Costura y empaque':
      return printable ? 'Sublimación y corte' : 'Producción general';
    case 'Terminado':
      return 'Costura y empaque';
    case 'Entregado':
      return 'Terminado';
    default:
      return null;
  }
}

export const ProduccionGeneralView: React.FC = () => {
  const { data, cambiarEtapaPedido, deletePedidos } = useVindexStore();
  const [tab, setTab] = useState<'todo' | 'done'>('todo');
  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState<string>('ALL');
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);

  const activeOrders = useMemo(
    () => data.pedidos.filter((p) => p.etapa !== 'Terminado' && p.etapa !== 'Entregado'),
    [data.pedidos]
  );
  const doneOrders = useMemo(
    () => data.pedidos.filter((p) => p.etapa === 'Terminado' || p.etapa === 'Entregado'),
    [data.pedidos]
  );

  const filtered = useMemo(() => {
    const base = tab === 'todo' ? activeOrders : doneOrders;
    const q = search.trim().toLowerCase();
    return base
      .filter((p) => {
        if (areaFilter !== 'ALL' && p.etapa !== areaFilter) return false;
        if (!q) return true;
        return (
          p.folio.toLowerCase().includes(q) ||
          p.clienteNombre.toLowerCase().includes(q) ||
          p.tituloTrabajo.toLowerCase().includes(q) ||
          p.tecnica.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.fechaEntrega.localeCompare(b.fechaEntrega));
  }, [tab, activeOrders, doneOrders, search, areaFilter]);

  const filteredIds = useMemo(() => filtered.map((p) => p.id), [filtered]);
  const selection = useMultiSelect(filteredIds);

  const advanceNextStage = (ord: Pedido) => {
    const next = getNextStage(ord);
    if (next) cambiarEtapaPedido(ord.id, next);
  };

  const revertPrevStage = (ord: Pedido) => {
    const prev = getPrevStage(ord);
    if (prev) cambiarEtapaPedido(ord.id, prev);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#282829] tracking-tight">
            Producción general{' '}
            <span className="text-neutral-500 font-medium text-base tabular-nums">
              · {activeOrders.length} activas
            </span>
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Tablero maestro de todas las órdenes en piso, técnicas y avances hacia entrega.
          </p>
        </div>
      </div>

      {/* Area Breakdown */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {(
          [
            { label: 'En Diseño', stage: 'Diseño' },
            { label: 'Por imprimir', stage: 'Por imprimir' },
            { label: 'Sublimación y corte', stage: 'Sublimación y corte' },
            { label: 'Producción general', stage: 'Producción general' },
            { label: 'Costura y empaque', stage: 'Costura y empaque' },
          ] as const
        ).map((item) => {
          const items = data.pedidos.filter((p) => p.etapa === item.stage);
          const piezas = items.reduce((s, p) => s + p.cantidad, 0);
          return (
            <button
              key={item.stage}
              type="button"
              onClick={() =>
                setAreaFilter((prev) => (prev === item.stage ? 'ALL' : item.stage))
              }
              className={`text-left rounded-2xl p-4 border transition-colors cursor-pointer ${
                areaFilter === item.stage
                  ? 'bg-[#282829] text-white border-[#282829]'
                  : 'bg-white text-[#282829] border-neutral-200 hover:border-[#282829]'
              }`}
            >
              <div
                className={`text-xs font-medium ${
                  areaFilter === item.stage ? 'text-neutral-300' : 'text-neutral-500'
                }`}
              >
                {item.label}
              </div>
              <div className="mt-2 font-display text-2xl font-bold tabular-nums">
                {items.length}
              </div>
              <div
                className={`text-[11px] mt-0.5 tabular-nums ${
                  areaFilter === item.stage ? 'text-neutral-300' : 'text-neutral-400'
                }`}
              >
                {piezas} piezas totales
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar folio, cliente, técnica o trabajo..."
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
              En proceso ({activeOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('done')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'done' ? 'bg-white text-[#282829] shadow-xs' : 'text-neutral-500'
              }`}
            >
              Terminados ({doneOrders.length})
            </button>
          </div>
        </div>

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
        entityLabel="órdenes"
      />

      {/* Cards */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-2xl py-12 text-center">
          <Layers className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#282829]">Sin órdenes en esta vista</p>
          <p className="text-xs text-neutral-500 mt-1">
            Prueba cambiando el filtro de área o crea un nuevo pedido.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((ord) => {
            const stageIdx = PIPELINE_ORDER.indexOf(ord.etapa);
            const pct = Math.round(((stageIdx + 1) / PIPELINE_ORDER.length) * 100);
            const checked = selection.isSelected(ord.id);
            return (
              <div
                key={ord.id}
                className={`bg-white border rounded-2xl p-4 sm:p-5 space-y-3.5 transition-colors ${
                  checked ? 'border-[#282829] ring-1 ring-[#282829]' : 'border-neutral-200'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => selection.toggle(ord.id)}
                      aria-label={`Seleccionar orden ${ord.folio}`}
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
                    Entrega {formatShortDate(ord.fechaEntrega)} · {ord.cantidad} pzas · {ord.tecnica}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#282829]">
                      Etapa actual: {ord.etapa}
                    </span>
                    <span className="font-mono-num text-neutral-500">{pct}%</span>
                  </div>
                  <div className="w-full h-2 bg-[#F1F2F4] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#282829] rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {tab === 'todo' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="text-xs text-neutral-500">{ord.tallasResumen}</span>
                    <div className="flex flex-wrap items-center gap-2">
                      {getPrevStage(ord) && (
                        <button
                          type="button"
                          onClick={() => revertPrevStage(ord)}
                          className="min-h-[38px] px-3 py-2 rounded-xl border border-neutral-200 bg-white text-[#282829] text-xs font-semibold hover:bg-neutral-50 flex items-center gap-1.5 cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>Regresar a {getPrevStage(ord)}</span>
                        </button>
                      )}
                      {getNextStage(ord) && (
                        <button
                          type="button"
                          onClick={() => advanceNextStage(ord)}
                          className="min-h-[38px] px-4 py-2 rounded-xl bg-[#282829] text-white text-xs font-semibold hover:bg-black flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>Avanzar a {getNextStage(ord)}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {tab === 'done' && (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{ord.etapa}</span>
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
          selection.selectedCount === 1 ? 'orden' : 'órdenes'
        }`}
        description={`Se eliminarán permanentemente ${selection.selectedCount} ${
          selection.selectedCount === 1 ? 'orden seleccionada' : 'órdenes seleccionadas'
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
