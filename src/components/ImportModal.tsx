import React, { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileSpreadsheet, FileText, Upload, X } from 'lucide-react';
import { useVindexStore } from '../context/VindexStoreContext';
import type { Producto } from '../types/vindex';
import {
  parseCocktailPalmasCSV,
  parseProductosCSV,
} from '../utils/excelImportExport';

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  onOpenMetricas?: () => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  open,
  onClose,
  onOpenMetricas,
}) => {
  const { addProductos, addPedido, activeAuthorName, data } = useVindexStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileText, setFileText] = useState('');
  const [fileName, setFileName] = useState('');
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [previewProducts, setPreviewProducts] = useState<Omit<Producto, 'id'>[]>([]);
  const [isRoster, setIsRoster] = useState(false);
  const [rosterSummary, setRosterSummary] = useState<{
    total: number;
    campo: number;
    portero: number;
    adic: number;
  } | null>(null);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setStatus('idle');
    setMessage('');

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = (event.target?.result as string) || '';
      setFileText(text);
      analyzeContent(text, file.name);
    };
    reader.onerror = () => {
      setStatus('error');
      setMessage('Error al leer el archivo. Intenta de nuevo.');
    };
    reader.readAsText(file);
  };

  const analyzeContent = (text: string, name: string) => {
    const lower = text.toLowerCase();
    // Detectar si es una lista de jugadores/tallas (como Cocktail-Palmas)
    if (
      lower.includes('portero') ||
      lower.includes('veteranos') ||
      lower.includes('uniformes') ||
      lower.includes('cocktail') ||
      lower.includes('número') ||
      lower.includes('numero')
    ) {
      try {
        const parsedRoster = parseCocktailPalmasCSV(text);
        setIsRoster(true);
        setRosterSummary({
          total: parsedRoster.totalPrendas,
          campo: parsedRoster.totalCampo,
          portero: parsedRoster.totalPortero,
          adic: parsedRoster.totalAdicional,
        });

        // Crear una propuesta de producto basada en el archivo
        const cleanName = name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ');
        setPreviewProducts([
          {
            nombre: cleanName.toUpperCase() || 'UNIFORME DEPORTIVO CONFECCIONADO',
            categoria: 'Uniformes Deportivos / Clubes',
            variantesText: `${parsedRoster.totalPrendas} prendas · Campo (${parsedRoster.totalCampo}), Portero (${parsedRoster.totalPortero}), Adic (${parsedRoster.totalAdicional})`,
            tecnica: 'Sublimación',
            tipo: 'Sobre pedido',
            precio: 380,
            piezasDesde: parsedRoster.totalPrendas,
            registradoPor: activeAuthorName,
            estado: 'Disponible',
            isSample: false,
          },
        ]);
        return;
      } catch (err) {
        console.error(err);
      }
    }

    // Si es catálogo general de productos
    setIsRoster(false);
    setRosterSummary(null);
    const prods = parseProductosCSV(text, activeAuthorName);
    setPreviewProducts(prods);
  };

  const loadSampleCocktailCSV = async () => {
    try {
      const response = await fetch('/assets/aistudio/LISTA_JUGADORES_COCKTAIL_PALMAS_2027_f42f86ac.csv');
      const text = await response.text();
      setFileName('LISTA_JUGADORES_COCKTAIL_PALMAS_2027.csv');
      setFileText(text);
      analyzeContent(text, 'LISTA_JUGADORES_COCKTAIL_PALMAS_2027');
    } catch {
      setStatus('error');
      setMessage('No se pudo cargar el archivo muestra local.');
    }
  };

  const handleConfirmImport = (alsoCreatePedido = false) => {
    if (previewProducts.length === 0) {
      setStatus('error');
      setMessage('No se detectaron productos válidos para importar.');
      return;
    }

    // Agregar al catálogo
    const createdList = addProductos(previewProducts);

    // Si es lista de jugadores y el usuario seleccionó crear pedido de producción
    if (alsoCreatePedido && isRoster && rosterSummary) {
      const targetProduct = createdList[0] || previewProducts[0];
      const cliente = data.clientes[0] || { id: 'cli-1', nombre: 'Club Deportivo Cocktail-Palmas' };

      addPedido({
        clienteId: cliente.id,
        clienteNombre: cliente.nombre,
        tituloTrabajo: 'UNIFORMES COCKTAIL-PALMAS 2027',
        productoId: (targetProduct as Producto).id || 'prod-6',
        productoNombre: targetProduct.nombre,
        tecnica: targetProduct.tecnica,
        cantidad: rosterSummary.total,
        tallasResumen: `Campo: ${rosterSummary.campo} (M, L, XL, XXL) · Portero: ${rosterSummary.portero} · Adicionales: ${rosterSummary.adic}`,
        especificaciones: `Relación completa de ${rosterSummary.total} prendas con números y nombres según lista oficial.`,
        fechaInicio: new Date().toISOString().slice(0, 10),
        fechaEntrega: new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10),
        horaEntrega: '18:00',
        etapa: 'Diseño',
        total: rosterSummary.total * targetProduct.precio,
        pagado: (rosterSummary.total * targetProduct.precio) * 0.5, // 50% anticipo sugerido
        disenosSubidos: 0,
        disenosRequeridos: 2,
        disenoArchivos: [],
        sublimacionEstado: 'Por imprimir',
        rolloPapel: '',
        temperatura: '',
        piezasCortadas: 0,
        costuraEstado: 'En espera',
        paquetes: 0,
        responsableCostura: 'Por asignar',
        anotaciones: [],
      });
    }

    setStatus('success');
    setMessage(
      `Se importaron ${createdList.length} producto(s) exitosamente al catálogo${
        alsoCreatePedido ? ' y se sincronizó el pedido de producción' : ''
      }.`
    );

    setTimeout(() => {
      onClose();
    }, 1400);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#282829]">
                Importar Excel / CSV
              </h3>
              <p className="text-xs text-neutral-500">
                Sube catálogos de productos o listas de jugadores y tallas.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv,application/vnd.ms-excel"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Drag / Upload Zone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-neutral-300 hover:border-[#282829] rounded-2xl p-6 text-center transition-colors cursor-pointer bg-neutral-50/50 hover:bg-neutral-50"
          >
            <Upload className="w-8 h-8 text-neutral-400 mx-auto mb-2" />
            <p className="text-sm font-semibold text-[#282829]">
              {fileName ? fileName : 'Selecciona o arrastra tu archivo CSV / Excel'}
            </p>
            <p className="text-xs text-neutral-500 mt-1">
              Compatible con catálogos Vindex y listas de uniformes deportivos
            </p>
          </div>

          {/* Quick preset button */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-neutral-100/70 border border-neutral-200 text-xs">
            <span className="text-neutral-600 font-medium">¿Deseas probar con el archivo muestra?</span>
            <button
              type="button"
              onClick={loadSampleCocktailCSV}
              className="px-3 py-1.5 rounded-lg bg-white border border-neutral-200 text-[#282829] font-semibold hover:bg-neutral-50 cursor-pointer shadow-2xs"
            >
              Cargar Cocktail-Palmas 2027
            </button>
          </div>

          {/* File Analysis Preview */}
          {fileText && previewProducts.length > 0 && (
            <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/60 space-y-2">
              <div className="flex items-center gap-2 text-blue-900 font-bold text-xs">
                <FileText className="w-4 h-4 text-blue-700" />
                <span>Archivo analizado con éxito</span>
              </div>

              {isRoster && rosterSummary ? (
                <div className="text-xs text-blue-950 space-y-1">
                  <p>
                    Se detectó una relación deportiva de <strong>{rosterSummary.total} prendas</strong>:
                  </p>
                  <ul className="list-disc list-inside text-neutral-700 text-[11px] pl-1">
                    <li>Uniformes de campo: <strong>{rosterSummary.campo}</strong></li>
                    <li>Porteros: <strong>{rosterSummary.portero}</strong></li>
                    <li>Playeras adicionales: <strong>{rosterSummary.adic}</strong></li>
                  </ul>
                  {onOpenMetricas && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenMetricas();
                      }}
                      className="mt-1 text-xs text-blue-700 underline font-semibold cursor-pointer"
                    >
                      Ver tabla de resumen por talla y gráfica
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-xs text-blue-950">
                  Se detectaron <strong>{previewProducts.length} producto(s)</strong> listos para
                  integrar al catálogo.
                </p>
              )}
            </div>
          )}

          {status === 'success' && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          {status === 'error' && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{message}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-neutral-50 border-t border-neutral-100 flex flex-col sm:flex-row items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-neutral-700 hover:bg-neutral-50 cursor-pointer"
          >
            Cancelar
          </button>
          {isRoster && (
            <button
              type="button"
              disabled={previewProducts.length === 0}
              onClick={() => handleConfirmImport(true)}
              className="w-full sm:w-auto px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
            >
              Importar y Crear Pedido (60 prendas)
            </button>
          )}
          <button
            type="button"
            disabled={previewProducts.length === 0}
            onClick={() => handleConfirmImport(false)}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#282829] text-white text-xs font-semibold hover:bg-black disabled:opacity-50 cursor-pointer"
          >
            {isRoster ? 'Solo Importar a Catálogo' : `Importar ${previewProducts.length} Producto(s)`}
          </button>
        </div>
      </div>
    </div>
  );
};
