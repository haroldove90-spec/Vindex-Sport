import React, { useState } from 'react';
import { Check, CloudUpload, Database, Download, FileText, Receipt, RefreshCw, Store, Trash2 } from 'lucide-react';
import { ClearSampleDataModal } from '../components/ClearSampleDataModal';
import { useVindexStore } from '../context/VindexStoreContext';
import { VINDEX_LOGO_FALLBACK, VINDEX_LOGO_URL } from '../data/seedData';
import {
  getSupabaseBaseUrl,
  isSupabaseConfigured,
  isSupabaseKeyInvalidUrl,
  type SupabaseSyncResult,
} from '../services/supabaseService';
import { exportCompleteSystemCSV } from '../utils/excelImportExport';

type ConfigTab = 'negocio' | 'ticket' | 'membretada' | 'sistema';

export const ConfiguracionView: React.FC = () => {
  const {
    data,
    updateConfig,
    sampleCleared,
    hasSampleData,
    lastSyncResult,
    syncWithSupabaseNow,
    pullFromSupabaseNow,
  } = useVindexStore();
  const [tab, setTab] = useState<ConfigTab>('negocio');
  const [draft, setDraft] = useState(data.config);
  const [savedNotice, setSavedNotice] = useState(false);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SupabaseSyncResult | null>(null);

  const supabaseReady = isSupabaseConfigured();
  const supabaseKeyLooksLikeUrl = isSupabaseKeyInvalidUrl();
  const supabaseUrl = getSupabaseBaseUrl();
  const displayedSyncStatus = syncStatus || lastSyncResult;

  const handlePush = async () => {
    setSyncing(true);
    setSyncStatus(null);
    try {
      const res = await syncWithSupabaseNow();
      setSyncStatus(res);
    } finally {
      setSyncing(false);
    }
  };

  const handlePull = async () => {
    setSyncing(true);
    setSyncStatus(null);
    try {
      const res = await pullFromSupabaseNow();
      setSyncStatus(res);
    } finally {
      setSyncing(false);
    }
  };

  const handleSave = () => {
    updateConfig(draft);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2200);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#282829] tracking-tight">
            Configuración
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Personaliza los datos de Vindex Sport para tickets, hojas membretadas y almacenamiento.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#282829] text-white text-sm font-medium hover:bg-black flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          {savedNotice ? <Check className="w-4 h-4 text-emerald-400" /> : null}
          <span>{savedNotice ? 'Cambios guardados' : 'Guardar cambios'}</span>
        </button>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-white border border-neutral-200 rounded-xl">
        {(
          [
            { id: 'negocio', label: 'Datos del negocio', icon: Store },
            { id: 'ticket', label: 'Ticket', icon: Receipt },
            { id: 'membretada', label: 'Hoja membretada', icon: FileText },
            { id: 'sistema', label: 'Sistema y Datos', icon: Database },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                tab === item.id
                  ? 'bg-[#282829] text-white'
                  : 'text-neutral-600 hover:text-[#282829]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Form Column */}
        <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-2xl p-5 space-y-5">
          {tab === 'negocio' && (
            <>
              <div className="flex items-center gap-4 pb-5 border-b border-neutral-100">
                <img
                  src={VINDEX_LOGO_URL}
                  onError={(e) => {
                    e.currentTarget.src = VINDEX_LOGO_FALLBACK;
                  }}
                  referrerPolicy="no-referrer"
                  alt="Vindex Sport"
                  className="w-20 h-20 object-contain shrink-0"
                />
                <div>
                  <div className="text-sm font-bold text-[#282829]">Logo institucional activo</div>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Se muestra en la pantalla de inicio, cabecera, tickets y documentos membretados.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Nombre comercial *
                  </label>
                  <input
                    type="text"
                    value={draft.nombreComercial}
                    onChange={(e) => setDraft({ ...draft, nombreComercial: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Razón social
                  </label>
                  <input
                    type="text"
                    value={draft.razonSocial}
                    onChange={(e) => setDraft({ ...draft, razonSocial: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">RFC</label>
                  <input
                    type="text"
                    value={draft.rfc}
                    onChange={(e) => setDraft({ ...draft, rfc: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    WhatsApp
                  </label>
                  <input
                    type="text"
                    value={draft.whatsapp}
                    onChange={(e) => setDraft({ ...draft, whatsapp: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Teléfono (hoja membretada)
                  </label>
                  <input
                    type="text"
                    value={draft.telefono}
                    onChange={(e) => setDraft({ ...draft, telefono: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  Eslogan
                </label>
                <input
                  type="text"
                  value={draft.eslogan}
                  onChange={(e) => setDraft({ ...draft, eslogan: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  Dirección del taller / sucursal
                </label>
                <input
                  type="text"
                  value={draft.direccion}
                  onChange={(e) => setDraft({ ...draft, direccion: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm"
                />
              </div>
            </>
          )}

          {tab === 'ticket' && (
            <div className="space-y-4">
              <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#F6F7F9] cursor-pointer">
                <span className="text-sm font-semibold text-[#282829]">
                  Imprimir logotipo en encabezado del ticket
                </span>
                <input
                  type="checkbox"
                  checked={draft.mostrarLogoEnTicket}
                  onChange={(e) =>
                    setDraft({ ...draft, mostrarLogoEnTicket: e.target.checked })
                  }
                  className="w-5 h-5 accent-[#282829]"
                />
              </label>

              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  Mensaje al pie del ticket
                </label>
                <textarea
                  rows={3}
                  value={draft.mensajeTicket}
                  onChange={(e) => setDraft({ ...draft, mensajeTicket: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  Porcentaje de IVA (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={draft.ivaPorcentaje}
                  onChange={(e) => setDraft({ ...draft, ivaPorcentaje: Number(e.target.value) })}
                  className="w-32 px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm font-mono-num"
                />
              </div>
            </div>
          )}

          {tab === 'membretada' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  Pie de página en cotizaciones y hoja membretada
                </label>
                <textarea
                  rows={3}
                  value={draft.pieMembretada}
                  onChange={(e) => setDraft({ ...draft, pieMembretada: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm"
                />
              </div>
            </div>
          )}

          {tab === 'sistema' && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-[#F6F7F9] border border-neutral-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#282829]">
                    Depuración de datos de muestra
                  </span>
                  <span className="text-xs font-semibold text-neutral-600">
                    {sampleCleared && !hasSampleData
                      ? 'Limpio (no se mostrarán de nuevo)'
                      : hasSampleData
                        ? 'Datos de muestra activos'
                        : 'Sin registros de muestra'}
                  </span>
                </div>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  Elimina de inmediato todos los registros de demostración en clientes, productos, pedidos, pagos, ventas, gastos y colas de producción. El navegador recordará esta acción de forma permanente para que no vuelvan a aparecer, y limpiará los registros de muestra en Supabase cuando esté configurado.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setClearModalOpen(true)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Borrar datos de muestra del sistema</span>
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-neutral-200 space-y-3">
                <div className="text-sm font-bold text-[#282829]">
                  Conexión con Supabase
                </div>
                <p className="text-xs text-neutral-600">
                  Estado actual:{' '}
                  <strong
                    className={
                      supabaseReady
                        ? 'text-emerald-700'
                        : supabaseKeyLooksLikeUrl
                          ? 'text-red-600'
                          : 'text-neutral-700'
                    }
                  >
                    {supabaseReady
                      ? `Configurado (${supabaseUrl})`
                      : supabaseKeyLooksLikeUrl
                        ? 'Error en secreto VITE_SUPABASE_ANON_KEY (contiene una URL en lugar de la API key sb_publishable_...)'
                        : 'Pendiente de configurar (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY)'}
                  </strong>
                </p>
                <p className="text-xs text-neutral-500 leading-relaxed">
                  Primero ejecuta el archivo <span className="font-mono-num">supabase/schema.sql</span> en el SQL Editor de tu proyecto. Después, los cambios se guardarán automáticamente y puedes probar o forzar la sincronización aquí:
                </p>

                {supabaseReady && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={syncing}
                      onClick={handlePush}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#282829] text-white text-xs font-semibold hover:bg-black disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CloudUpload className="w-4 h-4" />
                      <span>{syncing ? 'Sincronizando...' : 'Subir datos a Supabase'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={syncing}
                      onClick={handlePull}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-neutral-200 bg-white text-[#282829] text-xs font-semibold hover:bg-neutral-50 disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                      <span>Descargar desde Supabase</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => exportCompleteSystemCSV(data)}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-neutral-200 bg-white text-[#282829] text-xs font-semibold hover:bg-neutral-50 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-emerald-700" />
                      <span>Exportar toda la base de datos (Excel/CSV)</span>
                    </button>
                  </div>
                )}

                {displayedSyncStatus && (
                  <div
                    className={`p-3 rounded-xl text-xs border ${
                      displayedSyncStatus.ok
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    <div className="font-semibold">{displayedSyncStatus.message}</div>
                    {displayedSyncStatus.errors.length > 0 && (
                      <ul className="mt-1 list-disc list-inside space-y-0.5 text-[11px]">
                        {displayedSyncStatus.errors.slice(0, 5).map((err, i) => (
                          <li key={i}>{err}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Live Preview Column */}
        <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#282829]">
              Vista previa de documentos
            </h2>
            <p className="text-xs text-neutral-500">Se actualiza en tiempo real al editar.</p>
          </div>

          <div className="p-5 rounded-xl bg-[#F6F7F9] border border-neutral-200 text-center space-y-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
              Encabezado del ticket
            </div>
            {draft.mostrarLogoEnTicket && (
              <img
                src={VINDEX_LOGO_URL}
                onError={(e) => {
                  e.currentTarget.src = VINDEX_LOGO_FALLBACK;
                }}
                referrerPolicy="no-referrer"
                alt="Logo"
                className="h-12 w-auto object-contain mx-auto"
              />
            )}
            <div className="font-display text-sm font-bold text-[#282829]">
              {draft.nombreComercial || 'Vindex Sport'}
            </div>
            <div className="text-xs text-neutral-600">WhatsApp {draft.whatsapp}</div>
            <div className="text-[11px] text-neutral-500 pt-2 border-t border-neutral-200">
              {draft.mensajeTicket}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white border border-neutral-200 space-y-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
              Encabezado de hoja membretada
            </div>
            <div className="flex items-center justify-between gap-3 pb-2 border-b-2 border-[#282829]">
              <div className="flex items-center gap-2.5">
                <img
                  src={VINDEX_LOGO_URL}
                  onError={(e) => {
                    e.currentTarget.src = VINDEX_LOGO_FALLBACK;
                  }}
                  referrerPolicy="no-referrer"
                  alt="Logo"
                  className="h-8 w-auto object-contain"
                />
                <div>
                  <div className="font-display text-xs font-bold text-[#282829]">
                    {draft.nombreComercial}
                  </div>
                  <div className="text-[10px] text-neutral-500">{draft.rfc}</div>
                </div>
              </div>
              <div className="text-right text-[10px] text-neutral-500">
                <div>Tel. {draft.telefono}</div>
                <div>{draft.eslogan}</div>
              </div>
            </div>
            <div className="text-[10px] text-neutral-400 text-center pt-2">
              {draft.pieMembretada}
            </div>
          </div>
        </div>
      </div>

      <ClearSampleDataModal open={clearModalOpen} onClose={() => setClearModalOpen(false)} />
    </div>
  );
};
