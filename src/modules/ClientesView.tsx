import React, { useMemo, useState } from 'react';
import { Download, Eye, Pencil, Phone, Plus, Search, Trash2, Users, X } from 'lucide-react';
import { BulkActionBar } from '../components/BulkActionBar';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useVindexStore } from '../context/VindexStoreContext';
import { useMultiSelect } from '../hooks/useMultiSelect';
import type { Cliente } from '../types/vindex';
import { downloadCSV, formatShortDate, getInitials } from '../utils/formatters';

const CATEGORIES: Cliente['categoria'][] = [
  'Deportivo / Clubes',
  'Moda / Textil',
  'Corporativo',
  'Escolar',
];

export const ClientesView: React.FC = () => {
  const {
    data,
    activeAuthorName,
    addCliente,
    updateCliente,
    deleteCliente,
    deleteClientes,
  } = useVindexStore();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Activo' | 'Inactivo'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Cliente | null>(null);
  const [viewing, setViewing] = useState<Cliente | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Cliente | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const [form, setForm] = useState<{
    nombre: string;
    razonSocial: string;
    celular: string;
    categoria: Cliente['categoria'];
    estado: Cliente['estado'];
  }>({
    nombre: '',
    razonSocial: '',
    celular: '',
    categoria: 'Deportivo / Clubes',
    estado: 'Activo',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.clientes.filter((c) => {
      if (statusFilter !== 'ALL' && c.estado !== statusFilter) return false;
      if (catFilter !== 'ALL' && c.categoria !== catFilter) return false;
      if (!q) return true;
      return (
        c.nombre.toLowerCase().includes(q) ||
        c.razonSocial.toLowerCase().includes(q) ||
        c.celular.toLowerCase().includes(q)
      );
    });
  }, [data.clientes, search, catFilter, statusFilter]);

  const filteredIds = useMemo(() => filtered.map((c) => c.id), [filtered]);
  const selection = useMultiSelect(filteredIds);

  const activeCount = data.clientes.filter((c) => c.estado === 'Activo').length;
  const inactiveCount = data.clientes.filter((c) => c.estado === 'Inactivo').length;

  const openNew = () => {
    setEditing(null);
    setForm({
      nombre: '',
      razonSocial: 'Persona física',
      celular: '',
      categoria: 'Deportivo / Clubes',
      estado: 'Activo',
    });
    setModalOpen(true);
  };

  const openEdit = (c: Cliente) => {
    setEditing(c);
    setForm({
      nombre: c.nombre,
      razonSocial: c.razonSocial,
      celular: c.celular,
      categoria: c.categoria,
      estado: c.estado,
    });
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nombre.trim()) return;
    if (editing) {
      updateCliente(editing.id, form);
    } else {
      addCliente({
        ...form,
        registradoPor: activeAuthorName,
      });
    }
    setModalOpen(false);
  };

  const handleExport = () => {
    downloadCSV(
      'vindex-clientes.csv',
      ['Nombre', 'Razón Social', 'Celular', 'Categoría', 'Fecha Registro', 'Estado'],
      filtered.map((c) => [
        c.nombre,
        c.razonSocial,
        c.celular,
        c.categoria,
        c.fechaRegistro,
        c.estado,
      ])
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#282829] tracking-tight">
            Clientes <span className="text-neutral-400 font-medium text-lg tabular-nums">({data.clientes.length})</span>
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Consulta, edita y contacta a los clientes de Vindex Sport.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-[#282829] hover:bg-neutral-50 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Descargar clientes</span>
          </button>
          <button
            type="button"
            onClick={openNew}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#282829] text-white text-sm font-medium hover:bg-black transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Agregar cliente</span>
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, razón social o celular..."
              className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#282829]"
            />
          </div>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 bg-white text-sm text-[#282829] focus:outline-none focus:border-[#282829]"
          >
            <option value="ALL">Todas las categorías</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center p-1 bg-[#F6F7F9] rounded-xl self-start">
            {(
              [
                { id: 'ALL', label: `Todos (${data.clientes.length})` },
                { id: 'Activo', label: `Activos (${activeCount})` },
                { id: 'Inactivo', label: `Inactivos (${inactiveCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-white text-[#282829] shadow-xs'
                    : 'text-neutral-500 hover:text-[#282829]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <BulkActionBar
          selectedCount={selection.selectedCount}
          visibleCount={filteredIds.length}
          allVisibleSelected={selection.allSelected(filteredIds)}
          onSelectAllVisible={() => selection.toggleAll(filteredIds)}
          onClear={selection.clear}
          onDelete={() => setConfirmBulkDelete(true)}
          entityLabel="clientes"
        />

        {/* Empty State */}
        {filtered.length === 0 ? (
          <div className="py-12 text-center border-t border-neutral-100">
            <Users className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-[#282829]">No hay clientes registrados</p>
            <p className="text-xs text-neutral-500 mt-1">
              Agrega tu primer cliente para llevar el historial de pedidos y pagos.
            </p>
            <button
              type="button"
              onClick={openNew}
              className="mt-4 px-4 py-2 rounded-xl bg-[#282829] text-white text-xs font-medium hover:bg-black cursor-pointer"
            >
              Registrar primer cliente
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto border-t border-neutral-100">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-100 text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                    <th className="py-3 pr-2 w-9">
                      <input
                        type="checkbox"
                        checked={selection.allSelected(filteredIds)}
                        onChange={() => selection.toggleAll(filteredIds)}
                        className="w-4 h-4 accent-[#282829] rounded cursor-pointer"
                        aria-label="Seleccionar todos los clientes"
                      />
                    </th>
                    <th className="py-3 pr-4">Cliente</th>
                    <th className="py-3 px-4">Celular</th>
                    <th className="py-3 px-4">Categoría</th>
                    <th className="py-3 px-4">Registro</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 pl-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-sm">
                  {filtered.map((c) => (
                    <tr
                      key={c.id}
                      className={`transition-colors ${
                        selection.isSelected(c.id) ? 'bg-neutral-100/80' : 'hover:bg-neutral-50/80'
                      }`}
                    >
                      <td className="py-3.5 pr-2">
                        <input
                          type="checkbox"
                          checked={selection.isSelected(c.id)}
                          onChange={() => selection.toggle(c.id)}
                          className="w-4 h-4 accent-[#282829] rounded cursor-pointer"
                          aria-label={`Seleccionar ${c.nombre}`}
                        />
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-[#F1F2F4] text-[#282829] font-display font-bold text-xs flex items-center justify-center shrink-0">
                            {getInitials(c.nombre)}
                          </div>
                          <div>
                            <div className="font-semibold text-[#282829]">{c.nombre}</div>
                            <div className="text-xs text-neutral-500">{c.razonSocial}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-xs text-emerald-700 font-medium">
                        {c.celular || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-neutral-600">{c.categoria}</td>
                      <td className="py-3.5 px-4 text-xs text-neutral-500 tabular-nums">
                        <div>{formatShortDate(c.fechaRegistro)}</div>
                        <div className="text-neutral-400">por {c.registradoPor}</div>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium">
                        <span
                          className={
                            c.estado === 'Activo' ? 'text-emerald-700' : 'text-neutral-400'
                          }
                        >
                          {c.estado}
                        </span>
                      </td>
                      <td className="py-3.5 pl-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewing(c)}
                            className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-[#282829] cursor-pointer"
                            title="Ver detalle"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-[#282829] cursor-pointer"
                            title="Editar"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(c)}
                            className="p-2 rounded-lg text-neutral-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                            title="Eliminar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-neutral-100 border-t border-neutral-100">
              <label className="py-2.5 flex items-center gap-2 text-xs font-semibold text-neutral-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selection.allSelected(filteredIds)}
                  onChange={() => selection.toggleAll(filteredIds)}
                  className="w-4 h-4 accent-[#282829] rounded"
                />
                <span>Seleccionar todos ({filteredIds.length})</span>
              </label>
              {filtered.map((c) => (
                <div key={c.id} className="py-3.5 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={selection.isSelected(c.id)}
                      onChange={() => selection.toggle(c.id)}
                      className="w-4 h-4 accent-[#282829] rounded mt-3 shrink-0"
                      aria-label={`Seleccionar ${c.nombre}`}
                    />
                    <div className="w-10 h-10 rounded-xl bg-[#F1F2F4] text-[#282829] font-display font-bold text-xs flex items-center justify-center shrink-0">
                      {getInitials(c.nombre)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[#282829] truncate">
                        {c.nombre}
                      </div>
                      <div className="text-xs text-neutral-500 truncate">
                        {c.razonSocial} · {c.categoria}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-emerald-700 font-mono-num">
                        <Phone className="w-3 h-3" />
                        <span>{c.celular || 'Sin teléfono'}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(c)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-neutral-500 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
              <h3 className="font-display text-base font-bold text-[#282829]">
                {editing ? 'Editar cliente' : 'Agregar cliente'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  Nombre completo *
                </label>
                <input
                  required
                  type="text"
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#282829]"
                  placeholder="Ej. Octavio Méndez"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  Razón social / Club
                </label>
                <input
                  type="text"
                  value={form.razonSocial}
                  onChange={(e) => setForm({ ...form, razonSocial: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#282829]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Celular / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={form.celular}
                    onChange={(e) => setForm({ ...form, celular: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#282829]"
                    placeholder="98 3000 0000"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Categoría
                  </label>
                  <select
                    value={form.categoria}
                    onChange={(e) =>
                      setForm({ ...form, categoria: e.target.value as Cliente['categoria'] })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-white text-sm focus:outline-none focus:border-[#282829]"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">Estado</label>
                <select
                  value={form.estado}
                  onChange={(e) =>
                    setForm({ ...form, estado: e.target.value as Cliente['estado'] })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-white text-sm focus:outline-none focus:border-[#282829]"
                >
                  <option value="Activo">Activo</option>
                  <option value="Inactivo">Inactivo</option>
                </select>
              </div>
            </div>
            <div className="px-5 py-3.5 bg-neutral-50 border-t border-neutral-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-neutral-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#282829] text-white text-sm font-medium hover:bg-black cursor-pointer"
              >
                {editing ? 'Guardar cambios' : 'Guardar cliente'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* View Detail Modal */}
      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
              <h3 className="font-display text-base font-bold text-[#282829]">{viewing.nombre}</h3>
              <button
                type="button"
                onClick={() => setViewing(null)}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-2.5 text-sm">
              <div>
                <span className="text-neutral-500">Razón social: </span>
                <span className="font-medium text-[#282829]">{viewing.razonSocial}</span>
              </div>
              <div>
                <span className="text-neutral-500">Celular: </span>
                <span className="font-mono-num font-medium text-[#282829]">{viewing.celular}</span>
              </div>
              <div>
                <span className="text-neutral-500">Categoría: </span>
                <span className="font-medium text-[#282829]">{viewing.categoria}</span>
              </div>
              <div>
                <span className="text-neutral-500">Pedidos registrados: </span>
                <span className="font-semibold text-[#282829] tabular-nums">
                  {data.pedidos.filter((p) => p.clienteId === viewing.id).length}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Eliminar cliente"
        description={`¿Seguro que deseas eliminar a ${confirmDelete?.nombre} del directorio? Sus pedidos anteriores conservarán su historial.`}
        onConfirm={() => {
          if (confirmDelete) deleteCliente(confirmDelete.id);
        }}
        onClose={() => setConfirmDelete(null)}
      />
      <ConfirmDialog
        open={confirmBulkDelete}
        title={`Eliminar ${selection.selectedCount} clientes`}
        description={`¿Seguro que deseas eliminar los ${selection.selectedCount} clientes seleccionados? Sus pedidos anteriores conservarán su historial.`}
        confirmLabel={`Eliminar (${selection.selectedCount})`}
        onConfirm={() => {
          deleteClientes(selection.selectedIds);
          selection.clear();
        }}
        onClose={() => setConfirmBulkDelete(false)}
      />
    </div>
  );
};
