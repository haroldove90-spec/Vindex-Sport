import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  CANONICAL_MODULE_ORDER,
  EMPTY_DATA,
  INITIAL_CONFIG,
  ROLE_MAP,
  SAMPLE_DATA,
} from '../data/seedData';
import {
  clearSampleRecordsInSupabase,
  deleteRowsInSupabase,
  fetchStoreFromSupabase,
  getSupabaseClient,
  isSupabaseConfigured,
  pushStoreToSupabase,
  syncUpsertRow,
  toClienteRow,
  toCotizacionRow,
  toPagoRow,
  toPedidoRow,
  type SupabaseCleanupResult,
  type SupabaseSyncResult,
} from '../services/supabaseService';
import type {
  AnotacionPedido,
  BusinessConfig,
  Cliente,
  EtapaPedido,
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
import { getLocalTodayIso, isPrintableTecnica } from '../utils/formatters';

const STORAGE_KEY = 'vindex_sport_db_v1';
const SAMPLE_CLEARED_KEY = 'vindex_sample_data_cleared';
const AUTH_ROLE_KEY = 'vindex_auth_role';
const AUTH_MODULE_KEY = 'vindex_auth_module';
const AUTH_CLIENT_ID_KEY = 'vindex_auth_client_id';

function loadInitialSession(): { role: RoleId | null; module: ModuleId; clientId: string } {
  try {
    const savedRole = localStorage.getItem(AUTH_ROLE_KEY) as RoleId | null;
    const savedModule = (localStorage.getItem(AUTH_MODULE_KEY) as ModuleId | null) || 'dashboard';
    const savedClientId = localStorage.getItem(AUTH_CLIENT_ID_KEY) || '';
    if (savedRole && savedRole in ROLE_MAP) {
      const allowedModules = ROLE_MAP[savedRole].modules;
      const validModule = allowedModules.includes(savedModule)
        ? savedModule
        : ROLE_MAP[savedRole].defaultModule;
      return { role: savedRole, module: validModule, clientId: savedClientId };
    }
  } catch {
    // Ignore storage errors
  }
  return { role: null, module: 'dashboard', clientId: '' };
}

interface VindexContextValue {
  activeRole: RoleId | null;
  activeModule: ModuleId;
  activeAuthorName: string;
  activeClientId: string;
  setActiveClientId: (clientId: string) => void;
  effectiveRoleModules: ModuleId[];
  selectRole: (role: RoleId) => void;
  logout: () => void;
  setActiveModule: (module: ModuleId) => void;
  data: VindexStoreData;
  sampleCleared: boolean;
  hasSampleData: boolean;
  clearSampleData: () => Promise<SupabaseCleanupResult>;
  lastSyncResult: SupabaseSyncResult | null;
  syncWithSupabaseNow: () => Promise<SupabaseSyncResult>;
  pullFromSupabaseNow: () => Promise<SupabaseSyncResult>;
  // CRUD Clientes
  addCliente: (cliente: Omit<Cliente, 'id' | 'fechaRegistro'>) => Cliente;
  updateCliente: (id: string, patch: Partial<Cliente>) => void;
  deleteCliente: (id: string) => void;
  deleteClientes: (ids: string[]) => void;
  // CRUD Productos
  addProducto: (producto: Omit<Producto, 'id'>) => Producto;
  addProductos: (productos: Omit<Producto, 'id'>[]) => Producto[];
  updateProducto: (id: string, patch: Partial<Producto>) => void;
  deleteProducto: (id: string) => void;
  deleteProductos: (ids: string[]) => void;
  importSystemData: (payload: Partial<VindexStoreData>) => void;
  // CRUD Pedidos y sincronización
  addPedido: (pedido: Omit<Pedido, 'id' | 'folio'>, metodoAnticipo?: Pago['metodo']) => Pedido;
  convertirCotizacionAPedido: (
    cotizacionId: string,
    datos: {
      fechaPedido: string;
      fechaEntrega: string;
      horaEntrega?: string;
      anticipo?: number;
      metodoAnticipo?: Pago['metodo'];
    }
  ) => Pedido | null;
  updatePedido: (id: string, patch: Partial<Pedido>) => void;
  deletePedido: (id: string) => void;
  deletePedidos: (ids: string[]) => void;
  cambiarEtapaPedido: (
    pedidoId: string,
    nuevaEtapa: EtapaPedido,
    opciones?: { motivo?: string; rolloPapel?: string; especial?: boolean; omitirNota?: boolean }
  ) => void;
  addAnotacion: (pedidoId: string, texto: string, especial?: boolean, interna?: boolean) => void;
  deleteAnotacion: (pedidoId: string, noteId: string) => void;
  marcarImpreso: (pedidoId: string, rolloPapel?: string) => void;
  regresarAPorImprimir: (pedidoId: string, motivo?: string) => void;
  // CRUD Pagos
  addPago: (pago: Omit<Pago, 'id' | 'saldoRestante'>) => void;
  deletePago: (id: string) => void;
  deletePagos: (ids: string[]) => void;
  liquidarYEntregarPedido: (
    pedidoId: string,
    monto: number,
    metodo: Pago['metodo'],
    marcarEntregado?: boolean
  ) => void;
  // Ventas POS
  addVenta: (venta: Omit<VentaPos, 'id' | 'folio'>) => VentaPos;
  deleteVenta: (ventaId: string) => void;
  deleteVentas: (ventaIds: string[]) => void;
  // Gastos
  addGasto: (gasto: Omit<Gasto, 'id'>) => void;
  deleteGasto: (id: string) => void;
  deleteGastos: (ids: string[]) => void;
  // Usuarios
  addUsuario: (usuario: Omit<Usuario, 'id'>) => void;
  updateUsuario: (id: string, patch: Partial<Usuario>) => void;
  deleteUsuario: (id: string) => void;
  deleteUsuarios: (ids: string[]) => void;
  // Config
  updateConfig: (patch: Partial<BusinessConfig>) => void;
}

const VindexStoreContext = createContext<VindexContextValue | null>(null);

/**
 * Recalcula `pagado` en cada pedido (cuando tiene pagos asociados) y el
 * `saldoRestante` cronológico en cada movimiento de `pagos` para evitar
 * saldos congelados tras agregar, liquidar o eliminar abonos.
 */
function recalculateBalances(
  pedidos: Pedido[],
  pagos: Pago[]
): { pedidos: Pedido[]; pagos: Pago[] } {
  const pedidoMap = new Map(pedidos.map((p) => [p.id, p]));
  const totalPagadoByPedido = new Map<string, number>();

  // Ordenar pagos de más antiguo a más reciente para calcular saldo acumulado
  const ordered = [...pagos].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const recalculatedSaldoByPagoId = new Map<string, number>();

  for (const pago of ordered) {
    let ped = pedidoMap.get(pago.pedidoId);
    if (!ped && pago.folio) {
      ped = pedidos.find(
        (p) =>
          p.folio === pago.folio &&
          (!pago.clienteNombre || p.clienteNombre.toLowerCase() === pago.clienteNombre.toLowerCase())
      );
    }
    if (!ped) {
      recalculatedSaldoByPagoId.set(pago.id, pago.tipo === 'Venta mostrador' ? 0 : pago.saldoRestante);
      continue;
    }
    const prevPaid = totalPagadoByPedido.get(ped.id) || 0;
    const nextPaid = prevPaid + (Number(pago.monto) || 0);
    totalPagadoByPedido.set(ped.id, nextPaid);
    recalculatedSaldoByPagoId.set(pago.id, Math.max(0, Number(ped.total || 0) - nextPaid));
  }

  const nextPagos = pagos.map((p) => ({
    ...p,
    saldoRestante: recalculatedSaldoByPagoId.has(p.id)
      ? recalculatedSaldoByPagoId.get(p.id)!
      : p.saldoRestante,
  }));

  const nextPedidos = pedidos.map((ped) => {
    if (totalPagadoByPedido.has(ped.id)) {
      return { ...ped, pagado: totalPagadoByPedido.get(ped.id)! };
    }
    // Preservar siempre el pagado registrado en el pedido
    return ped;
  });

  return { pedidos: nextPedidos, pagos: nextPagos };
}

function loadInitialStore(): { store: VindexStoreData; cleared: boolean } {
  try {
    const isCleared = localStorage.getItem(SAMPLE_CLEARED_KEY) === 'true';
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VindexStoreData;
      const normalizedPedidos = (parsed.pedidos || []).map((p) => ({
        ...p,
        anotaciones: Array.isArray(p.anotaciones) ? p.anotaciones : [],
        disenoArchivos: (p.disenoArchivos || []).map((img) =>
          typeof img === 'string' && img.length > 350000 && img.startsWith('data:image/')
            ? 'Archivo: Referencia de diseño'
            : img
        ),
      }));
      const baseClientes = isCleared
        ? (parsed.clientes || []).filter((c) => !c.isSample)
        : parsed.clientes || [];
      const baseProductos = isCleared
        ? (parsed.productos || []).filter((p) => !p.isSample)
        : parsed.productos || [];
      const basePedidos = isCleared
        ? normalizedPedidos.filter((p) => !p.isSample)
        : normalizedPedidos;
      const basePagos = isCleared
        ? (parsed.pagos || []).filter((p) => !p.isSample)
        : parsed.pagos || [];
      const baseVentas = isCleared
        ? (parsed.ventas || []).filter((v) => !v.isSample)
        : parsed.ventas || [];
      const baseGastos = isCleared
        ? (parsed.gastos || []).filter((g) => !g.isSample)
        : parsed.gastos || [];
      const baseUsuarios = isCleared
        ? (parsed.usuarios || []).filter((u) => !u.isSample)
        : parsed.usuarios || [];

      const safeUsuarios =
        isCleared && baseUsuarios.length === 0 ? EMPTY_DATA.usuarios : baseUsuarios;

      const resolvedConfig: BusinessConfig = parsed.config
        ? {
            ...INITIAL_CONFIG,
            ...parsed.config,
            direccion:
              !parsed.config.direccion || parsed.config.direccion.includes('Insurgentes')
                ? INITIAL_CONFIG.direccion
                : parsed.config.direccion,
            telefono:
              !parsed.config.telefono || parsed.config.telefono.includes('3154')
                ? INITIAL_CONFIG.telefono
                : parsed.config.telefono,
            whatsapp:
              !parsed.config.whatsapp || parsed.config.whatsapp.includes('3154')
                ? INITIAL_CONFIG.whatsapp
                : parsed.config.whatsapp,
            pieMembretada:
              !parsed.config.pieMembretada || parsed.config.pieMembretada.includes('3154')
                ? INITIAL_CONFIG.pieMembretada
                : parsed.config.pieMembretada,
          }
        : EMPTY_DATA.config;

      return {
        cleared: isCleared,
        store: {
          config: resolvedConfig,
          clientes: baseClientes,
          productos: baseProductos,
          pedidos: basePedidos,
          pagos: basePagos,
          ventas: baseVentas,
          gastos: baseGastos,
          usuarios: safeUsuarios,
        },
      };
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
  const initialSession = useMemo(() => loadInitialSession(), []);
  const [data, setData] = useState<VindexStoreData>(initial.store);
  const [sampleCleared, setSampleCleared] = useState<boolean>(initial.cleared);
  const [activeRole, setActiveRole] = useState<RoleId | null>(initialSession.role);
  const [activeModule, setActiveModule] = useState<ModuleId>(initialSession.module);
  const [activeClientId, setActiveClientId] = useState<string>(
    initialSession.clientId || initial.store.clientes[0]?.id || ''
  );
  const [lastSyncResult, setLastSyncResult] = useState<SupabaseSyncResult | null>(null);
  const supabaseHydratedRef = useRef(false);
  const skipNextPushRef = useRef(false);
  const dirtyRef = useRef(false);
  const isPushingRef = useRef(false);
  const latestDataRef = useRef(data);

  // Persistir sesión de autenticación y navegación activa
  useEffect(() => {
    try {
      if (activeRole) {
        localStorage.setItem(AUTH_ROLE_KEY, activeRole);
      } else {
        localStorage.removeItem(AUTH_ROLE_KEY);
      }
    } catch {
      // Ignore
    }
  }, [activeRole]);

  useEffect(() => {
    try {
      if (activeRole && activeModule) {
        localStorage.setItem(AUTH_MODULE_KEY, activeModule);
      }
    } catch {
      // Ignore
    }
  }, [activeRole, activeModule]);

  useEffect(() => {
    try {
      if (activeClientId) {
        localStorage.setItem(AUTH_CLIENT_ID_KEY, activeClientId);
      }
    } catch {
      // Ignore
    }
  }, [activeClientId]);

  useEffect(() => {
    latestDataRef.current = data;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  }, [data]);

  // Carga inicial desde Supabase (si está configurado y las tablas ya existen)
  useEffect(() => {
    if (!isSupabaseConfigured()) {
      supabaseHydratedRef.current = true;
      return;
    }
    let cancelled = false;
    (async () => {
      const { data: remote, errors } = await fetchStoreFromSupabase(initial.cleared);
      if (cancelled) return;
      const remoteHasAnyData =
        Boolean(remote) &&
        ((remote?.clientes?.length || 0) > 0 ||
          (remote?.productos?.length || 0) > 0 ||
          (remote?.pedidos?.length || 0) > 0 ||
          (remote?.pagos?.length || 0) > 0 ||
          (remote?.ventas?.length || 0) > 0 ||
          (remote?.gastos?.length || 0) > 0 ||
          Boolean(remote?.config));

      if (remote && (remoteHasAnyData || remote.config)) {
        skipNextPushRef.current = true;
        setLastSyncResult({
          ok: errors.length === 0,
          message:
            errors.length === 0
              ? 'Datos sincronizados correctamente con Supabase.'
              : `Datos cargados parcialmente (${errors.join(', ')}).`,
          errors,
        });
        setData((prev) => {
            const remotePedidos = remote.pedidos || [];
            const mergedMap = new Map<string, Pedido>();
            prev.pedidos.forEach((p) => mergedMap.set(p.id, p));
            remotePedidos.forEach((p) => mergedMap.set(p.id, p));
            const mergedPedidos = Array.from(mergedMap.values());

            const remoteClientes = remote.clientes || [];
            const clientMap = new Map<string, Cliente>();
            prev.clientes.forEach((c) => clientMap.set(c.id, c));
            remoteClientes.forEach((c) => clientMap.set(c.id, c));
            const mergedClientes = Array.from(clientMap.values());

            const remotePagos = remote.pagos || [];
            const pagoMap = new Map<string, Pago>();
            prev.pagos.forEach((pag) => pagoMap.set(pag.id, pag));
            remotePagos.forEach((pag) => pagoMap.set(pag.id, pag));
            const mergedPagos = Array.from(pagoMap.values());

            return {
              config: remote.config || prev.config,
              clientes: remoteHasAnyData ? mergedClientes : prev.clientes,
              productos: remoteHasAnyData ? remote.productos || [] : prev.productos,
              pedidos: remoteHasAnyData ? mergedPedidos : prev.pedidos,
              pagos: remoteHasAnyData ? mergedPagos : prev.pagos,
              ventas: remoteHasAnyData ? remote.ventas || [] : prev.ventas,
              gastos: remoteHasAnyData ? remote.gastos || [] : prev.gastos,
              usuarios:
                remote.usuarios && remote.usuarios.length > 0 ? remote.usuarios : prev.usuarios,
            };
          });

          // Si hay clientes o pedidos locales que aún no estaban en Supabase, enviarlos de inmediato
          const remoteClientIds = new Set((remote.clientes || []).map((c) => c.id));
          const missingClients = latestDataRef.current.clientes.filter(
            (c) => !c.isSample && !remoteClientIds.has(c.id)
          );
          if (missingClients.length > 0) {
            for (const mc of missingClients) {
              void syncUpsertRow('clientes', toClienteRow(mc));
            }
          }

          // Si hay cotizaciones o pedidos locales que aún no estaban en Supabase, enviarlos
          const remoteIds = new Set((remote.pedidos || []).map((p) => p.id));
          const missingQuotes = latestDataRef.current.pedidos.filter(
            (p) => (p.isCotizacion || p.folio.startsWith('C')) && !remoteIds.has(p.id)
          );
          if (missingQuotes.length > 0) {
            const client = getSupabaseClient();
            if (client) {
              void client
                .from('cotizaciones')
                .upsert(missingQuotes.map(toCotizacionRow), { onConflict: 'id' });
            }
          }
          const missingOrders = latestDataRef.current.pedidos.filter(
            (p) => !p.isCotizacion && !p.folio.startsWith('C') && !remoteIds.has(p.id)
          );
          if (missingOrders.length > 0) {
            for (const mo of missingOrders) {
              void syncUpsertRow('pedidos', toPedidoRow(mo));
            }
          }
        } else if (errors.length > 0) {
        const hasPermissionError = errors.some(
          (e) => e.toLowerCase().includes('permission denied') || e.includes('42501')
        );
        setLastSyncResult({
          ok: false,
          message: hasPermissionError
            ? 'Supabase rechazó el acceso por falta de permisos GRANT en las tablas. Ejecuta los GRANT en SQL Editor.'
            : 'No se pudo leer Supabase (verifica el SQL y permisos).',
          errors,
        });
        skipNextPushRef.current = false;
      } else {
        skipNextPushRef.current = false;
      }
      supabaseHydratedRef.current = true;
    })();
    return () => {
      cancelled = true;
    };
  }, [initial.cleared]);

  // Sincronización automática en segundo plano hacia Supabase tras cambios locales
  useEffect(() => {
    if (!isSupabaseConfigured() || !supabaseHydratedRef.current) return;
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }
    dirtyRef.current = true;
    const timer = window.setTimeout(async () => {
      if (isPushingRef.current) return;
      isPushingRef.current = true;
      try {
        const res = await pushStoreToSupabase(data);
        if (res.ok) dirtyRef.current = false;
        setLastSyncResult(res);
      } finally {
        isPushingRef.current = false;
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [data]);

  // Si el usuario cierra o cambia de pestaña con un cambio pendiente, intenta enviar al instante
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const flushOnHide = () => {
      if (document.visibilityState === 'hidden' && supabaseHydratedRef.current && dirtyRef.current) {
        dirtyRef.current = false;
        void pushStoreToSupabase(latestDataRef.current);
      }
    };
    document.addEventListener('visibilitychange', flushOnHide);
    return () => document.removeEventListener('visibilitychange', flushOnHide);
  }, []);

  const syncWithSupabaseNow = async (): Promise<SupabaseSyncResult> => {
    const res = await pushStoreToSupabase(data);
    if (res.ok) dirtyRef.current = false;
    setLastSyncResult(res);
    return res;
  };

  const pullFromSupabaseNow = async (): Promise<SupabaseSyncResult> => {
    if (!isSupabaseConfigured()) {
      const res = { ok: false, message: 'Supabase no configurado.', errors: [] };
      setLastSyncResult(res);
      return res;
    }
    const { data: remote, errors } = await fetchStoreFromSupabase(sampleCleared);
    if (errors.length > 0 || !remote) {
      const hasPermissionError = errors.some(
        (e) => e.toLowerCase().includes('permission denied') || e.includes('42501')
      );
      const res = {
        ok: false,
        message: hasPermissionError
          ? 'Supabase rechazó el acceso por falta de permisos GRANT en las tablas. Ejecuta los GRANT en SQL Editor.'
          : 'No se pudo leer Supabase (verifica haber ejecutado el SQL).',
        errors,
      };
      setLastSyncResult(res);
      return res;
    }
    skipNextPushRef.current = true;
    setData((prev) => ({
      config: remote.config || prev.config,
      clientes: remote.clientes || [],
      productos: remote.productos || [],
      pedidos: remote.pedidos || [],
      pagos: remote.pagos || [],
      ventas: remote.ventas || [],
      gastos: remote.gastos || [],
      usuarios: remote.usuarios && remote.usuarios.length > 0 ? remote.usuarios : prev.usuarios,
    }));
    const res = { ok: true, message: 'Datos actualizados desde Supabase.', errors: [] };
    setLastSyncResult(res);
    return res;
  };

  // Mantener activeClientId sincronizado si el cliente activo se elimina
  useEffect(() => {
    if (activeClientId && !data.clientes.some((c) => c.id === activeClientId)) {
      setActiveClientId(data.clientes[0]?.id || '');
    } else if (!activeClientId && data.clientes.length > 0) {
      setActiveClientId(data.clientes[0].id);
    }
  }, [data.clientes, activeClientId]);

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

  // Módulos efectivos respetando permisos configurados en Usuarios para ese rol
  const effectiveRoleModules = useMemo<ModuleId[]>(() => {
    if (!activeRole) return [];
    const baseModules = ROLE_MAP[activeRole].modules;
    if (activeRole === 'admin' || activeRole === 'cliente') {
      return baseModules;
    }
    const matchingActiveUsers = data.usuarios.filter(
      (u) => u.rol === activeRole && u.estado === 'Activo'
    );
    if (matchingActiveUsers.length === 0) return baseModules;
    const union = new Set<ModuleId>();
    for (const u of matchingActiveUsers) {
      for (const mod of u.permisos) union.add(mod);
    }
    const resolved = union.size > 0 ? Array.from(union) : baseModules;
    return resolved.slice().sort((a, b) => {
      const idxA = CANONICAL_MODULE_ORDER.indexOf(a);
      const idxB = CANONICAL_MODULE_ORDER.indexOf(b);
      return (idxA === -1 ? 999 : idxA) - (idxB === -1 ? 999 : idxB);
    });
  }, [activeRole, data.usuarios]);

  const activeAuthorName = useMemo(() => {
    if (!activeRole) return 'Administración';
    if (activeRole === 'cliente') {
      const cli = data.clientes.find((c) => c.id === activeClientId);
      return cli ? cli.nombre : 'Cliente';
    }
    return ROLE_MAP[activeRole].name;
  }, [activeRole, activeClientId, data.clientes]);

  const selectRole = (role: RoleId) => {
    setActiveRole(role);
    try {
      localStorage.setItem(AUTH_ROLE_KEY, role);
    } catch {
      // Ignore
    }
    const matchingActiveUsers = data.usuarios.filter(
      (u) => u.rol === role && u.estado === 'Activo'
    );
    let mods = ROLE_MAP[role].modules;
    if (role !== 'admin' && role !== 'cliente' && matchingActiveUsers.length > 0) {
      const union = Array.from(new Set(matchingActiveUsers.flatMap((u) => u.permisos)));
      if (union.length > 0) mods = union;
    }
    const def = ROLE_MAP[role].defaultModule;
    const targetMod = mods.includes(def) ? def : mods[0] || def;
    setActiveModule(targetMod);
    try {
      localStorage.setItem(AUTH_MODULE_KEY, targetMod);
    } catch {
      // Ignore
    }
  };

  const logout = () => {
    setActiveRole(null);
    try {
      localStorage.removeItem(AUTH_ROLE_KEY);
      localStorage.removeItem(AUTH_MODULE_KEY);
      localStorage.removeItem(AUTH_CLIENT_ID_KEY);
    } catch {
      // Ignore
    }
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

  const getActiveAuthor = (): { autor: string; rol: RoleId; modulo: ModuleId } => {
    const rol: RoleId = activeRole || 'admin';
    return {
      autor: activeAuthorName,
      rol,
      modulo: activeModule,
    };
  };

  const addCliente = (cliente: Omit<Cliente, 'id' | 'fechaRegistro'>): Cliente => {
    const today = getLocalTodayIso();
    const created: Cliente = {
      ...cliente,
      id: `cli-${Date.now()}`,
      fechaRegistro: today,
      registradoPor: cliente.registradoPor || activeAuthorName,
      isSample: false,
    };
    setData((prev) => ({
      ...prev,
      clientes: [created, ...prev.clientes],
    }));
    void syncUpsertRow('clientes', toClienteRow(created));
    return created;
  };

  const updateCliente = (id: string, patch: Partial<Cliente>) => {
    setData((prev) => {
      const nextClientes = prev.clientes.map((c) => (c.id === id ? { ...c, ...patch } : c));
      const target = nextClientes.find((c) => c.id === id);
      if (target) {
        void syncUpsertRow('clientes', toClienteRow(target));
      }
      const newName = patch.nombre;
      if (!newName) {
        return { ...prev, clientes: nextClientes };
      }
      const affectedPedidoIds = new Set(
        prev.pedidos.filter((p) => p.clienteId === id).map((p) => p.id)
      );
      return {
        ...prev,
        clientes: nextClientes,
        pedidos: prev.pedidos.map((p) =>
          p.clienteId === id ? { ...p, clienteNombre: newName } : p
        ),
        pagos: prev.pagos.map((pag) =>
          affectedPedidoIds.has(pag.pedidoId) ? { ...pag, clienteNombre: newName } : pag
        ),
      };
    });
  };

  const deleteClientes = (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    void deleteRowsInSupabase('clientes', ids);
    setData((prev) => ({
      ...prev,
      clientes: prev.clientes.filter((c) => !idSet.has(c.id)),
    }));
  };

  const deleteCliente = (id: string) => {
    deleteClientes([id]);
  };

  const addProducto = (producto: Omit<Producto, 'id'>): Producto => {
    const created: Producto = {
      ...producto,
      id: `prod-${Date.now()}`,
      registradoPor: producto.registradoPor || activeAuthorName,
      isSample: false,
    };
    setData((prev) => ({
      ...prev,
      productos: [created, ...prev.productos],
    }));
    return created;
  };

  const addProductos = (newProductos: Omit<Producto, 'id'>[]): Producto[] => {
    if (newProductos.length === 0) return [];
    const now = Date.now();
    const createdList: Producto[] = newProductos.map((p, idx) => ({
      ...p,
      id: `prod-${now}-${idx}`,
      categoria: p.categoria || 'Deportivo / Uniformes',
      registradoPor: p.registradoPor || activeAuthorName,
      isSample: false,
    }));
    setData((prev) => ({
      ...prev,
      productos: [...createdList, ...prev.productos],
    }));
    return createdList;
  };

  const importSystemData = (payload: Partial<VindexStoreData>) => {
    setData((prev) => {
      let nextClientes = prev.clientes;
      if (payload.clientes && payload.clientes.length > 0) {
        const existingIds = new Set(prev.clientes.map((c) => c.id));
        const toAdd = payload.clientes.filter((c) => !existingIds.has(c.id));
        nextClientes = [...toAdd, ...prev.clientes];
      }

      let nextProductos = prev.productos;
      if (payload.productos && payload.productos.length > 0) {
        const existingIds = new Set(prev.productos.map((p) => p.id));
        const toAdd = payload.productos.filter((p) => !existingIds.has(p.id));
        nextProductos = [...toAdd, ...prev.productos];
      }

      let nextPedidos = prev.pedidos;
      if (payload.pedidos && payload.pedidos.length > 0) {
        const existingIds = new Set(prev.pedidos.map((p) => p.id));
        const toAdd = payload.pedidos.filter((p) => !existingIds.has(p.id));
        nextPedidos = [...toAdd, ...prev.pedidos];
      }

      let nextPagos = prev.pagos;
      if (payload.pagos && payload.pagos.length > 0) {
        const existingIds = new Set(prev.pagos.map((p) => p.id));
        const toAdd = payload.pagos.filter((p) => !existingIds.has(p.id));
        nextPagos = [...toAdd, ...prev.pagos];
      }

      let nextGastos = prev.gastos;
      if (payload.gastos && payload.gastos.length > 0) {
        const existingIds = new Set(prev.gastos.map((g) => g.id));
        const toAdd = payload.gastos.filter((g) => !existingIds.has(g.id));
        nextGastos = [...toAdd, ...prev.gastos];
      }

      let nextVentas = prev.ventas;
      if (payload.ventas && payload.ventas.length > 0) {
        const existingIds = new Set(prev.ventas.map((v) => v.id));
        const toAdd = payload.ventas.filter((v) => !existingIds.has(v.id));
        nextVentas = [...toAdd, ...prev.ventas];
      }

      return {
        ...prev,
        clientes: nextClientes,
        productos: nextProductos,
        pedidos: nextPedidos,
        pagos: nextPagos,
        gastos: nextGastos,
        ventas: nextVentas,
        config: payload.config ? { ...prev.config, ...payload.config } : prev.config,
      };
    });
  };

  const updateProducto = (id: string, patch: Partial<Producto>) => {
    setData((prev) => {
      const nextProductos = prev.productos.map((p) => (p.id === id ? { ...p, ...patch } : p));
      if (!patch.nombre && !patch.tecnica) {
        return { ...prev, productos: nextProductos };
      }
      return {
        ...prev,
        productos: nextProductos,
        pedidos: prev.pedidos.map((ped) =>
          ped.productoId === id
            ? {
                ...ped,
                productoNombre: patch.nombre || ped.productoNombre,
                tecnica: patch.tecnica || ped.tecnica,
              }
            : ped
        ),
      };
    });
  };

  const deleteProductos = (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    void deleteRowsInSupabase('productos', ids);
    setData((prev) => ({
      ...prev,
      productos: prev.productos.filter((p) => !idSet.has(p.id)),
    }));
  };

  const deleteProducto = (id: string) => {
    deleteProductos([id]);
  };

  const addPedido = (
    pedido: Omit<Pedido, 'id' | 'folio'>,
    metodoAnticipo: Pago['metodo'] = 'Efectivo'
  ): Pedido => {
    const isQuote = Boolean(pedido.isCotizacion);
    const author = getActiveAuthor().autor;
    let newFolio: string;

    if (isQuote) {
      const nextNum =
        data.pedidos
          .filter((p) => p.isCotizacion && p.folio.startsWith('C'))
          .reduce((max, item) => {
            const n = parseInt(item.folio.replace(/\D/g, ''), 10);
            return Number.isNaN(n) ? max : Math.max(max, n);
          }, 0) + 1;
      newFolio = `C${nextNum}`;
    } else {
      const nextNum =
        data.pedidos
          .filter((p) => !p.isCotizacion)
          .reduce((max, item) => {
            const n = parseInt(item.folio.replace(/\D/g, ''), 10);
            return Number.isNaN(n) ? max : Math.max(max, n);
          }, 0) + 1;
      newFolio = `P${nextNum}`;
    }

    const newPedId = isQuote ? `cot-${Date.now()}` : `ped-${Date.now()}`;
    const anticipoMonto = isQuote ? 0 : Math.max(0, Math.min(pedido.total, pedido.pagado || 0));
    const newPed: Pedido = {
      ...pedido,
      id: newPedId,
      folio: newFolio,
      isCotizacion: isQuote,
      cotizacionEstado: isQuote ? (pedido.cotizacionEstado || 'Pendiente') : undefined,
      pagado: anticipoMonto,
      anotaciones: pedido.anotaciones || [],
      isSample: false,
    };

    let anticipoPago: Pago | null = null;
    if (!isQuote && anticipoMonto > 0) {
      anticipoPago = {
        id: `pag-ant-${Date.now()}`,
        fecha: pedido.fechaInicio || getLocalTodayIso(),
        pedidoId: newPedId,
        folio: newFolio,
        clienteNombre: pedido.clienteNombre,
        trabajo: pedido.tituloTrabajo,
        tipo: anticipoMonto >= pedido.total ? 'Liquidación' : 'Anticipo',
        metodo: metodoAnticipo,
        monto: anticipoMonto,
        saldoRestante: Math.max(0, pedido.total - anticipoMonto),
        registradoPor: author,
        isSample: false,
      };
    }

    setData((prev) => {
      const nextPedidos = [newPed, ...prev.pedidos];
      const nextPagos = anticipoPago ? [anticipoPago, ...prev.pagos] : prev.pagos;
      const synced = recalculateBalances(nextPedidos, nextPagos);
      return {
        ...prev,
        pedidos: synced.pedidos,
        pagos: synced.pagos,
      };
    });

    if (isSupabaseConfigured()) {
      void (async () => {
        const client = getSupabaseClient();
        if (!client) return;
        if (isQuote) {
          const { error } = await client
            .from('cotizaciones')
            .upsert([toCotizacionRow(newPed)], { onConflict: 'id' });
          if (error && (error.code === 'PGRST205' || error.message?.includes('schema cache'))) {
            await client.from('pedidos').upsert([toPedidoRow(newPed)], { onConflict: 'id' });
          }
        } else {
          await client.from('pedidos').upsert([toPedidoRow(newPed)], { onConflict: 'id' });
        }
        if (anticipoPago) {
          await client.from('pagos').upsert([toPagoRow(anticipoPago)], { onConflict: 'id' });
        }
      })();
    }

    return newPed;
  };

  const convertirCotizacionAPedido = (
    cotizacionId: string,
    datos: {
      fechaPedido: string;
      fechaEntrega: string;
      horaEntrega?: string;
      anticipo?: number;
      metodoAnticipo?: Pago['metodo'];
    }
  ): Pedido | null => {
    const targetQuote = data.pedidos.find((p) => p.id === cotizacionId);
    if (!targetQuote) return null;

    const author = getActiveAuthor().autor;
    const nextNum =
      data.pedidos
        .filter((p) => !p.isCotizacion)
        .reduce((max, item) => {
          const n = parseInt(item.folio.replace(/\D/g, ''), 10);
          return Number.isNaN(n) ? max : Math.max(max, n);
        }, 0) + 1;

    const newPedId = `ped-${Date.now()}`;
    const newFolio = `P${nextNum}`;
    const anticipoMonto = Math.max(0, Math.min(targetQuote.total, datos.anticipo || 0));
    const metodo = datos.metodoAnticipo || 'Efectivo';

    const newPedido: Pedido = {
      ...targetQuote,
      id: newPedId,
      folio: newFolio,
      isCotizacion: false,
      cotizacionEstado: undefined,
      pedidoFolioConvertido: undefined,
      pedidoIdConvertido: undefined,
      fechaInicio: datos.fechaPedido,
      fechaEntrega: datos.fechaEntrega,
      horaEntrega: datos.horaEntrega || targetQuote.horaEntrega || '17:00',
      etapa: 'Diseño',
      pagado: anticipoMonto,
      anotaciones: [
        ...(targetQuote.anotaciones || []),
        {
          id: `note-conv-${Date.now()}`,
          texto:
            anticipoMonto > 0
              ? `Convertido de cotización ${targetQuote.folio} a pedido ${newFolio} con anticipo de $${anticipoMonto.toLocaleString('es-MX')} (${metodo}).`
              : `Convertido de la cotización ${targetQuote.folio} a pedido de producción ${newFolio}.`,
          autor: author,
          rol: activeRole || 'admin',
          modulo: 'pedidos',
          fechaHora: new Date().toISOString(),
          especial: true,
          interna: false,
        },
      ],
      isSample: false,
    };

    let anticipoPago: Pago | null = null;
    if (anticipoMonto > 0) {
      anticipoPago = {
        id: `pag-ant-${Date.now()}`,
        fecha: datos.fechaPedido || getLocalTodayIso(),
        pedidoId: newPedId,
        folio: newFolio,
        clienteNombre: newPedido.clienteNombre,
        trabajo: newPedido.tituloTrabajo,
        tipo: anticipoMonto >= newPedido.total ? 'Liquidación' : 'Anticipo',
        metodo,
        monto: anticipoMonto,
        saldoRestante: Math.max(0, newPedido.total - anticipoMonto),
        registradoPor: author,
        isSample: false,
      };
    }

    setData((prev) => {
      const updatedPedidos = prev.pedidos.map((p) =>
        p.id === cotizacionId
          ? {
              ...p,
              cotizacionEstado: 'Convertida' as const,
              pedidoFolioConvertido: newFolio,
              pedidoIdConvertido: newPedId,
            }
          : p
      );
      const nextPagos = anticipoPago ? [anticipoPago, ...prev.pagos] : prev.pagos;
      const synced = recalculateBalances([newPedido, ...updatedPedidos], nextPagos);
      return {
        ...prev,
        pedidos: synced.pedidos,
        pagos: synced.pagos,
      };
    });

    if (isSupabaseConfigured()) {
      void (async () => {
        const client = getSupabaseClient();
        if (!client) return;
        await client.from('pedidos').upsert([toPedidoRow(newPedido)], { onConflict: 'id' });
        if (anticipoPago) {
          await client.from('pagos').upsert([toPagoRow(anticipoPago)], { onConflict: 'id' });
        }
        const updatedQuote: Pedido = {
          ...targetQuote,
          cotizacionEstado: 'Convertida',
          pedidoFolioConvertido: newFolio,
          pedidoIdConvertido: newPedId,
        };
        const { error } = await client
          .from('cotizaciones')
          .upsert([toCotizacionRow(updatedQuote)], { onConflict: 'id' });
        if (error && (error.code === 'PGRST205' || error.message?.includes('schema cache'))) {
          await client.from('pedidos').upsert([toPedidoRow(updatedQuote)], { onConflict: 'id' });
        }
      })();
    }

    return newPedido;
  };

  const updatePedido = (id: string, patch: Partial<Pedido>) => {
    setData((prev) => {
      const nextPedidos = prev.pedidos.map((p) => (p.id === id ? { ...p, ...patch } : p));
      if (typeof patch.total === 'number') {
        const synced = recalculateBalances(nextPedidos, prev.pagos);
        return { ...prev, pedidos: synced.pedidos, pagos: synced.pagos };
      }
      return { ...prev, pedidos: nextPedidos };
    });

    if (isSupabaseConfigured()) {
      void (async () => {
        const client = getSupabaseClient();
        if (!client) return;
        const target = data.pedidos.find((p) => p.id === id);
        if (!target) return;
        const updated = { ...target, ...patch };
        if (updated.isCotizacion || updated.folio.startsWith('C')) {
          const { error } = await client
            .from('cotizaciones')
            .upsert([toCotizacionRow(updated)], { onConflict: 'id' });
          if (error && (error.code === 'PGRST205' || error.message?.includes('schema cache'))) {
            await client.from('pedidos').upsert([toPedidoRow(updated)], { onConflict: 'id' });
          }
        } else {
          await client.from('pedidos').upsert([toPedidoRow(updated)], { onConflict: 'id' });
        }
      })();
    }
  };

  const deletePedidos = (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const linkedPagoIds = data.pagos.filter((pag) => idSet.has(pag.pedidoId)).map((pag) => pag.id);
    void deleteRowsInSupabase('pedidos', ids);
    void deleteRowsInSupabase('cotizaciones', ids);
    if (linkedPagoIds.length > 0) void deleteRowsInSupabase('pagos', linkedPagoIds);
    setData((prev) => ({
      ...prev,
      pedidos: prev.pedidos.filter((p) => !idSet.has(p.id)),
      pagos: prev.pagos.filter((pag) => !idSet.has(pag.pedidoId)),
    }));
  };

  const deletePedido = (id: string) => {
    deletePedidos([id]);
  };

  const cambiarEtapaPedido = (
    pedidoId: string,
    nuevaEtapa: EtapaPedido,
    opciones?: { motivo?: string; rolloPapel?: string; especial?: boolean; omitirNota?: boolean }
  ) => {
    const { autor, rol, modulo } = getActiveAuthor();
    const now = new Date().toISOString();

    setData((prev) => ({
      ...prev,
      pedidos: prev.pedidos.map((p) => {
        if (p.id !== pedidoId) return p;

        const printable = isPrintableTecnica(p.tecnica);
        const patch: Partial<Pedido> = { etapa: nuevaEtapa };
        let autoTexto = `Etapa actualizada de ${p.etapa} a ${nuevaEtapa}.`;
        let especial = Boolean(opciones?.especial);

        if (nuevaEtapa === 'Diseño') {
          if (printable) {
            patch.sublimacionEstado = 'Por imprimir';
            patch.fechaImpresion = undefined;
            patch.impresoPor = undefined;
          }
          autoTexto = opciones?.motivo?.trim()
            ? `Regresado a Diseño: ${opciones.motivo.trim()}`
            : 'Trabajo regresado a Diseño.';
        } else if (nuevaEtapa === 'Por imprimir') {
          patch.sublimacionEstado = 'Por imprimir';
          patch.fechaImpresion = undefined;
          patch.impresoPor = undefined;
          if (p.etapa === 'Diseño') {
            autoTexto = 'Diseño terminado y enviado a cola Por imprimir.';
          } else {
            especial = true;
            autoTexto = opciones?.motivo?.trim()
              ? `Reimpresión solicitada: ${opciones.motivo.trim()}`
              : 'Trabajo regresado a Por imprimir para reimpresión.';
          }
        } else if (nuevaEtapa === 'Sublimación y corte') {
          if (opciones?.rolloPapel) patch.rolloPapel = opciones.rolloPapel;
          if (p.sublimacionEstado === 'Por imprimir' || !p.fechaImpresion) {
            patch.sublimacionEstado = 'Impreso';
            patch.fechaImpresion = now;
            patch.impresoPor = autor;
          }
          autoTexto = opciones?.rolloPapel
            ? `Trabajo marcado como impreso (${opciones.rolloPapel}) y enviado a Sublimación y corte.`
            : p.etapa === 'Por imprimir'
              ? 'Trabajo marcado como impreso y enviado a Sublimación y corte.'
              : `Trabajo movido a Sublimación y corte.`;
        } else if (nuevaEtapa === 'Producción general') {
          if (p.etapa === 'Diseño' && !printable) {
            autoTexto = 'Diseño terminado y enviado a Producción general.';
          } else if (printable && p.sublimacionEstado !== 'Listo') {
            patch.sublimacionEstado = 'Listo';
            patch.piezasCortadas = p.cantidad;
          }
        } else if (nuevaEtapa === 'Costura y empaque') {
          if (printable) {
            patch.sublimacionEstado = 'Listo';
            patch.piezasCortadas = p.cantidad;
            if (!p.fechaImpresion) {
              patch.fechaImpresion = now;
              patch.impresoPor = autor;
            }
          }
          autoTexto =
            p.etapa === 'Sublimación y corte'
              ? `Sublimación y corte terminados (${p.cantidad}/${p.cantidad} pzas). Enviado a Costura y empaque.`
              : `Trabajo movido a Costura y empaque.`;
        } else if (nuevaEtapa === 'Terminado') {
          if (printable) {
            patch.sublimacionEstado = 'Listo';
            patch.piezasCortadas = p.cantidad;
            if (!p.fechaImpresion) {
              patch.fechaImpresion = now;
              patch.impresoPor = autor;
            }
          }
          patch.costuraEstado = 'Listo';
          patch.paquetes = p.cantidad;
          autoTexto = `Trabajo terminado y empacado (${p.cantidad}/${p.cantidad} pzas). Listo para entrega.`;
        } else if (nuevaEtapa === 'Entregado') {
          if (printable) {
            patch.sublimacionEstado = 'Listo';
            patch.piezasCortadas = p.cantidad;
            if (!p.fechaImpresion) {
              patch.fechaImpresion = now;
              patch.impresoPor = autor;
            }
          }
          patch.costuraEstado = 'Listo';
          patch.paquetes = p.cantidad;
          autoTexto = 'Pedido marcado como entregado al cliente.';
        }

        if (opciones?.omitirNota) {
          return { ...p, ...patch };
        }

        const autoNote: AnotacionPedido = {
          id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          texto: autoTexto,
          autor,
          rol,
          modulo,
          fechaHora: now,
          especial,
          interna: false,
        };

        return {
          ...p,
          ...patch,
          anotaciones: [autoNote, ...(p.anotaciones || [])],
        };
      }),
    }));
  };

  const addAnotacion = (pedidoId: string, texto: string, especial = false, interna = false) => {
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
      interna,
    };
    setData((prev) => ({
      ...prev,
      pedidos: prev.pedidos.map((p) =>
        p.id === pedidoId ? { ...p, anotaciones: [newNote, ...(p.anotaciones || [])] } : p
      ),
    }));
  };

  const deleteAnotacion = (pedidoId: string, noteId: string) => {
    setData((prev) => ({
      ...prev,
      pedidos: prev.pedidos.map((p) =>
        p.id === pedidoId
          ? { ...p, anotaciones: (p.anotaciones || []).filter((n) => n.id !== noteId) }
          : p
      ),
    }));
  };

  const marcarImpreso = (pedidoId: string, rolloPapel?: string) => {
    cambiarEtapaPedido(pedidoId, 'Sublimación y corte', { rolloPapel });
  };

  const regresarAPorImprimir = (pedidoId: string, motivo?: string) => {
    cambiarEtapaPedido(pedidoId, 'Por imprimir', { motivo, especial: true });
  };

  const addPago = (pago: Omit<Pago, 'id' | 'saldoRestante'>) => {
    const ped = data.pedidos.find((p) => p.id === pago.pedidoId);
    const provisionalSaldo = ped ? Math.max(0, ped.total - (ped.pagado + pago.monto)) : 0;
    const newPago: Pago = {
      ...pago,
      id: `pag-${Date.now()}`,
      saldoRestante: provisionalSaldo,
      registradoPor: pago.registradoPor || activeAuthorName,
      isSample: false,
    };

    const syncedOutside = recalculateBalances(data.pedidos, [newPago, ...data.pagos]);
    const targetPed =
      syncedOutside.pedidos.find((p) => p.id === pago.pedidoId) ||
      (ped ? { ...ped, pagado: ped.pagado + pago.monto } : null);

    setData((prev) => {
      const synced = recalculateBalances(prev.pedidos, [newPago, ...prev.pagos]);
      return {
        ...prev,
        pedidos: synced.pedidos,
        pagos: synced.pagos,
      };
    });

    void syncUpsertRow('pagos', toPagoRow(newPago));
    if (targetPed) {
      const isQuote = targetPed.isCotizacion || targetPed.folio.startsWith('C');
      void syncUpsertRow(
        isQuote ? 'cotizaciones' : 'pedidos',
        isQuote ? toCotizacionRow(targetPed) : toPedidoRow(targetPed)
      );
    }
  };

  const deletePagos = (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    void deleteRowsInSupabase('pagos', ids);
    setData((prev) => {
      const remainingPagos = prev.pagos.filter((p) => !idSet.has(p.id));
      const synced = recalculateBalances(prev.pedidos, remainingPagos);
      return {
        ...prev,
        pedidos: synced.pedidos,
        pagos: synced.pagos,
      };
    });
  };

  const deletePago = (id: string) => {
    deletePagos([id]);
  };

  const liquidarYEntregarPedido = (
    pedidoId: string,
    monto: number,
    metodo: Pago['metodo'],
    marcarEntregado = false
  ) => {
    const author = activeAuthorName;
    const today = getLocalTodayIso();
    const now = new Date().toISOString();
    const ped = data.pedidos.find((p) => p.id === pedidoId);
    if (!ped) return;

    const safeMonto = Math.max(0, monto);
    let newPago: Pago | null = null;

    if (safeMonto > 0) {
      newPago = {
        id: `pag-liq-${Date.now()}`,
        fecha: today,
        pedidoId: ped.id,
        folio: ped.folio,
        clienteNombre: ped.clienteNombre,
        trabajo: ped.tituloTrabajo,
        tipo: ped.pagado + safeMonto >= ped.total ? 'Liquidación' : 'Abono',
        metodo,
        monto: safeMonto,
        saldoRestante: Math.max(0, ped.total - (ped.pagado + safeMonto)),
        registradoPor: author,
        isSample: false,
      };
    }

    const autoTexto =
      safeMonto > 0
        ? `Cobro registrado ($${safeMonto.toLocaleString('es-MX')} vía ${metodo})${marcarEntregado ? ' y pedido entregado al cliente.' : ' a cuenta.'}`
        : 'Pedido marcado como entregado al cliente.';

    const entregaNote: AnotacionPedido = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      texto: autoTexto,
      autor: author,
      rol: activeRole || 'admin',
      modulo: activeModule,
      fechaHora: now,
      especial: false,
      interna: false,
    };

    const updatedPed: Pedido = {
      ...ped,
      pagado: Math.min(ped.total, ped.pagado + safeMonto),
      ...(marcarEntregado
        ? {
            etapa: 'Entregado' as EtapaPedido,
            costuraEstado: 'Listo' as const,
            paquetes: ped.cantidad,
            anotaciones: [entregaNote, ...(ped.anotaciones || [])],
          }
        : {}),
    };

    setData((prev) => {
      const currentPed = prev.pedidos.find((p) => p.id === pedidoId);
      if (!currentPed) return prev;

      const nextPagos = newPago ? [newPago, ...prev.pagos] : prev.pagos;
      const nextPedidos = prev.pedidos.map((p) => {
        if (p.id !== pedidoId) return p;
        return {
          ...p,
          pagado: Math.min(p.total, p.pagado + safeMonto),
          ...(marcarEntregado
            ? {
                etapa: 'Entregado' as EtapaPedido,
                costuraEstado: 'Listo' as const,
                paquetes: p.cantidad,
                anotaciones: [entregaNote, ...(p.anotaciones || [])],
              }
            : {}),
        };
      });

      const synced = recalculateBalances(nextPedidos, nextPagos);

      return {
        ...prev,
        pedidos: synced.pedidos,
        pagos: synced.pagos,
      };
    });

    if (newPago) {
      void syncUpsertRow('pagos', toPagoRow(newPago));
    }
    const isQuote = updatedPed.isCotizacion || updatedPed.folio.startsWith('C');
    void syncUpsertRow(
      isQuote ? 'cotizaciones' : 'pedidos',
      isQuote ? toCotizacionRow(updatedPed) : toPedidoRow(updatedPed)
    );
  };

  const addVenta = (venta: Omit<VentaPos, 'id' | 'folio'>): VentaPos => {
    const nextNum =
      data.ventas.reduce((max, item) => {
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
      registradoPor: activeAuthorName,
      isSample: false,
    };
    setData((prev) => ({
      ...prev,
      ventas: [newVenta, ...prev.ventas],
      pagos: [newPago, ...prev.pagos],
    }));
    return newVenta;
  };

  const deleteVentas = (ventaIds: string[]) => {
    if (ventaIds.length === 0) return;
    const idSet = new Set(ventaIds);
    const linkedPagoIds = data.pagos.filter((p) => idSet.has(p.pedidoId)).map((p) => p.id);
    void deleteRowsInSupabase('ventas', ventaIds);
    if (linkedPagoIds.length > 0) void deleteRowsInSupabase('pagos', linkedPagoIds);
    setData((prev) => ({
      ...prev,
      ventas: prev.ventas.filter((v) => !idSet.has(v.id)),
      pagos: prev.pagos.filter((p) => !idSet.has(p.pedidoId)),
    }));
  };

  const deleteVenta = (ventaId: string) => {
    deleteVentas([ventaId]);
  };

  const addGasto = (gasto: Omit<Gasto, 'id'>) => {
    setData((prev) => ({
      ...prev,
      gastos: [
        {
          ...gasto,
          id: `gas-${Date.now()}`,
          registradoPor: gasto.registradoPor || activeAuthorName,
          isSample: false,
        },
        ...prev.gastos,
      ],
    }));
  };

  const deleteGastos = (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    void deleteRowsInSupabase('gastos', ids);
    setData((prev) => ({
      ...prev,
      gastos: prev.gastos.filter((g) => !idSet.has(g.id)),
    }));
  };

  const deleteGasto = (id: string) => {
    deleteGastos([id]);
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

  const deleteUsuarios = (ids: string[]) => {
    const safeIds = ids.filter((id) => {
      const target = data.usuarios.find((u) => u.id === id);
      return target && target.username !== 'admin' && target.id !== 'usr-admin-root';
    });
    if (safeIds.length === 0) return;
    const idSet = new Set(safeIds);
    void deleteRowsInSupabase('usuarios', safeIds);
    setData((prev) => ({
      ...prev,
      usuarios: prev.usuarios.filter((u) => !idSet.has(u.id)),
    }));
  };

  const deleteUsuario = (id: string) => {
    deleteUsuarios([id]);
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
        activeAuthorName,
        activeClientId,
        setActiveClientId,
        effectiveRoleModules,
        selectRole,
        logout,
        setActiveModule,
        data,
        sampleCleared,
        hasSampleData,
        clearSampleData,
        lastSyncResult,
        syncWithSupabaseNow,
        pullFromSupabaseNow,
        addCliente,
        updateCliente,
        deleteCliente,
        deleteClientes,
        addProducto,
        addProductos,
        updateProducto,
        deleteProducto,
        deleteProductos,
        importSystemData,
        addPedido,
        convertirCotizacionAPedido,
        updatePedido,
        deletePedido,
        deletePedidos,
        cambiarEtapaPedido,
        addAnotacion,
        deleteAnotacion,
        marcarImpreso,
        regresarAPorImprimir,
        addPago,
        deletePago,
        deletePagos,
        liquidarYEntregarPedido,
        addVenta,
        deleteVenta,
        deleteVentas,
        addGasto,
        deleteGasto,
        deleteGastos,
        addUsuario,
        updateUsuario,
        deleteUsuario,
        deleteUsuarios,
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
