import React, { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  MessageSquareText,
  Send,
} from 'lucide-react';
import { useVindexStore } from '../context/VindexStoreContext';
import { MODULE_LABELS, ROLE_MAP } from '../data/seedData';
import type { Pedido } from '../types/vindex';
import { formatDateTime } from '../utils/formatters';

interface AnotacionesCardProps {
  pedido: Pedido;
  defaultExpanded?: boolean;
}

export const AnotacionesCard: React.FC<AnotacionesCardProps> = ({
  pedido,
  defaultExpanded = false,
}) => {
  const { addAnotacion } = useVindexStore();
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [texto, setTexto] = useState('');
  const [especial, setEspecial] = useState(false);

  const notes = pedido.anotaciones || [];
  const hasSpecial = notes.some((n) => n.especial);
  const latestNote = notes[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!texto.trim()) return;
    addAnotacion(pedido.id, texto, especial);
    setTexto('');
    setEspecial(false);
    setExpanded(true);
  };

  return (
    <div
      className={`rounded-xl border transition-colors ${
        hasSpecial
          ? 'bg-amber-50/60 border-amber-200'
          : 'bg-[#F6F7F9]/80 border-neutral-200'
      }`}
    >
      {/* Compact Header / Toggle */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-3.5 py-2.5 flex items-start sm:items-center justify-between gap-3 text-left cursor-pointer"
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#282829]">
              <MessageSquareText className="w-3.5 h-3.5 shrink-0" />
              <span>Anotaciones</span>
              <span className="text-neutral-500 font-normal tabular-nums">({notes.length})</span>
            </span>
            {hasSpecial && (
              <>
                <span className="text-neutral-300" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>Nota especial</span>
                </span>
              </>
            )}
          </div>

          {!expanded && latestNote && (
            <p className="text-xs text-neutral-700 truncate">
              <span className="font-semibold text-[#282829]">{latestNote.autor}:</span>{' '}
              {latestNote.texto}
            </p>
          )}
          {!expanded && !latestNote && (
            <p className="text-xs text-neutral-400">
              Sin anotaciones. Toca para agregar una nota compartida con todos los roles.
            </p>
          )}
        </div>

        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-600 shrink-0 pt-0.5 sm:pt-0">
          <span>{expanded ? 'Ocultar' : notes.length > 0 ? 'Ver / Agregar' : 'Agregar'}</span>
          {expanded ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </span>
      </button>

      {/* Expanded History & Input */}
      {expanded && (
        <div className="px-3.5 pb-3.5 pt-2 border-t border-neutral-200/70 space-y-3">
          {/* Quick-add Form */}
          <form onSubmit={handleSubmit} className="space-y-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Escribe una anotación visible para todos los roles..."
                className="flex-1 min-h-[40px] px-3 py-2 rounded-lg bg-white border border-neutral-200 text-xs sm:text-sm text-[#282829] focus:outline-none focus:border-[#282829]"
              />
              <button
                type="submit"
                disabled={!texto.trim()}
                className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#282829] text-white text-xs font-semibold hover:bg-black disabled:bg-neutral-200 disabled:text-neutral-400 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Agregar anotación</span>
              </button>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-neutral-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={especial}
                onChange={(e) => setEspecial(e.target.checked)}
                className="w-3.5 h-3.5 accent-amber-600 rounded"
              />
              <span>Marcar como anotación especial / urgente</span>
            </label>
          </form>

          {/* Notes List */}
          {notes.length === 0 ? (
            <p className="text-xs text-neutral-400 py-2">
              Aún no hay anotaciones en este trabajo.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {notes.map((n) => (
                <div
                  key={n.id}
                  className={`p-2.5 rounded-lg border text-xs ${
                    n.especial
                      ? 'bg-amber-100/70 border-amber-300 text-amber-950'
                      : 'bg-white border-neutral-200 text-neutral-700'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] mb-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-neutral-600">
                      <span className="font-semibold text-[#282829]">{n.autor}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ROLE_MAP[n.rol]?.name || n.rol}</span>
                      <span aria-hidden="true">·</span>
                      <span>{MODULE_LABELS[n.modulo] || n.modulo}</span>
                      {n.especial && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-amber-800">Especial</span>
                        </>
                      )}
                    </div>
                    <span className="font-mono-num text-[11px] text-neutral-500">
                      {formatDateTime(n.fechaHora)}
                    </span>
                  </div>
                  <p className="leading-relaxed">{n.texto}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
