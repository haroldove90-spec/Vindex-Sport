import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { EMPTY_DATA, ROLE_MAP, SAMPLE_DATA } from '../data/seedData';
import { clearSampleRecordsInSupabase, type SupabaseCleanupResult } from '../services/supabaseService';
import type {
  AnotacionPedido,
  BusinessConfig,
  Cliente,
  Gasto,
  ModuleId,
  Pago,
  Pedido,
  Producto,
  RoleId,
  Usuario,
  VentaPos,
  VindexStoreData,
} from '../types/vindex';

const STORAGE_KEY = 'vindex_sport_db_v1';
const SAMPLE_CLEARED_KEY = 'vindex_sample_data_cleared';

interface VindexContextValue {
  activeRole: RoleId | null;
  activeModule: ModuleId;
  selectRole: (role: RoleId) => void;
  logout: () => void;
  setActiveModule: (module: ModuleId) => void;
  data: VindexStoreData;
  sampleCleared: boolean;
  hasSampleData: boolean;
  clearSampleData: () => Promise<SupabaseCleanupResult>;
  // CRUD Clientes
  addCliente: (cliente: Omit<Cliente, 'id' | 'fechaRegistro'>) => void;
  updateCliente: (id: string, patch: Partial<Cliente>) => void;
  deleteCliente: (id: string) => void;
  // CRUD Productos
  addProducto: (producto: Omit<Producto, 'id'>) => void;
  updateProducto: (id: string, patch: Partial<Producto>) => void;
  deleteProducto: (id: string) => void;
  // CRUD Pedidos y sincronización
  addPedido: (pedido: Omit<Pedido, 'id' | 'folio'>) => void;
  updatePedido: (id: string, patch: Partial<Pedido>) => void;
  deletePedido: (id: string) => void;
  addAnotacion: (pedidoId: string, texto: string, especial?: boolean) => void;
  marcarImpreso: (pedidoId: string, rolloPapel?: string) => void;
  regresarAPorImprimir: (pedidoId: string, motivo?: string) => void;
  // CRUD Pagos
  addPago: (pago: Omit<Pago, 'id'>) => void;
  deletePago: (id: string) => void;
  // Ventas POS
  addVenta: (venta: Omit<VentaPos, 'id' | 'folio'>) => void;
  // Gastos
  addGasto: (gasto: Omit<Gasto, 'id'>) => void;
  deleteGasto: (id: string) => void;
  // Usuarios
  addUsuario: (usuario: Omit<Usuario, 'id'>) => void;
  updateUsuario: (id: string, patch: Partial<Usuario>) => void;
  deleteUsuario: (id: string) => void;
  // Config
  updateConfig: (patch: Partial<BusinessConfig>) => void;
}

const VindexStoreContext = createContext<VindexContextValue | null>(null);

function loadInitialStore(): { store: VindexStoreData; cleared: boolean } {
  try {
    const isCleared = localStorage.getItem(SAMPLE_CLEARED_KEY) === 'true';
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VindexStoreData;
      const normalizedPedidos = (parsed.pedidos || []).map((p) => ({
        ...p,
        anotaciones: Array.isArray(p.anotaciones) ? p.anotaciones : [],
      }));
      if (isCleared) {
        return {
          cleared: true,
          store: {
            config: parsed.config || EMPTY_DATA.config,
            clientes: (parsed.clientes || []).filter((c) => !c.isSample),
            productos: (parsed.productos || []).filter((p) => !p.isSample),
            pedidos: normalizedPedidos.filter((p) => !p.isSample),
            pagos: (parsed.pagos || []).filter((p) => !p.isSample),
            ventas: (parsed.ventas || []).filter((v) => !v.isSample),
            gastos: (parsed.gastos || []).filter((g) => !g.isSample),
            usuarios: (parsed.usuarios || []).filter((u) => !u.isSample),
          },
        };
      }
      return { cleared: false, store: { ...parsed, pedidos: normalizedPedidos } };
    }
    if (isCleared) {
      return { cleared: true, store: EMPTY_DATA };
    }
    return { cleared: false, store: SAMPLE_DATA };
  } catch {
    return { cleared: false, store: SAMPLE_DATA };
  }
}

export const VindexStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => loadInitialStore(), []);
  const [data, setData] = useState<VindexStoreData>(initial.store);
  const [sampleCleared, setSampleCleared] = useState<boolean>(initial.cleared);
  const [activeRole, setActiveRole] = useState<RoleId | null>(null);
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  }, [data]);

  const hasSampleData = useMemo(() => {
    return (
      data.clientes.some((i) => i.isSample) ||
      data.productos.some((i) => i.isSample) ||
      data.pedidos.some((i) => i.isSample) ||
      data.pagos.some((i) => i.isSample) ||
      data.ventas.some((i) => i.isSample) ||
      data.gastos.some((i) => i.isSample) ||
      data.usuarios.some((i) => i.isSample)
    );
  }, [data]);

  const selectRole = (role: RoleId) => {
    setActiveRole(role);
    setActiveModule(ROLE_MAP[role].defaultModule);
  };

  const logout = () => {
    setActiveRole(null);
  };

  const clearSampleData = async (): Promise<SupabaseCleanupResult> => {
    const sampleIdsByTable: Record<string, string[]> = {
      clientes: data.clientes.filter((i) => i.isSample).map((i) => i.id),
      productos: data.productos.filter((i) => i.isSample).map((i) => i.id),
      pedidos: data.pedidos.filter((i) => i.isSample).map((i) => i.id),
      pagos: data.pagos.filter((i) => i.isSample).map((i) => i.id),
      ventas: data.ventas.filter((i) => i.isSample).map((i) => i.id),
      gastos: data.gastos.filter((i) => i.isSample).map((i) => i.id),
      usuarios: data.usuarios.filter((i) => i.isSample).map((i) => i.id),
    };

    try {
      localStorage.setItem(SAMPLE_CLEARED_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
    setSampleCleared(true);

    setData((prev) => {
      const remainingUsuarios = prev.usuarios.filter((u) => !u.isSample);
      return {
        ...prev,
        clientes: prev.clientes.filter((c) => !c.isSample),
        productos: prev.productos.filter((p) => !p.isSample),
        pedidos: prev.pedidos.filter((p) => !p.isSample),
        pagos: prev.pagos.filter((p) => !p.isSample),
        ventas: prev.ventas.filter((v) => !v.isSample),
        gastos: prev.gastos.filter((g) => !g.isSample),
        usuarios: remainingUsuarios.length > 0 ? remainingUsuarios : EMPTY_DATA.usuarios,
      };
    });

    return await clearSampleRecordsInSupabase(sampleIdsByTable);
  };

  const addCliente = (cliente: Omit<Cliente, 'id' | 'fechaRegistro'>) => {
    const today = new Date().toISOString().slice(0, 10);
    setData((prev) => ({
      ...prev,
      clientes: [
        { ...cliente, id: `cli-${Date.now()}`, fechaRegistro: today, isSample: false },
        ...prev.clientes,
      ],
    }));
  };

  const updateCliente = (id: string, patch: Partial<Cliente>) => {
    setData((prev) => ({
      ...prev,
      clientes: prev.clientes.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const deleteCliente = (id: string) => {
    setData((prev) => ({
      ...prev,
      clientes: prev.clientes.filter((c) => c.id !== id),
    }));
  };

  const addProducto = (producto: Omit<Producto, 'id'>) => {
    setData((prev) => ({
      ...prev,
      productos: [{ ...producto, id: `prod-${Date.now()}`, isSample: false }, ...prev.productos],
    }));
  };

  const updateProducto = (id: string, patch: Partial<Producto>) => {
    setData((prev) => ({
      ...prev,
      productos: prev.productos.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  };

  const deleteProducto = (id: string) => {
    setData((prev) => ({
      ...prev,
      productos: prev.productos.filter((p) => p.id !== id),
    }));
  };

  const addPedido = (pedido: Omit<Pedido, 'id' | 'folio'>) => {
    setData((prev) => {
      const nextNum =
        prev.pedidos.reduce((max, item) => {
          const n = parseInt(item.folio.replace(/\D/g, ''), 10);
          return Number.isNaN(n) ? max : Math.max(max, n);
        }, 0) + 1;
      const newPed: Pedido = {
        ...pedido,
        id: `ped-${Date.now()}`,
        folio: `P${nextNum}`,
        isSample: false,
      };
      return {
        ...prev,
        pedidos: [newPed, ...prev.pedidos],
      };
    });
  };

  const updatePedido = (id: string, patch: Partial<Pedido>) => {
    setData((prev) => ({
      ...prev,
      pedidos: prev.pedidos.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  };

  const deletePedido = (id: string) => {
    setData((prev) => ({
      ...prev,
      pedidos: prev.pedidos.filter((p) => p.id !== id),
    }));
  };

  const getActiveAuthor = (): { autor: string; rol: RoleId; modulo: ModuleId } => {
    const rol: RoleId = activeRole || 'admin';
    return {
      autor: ROLE_MAP[rol].name,
      rol,
      modulo: activeModule,
    };
  };

  const addAnotacion = (pedidoId: string, texto: string, especial = false) => {
    const clean = texto.trim();
    if (!clean) return;
    const { autor, rol, modulo } = getActiveAuthor();
    const newNote: AnotacionPedido = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      texto: clean,
      autor,
      rol,
      modulo,
      fechaHora: new Date().toISOString(),
      especial,
    };
    setData((prev) => ({
      ...prev,
      pedidos: prev.pedidos.map((p) =>
        p.id === pedidoId ? { ...p, anotaciones: [newNote, ...(p.anotaciones || [])] } : p
      ),
    }));
  };

  const marcarImpreso = (pedidoId: string, rolloPapel?: string) => {
    const { autor, rol, modulo } = getActiveAuthor();
    const now = new Date().toISOString();
    const autoNote: AnotacionPedido = {
      id: `note-${Date.now()}-imp`,
      texto: rolloPapel
        ? `Trabajo marcado como impreso (${rolloPapel}) y enviado a Sublimación y corte.`
        : 'Trabajo marcado como impreso y enviado a Sublimación y corte.',
      autor,
      rol,
      modulo,
      fechaHora: now,
      especial: false,
    };
    setData((prev) => ({
      ...prev,
      pedidos: prev.pedidos.map((p) =>
        p.id === pedidoId
          ? {
              ...p,
              etapa: 'Sublimación y corte',
              sublimacionEstado: 'Impreso',
              fechaImpresion: now,
              impresoPor: autor,
              rolloPapel: rolloPapel || p.rolloPapel,
              anotaciones: [autoNote, ...(p.anotaciones || [])],
            }
          : p
      ),
    }));
  };

  const regresarAPorImprimir = (pedidoId: string, motivo?: string) => {
    const { autor, rol, modulo } = getActiveAuthor();
    const now = new Date().toISOString();
    const autoNote: AnotacionPedido = {
      id: `note-${Date.now()}-reimp`,
      texto: motivo?.trim()
        ? `Reimpresión solicitada: ${motivo.trim()}`
        : 'Trabajo regresado a Por imprimir para reimpresión.',
      autor,
      rol,
      modulo,
      fechaHora: now,
      especial: true,
    };
    setData((prev) => ({
      ...prev,
      pedidos: prev.pedidos.map((p) =>
        p.id === pedidoId
          ? {
              ...p,
              etapa: 'Por imprimir',
              sublimacionEstado: 'Por imprimir',
              fechaImpresion: undefined,
              impresoPor: undefined,
              anotaciones: [autoNote, ...(p.anotaciones || [])],
            }
          : p
      ),
    }));
  };

  const addPago = (pago: Omit<Pago, 'id'>) => {
    setData((prev) => {
      const updatedPedidos = prev.pedidos.map((ped) =>
        ped.id === pago.pedidoId ? { ...ped, pagado: ped.pagado + pago.monto } : ped
      );
      return {
        ...prev,
        pedidos: updatedPedidos,
        pagos: [{ ...pago, id: `pag-${Date.now()}`, isSample: false }, ...prev.pagos],
      };
    });
  };

  const deletePago = (id: string) => {
    setData((prev) => {
      const target = prev.pagos.find((p) => p.id === id);
      const updatedPedidos = target
        ? prev.pedidos.map((ped) =>
            ped.id === target.pedidoId
              ? { ...ped, pagado: Math.max(0, ped.pagado - target.monto) }
              : ped
          )
        : prev.pedidos;
      return {
        ...prev,
        pedidos: updatedPedidos,
        pagos: prev.pagos.filter((p) => p.id !== id),
      };
    });
  };

  const addVenta = (venta: Omit<VentaPos, 'id' | 'folio'>) => {
    setData((prev) => {
      const nextNum =
        prev.ventas.reduce((max, item) => {
          const n = parseInt(item.folio.replace(/\D/g, ''), 10);
          return Number.isNaN(n) ? max : Math.max(max, n);
        }, 100) + 1;
      const newVenta: VentaPos = {
        ...venta,
        id: `vta-${Date.now()}`,
        folio: `V-${nextNum}`,
        isSample: false,
      };
      const newPago: Pago = {
        id: `pag-vta-${Date.now()}`,
        fecha: venta.fecha,
        pedidoId: newVenta.id,
        folio: newVenta.folio,
        clienteNombre: venta.clienteNombre,
        trabajo: `Venta mostrador (${venta.items.length} prod.)`,
        tipo: 'Venta mostrador',
        metodo: venta.metodoPago,
        monto: venta.total,
        saldoRestante: 0,
        registradoPor: activeRole ? ROLE_MAP[activeRole].name : 'Ventas',
        isSample: false,
      };
      return {
        ...prev,
        ventas: [newVenta, ...prev.ventas],
        pagos: [newPago, ...prev.pagos],
      };
    });
  };

  const addGasto = (gasto: Omit<Gasto, 'id'>) => {
    setData((prev) => ({
      ...prev,
      gastos: [{ ...gasto, id: `gas-${Date.now()}`, isSample: false }, ...prev.gastos],
    }));
  };

  const deleteGasto = (id: string) => {
    setData((prev) => ({
      ...prev,
      gastos: prev.gastos.filter((g) => g.id !== id),
    }));
  };

  const addUsuario = (usuario: Omit<Usuario, 'id'>) => {
    setData((prev) => ({
      ...prev,
      usuarios: [{ ...usuario, id: `usr-${Date.now()}`, isSample: false }, ...prev.usuarios],
    }));
  };

  const updateUsuario = (id: string, patch: Partial<Usuario>) => {
    setData((prev) => ({
      ...prev,
      usuarios: prev.usuarios.map((u) => (u.id === id ? { ...u, ...patch } : u)),
    }));
  };

  const deleteUsuario = (id: string) => {
    setData((prev) => ({
      ...prev,
      usuarios: prev.usuarios.filter((u) => u.id !== id),
    }));
  };

  const updateConfig = (patch: Partial<BusinessConfig>) => {
    setData((prev) => ({
      ...prev,
      config: { ...prev.config, ...patch },
    }));
  };

  return (
    <VindexStoreContext.Provider
      value={{
        activeRole,
        activeModule,
        selectRole,
        logout,
        setActiveModule,
        data,
        sampleCleared,
        hasSampleData,
        clearSampleData,
        addCliente,
        updateCliente,
        deleteCliente,
        addProducto,
        updateProducto,
        deleteProducto,
        addPedido,
        updatePedido,
        deletePedido,
        addAnotacion,
        marcarImpreso,
        regresarAPorImprimir,
        addPago,
        deletePago,
        addVenta,
        addGasto,
        deleteGasto,
        addUsuario,
        updateUsuario,
        deleteUsuario,
        updateConfig,
      }}
    >
      {children}
    </VindexStoreContext.Provider>
  );
};

export function useVindexStore(): VindexContextValue {
  const ctx = useContext(VindexStoreContext);
  if (!ctx) throw new Error('useVindexStore must be used within VindexStoreProvider');
  return ctx;
}
