import React, { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Lock,
  MessageSquareText,
  Send,
  Trash2,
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
  const { activeRole, activeAuthorName, addAnotacion, deleteAnotacion } = useVindexStore();
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [texto, setTexto] = useState('');
  const [especial, setEspecial] = useState(false);
  const [interna, setInterna] = useState(false);

  const isClient = activeRole === 'cliente';
  const allNotes = pedido.anotaciones || [];
  const notes = isClient ? allNotes.filter((n) => !n.interna) : allNotes;
  const hasSpecial = notes.some((n) => n.especial);
  const latestNote = notes[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!texto.trim()) return;
    addAnotacion(pedido.id, texto, especial, isClient ? false : interna);
    setTexto('');
    setEspecial(false);
    setInterna(false);
    setExpanded(true);
  };

  return (
    <div
      className={`rounded-xl border transition-colors ${
        hasSpecial
          ? 'bg-red-50/50 border-red-200 shadow-2xs'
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
                <span className="inline-flex items-center gap-1 font-extrabold text-red-700 bg-red-100/80 border border-red-300 px-2 py-0.5 rounded-md text-[11px]">
                  <AlertTriangle className="w-3 h-3 shrink-0 text-red-600" />
                  <span>Nota especial / urgente</span>
                </span>
              </>
            )}
          </div>

          {!expanded && latestNote && (
            <p className="text-xs truncate">
              <span className="font-semibold text-[#282829]">{latestNote.autor}:</span>{' '}
              <span className={latestNote.especial ? 'text-red-600 font-extrabold' : 'text-neutral-700'}>
                {latestNote.texto}
              </span>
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
                placeholder={
                  isClient
                    ? 'Escribe un comentario o duda sobre tu pedido...'
                    : 'Escribe una anotación visible para el equipo...'
                }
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
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs text-neutral-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={especial}
                  onChange={(e) => setEspecial(e.target.checked)}
                  className="w-3.5 h-3.5 accent-amber-600 rounded"
                />
                <span>Marcar como anotación especial / urgente</span>
              </label>

              {!isClient && (
                <label className="inline-flex items-center gap-2 text-xs text-neutral-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={interna}
                    onChange={(e) => setInterna(e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#282829] rounded"
                  />
                  <span>Solo uso interno (ocultar a Cliente)</span>
                </label>
              )}
            </div>
          </form>

          {/* Notes List */}
          {notes.length === 0 ? (
            <p className="text-xs text-neutral-400 py-2">
              Aún no hay anotaciones en este trabajo.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {notes.map((n) => {
                const canDelete =
                  activeRole === 'admin' || n.autor === activeAuthorName;
                return (
                  <div
                    key={n.id}
                    className={`p-2.5 rounded-lg border text-xs ${
                      n.especial
                        ? 'bg-red-50 border-red-300 text-red-950 shadow-2xs'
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
                            <span className="font-extrabold text-red-600 uppercase text-[10px] bg-red-100 px-1.5 py-0.5 rounded border border-red-200">
                              ⚠️ Especial
                            </span>
                          </>
                        )}
                        {n.interna && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-0.5 font-semibold text-neutral-700">
                              <Lock className="w-2.5 h-2.5" />
                              <span>Interna</span>
                            </span>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-num text-[11px] text-neutral-500">
                          {formatDateTime(n.fechaHora)}
                        </span>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => deleteAnotacion(pedido.id, n.id)}
                            className="p-0.5 rounded text-neutral-400 hover:text-red-600 cursor-pointer"
                            title="Eliminar anotación"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className={`leading-relaxed ${n.especial ? 'text-red-700 font-bold' : ''}`}>{n.texto}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
