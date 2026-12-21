import React from 'react';
import { Trash2, X } from 'lucide-react';

interface BulkActionBarProps {
  selectedCount: number;
  visibleCount: number;
  onSelectAllVisible?: () => void;
  allVisibleSelected?: boolean;
  onClear: () => void;
  onDelete: () => void;
  entityLabel?: string;
}

export const BulkActionBar: React.FC<BulkActionBarProps> = ({
  selectedCount,
  visibleCount,
  onSelectAllVisible,
  allVisibleSelected = false,
  onClear,
  onDelete,
  entityLabel = 'registros',
}) => {
  if (selectedCount === 0) return null;

  return (
    <div className="bg-[#282829] text-white rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
      <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm">
        <span className="font-semibold tabular-nums">
          {selectedCount} {selectedCount === 1 ? 'seleccionado' : 'seleccionados'}
        </span>
        {onSelectAllVisible && visibleCount > 0 && !allVisibleSelected && (
          <button
            type="button"
            onClick={onSelectAllVisible}
            className="text-xs font-medium text-neutral-300 hover:text-white underline cursor-pointer"
          >
            Seleccionar todos ({visibleCount} {entityLabel})
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onClear}
          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white inline-flex items-center gap-1 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          <span>Cancelar</span>
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span className="tabular-nums">Eliminar ({selectedCount})</span>
        </button>
      </div>
    </div>
  );
};
