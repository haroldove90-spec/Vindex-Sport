import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Link2,
  Loader2,
  Palette,
  Plus,
  Search,
  Trash2,
  Upload,
  UploadCloud,
  X,
} from 'lucide-react';
import { AnotacionesCard } from '../components/AnotacionesCard';
import { BulkActionBar } from '../components/BulkActionBar';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ImageViewerModal } from '../components/ImageViewerModal';
import { useVindexStore } from '../context/VindexStoreContext';
import { useMultiSelect } from '../hooks/useMultiSelect';
import type { Pedido } from '../types/vindex';
import {
  formatShortDate,
  getLocalDateOffsetIso,
  getLocalTodayIso,
  isPrintableTecnica,
} from '../utils/formatters';
import { compressImageFile } from '../utils/imageCompressor';

export const DisenoView: React.FC = () => {
  const { data, updatePedido, cambiarEtapaPedido, deletePedidos } = useVindexStore();
  const [tab, setTab] = useState<'todo' | 'done'>('todo');
  const [search, setSearch] = useState('');
  const [techFilter, setTechFilter] = useState('ALL');
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [arteModalOrder, setArteModalOrder] = useState<Pedido | null>(null);
  const [arteUrl, setArteUrl] = useState('');
  const [arteLabel, setArteLabel] = useState('');
  const [disenoUploadProgress, setDisenoUploadProgress] = useState<{
    name: string;
    size: string;
    progress: number;
    status: 'uploading' | 'completed';
  } | null>(null);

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

  const todoOrders = useMemo(
    () => data.pedidos.filter((p) => p.etapa === 'Diseño'),
    [data.pedidos]
  );
  const doneOrders = useMemo(
    () => data.pedidos.filter((p) => p.etapa !== 'Diseño'),
    [data.pedidos]
  );

  const overdueCount = todoOrders.filter((p) => p.fechaEntrega < todayIso).length;
  const urgentCount = todoOrders.filter(
    (p) => p.fechaEntrega === todayIso || p.fechaEntrega === tomorrowIso
  ).length;
  const missingDesignCount = todoOrders.filter((p) => p.disenosSubidos === 0).length;

  const list = useMemo(() => {
    const base = tab === 'todo' ? todoOrders : doneOrders;
    const q = search.trim().toLowerCase();
    return base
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
  }, [tab, todoOrders, doneOrders, search, techFilter]);

  const listIds = useMemo(() => list.map((p) => p.id), [list]);
  const selection = useMultiSelect(listIds);

  const handleAddArteLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!arteModalOrder || !arteUrl.trim()) return;
    const cleanUrl = arteUrl.trim();
    const entry = arteLabel.trim() ? `${arteLabel.trim()} | ${cleanUrl}` : cleanUrl;
    const currentFiles = arteModalOrder.disenoArchivos || [];
    const nextFiles = [...currentFiles, entry];
    updatePedido(arteModalOrder.id, {
      disenoArchivos: nextFiles,
      disenosSubidos: nextFiles.length,
    });
    setArteModalOrder({
      ...arteModalOrder,
      disenoArchivos: nextFiles,
      disenosSubidos: nextFiles.length,
    });
    setArteUrl('');
    setArteLabel('');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!arteModalOrder || !e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    const sizeFormatted =
      file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;

    setDisenoUploadProgress({
      name: file.name,
      size: sizeFormatted,
      progress: 20,
      status: 'uploading',
    });

    const progressTimer = setInterval(() => {
      setDisenoUploadProgress((prev) => {
        if (!prev || prev.status !== 'uploading') return prev;
        const next = Math.min(92, prev.progress + 15);
        return { ...prev, progress: next };
      });
    }, 85);

    try {
      const dataUrl = await compressImageFile(file);
      clearInterval(progressTimer);
      const currentFiles = arteModalOrder.disenoArchivos || [];
      const nextFiles = [...currentFiles, dataUrl];

      setDisenoUploadProgress({
        name: file.name,
        size: sizeFormatted,
        progress: 100,
        status: 'completed',
      });

      updatePedido(arteModalOrder.id, {
        disenoArchivos: nextFiles,
        disenosSubidos: nextFiles.length,
      });
      setArteModalOrder({
        ...arteModalOrder,
        disenoArchivos: nextFiles,
        disenosSubidos: nextFiles.length,
      });

      setTimeout(() => {
        setDisenoUploadProgress(null);
      }, 2500);
    } catch {
      clearInterval(progressTimer);
      setDisenoUploadProgress(null);
    }
    e.target.value = '';
  };

  const handleRemoveArte = (indexToRemove: number) => {
    if (!arteModalOrder) return;
    const currentFiles = arteModalOrder.disenoArchivos || [];
    const nextFiles = currentFiles.filter((_: string, idx: number) => idx !== indexToRemove);
    updatePedido(arteModalOrder.id, {
      disenoArchivos: nextFiles,
      disenosSubidos: nextFiles.length,
    });
    setArteModalOrder({
      ...arteModalOrder,
      disenoArchivos: nextFiles,
      disenosSubidos: nextFiles.length,
    });
  };

  const handleFinishDesign = (id: string, tecnica: string) => {
    const target = isPrintableTecnica(tecnica) ? 'Por imprimir' : 'Producción general';
    cambiarEtapaPedido(id, target);
  };

  const techniques = Array.from(new Set(todoOrders.map((o) => o.tecnica)));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#282829] tracking-tight">
            Diseño{' '}
            <span className="text-neutral-500 font-medium text-base tabular-nums">
              · {todoOrders.length} por hacer
            </span>
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Sube los diseños finales de cada producto y envíalos a Por imprimir o Producción general.
          </p>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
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
          <div className="flex items-center gap-2 text-xs font-medium text-amber-600">
            <Clock className="w-4 h-4" />
            <span>Entregan hoy o mañana</span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-[#282829] tabular-nums">
            {urgentCount}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-violet-600">
            <Upload className="w-4 h-4" />
            <span>Sin diseño subido</span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-[#282829] tabular-nums">
            {missingDesignCount}
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-600">
            <CheckCircle2 className="w-4 h-4" />
            <span>Liberados</span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-[#282829] tabular-nums">
            {doneOrders.length}
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por folio, cliente, trabajo o producto..."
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
              Por hacer ({todoOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('done')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'done' ? 'bg-white text-[#282829] shadow-xs' : 'text-neutral-500'
              }`}
            >
              Hechos ({doneOrders.length})
            </button>
          </div>
        </div>

        {techniques.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-semibold text-neutral-400 uppercase">Técnica:</span>
            <button
              type="button"
              onClick={() => setTechFilter('ALL')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                techFilter === 'ALL'
                  ? 'bg-[#282829] text-white'
                  : 'bg-[#F6F7F9] text-neutral-600'
              }`}
            >
              Todas ({todoOrders.length})
            </button>
            {techniques.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTechFilter(t)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  techFilter === t
                    ? 'bg-[#282829] text-white'
                    : 'bg-[#F6F7F9] text-neutral-600'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        )}

        {listIds.length > 0 && (
          <div className="pt-2 border-t border-neutral-100">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={selection.allSelected(listIds)}
                onChange={() => selection.toggleAll(listIds)}
                className="w-4 h-4 accent-[#282829] rounded cursor-pointer"
              />
              <span>Seleccionar visibles ({listIds.length})</span>
            </label>
          </div>
        )}
      </div>

      <BulkActionBar
        selectedCount={selection.selectedCount}
        visibleCount={listIds.length}
        allVisibleSelected={selection.allSelected(listIds)}
        onSelectAllVisible={() => selection.toggleAll(listIds)}
        onClear={selection.clear}
        onDelete={() => setBulkConfirmOpen(true)}
        entityLabel="trabajos"
      />

      {/* Queue List */}
      {list.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-2xl py-12 text-center">
          <Palette className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#282829]">
            {tab === 'todo' ? 'No tienes diseños pendientes' : 'No hay diseños terminados aún'}
          </p>
          <p className="text-xs text-neutral-500 mt-1">
            Cuando ingrese un nuevo pedido en etapa de Diseño aparecerá aquí.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((ord) => {
            const checked = selection.isSelected(ord.id);
            return (
            <div
              key={ord.id}
              className={`bg-white border rounded-2xl p-4 sm:p-5 space-y-3 transition-colors ${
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
                  <span className="text-neutral-600">{ord.tituloTrabajo}</span>
                </div>
                <div className="text-xs font-medium text-neutral-500 tabular-nums">
                  Entrega {formatShortDate(ord.fechaEntrega)} · {ord.horaEntrega}
                </div>
              </div>

              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-semibold text-sm text-[#282829]">
                    {ord.productoNombre}
                  </div>
                  <div className="text-xs text-neutral-500">
                    {ord.tecnica} · {ord.cantidad} pzas · {ord.tallasResumen}
                  </div>
                  {ord.especificaciones && (
                    <div className="pt-1">
                      {ord.especificaciones.trim().toLowerCase() === 'sin observaciones.' || ord.especificaciones.trim().toLowerCase() === 'sin observaciones' ? (
                        <div className="text-xs text-neutral-400 italic">Sin observaciones.</div>
                      ) : (
                        <div className="inline-flex items-start gap-1.5 px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs font-bold shadow-2xs leading-snug">
                          <span className="text-red-600 font-black uppercase shrink-0">⚠️ Característica / Detalle:</span>
                          <span className="break-words font-black text-red-600 uppercase tracking-wide">{ord.especificaciones}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Uploaded Files Chips */}
                {(ord.disenoArchivos || []).length > 0 && (
                  <div className="pt-1">
                    <span className="text-[11px] font-semibold text-neutral-400 uppercase block mb-1">
                      Artes y enlaces adjuntos:
                    </span>
                    <div className="flex flex-wrap gap-2">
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
                        const isImage = isDataImage || isHttpImage;

                        if (isImage) {
                          const allOrderImages = (ord.disenoArchivos || []).filter(
                            (f) =>
                              f.startsWith('data:image/') ||
                              /\.(png|jpe?g|webp|gif|svg)($|\?)/i.test(f.split('|')[1]?.trim() || f)
                          );
                          const currentImgUrl = isLink ? url : file;
                          const imgIdx = allOrderImages.indexOf(file);

                          return (
                            <div
                              key={idx}
                              className="inline-flex items-center rounded-lg border border-rose-200 bg-rose-50/80 hover:bg-rose-100/90 transition-colors shadow-2xs group"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setViewerData({
                                    open: true,
                                    images: allOrderImages.map((f) => {
                                      const u =
                                        f.includes('http://') || f.includes('https://')
                                          ? f.includes('|')
                                            ? f.split('|')[1].trim()
                                            : f
                                          : f;
                                      return u;
                                    }),
                                    initialIndex: imgIdx >= 0 ? imgIdx : 0,
                                    orderInfo: {
                                      folio: ord.folio,
                                      cliente: ord.clienteNombre,
                                      trabajo: ord.tituloTrabajo,
                                    },
                                  })
                                }
                                className="px-2.5 py-1 text-xs font-bold text-rose-700 inline-flex items-center gap-1.5 cursor-pointer hover:text-rose-900"
                                title="Clic para ver en pantalla completa / grande"
                              >
                                <img
                                  src={currentImgUrl}
                                  alt="Muestra"
                                  className="w-4 h-4 rounded object-cover border border-rose-300 group-hover:scale-110 transition-transform"
                                />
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
                                className="p-1.5 border-l border-rose-200 text-rose-600 hover:bg-rose-200 hover:text-rose-900 transition-colors cursor-pointer"
                                title="Descargar imagen a tu equipo"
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
                            className="px-2.5 py-1 rounded-lg border border-neutral-200 bg-[#F6F7F9] hover:bg-white text-xs font-medium text-[#282829] inline-flex items-center gap-1.5 transition-colors"
                          >
                            <ExternalLink className="w-3 h-3 text-neutral-400 shrink-0" />
                            <span className="truncate max-w-[200px]">{label}</span>
                          </a>
                        ) : (
                          <span
                            key={idx}
                            className="px-2.5 py-1 rounded-lg border border-neutral-200 bg-[#F6F7F9] text-xs font-medium text-[#282829] inline-flex items-center gap-1.5"
                          >
                            <FileText className="w-3 h-3 text-neutral-400 shrink-0" />
                            <span className="truncate max-w-[200px]">{file}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                {tab === 'todo' ? (
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setArteModalOrder(ord)}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs font-semibold hover:bg-amber-100 flex items-center gap-2 cursor-pointer"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span className="tabular-nums">
                        Adjuntar arte / enlace ({ord.disenosSubidos}/{ord.disenosRequeridos})
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleFinishDesign(ord.id, ord.tecnica)}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Check className="w-4 h-4" />
                      <span>Terminar diseño</span>
                    </button>
                  </div>
                ) : (
                  <div className="text-xs font-semibold text-emerald-700 shrink-0">
                    En etapa: {ord.etapa}
                  </div>
                )}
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

      {/* Arte & Link Manager Modal */}
      {arteModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
              <div>
                <h3 className="font-display text-base font-bold text-[#282829]">
                  Artes de {arteModalOrder.folio}
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5 truncate max-w-xs">
                  {arteModalOrder.tituloTrabajo} · {arteModalOrder.clienteNombre}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setArteModalOrder(null)}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Product Specifications Highlight */}
              {arteModalOrder.especificaciones &&
                arteModalOrder.especificaciones.trim().toLowerCase() !== 'sin observaciones.' &&
                arteModalOrder.especificaciones.trim().toLowerCase() !== 'sin observaciones' && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs">
                    <span className="text-red-600 font-extrabold text-sm shrink-0">⚠️</span>
                    <div className="min-w-0 flex-1">
                      <span className="font-extrabold text-red-700 uppercase tracking-wide block text-[11px]">
                        Características / Especificaciones del producto:
                      </span>
                      <span className="font-black text-red-600 uppercase tracking-wide mt-0.5 block break-words">
                        {arteModalOrder.especificaciones}
                      </span>
                    </div>
                  </div>
                )}

              {/* Add by URL */}
              <form onSubmit={handleAddArteLink} className="space-y-2.5">
                <label className="block text-xs font-bold text-[#282829] flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Enlace externo (Google Drive, Dropbox, Canva, Figma)</span>
                </label>
                <input
                  type="url"
                  value={arteUrl}
                  onChange={(e) => setArteUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#282829]"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={arteLabel}
                    onChange={(e) => setArteLabel(e.target.value)}
                    placeholder="Etiqueta opcional (ej. Frente y Espalda v2)"
                    className="flex-1 px-3 py-2 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#282829]"
                  />
                  <button
                    type="submit"
                    disabled={!arteUrl.trim()}
                    className="px-3.5 py-2 rounded-xl bg-[#282829] text-white text-xs font-semibold hover:bg-black disabled:bg-neutral-200 disabled:text-neutral-400 flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar</span>
                  </button>
                </div>
              </form>

              {/* Add by File Upload */}
              <div className="pt-2 border-t border-neutral-100 space-y-2">
                <label className="block text-xs font-bold text-[#282829] flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>O adjuntar archivo desde tu equipo</span>
                </label>
                <input
                  type="file"
                  accept="image/*,.pdf,.ai,.eps,.psd,.cdr,.zip"
                  onChange={handleFileUpload}
                  className="w-full text-xs text-neutral-500 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#F6F7F9] file:text-[#282829] hover:file:bg-neutral-200 cursor-pointer"
                />

                {/* Indicador de progreso de subida */}
                {disenoUploadProgress && (
                  <div className="p-3 bg-rose-50/80 border border-rose-200/90 rounded-xl space-y-2 animate-in fade-in duration-150 shadow-2xs">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 font-semibold text-rose-900">
                        {disenoUploadProgress.status === 'completed' ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                          <Loader2 className="w-4 h-4 text-rose-600 animate-spin shrink-0" />
                        )}
                        <span className="truncate max-w-[200px]">{disenoUploadProgress.name}</span>
                        <span className="text-[10px] text-neutral-400 shrink-0">({disenoUploadProgress.size})</span>
                      </div>
                      <span className="text-[11px] font-bold font-mono text-rose-700 shrink-0">
                        {disenoUploadProgress.progress}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-150 ${
                          disenoUploadProgress.progress === 100 ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${disenoUploadProgress.progress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Current Files List */}
              <div className="pt-2 border-t border-neutral-100 space-y-2">
                <div className="text-xs font-semibold text-neutral-500 flex justify-between">
                  <span>Artes registrados</span>
                  <span className="tabular-nums">
                    {(arteModalOrder.disenoArchivos || []).length} / {arteModalOrder.disenosRequeridos}
                  </span>
                </div>
                {(arteModalOrder.disenoArchivos || []).length === 0 ? (
                  <p className="text-xs text-neutral-400 py-3 text-center bg-[#F6F7F9] rounded-xl">
                    No hay artes ni enlaces adjuntos todavía.
                  </p>
                ) : (
                  <div className="space-y-1.5 divide-y divide-neutral-100">
                    {arteModalOrder.disenoArchivos.map((file: string, idx: number) => {
                      const isLink = file.includes('http://') || file.includes('https://');
                      const url = isLink
                        ? file.includes('|')
                          ? file.split('|')[1].trim()
                          : file
                        : '#';
                      const label = file.includes('|') ? file.split('|')[0].trim() : file;

                      return (
                        <div
                          key={idx}
                          className="pt-1.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            {isLink ? (
                              <ExternalLink className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            ) : file.startsWith('data:image/') ? (
                              <img src={file} alt="Muestra" className="w-6 h-6 object-cover rounded border border-neutral-200 shrink-0" />
                            ) : (
                              <FileText className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                            )}
                            {isLink ? (
                              <a
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-semibold text-blue-700 hover:underline truncate max-w-[240px]"
                              >
                                {label}
                              </a>
                            ) : file.startsWith('data:image/') ? (
                              <button
                                type="button"
                                onClick={() => {
                                  const allImgs = (arteModalOrder.disenoArchivos || []).filter((f: string) =>
                                    f.startsWith('data:image/')
                                  );
                                  setViewerData({
                                    open: true,
                                    images: allImgs,
                                    initialIndex: allImgs.indexOf(file) >= 0 ? allImgs.indexOf(file) : 0,
                                    orderInfo: {
                                      folio: arteModalOrder.folio,
                                      cliente: arteModalOrder.clienteNombre,
                                      trabajo: arteModalOrder.tituloTrabajo,
                                    },
                                  });
                                }}
                                className="font-bold text-rose-700 hover:text-rose-900 hover:underline text-left truncate max-w-[200px] cursor-pointer inline-flex items-center gap-1.5"
                                title="Ver en pantalla completa"
                              >
                                <span>Muestra de diseño #{idx + 1}</span>
                                <Eye className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                              </button>
                            ) : (
                              <span className="font-medium text-[#282829] truncate max-w-[240px]">
                                {file}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {file.startsWith('data:image/') && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const allImgs = (arteModalOrder.disenoArchivos || []).filter((f: string) =>
                                      f.startsWith('data:image/')
                                    );
                                    setViewerData({
                                      open: true,
                                      images: allImgs,
                                      initialIndex: allImgs.indexOf(file) >= 0 ? allImgs.indexOf(file) : 0,
                                      orderInfo: {
                                        folio: arteModalOrder.folio,
                                        cliente: arteModalOrder.clienteNombre,
                                        trabajo: arteModalOrder.tituloTrabajo,
                                      },
                                    });
                                  }}
                                  className="p-1.5 rounded-lg text-neutral-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                  title="Ver en grande"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const link = document.createElement('a');
                                    link.href = file;
                                    link.download = `${arteModalOrder.folio}_muestra_${idx + 1}.png`;
                                    document.body.appendChild(link);
                                    link.click();
                                    document.body.removeChild(link);
                                  }}
                                  className="p-1.5 rounded-lg text-neutral-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                  title="Descargar imagen"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveArte(idx)}
                              className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                              title="Eliminar arte"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3.5 bg-neutral-50 border-t border-neutral-100 flex justify-end">
              <button
                type="button"
                onClick={() => setArteModalOrder(null)}
                className="px-4 py-2 rounded-xl bg-[#282829] text-white text-xs font-semibold hover:bg-black cursor-pointer"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}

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
