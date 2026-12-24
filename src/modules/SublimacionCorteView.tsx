import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  Flame,
  Layers,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Scissors,
  Search,
} from 'lucide-react';
import { AnotacionesCard } from '../components/AnotacionesCard';
import { BulkActionBar } from '../components/BulkActionBar';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ImageViewerModal } from '../components/ImageViewerModal';
import { ReprintModal } from '../components/ReprintModal';
import { useVindexStore } from '../context/VindexStoreContext';
import { useMultiSelect } from '../hooks/useMultiSelect';
import type { Pedido, SublimacionEstado } from '../types/vindex';
import { formatDateTime, formatShortDate, isPrintableTecnica } from '../utils/formatters';

const SUB_STEPS: SublimacionEstado[] = ['Impreso', 'En plancha', 'En corte', 'Listo'];

export const SublimacionCorteView: React.FC = () => {
  const { data, updatePedido, cambiarEtapaPedido, regresarAPorImprimir, deletePedidos } =
    useVindexStore();
  const [tab, setTab] = useState<'todo' | 'done'>('todo');
  const [search, setSearch] = useState('');
  const [stepFilter, setStepFilter] = useState<string>('ALL');
  const [reprintOrder, setReprintOrder] = useState<Pedido | null>(null);
  const [viewerData, setViewerData] = useState<{
    open: boolean;
    images: string[];
    initialIndex: number;
    orderInfo?: { folio: string; cliente: string; trabajo: string };
  }>({
    open: false,
    images: [],
    initialIndex: 0,
  });
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);

  const pendingPrintCount = useMemo(
    () => data.pedidos.filter((p) => p.etapa === 'Por imprimir').length,
    [data.pedidos]
  );

  const activeInArea = useMemo(
    () => data.pedidos.filter((p) => p.etapa === 'Sublimación y corte'),
    [data.pedidos]
  );

  const finishedInArea = useMemo(
    () =>
      data.pedidos.filter(
        (p) =>
          isPrintableTecnica(p.tecnica) &&
          (p.etapa === 'Producción general' ||
            p.etapa === 'Costura y empaque' ||
            p.etapa === 'Terminado' ||
            p.etapa === 'Entregado')
      ),
    [data.pedidos]
  );

  const filtered = useMemo(() => {
    const base = tab === 'todo' ? activeInArea : finishedInArea;
    const q = search.trim().toLowerCase();
    return base
      .filter((p) => {
        if (tab === 'todo' && stepFilter !== 'ALL' && p.sublimacionEstado !== stepFilter)
          return false;
        if (!q) return true;
        return (
          p.folio.toLowerCase().includes(q) ||
          p.clienteNombre.toLowerCase().includes(q) ||
          p.tituloTrabajo.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.fechaEntrega.localeCompare(b.fechaEntrega));
  }, [tab, activeInArea, finishedInArea, search, stepFilter]);

  const filteredIds = useMemo(() => filtered.map((p) => p.id), [filtered]);
  const selection = useMultiSelect(filteredIds);

  const totalPiezasCortadas = activeInArea.reduce((s, p) => s + (p.piezasCortadas || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#282829] tracking-tight">
            Sublimación y corte{' '}
            <span className="text-neutral-500 font-medium text-base tabular-nums">
              · {activeInArea.length} en proceso
            </span>
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Control de plotter, calandra/plancha térmica y corte textil por orden.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-neutral-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-neutral-500">
            <Printer className="w-4 h-4 text-[#282829]" />
            <span>Por imprimir / Impreso</span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-[#282829] tabular-nums">
            {
              activeInArea.filter(
                (p) => p.sublimacionEstado === 'Por imprimir' || p.sublimacionEstado === 'Impreso'
              ).length
            }
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-amber-700">
            <Flame className="w-4 h-4" />
            <span>En plancha térmica</span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-[#282829] tabular-nums">
            {activeInArea.filter((p) => p.sublimacionEstado === 'En plancha').length}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-blue-700">
            <Scissors className="w-4 h-4" />
            <span>En corte / Piezas cortadas</span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-[#282829] tabular-nums">
            {totalPiezasCortadas} pzas
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
            <Layers className="w-4 h-4" />
            <span>Pendientes en Por imprimir</span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-[#282829] tabular-nums">
            {pendingPrintCount}
          </div>
        </div>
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
              placeholder="Buscar folio, cliente o prenda..."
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
              En taller ({activeInArea.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('done')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'done' ? 'bg-white text-[#282829] shadow-xs' : 'text-neutral-500'
              }`}
            >
              Completados ({finishedInArea.length})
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
            {SUB_STEPS.map((st) => (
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
        entityLabel="órdenes"
      />

      {/* Orders List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-2xl py-12 text-center">
          <Flame className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#282829]">
            Sin órdenes en Sublimación y corte
          </p>
          <p className="text-xs text-neutral-500 mt-1">
            Las órdenes liberadas desde Diseño aparecerán aquí automáticamente.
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
                  Entrega {formatShortDate(ord.fechaEntrega)} · {ord.cantidad} pzas
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs bg-[#F6F7F9] p-3 rounded-xl">
                <div>
                  <span className="text-neutral-500 block">Parámetros de plancha</span>
                  <span className="font-semibold text-[#282829]">{ord.temperatura}</span>
                </div>
                <div>
                  <span className="text-neutral-500 block">Papel / Insumo</span>
                  <span className="font-semibold text-[#282829]">{ord.rolloPapel}</span>
                </div>
                <div>
                  <span className="text-neutral-500 block">Tallas / Impreso</span>
                  <span className="font-semibold text-[#282829]">
                    {ord.tallasResumen}
                    {ord.fechaImpresion ? ` · ${formatDateTime(ord.fechaImpresion)}` : ''}
                  </span>
                </div>
              </div>

              {ord.especificaciones &&
                ord.especificaciones.trim().toLowerCase() !== 'sin observaciones.' &&
                ord.especificaciones.trim().toLowerCase() !== 'sin observaciones' && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs font-bold leading-snug">
                    <span className="text-red-600 font-extrabold uppercase shrink-0">⚠️ Característica / Detalle:</span>
                    <span className="break-words font-black text-red-600 uppercase tracking-wide">{ord.especificaciones}</span>
                  </div>
                )}

              {(ord.disenoArchivos || []).length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="text-[11px] font-semibold text-neutral-400 uppercase">
                    Muestras / Artes:
                  </span>
                  {ord.disenoArchivos.map((file, idx) => {
                    const isLink = file.includes('http://') || file.includes('https://');
                    const url = isLink ? (file.includes('|') ? file.split('|')[1].trim() : file) : '#';
                    const label = file.includes('|') ? file.split('|')[0].trim() : file;
                    const isDataImage = file.startsWith('data:image/');
                    const isHttpImage = isLink && /\.(png|jpe?g|webp|gif|svg)($|\?)/i.test(url);

                    if (isDataImage || isHttpImage) {
                      const allImages = ord.disenoArchivos.filter(
                        (f) =>
                          f.startsWith('data:image/') ||
                          /\.(png|jpe?g|webp|gif|svg)($|\?)/i.test(f.split('|')[1]?.trim() || f)
                      );
                      const currentImgUrl = isLink ? url : file;
                      const imgIdx = allImages.indexOf(file);

                      return (
                        <div
                          key={idx}
                          className="inline-flex items-center rounded bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold overflow-hidden group shadow-2xs"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setViewerData({
                                open: true,
                                images: allImages.map((f) =>
                                  f.includes('http://') || f.includes('https://')
                                    ? f.includes('|')
                                      ? f.split('|')[1].trim()
                                      : f
                                    : f
                                ),
                                initialIndex: imgIdx >= 0 ? imgIdx : 0,
                                orderInfo: {
                                  folio: ord.folio,
                                  cliente: ord.clienteNombre,
                                  trabajo: ord.tituloTrabajo,
                                },
                              })
                            }
                            className="px-2 py-0.5 hover:bg-rose-100 flex items-center gap-1 cursor-pointer transition-colors"
                            title="Ver en pantalla completa"
                          >
                            <img src={currentImgUrl} alt="Muestra" className="w-3.5 h-3.5 rounded object-cover" />
                            <span>Muestra #{idx + 1}</span>
                            <Eye className="w-3 h-3 text-rose-500 opacity-70 group-hover:opacity-100" />
                          </button>
                          <button
                            type="button"
                            onClick={async (e) => {
                              e.stopPropagation();
                              try {
                                if (currentImgUrl.startsWith('data:')) {
                                  const link = document.createElement('a');
                                  link.href = currentImgUrl;
                                  link.download = `${ord.folio}_muestra_${idx + 1}.png`;
                                  document.body.appendChild(link);
                                  link.click();
                                  document.body.removeChild(link);
                                  return;
                                }
                                const res = await fetch(currentImgUrl);
                                const blob = await res.blob();
                                const blobUrl = URL.createObjectURL(blob);
                                const link = document.createElement('a');
                                link.href = blobUrl;
                                link.download = `${ord.folio}_muestra_${idx + 1}.png`;
                                document.body.appendChild(link);
                                link.click();
                                document.body.removeChild(link);
                                URL.revokeObjectURL(blobUrl);
                              } catch {
                                window.open(currentImgUrl, '_blank');
                              }
                            }}
                            className="p-1 border-l border-rose-200 text-rose-600 hover:bg-rose-200 hover:text-rose-900 transition-colors cursor-pointer"
                            title="Descargar imagen"
                          >
                            <Download className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    }

                    return isLink ? (
                      <a
                        key={idx}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-0.5 rounded bg-white border border-neutral-200 text-blue-700 hover:underline inline-flex items-center gap-1 font-semibold text-[11px]"
                      >
                        <span>{label}</span>
                      </a>
                    ) : null;
                  })}
                </div>
              )}

              {tab === 'todo' ? (
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Step Selector */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {SUB_STEPS.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => updatePedido(ord.id, { sublimacionEstado: st })}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                          ord.sublimacionEstado === st
                            ? 'bg-[#282829] text-white border-[#282829]'
                            : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>

                  {/* Cut Pieces Counter + Release */}
                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <div className="flex items-center gap-2 bg-[#F6F7F9] px-3 py-1.5 rounded-xl">
                      <span className="text-xs text-neutral-600">Cortadas:</span>
                      <button
                        type="button"
                        onClick={() =>
                          updatePedido(ord.id, {
                            piezasCortadas: Math.max(0, (ord.piezasCortadas || 0) - 1),
                          })
                        }
                        className="w-7 h-7 rounded-lg bg-white border border-neutral-200 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-mono-num text-xs font-bold text-[#282829] min-w-[48px] text-center">
                        {ord.piezasCortadas || 0}/{ord.cantidad}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updatePedido(ord.id, {
                            piezasCortadas: Math.min(ord.cantidad, (ord.piezasCortadas || 0) + 1),
                          })
                        }
                        className="w-7 h-7 rounded-lg bg-white border border-neutral-200 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setReprintOrder(ord)}
                      className="min-h-[40px] px-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-[#282829] hover:bg-neutral-50 flex items-center gap-1.5 cursor-pointer"
                      title="Regresar a cola Por imprimir"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reimprimir</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => cambiarEtapaPedido(ord.id, 'Costura y empaque')}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Pasar a Costura</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-emerald-700 font-semibold">
                    Sublimado y corte completado ({ord.cantidad}/{ord.cantidad} pzas)
                  </span>
                  <span className="text-neutral-500">Etapa actual: {ord.etapa}</span>
                </div>
              )}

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

      {/* Full-screen Image Viewer / Lightbox Modal */}
      <ImageViewerModal
        open={viewerData.open}
        onClose={() => setViewerData((prev) => ({ ...prev, open: false }))}
        images={viewerData.images}
        initialIndex={viewerData.initialIndex}
        orderInfo={viewerData.orderInfo}
      />
    </div>
  );
};
