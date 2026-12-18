import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Database, Trash2, X } from 'lucide-react';
import { useVindexStore } from '../context/VindexStoreContext';
import { isSupabaseConfigured, type SupabaseCleanupResult } from '../services/supabaseService';

interface ClearSampleDataModalProps {
  open: boolean;
  onClose: () => void;
}

export const ClearSampleDataModal: React.FC<ClearSampleDataModalProps> = ({ open, onClose }) => {
  const { clearSampleData, sampleCleared, hasSampleData } = useVindexStore();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SupabaseCleanupResult | null>(null);
  const [done, setDone] = useState(false);

  if (!open) return null;

  const supabaseReady = isSupabaseConfigured();

  const handleConfirm = async () => {
    setLoading(true);
    try {
      const cleanup = await clearSampleData();
      setResult(cleanup);
      setDone(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
          <div className="flex items-center gap-2.5">
            <Trash2 className="w-5 h-5 text-red-600" />
            <h3 className="font-display text-base font-bold text-[#282829]">
              Borrar datos de muestra
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              setDone(false);
              setResult(null);
              onClose();
            }}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!done ? (
            <>
              <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Esta acción limpiará los registros iniciales del sistema</p>
                  <p className="mt-1 text-xs text-amber-800 leading-relaxed">
                    Se eliminarán todos los clientes, productos, pedidos, pagos, ventas, gastos y colas de demostración. Tus registros reales agregados manualmente se conservarán y el navegador recordará no volver a mostrar los datos de muestra.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-600">
                <Database className="w-4 h-4 text-[#282829] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[#282829]">Estado de Supabase: </span>
                  {supabaseReady
                    ? 'Configurado. Al confirmar, también se ejecutarán eliminaciones sobre registros de muestra en Supabase.'
                    : 'No configurado en variables de entorno. Se limpiará el navegador y quedará listo para depurar Supabase cuando se configure.'}
                </div>
              </div>

              {sampleCleared && !hasSampleData && (
                <p className="text-xs text-emerald-700 font-medium">
                  Los datos de muestra ya fueron eliminados previamente en este navegador.
                </p>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Datos de muestra eliminados correctamente</p>
                  <p className="mt-1 text-xs text-emerald-800">
                    El navegador guardó la preferencia permanente: los datos de ejemplo no volverán a aparecer al recargar.
                  </p>
                </div>
              </div>
              {result?.executed && (
                <p className="text-xs text-neutral-600">
                  Supabase sincronizado: {result.tablesCleared.length} tablas depuradas
                  {result.errors.length > 0 ? ` (${result.errors.length} avisos)` : ''}.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-neutral-50 border-t border-neutral-100 flex items-center justify-end gap-2.5">
          {!done ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-neutral-200 bg-white text-sm font-medium text-neutral-700 hover:bg-neutral-100 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleConfirm}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {loading ? 'Borrando...' : 'Confirmar borrado'}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDone(false);
                setResult(null);
                onClose();
              }}
              className="px-4 py-2 rounded-lg bg-[#282829] text-white text-sm font-medium hover:bg-black cursor-pointer"
            >
              Listo
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
