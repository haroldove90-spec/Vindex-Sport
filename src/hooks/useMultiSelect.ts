import { useCallback, useEffect, useState } from 'react';

export function useMultiSelect(validIds: string[]) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    const validSet = new Set(validIds);
    setSelectedIds((prev) => {
      const next = prev.filter((id) => validSet.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [validIds]);

  const selectedSet = new Set(selectedIds);

  const toggle = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }, []);

  const toggleAll = useCallback((ids: string[]) => {
    setSelectedIds((prev) => {
      const allPresent = ids.length > 0 && ids.every((id) => prev.includes(id));
      if (allPresent) {
        const removeSet = new Set(ids);
        return prev.filter((id) => !removeSet.has(id));
      }
      const next = new Set(prev);
      for (const id of ids) next.add(id);
      return Array.from(next);
    });
  }, []);

  const clear = useCallback(() => {
    setSelectedIds([]);
  }, []);

  const isSelected = useCallback((id: string) => selectedSet.has(id), [selectedSet]);

  const allSelected = useCallback(
    (ids: string[]) => ids.length > 0 && ids.every((id) => selectedSet.has(id)),
    [selectedSet]
  );

  const someSelected = useCallback(
    (ids: string[]) => ids.some((id) => selectedSet.has(id)),
    [selectedSet]
  );

  return {
    selectedIds,
    selectedCount: selectedIds.length,
    toggle,
    toggleAll,
    clear,
    isSelected,
    allSelected,
    someSelected,
  };
}
