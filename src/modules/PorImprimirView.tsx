import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Layers,
  Printer,
  Search,
} from 'lucide-react';
import { AnotacionesCard } from '../components/AnotacionesCard';
import { BulkActionBar } from '../components/BulkActionBar';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ImageViewerModal } from '../components/ImageViewerModal';
import { useVindexStore } from '../context/VindexStoreContext';
import { useMultiSelect } from '../hooks/useMultiSelect';
import { formatShortDate, getLocalDateOffsetIso, getLocalTodayIso } from '../utils/formatters';

export const PorImprimirView: React.FC = () => {
  const { data, marcarImpreso, deletePedidos } = useVindexStore();
  const [search, setSearch] = useState('');
  const [techFilter, setTechFilter] = useState('ALL');
  const [rolloDraft, setRolloDraft] = useState<Record<string, string>>({});
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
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

  const todayIso = getLocalTodayIso();
  const tomorrowIso = getLocalDateOffsetIso(1);

  const pendingOrders = useMemo(
    () =>
      data.pedidos.filter(
        (p) => p.etapa === 'Por imprimir'
      ),
    [data.pedidos]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pendingOrders
      .filter((p) => {
        if (techFilter !== 'ALL' && p.tecnica !== techFilter) return false;
        if (!q) return true;
        return (
          p.folio.toLowerCase().includes(q) ||
          p.clienteNombre.toLowerCase().includes(q) ||
          p.tituloTrabajo.toLowerCase().includes(q) ||
          p.productoNombre.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.fechaEntrega.localeCompare(b.fechaEntrega));
  }, [pendingOrders, search, techFilter]);

  const filteredIds = useMemo(() => filtered.map((p) => p.id), [filtered]);
  const selection = useMultiSelect(filteredIds);

  const overdueCount = pendingOrders.filter((p) => p.fechaEntrega < todayIso).length;
  const urgentCount = pendingOrders.filter(
    (p) => p.fechaEntrega === todayIso || p.fechaEntrega === tomorrowIso
  ).length;
  const totalPiezas = pendingOrders.reduce((s, p) => s + p.cantidad, 0);
  const techniques = Array.from(new Set(pendingOrders.map((p) => p.tecnica)));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#282829] tracking-tight">
          Por imprimir{' '}
          <span className="text-neutral-500 font-medium text-base tabular-nums">
            · {pendingOrders.length} pendientes
          </span>
        </h1>
        <p className="text-sm text-neutral-500 mt-0.5">
          Trabajos liberados desde Diseño listos para plotter. Al marcarlos como impresos pasan a Impreso y Sublimación y corte.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-neutral-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-neutral-500">
            <Printer className="w-4 h-4 text-[#282829]" />
            <span>Pendientes</span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-[#282829] tabular-nums">
            {pendingOrders.length}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-amber-700">
            <Clock className="w-4 h-4" />
            <span>Entregan hoy o mañana</span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-[#282829] tabular-nums">
            {urgentCount}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-red-600">
            <AlertCircle className="w-4 h-4" />
            <span>Atrasados</span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-[#282829] tabular-nums">
            {overdueCount}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-blue-700">
            <Layers className="w-4 h-4" />
            <span>Piezas por imprimir</span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-[#282829] tabular-nums">
            {totalPiezas}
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
            placeholder="Buscar por folio, cliente, trabajo o producto..."
            className="w-full min-h-[40px] pl-10 pr-4 py-2 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#282829]"
          />
        </div>

        {techniques.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-neutral-400 uppercase">Técnica:</span>
            <button
              type="button"
              onClick={() => setTechFilter('ALL')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                techFilter === 'ALL' ? 'bg-[#282829] text-white' : 'bg-[#F6F7F9] text-neutral-600'
              }`}
            >
              Todas ({pendingOrders.length})
            </button>
            {techniques.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTechFilter(t)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  techFilter === t ? 'bg-[#282829] text-white' : 'bg-[#F6F7F9] text-neutral-600'
                }`}
              >
                {t}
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

      {/* Job Cards */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-2xl py-12 text-center">
          <Printer className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#282829]">No hay trabajos por imprimir</p>
          <p className="text-xs text-neutral-500 mt-1">
            Cuando Diseño libere un arte listo, aparecerá automáticamente en esta cola.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((ord) => {
            const rolloValue = rolloDraft[ord.id] ?? ord.rolloPapel;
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
                  <div className="text-xs font-medium text-neutral-500 tabular-nums">
                    Entrega {formatShortDate(ord.fechaEntrega)} · {ord.horaEntrega} · {ord.cantidad} pzas
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs bg-[#F6F7F9] p-3 rounded-xl">
                  <div>
                    <span className="text-neutral-500 block">Producto y técnica</span>
                    <span className="font-semibold text-[#282829]">
                      {ord.productoNombre} · {ord.tecnica}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500 block">Tallas</span>
                    <span className="font-semibold text-[#282829]">{ord.tallasResumen}</span>
                  </div>
                  <div>
                    <span className="text-neutral-500 block mb-0.5">Artes listos para impresión</span>
                    {(ord.disenoArchivos || []).length === 0 ? (
                      <span className="font-semibold text-neutral-400">Arte validado</span>
                    ) : (
                      <div className="flex flex-wrap gap-1 mt-0.5">
                        {ord.disenoArchivos.map((file, idx) => {
                          const isLink = file.includes('http://') || file.includes('https://');
                          const url = isLink
                            ? file.includes('|')
                              ? file.split('|')[1].trim()
                              : file
                            : '#';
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
                                  <img src={currentImgUrl} alt="Arte" className="w-3.5 h-3.5 rounded object-cover" />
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
                          ) : (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded bg-white border border-neutral-200 text-[#282829] font-medium text-[11px]"
                            >
                              {file}
                            </span>
                          );
                        })}
                      </div>
                    )}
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

                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex-1 max-w-md">
                    <label className="block text-[11px] font-semibold text-neutral-500 mb-1">
                      Rollo / Papel / Perfil de impresión
                    </label>
                    <input
                      type="text"
                      value={rolloValue}
                      onChange={(e) =>
                        setRolloDraft((prev) => ({ ...prev, [ord.id]: e.target.value }))
                      }
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-neutral-200 text-xs sm:text-sm focus:outline-none focus:border-[#282829]"
                      placeholder="Ej. Rollo 1.60m · 100g"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      marcarImpreso(ord.id, rolloValue);
                      setRolloDraft((prev) => {
                        const copy = { ...prev };
                        delete copy[ord.id];
                        return copy;
                      });
                    }}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Marcar como impreso</span>
                  </button>
                </div>

                <AnotacionesCard pedido={ord} />
              </div>
            );
          })}
        </div>
      )}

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
