import React, { useState } from 'react';
import { RotateCcw, X } from 'lucide-react';

interface ReprintModalProps {
  open: boolean;
  folio: string;
  tituloTrabajo: string;
  onConfirm: (motivo: string) => void;
  onClose: () => void;
}

export const ReprintModal: React.FC<ReprintModalProps> = ({
  open,
  folio,
  tituloTrabajo,
  onConfirm,
  onClose,
}) => {
  const [motivo, setMotivo] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(motivo.trim());
    setMotivo('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
          <div className="flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-[#282829]" />
            <h3 className="font-display text-base font-bold text-[#282829]">
              Solicitar reimpresión
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <p className="text-xs text-neutral-600 leading-relaxed">
            El trabajo <strong className="text-[#282829]">{folio} · {tituloTrabajo}</strong> regresará a la cola <strong>Por imprimir</strong> y se creará una anotación especial visible para todos los roles.
          </p>
          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1">
              Motivo de la reimpresión (opcional)
            </label>
            <textarea
              rows={3}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej. Faltaron 2 tallas M, variación de color en escudo, papel dañado..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#282829]"
            />
          </div>
        </div>

        <div className="px-5 py-3.5 bg-neutral-50 border-t border-neutral-100 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-neutral-700 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#282829] text-white text-sm font-semibold hover:bg-black cursor-pointer"
          >
            Regresar a Por imprimir
          </button>
        </div>
      </form>
    </div>
  );
};
