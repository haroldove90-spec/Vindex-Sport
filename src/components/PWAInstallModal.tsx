import React from 'react';
import { Download, Monitor, Share, Smartphone, X } from 'lucide-react';
import { VINDEX_ICON_FALLBACK, VINDEX_ICON_URL } from '../data/seedData';

interface PWAInstallModalProps {
  open: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  onClose: () => void;
}

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({
  open,
  isIOS,
  isAndroid,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-modal-title"
    >
      <div className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
          <div className="flex items-center gap-3">
            <img
              src={VINDEX_ICON_URL}
              onError={(e) => {
                e.currentTarget.src = VINDEX_ICON_FALLBACK;
              }}
              referrerPolicy="no-referrer"
              alt="Vindex Sport"
              className="w-9 h-9 rounded-lg object-contain"
            />
            <div>
              <h3 id="pwa-modal-title" className="font-display text-base font-bold text-[#282829]">
                Instalar Invernadero Vindex Sport
              </h3>
              <p className="text-xs text-neutral-500">Acceso directo en tu pantalla de inicio</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-[#282829] cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm text-neutral-700">
          {isIOS ? (
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <Share className="w-5 h-5 text-[#282829] shrink-0 mt-0.5" />
                <p>
                  1. Toca el botón <strong>Compartir</strong> en la barra inferior o superior de Safari.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <Smartphone className="w-5 h-5 text-[#282829] shrink-0 mt-0.5" />
                <p>
                  2. Desplázate y selecciona <strong>Agregar a inicio</strong> (o &ldquo;Añadir a pantalla de inicio&rdquo;).
                </p>
              </div>
              <div className="flex items-start gap-3">
                <Download className="w-5 h-5 text-[#282829] shrink-0 mt-0.5" />
                <p>
                  3. Confirma con el nombre <strong>Vindex Sport</strong> y toca <strong>Agregar</strong>.
                </p>
              </div>
            </div>
          ) : isAndroid ? (
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <Smartphone className="w-5 h-5 text-[#282829] shrink-0 mt-0.5" />
                <p>
                  1. Abre el menú del navegador (<strong>⋮</strong> arriba a la derecha en Chrome).
                </p>
              </div>
              <div className="flex items-start gap-3">
                <Download className="w-5 h-5 text-[#282829] shrink-0 mt-0.5" />
                <p>
                  2. Toca <strong>Instalar aplicación</strong> o <strong>Añadir a pantalla de inicio</strong>.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <Monitor className="w-5 h-5 text-[#282829] shrink-0 mt-0.5" />
                <p>
                  1. Haz clic en el ícono de <strong>Instalar</strong> en el extremo derecho de la barra de direcciones de Chrome o Edge.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <Download className="w-5 h-5 text-[#282829] shrink-0 mt-0.5" />
                <p>
                  2. Confirma <strong>Instalar Invernadero Vindex Sport</strong> para abrirlo como aplicación independiente.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-neutral-50 border-t border-neutral-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#282829] text-white text-sm font-medium hover:bg-black transition-colors cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
