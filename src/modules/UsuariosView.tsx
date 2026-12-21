import React, { useMemo, useState } from 'react';
import { Lock, Pencil, Plus, Search, Trash2, UserCog, X } from 'lucide-react';
import { BulkActionBar } from '../components/BulkActionBar';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useVindexStore } from '../context/VindexStoreContext';
import { ROLES_CONFIG, ROLE_MAP, MODULE_LABELS } from '../data/seedData';
import { useMultiSelect } from '../hooks/useMultiSelect';
import type { ModuleId, RoleId, Usuario } from '../types/vindex';
import { getInitials } from '../utils/formatters';

export const UsuariosView: React.FC = () => {
  const { data, addUsuario, updateUsuario, deleteUsuario, deleteUsuarios } = useVindexStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Activo' | 'Inactivo'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Usuario | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Usuario | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const [form, setForm] = useState<{
    nombre: string;
    username: string;
    rol: RoleId;
    permisos: ModuleId[];
    estado: Usuario['estado'];
  }>({
    nombre: '',
    username: '',
    rol: 'ventas',
    permisos: ROLE_MAP.ventas.modules,
    estado: 'Activo',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.usuarios.filter((u) => {
      if (statusFilter !== 'ALL' && u.estado !== statusFilter) return false;
      if (!q) return true;
      return (
        u.nombre.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        ROLE_MAP[u.rol].name.toLowerCase().includes(q)
      );
    });
  }, [data.usuarios, search, statusFilter]);

  const deletableIds = useMemo(
    () =>
      filtered
        .filter((u) => u.username !== 'admin' && u.id !== 'usr-admin-root')
        .map((u) => u.id),
    [filtered]
  );
  const selection = useMultiSelect(deletableIds);

  const openNew = () => {
    setEditing(null);
    setForm({
      nombre: '',
      username: '',
      rol: 'ventas',
      permisos: ROLE_MAP.ventas.modules,
      estado: 'Activo',
    });
    setModalOpen(true);
  };

  const openEdit = (u: Usuario) => {
    setEditing(u);
    setForm({
      nombre: u.nombre,
      username: u.username,
      rol: u.rol,
      permisos: u.permisos,
      estado: u.estado,
    });
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nombre.trim() || !form.username.trim()) return;
    if (editing) {
      updateUsuario(editing.id, form);
    } else {
      addUsuario({
        ...form,
        ultimoAcceso: 'Recién creado',
        conectado: false,
      });
    }
    setModalOpen(false);
  };

  const togglePermiso = (mod: ModuleId) => {
    setForm((prev) => ({
      ...prev,
      permisos: prev.permisos.includes(mod)
        ? prev.permisos.filter((m) => m !== mod)
        : [...prev.permisos, mod],
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#282829] tracking-tight">
            Usuarios{' '}
            <span className="text-neutral-400 font-medium text-lg tabular-nums">
              ({data.usuarios.length})
            </span>
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Configura el equipo y los módulos visibles de cada rol (los cambios se reflejan en el menú al instante).
          </p>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#282829] text-white text-sm font-medium hover:bg-black flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Agregar usuario</span>
        </button>
      </div>

      <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, usuario o rol..."
              className="w-full min-h-[40px] pl-10 pr-4 py-2 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#282829]"
            />
          </div>

          <div className="inline-flex p-1 bg-[#F6F7F9] rounded-xl self-start">
            {(['ALL', 'Activo', 'Inactivo'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  statusFilter === st ? 'bg-white text-[#282829] shadow-xs' : 'text-neutral-500'
                }`}
              >
                {st === 'ALL' ? `Todos (${data.usuarios.length})` : st}
              </button>
            ))}
          </div>
        </div>

        <BulkActionBar
          selectedCount={selection.selectedCount}
          visibleCount={deletableIds.length}
          allVisibleSelected={selection.allSelected(deletableIds)}
          onSelectAllVisible={() => selection.toggleAll(deletableIds)}
          onClear={selection.clear}
          onDelete={() => setConfirmBulkDelete(true)}
          entityLabel="usuarios"
        />

        {filtered.length === 0 ? (
          <div className="py-12 text-center border-t border-neutral-100">
            <UserCog className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-[#282829]">Sin usuarios coincidentes</p>
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-neutral-100">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-100 text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                  <th className="py-3 pr-2 w-9">
                    <input
                      type="checkbox"
                      disabled={deletableIds.length === 0}
                      checked={selection.allSelected(deletableIds)}
                      onChange={() => selection.toggleAll(deletableIds)}
                      className="w-4 h-4 accent-[#282829] rounded cursor-pointer disabled:opacity-40"
                      aria-label="Seleccionar usuarios eliminables"
                    />
                  </th>
                  <th className="py-3 pr-4">Usuario</th>
                  <th className="py-3 px-4">Rol</th>
                  <th className="py-3 px-4">Permisos</th>
                  <th className="py-3 px-4">Último acceso</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 pl-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {filtered.map((u) => {
                  const isProtected = u.username === 'admin' || u.id === 'usr-admin-root';
                  return (
                  <tr
                    key={u.id}
                    className={
                      selection.isSelected(u.id) ? 'bg-neutral-100/80' : 'hover:bg-neutral-50/80'
                    }
                  >
                    <td className="py-3.5 pr-2">
                      {!isProtected && (
                        <input
                          type="checkbox"
                          checked={selection.isSelected(u.id)}
                          onChange={() => selection.toggle(u.id)}
                          className="w-4 h-4 accent-[#282829] rounded cursor-pointer"
                          aria-label={`Seleccionar ${u.nombre}`}
                        />
                      )}
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-[#282829] text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                          {getInitials(u.nombre)}
                        </div>
                        <div>
                          <div className="font-semibold text-[#282829]">{u.nombre}</div>
                          <div className="text-xs text-neutral-500 font-mono-num">
                            @{u.username}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-[#282829]">
                      {ROLE_MAP[u.rol]?.name || u.rol}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-neutral-600 max-w-xs">
                      {u.rol === 'admin'
                        ? 'Todas las secciones'
                        : u.permisos.map((p) => MODULE_LABELS[p]).join(' · ')}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-neutral-500">
                      <div>{u.ultimoAcceso}</div>
                      <div className={u.conectado ? 'text-emerald-600 font-medium' : 'text-neutral-400'}>
                        {u.conectado ? 'Conectado ahora' : 'Desconectado'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium">
                      <span
                        className={u.estado === 'Activo' ? 'text-emerald-700' : 'text-neutral-400'}
                      >
                        {u.estado}
                      </span>
                    </td>
                    <td className="py-3.5 pl-4 text-right">
                      {u.username === 'admin' ? (
                        <span className="inline-flex items-center gap-1 text-xs text-neutral-400">
                          <Lock className="w-3.5 h-3.5" />
                          <span>Administrador</span>
                        </span>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(u)}
                            className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-[#282829] cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(u)}
                            className="p-2 rounded-lg text-neutral-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg bg-white rounded-2xl border border-neutral-200 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
              <h3 className="font-display text-base font-bold text-[#282829]">
                {editing ? 'Editar usuario' : 'Agregar usuario'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Nombre completo *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.nombre}
                    onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Usuario *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value.toUpperCase() })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">Rol</label>
                  <select
                    value={form.rol}
                    onChange={(e) => {
                      const nextRol = e.target.value as RoleId;
                      setForm({
                        ...form,
                        rol: nextRol,
                        permisos: ROLE_MAP[nextRol].modules,
                      });
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-sm"
                  >
                    {ROLES_CONFIG.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Estado
                  </label>
                  <select
                    value={form.estado}
                    onChange={(e) =>
                      setForm({ ...form, estado: e.target.value as Usuario['estado'] })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-sm"
                  >
                    <option value="Activo">Activo</option>
                    <option value="Inactivo">Inactivo</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-2">
                  Módulos asignados
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(MODULE_LABELS) as ModuleId[]).map((mod) => (
                    <label
                      key={mod}
                      className="flex items-center gap-2 p-2 rounded-xl border border-neutral-200 text-xs cursor-pointer hover:bg-neutral-50"
                    >
                      <input
                        type="checkbox"
                        checked={form.permisos.includes(mod)}
                        onChange={() => togglePermiso(mod)}
                        className="accent-[#282829]"
                      />
                      <span>{MODULE_LABELS[mod]}</span>
                    </label>
                  ))}
                </div>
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
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Eliminar usuario"
        description={`¿Seguro que deseas eliminar la cuenta de ${confirmDelete?.nombre} (@${confirmDelete?.username})?`}
        onConfirm={() => {
          if (confirmDelete) deleteUsuario(confirmDelete.id);
        }}
        onClose={() => setConfirmDelete(null)}
      />
      <ConfirmDialog
        open={confirmBulkDelete}
        title={`Eliminar ${selection.selectedCount} usuarios`}
        description={`¿Seguro que deseas eliminar las ${selection.selectedCount} cuentas de usuario seleccionadas?`}
        confirmLabel={`Eliminar (${selection.selectedCount})`}
        onConfirm={() => {
          deleteUsuarios(selection.selectedIds);
          selection.clear();
        }}
        onClose={() => setConfirmBulkDelete(false)}
      />
    </div>
  );
};
