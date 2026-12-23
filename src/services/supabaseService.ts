import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AnotacionPedido,
  BusinessConfig,
  Cliente,
  Gasto,
  ModuleId,
  Pago,
  Pedido,
  Producto,
  Usuario,
  VentaItem,
  VentaPos,
  VindexStoreData,
} from '../types/vindex';

/**
 * Normaliza la URL base de Supabase eliminando "/rest/v1" o diagonales finales
 * para que createClient funcione aunque se copie el endpoint REST.
 */
export function normalizeSupabaseUrl(url: string): string {
  return url
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

export const DEFAULT_SUPABASE_URL = 'https://pclsxqgwaobaotovygyd.supabase.co';
export const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_l-HoUIRQ8MrzgNeYLBJn8Q_USOC59I2';

export function getSupabaseConfig(): { url: string; key: string } {
  const rawUrl =
    ((import.meta as unknown as { env?: Record<string, string> })?.env?.VITE_SUPABASE_URL) ||
    (typeof process !== 'undefined' ? process.env?.VITE_SUPABASE_URL : '') ||
    '';
  const rawKey =
    ((import.meta as unknown as { env?: Record<string, string> })?.env?.VITE_SUPABASE_ANON_KEY) ||
    (typeof process !== 'undefined' ? process.env?.VITE_SUPABASE_ANON_KEY : '') ||
    '';

  const normalizedUrl = normalizeSupabaseUrl(rawUrl) || DEFAULT_SUPABASE_URL;
  const trimmedKey = rawKey.trim();
  // Si la clave no está configurada o contiene erróneamente una URL, usar la anon key del proyecto
  const resolvedKey =
    trimmedKey && trimmedKey.length > 15 && !/^https?:\/\//i.test(trimmedKey)
      ? trimmedKey
      : DEFAULT_SUPABASE_ANON_KEY;

  return {
    url: normalizedUrl,
    key: resolvedKey,
  };
}

let cachedClient: SupabaseClient | null = null;
let lastClientKey = '';

export function isSupabaseKeyInvalidUrl(): boolean {
  const { key } = getSupabaseConfig();
  return /^https?:\/\//i.test(key);
}

export function isSupabaseConfigured(): boolean {
  const { url, key } = getSupabaseConfig();
  return Boolean(
    url &&
      url.startsWith('http') &&
      key.length > 10 &&
      !isSupabaseKeyInvalidUrl()
  );
}

export function getSupabaseBaseUrl(): string {
  return getSupabaseConfig().url;
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  const { url, key } = getSupabaseConfig();
  const cacheKey = `${url}:${key}`;
  if (!cachedClient || lastClientKey !== cacheKey) {
    cachedClient = createClient(url, key);
    lastClientKey = cacheKey;
  }
  return cachedClient;
}

export const SUPABASE_SAMPLE_TABLES = [
  'cotizaciones',
  'pagos',
  'ventas',
  'pedidos',
  'gastos',
  'productos',
  'clientes',
  'usuarios',
] as const;

export interface SupabaseCleanupResult {
  executed: boolean;
  tablesCleared: string[];
  errors: string[];
}

export interface SupabaseSyncResult {
  ok: boolean;
  message: string;
  errors: string[];
}

// ============================================================================
// Mappers camelCase (app) <-> snake_case (Supabase)
// ============================================================================

export const toClienteRow = (c: Cliente) => ({
  id: c.id,
  nombre: c.nombre,
  razon_social: c.razonSocial,
  celular: c.celular,
  categoria: c.categoria,
  fecha_registro: c.fechaRegistro,
  registrado_por: c.registradoPor,
  estado: c.estado,
  is_sample: Boolean(c.isSample),
});

const fromClienteRow = (r: Record<string, unknown>): Cliente => ({
  id: String(r.id),
  nombre: String(r.nombre ?? ''),
  razonSocial: String(r.razon_social ?? ''),
  celular: String(r.celular ?? ''),
  categoria: (r.categoria as Cliente['categoria']) || 'Deportivo / Clubes',
  fechaRegistro: String(r.fecha_registro ?? ''),
  registradoPor: String(r.registrado_por ?? 'admin'),
  estado: (r.estado as Cliente['estado']) || 'Activo',
  isSample: Boolean(r.is_sample),
});

const toProductoRow = (p: Producto) => ({
  id: p.id,
  nombre: p.nombre,
  categoria: p.categoria || 'Deportivo / Uniformes',
  variantes_text: p.variantesText,
  tecnica: p.tecnica,
  tipo: p.tipo,
  precio: Number(p.precio || 0),
  piezas_desde: Number(p.piezasDesde || 1),
  registrado_por: p.registradoPor,
  estado: p.estado,
  is_sample: Boolean(p.isSample),
});

const fromProductoRow = (r: Record<string, unknown>): Producto => ({
  id: String(r.id),
  nombre: String(r.nombre ?? ''),
  categoria: String(r.categoria ?? 'Deportivo / Uniformes'),
  variantesText: String(r.variantes_text ?? ''),
  tecnica: (r.tecnica as Producto['tecnica']) || 'Sublimación',
  tipo: (r.tipo as Producto['tipo']) || 'Sobre pedido',
  precio: Number(r.precio ?? 0),
  piezasDesde: Number(r.piezas_desde ?? 1),
  registradoPor: String(r.registrado_por ?? 'admin'),
  estado: (r.estado as Producto['estado']) || 'Disponible',
  isSample: Boolean(r.is_sample),
});

export const toPedidoRow = (p: Pedido) => ({
  id: p.id,
  folio: p.folio,
  cliente_id: p.clienteId,
  cliente_nombre: p.clienteNombre,
  titulo_trabajo: p.tituloTrabajo,
  producto_id: p.productoId,
  producto_nombre: p.productoNombre,
  tecnica: p.tecnica,
  cantidad: Number(p.cantidad || 0),
  tallas_resumen: p.tallasResumen,
  especificaciones: p.especificaciones,
  fecha_inicio: p.fechaInicio,
  fecha_entrega: p.fechaEntrega,
  hora_entrega: p.horaEntrega,
  etapa: p.etapa,
  total: Number(p.total || 0),
  pagado: Number(p.pagado || 0),
  disenos_subidos: Number(p.disenosSubidos || 0),
  disenos_requeridos: Number(p.disenosRequeridos || 0),
  diseno_archivos: Array.isArray(p.disenoArchivos) ? p.disenoArchivos : [],
  sublimacion_estado: p.sublimacionEstado,
  fecha_impresion: p.fechaImpresion || null,
  impreso_por: p.impresoPor || null,
  rollo_papel: p.rolloPapel,
  temperatura: p.temperatura,
  piezas_cortadas: Number(p.piezasCortadas || 0),
  costura_estado: p.costuraEstado,
  paquetes: Number(p.paquetes || 0),
  responsable_costura: p.responsableCostura,
  anotaciones: Array.isArray(p.anotaciones) ? p.anotaciones : [],
  is_cotizacion: Boolean(p.isCotizacion) || String(p.folio ?? '').startsWith('C'),
  is_sample: Boolean(p.isSample),
});

export const toCotizacionRow = (c: Pedido) => ({
  id: c.id,
  folio: c.folio,
  cliente_id: c.clienteId,
  cliente_nombre: c.clienteNombre,
  titulo_trabajo: c.tituloTrabajo,
  producto_id: c.productoId,
  producto_nombre: c.productoNombre,
  tecnica: c.tecnica,
  cantidad: Number(c.cantidad || 0),
  tallas_resumen: c.tallasResumen,
  especificaciones: c.especificaciones,
  fecha_inicio: c.fechaInicio,
  fecha_entrega: c.fechaEntrega,
  hora_entrega: c.horaEntrega,
  etapa: c.etapa,
  total: Number(c.total || 0),
  pagado: Number(c.pagado || 0),
  disenos_subidos: Number(c.disenosSubidos || 0),
  disenos_requeridos: Number(c.disenosRequeridos || 0),
  diseno_archivos: Array.isArray(c.disenoArchivos) ? c.disenoArchivos : [],
  estado: c.cotizacionEstado || 'Pendiente',
  pedido_folio_convertido: c.pedidoFolioConvertido || null,
  pedido_id_convertido: c.pedidoIdConvertido || null,
  anotaciones: Array.isArray(c.anotaciones) ? c.anotaciones : [],
  is_sample: Boolean(c.isSample),
});

export const fromCotizacionRow = (r: Record<string, unknown>): Pedido => ({
  id: String(r.id),
  folio: String(r.folio ?? ''),
  clienteId: String(r.cliente_id ?? ''),
  clienteNombre: String(r.cliente_nombre ?? ''),
  tituloTrabajo: String(r.titulo_trabajo ?? ''),
  productoId: String(r.producto_id ?? ''),
  productoNombre: String(r.producto_nombre ?? ''),
  tecnica: (r.tecnica as Pedido['tecnica']) || 'Sublimación',
  cantidad: Number(r.cantidad ?? 1),
  tallasResumen: String(r.tallas_resumen ?? ''),
  especificaciones: String(r.especificaciones ?? ''),
  fechaInicio: String(r.fecha_inicio ?? ''),
  fechaEntrega: String(r.fecha_entrega ?? ''),
  horaEntrega: String(r.hora_entrega ?? '17:00'),
  etapa: (r.etapa as Pedido['etapa']) || 'Diseño',
  total: Number(r.total ?? 0),
  pagado: Number(r.pagado ?? 0),
  disenosSubidos: Number(r.disenos_subidos ?? 0),
  disenosRequeridos: Number(r.disenos_requeridos ?? 2),
  disenoArchivos: Array.isArray(r.diseno_archivos) ? (r.diseno_archivos as string[]) : [],
  sublimacionEstado: 'Por imprimir',
  rolloPapel: '',
  temperatura: '',
  piezasCortadas: 0,
  costuraEstado: 'En espera',
  paquetes: 0,
  responsableCostura: 'Por asignar',
  anotaciones: Array.isArray(r.anotaciones) ? (r.anotaciones as AnotacionPedido[]) : [],
  isCotizacion: true,
  cotizacionEstado: (r.estado as Pedido['cotizacionEstado']) || 'Pendiente',
  pedidoFolioConvertido: r.pedido_folio_convertido ? String(r.pedido_folio_convertido) : undefined,
  pedidoIdConvertido: r.pedido_id_convertido ? String(r.pedido_id_convertido) : undefined,
  isSample: Boolean(r.is_sample),
});

export const fromPedidoRow = (r: Record<string, unknown>): Pedido => {
  const isCot = Boolean(r.is_cotizacion) || String(r.folio ?? '').startsWith('C');
  const anotaciones = Array.isArray(r.anotaciones) ? (r.anotaciones as AnotacionPedido[]) : [];
  const convertedNote = anotaciones.find(
    (n) => typeof n?.texto === 'string' && n.texto.toLowerCase().includes('convertido')
  );
  const matchConverted = convertedNote?.texto?.match(/Convertido(?:\s+de\s+la\s+cotización\s+[A-Z0-9-]+\s+a\s+pedido|\s+a\s+pedido)?\s+([A-Z0-9-]+)/i);
  const derivedConvertedFolio = matchConverted ? matchConverted[1] : undefined;

  let cotizacionEstado: Pedido['cotizacionEstado'] = undefined;
  if (r.cotizacion_estado) {
    cotizacionEstado = r.cotizacion_estado as Pedido['cotizacionEstado'];
  } else if (isCot) {
    cotizacionEstado = derivedConvertedFolio ? 'Convertida' : 'Pendiente';
  }

  return {
    id: String(r.id),
    folio: String(r.folio ?? ''),
    clienteId: String(r.cliente_id ?? ''),
    clienteNombre: String(r.cliente_nombre ?? ''),
    tituloTrabajo: String(r.titulo_trabajo ?? ''),
    productoId: String(r.producto_id ?? ''),
    productoNombre: String(r.producto_nombre ?? ''),
    tecnica: (r.tecnica as Pedido['tecnica']) || 'Sublimación',
    cantidad: Number(r.cantidad ?? 1),
    tallasResumen: String(r.tallas_resumen ?? ''),
    especificaciones: String(r.especificaciones ?? ''),
    fechaInicio: String(r.fecha_inicio ?? ''),
    fechaEntrega: String(r.fecha_entrega ?? ''),
    horaEntrega: String(r.hora_entrega ?? '17:00'),
    etapa: (r.etapa as Pedido['etapa']) || 'Diseño',
    total: Number(r.total ?? 0),
    pagado: Number(r.pagado ?? 0),
    disenosSubidos: Number(r.disenos_subidos ?? 0),
    disenosRequeridos: Number(r.disenos_requeridos ?? 2),
    disenoArchivos: Array.isArray(r.diseno_archivos) ? (r.diseno_archivos as string[]) : [],
    sublimacionEstado: (r.sublimacion_estado as Pedido['sublimacionEstado']) || 'Por imprimir',
    fechaImpresion: r.fecha_impresion ? String(r.fecha_impresion) : undefined,
    impresoPor: r.impreso_por ? String(r.impreso_por) : undefined,
    rolloPapel: String(r.rollo_papel ?? ''),
    temperatura: String(r.temperatura ?? ''),
    piezasCortadas: Number(r.piezas_cortadas ?? 0),
    costuraEstado: (r.costura_estado as Pedido['costuraEstado']) || 'En espera',
    paquetes: Number(r.paquetes ?? 0),
    responsableCostura: String(r.responsable_costura ?? 'Por asignar'),
    anotaciones,
    isCotizacion: isCot,
    cotizacionEstado,
    pedidoFolioConvertido: r.pedido_folio_convertido ? String(r.pedido_folio_convertido) : derivedConvertedFolio,
    pedidoIdConvertido: r.pedido_id_convertido ? String(r.pedido_id_convertido) : undefined,
    isSample: Boolean(r.is_sample),
  };
};

export const toPagoRow = (p: Pago) => ({
  id: p.id,
  fecha: p.fecha,
  pedido_id: p.pedidoId,
  folio: p.folio,
  cliente_nombre: p.clienteNombre,
  trabajo: p.trabajo,
  tipo: p.tipo,
  metodo: p.metodo,
  monto: Number(p.monto || 0),
  saldo_restante: Number(p.saldoRestante || 0),
  registrado_por: p.registradoPor,
  is_sample: Boolean(p.isSample),
});

const fromPagoRow = (r: Record<string, unknown>): Pago => ({
  id: String(r.id),
  fecha: String(r.fecha ?? ''),
  pedidoId: String(r.pedido_id ?? ''),
  folio: String(r.folio ?? ''),
  clienteNombre: String(r.cliente_nombre ?? ''),
  trabajo: String(r.trabajo ?? ''),
  tipo: (r.tipo as Pago['tipo']) || 'Abono',
  metodo: (r.metodo as Pago['metodo']) || 'Efectivo',
  monto: Number(r.monto ?? 0),
  saldoRestante: Number(r.saldo_restante ?? 0),
  registradoPor: String(r.registrado_por ?? 'admin'),
  isSample: Boolean(r.is_sample),
});

const toVentaRow = (v: VentaPos) => ({
  id: v.id,
  folio: v.folio,
  fecha: v.fecha,
  cliente_nombre: v.clienteNombre,
  items: Array.isArray(v.items) ? v.items : [],
  requiere_factura: Boolean(v.requiereFactura),
  subtotal: Number(v.subtotal || 0),
  iva: Number(v.iva || 0),
  total: Number(v.total || 0),
  metodo_pago: v.metodoPago,
  is_sample: Boolean(v.isSample),
});

const fromVentaRow = (r: Record<string, unknown>): VentaPos => ({
  id: String(r.id),
  folio: String(r.folio ?? ''),
  fecha: String(r.fecha ?? ''),
  clienteNombre: String(r.cliente_nombre ?? 'Público en general'),
  items: Array.isArray(r.items) ? (r.items as VentaItem[]) : [],
  requiereFactura: Boolean(r.requiere_factura),
  subtotal: Number(r.subtotal ?? 0),
  iva: Number(r.iva ?? 0),
  total: Number(r.total ?? 0),
  metodoPago: (r.metodo_pago as VentaPos['metodoPago']) || 'Efectivo',
  isSample: Boolean(r.is_sample),
});

const toGastoRow = (g: Gasto) => ({
  id: g.id,
  fecha: g.fecha,
  concepto: g.concepto,
  categoria: g.categoria,
  metodo: g.metodo,
  monto: Number(g.monto || 0),
  registrado_por: g.registradoPor,
  is_sample: Boolean(g.isSample),
});

const fromGastoRow = (r: Record<string, unknown>): Gasto => ({
  id: String(r.id),
  fecha: String(r.fecha ?? ''),
  concepto: String(r.concepto ?? ''),
  categoria: (r.categoria as Gasto['categoria']) || 'Otros',
  metodo: (r.metodo as Gasto['metodo']) || 'Efectivo',
  monto: Number(r.monto ?? 0),
  registradoPor: String(r.registrado_por ?? 'admin'),
  isSample: Boolean(r.is_sample),
});

const toUsuarioRow = (u: Usuario) => ({
  id: u.id,
  nombre: u.nombre,
  username: u.username,
  rol: u.rol,
  permisos: Array.isArray(u.permisos) ? u.permisos : [],
  ultimo_acceso: u.ultimoAcceso,
  conectado: Boolean(u.conectado),
  estado: u.estado,
  is_sample: Boolean(u.isSample),
});

const fromUsuarioRow = (r: Record<string, unknown>): Usuario => ({
  id: String(r.id),
  nombre: String(r.nombre ?? ''),
  username: String(r.username ?? ''),
  rol: (r.rol as Usuario['rol']) || 'ventas',
  permisos: Array.isArray(r.permisos) ? (r.permisos as ModuleId[]) : [],
  ultimoAcceso: String(r.ultimo_acceso ?? ''),
  conectado: Boolean(r.conectado),
  estado: (r.estado as Usuario['estado']) || 'Activo',
  isSample: Boolean(r.is_sample),
});

const toConfigRow = (c: BusinessConfig) => ({
  id: 'default',
  nombre_comercial: c.nombreComercial,
  razon_social: c.razonSocial,
  rfc: c.rfc,
  eslogan: c.eslogan,
  telefono: c.telefono,
  whatsapp: c.whatsapp,
  direccion: c.direccion,
  mensaje_ticket: c.mensajeTicket,
  pie_membretada: c.pieMembretada,
  mostrar_logo_en_ticket: Boolean(c.mostrarLogoEnTicket),
  iva_porcentaje: Number(c.ivaPorcentaje ?? 16),
});

const fromConfigRow = (r: Record<string, unknown>): BusinessConfig => ({
  nombreComercial: String(r.nombre_comercial ?? 'Vindex Sport'),
  razonSocial: String(r.razon_social ?? ''),
  rfc: String(r.rfc ?? ''),
  eslogan: String(r.eslogan ?? ''),
  telefono: String(r.telefono ?? ''),
  whatsapp: String(r.whatsapp ?? ''),
  direccion: String(r.direccion ?? ''),
  mensajeTicket: String(r.mensaje_ticket ?? ''),
  pieMembretada: String(r.pie_membretada ?? ''),
  mostrarLogoEnTicket: Boolean(r.mostrar_logo_en_ticket ?? true),
  ivaPorcentaje: Number(r.iva_porcentaje ?? 16),
});

// ============================================================================
// Operaciones de lectura, sincronización completa y borrado de datos muestra
// ============================================================================

export async function fetchStoreFromSupabase(
  excludeSamples: boolean
): Promise<{ data: Partial<VindexStoreData> | null; errors: string[] }> {
  const client = getSupabaseClient();
  if (!client) return { data: null, errors: ['Supabase no configurado.'] };

  const errors: string[] = [];
  const result: Partial<VindexStoreData> = {};

  const queryTable = async (table: string, retries = 1): Promise<Record<string, unknown>[] | null> => {
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const q = client.from(table).select('*');
        const res = excludeSamples ? await q.eq('is_sample', false) : await q;
        if (!res.error) {
          return (res.data || []) as Record<string, unknown>[];
        }

        // Table not found in schema cache (not created yet)
        if (
          table === 'cotizaciones' &&
          (res.error.code === 'PGRST205' || res.error.message?.includes('schema cache'))
        ) {
          return null;
        }

        const isTimeout =
          res.error.message?.toLowerCase().includes('timeout') ||
          res.error.message?.toLowerCase().includes('canceling statement');

        // Retry once on transient statement timeout
        if (isTimeout && attempt < retries) {
          await new Promise((r) => setTimeout(r, 600));
          continue;
        }

        // If cotizaciones times out, treat gracefully as quotes are also kept in pedidos table
        if (table === 'cotizaciones' && isTimeout) {
          console.warn('[Supabase fetch] cotizaciones timeout; falling back to pedidos.');
          return null;
        }

        errors.push(`${table}: ${res.error.message}`);
        return null;
      } catch (err) {
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 600));
          continue;
        }
        errors.push(`${table}: ${err instanceof Error ? err.message : 'Error desconocido'}`);
        return null;
      }
    }
    return null;
  };

  // Run in two balanced batches to avoid connection pool saturation on free-tier Postgres
  const [clientes, productos, usuarios, configRes] = await Promise.all([
    queryTable('clientes'),
    queryTable('productos'),
    queryTable('usuarios'),
    client.from('configuracion').select('*').eq('id', 'default').maybeSingle(),
  ]);

  const [pedidos, cotizaciones, pagos, ventas, gastos] = await Promise.all([
    queryTable('pedidos'),
    queryTable('cotizaciones'),
    queryTable('pagos'),
    queryTable('ventas'),
    queryTable('gastos'),
  ]);

  if (clientes) result.clientes = clientes.map(fromClienteRow);
  if (productos) result.productos = productos.map(fromProductoRow);

  // Combine quotes from cotizaciones table and orders from pedidos table
  const mappedPedidos = (pedidos || []).map(fromPedidoRow);
  const mappedCotizaciones = (cotizaciones || []).map(fromCotizacionRow);

  const combinedMap = new Map<string, Pedido>();
  mappedPedidos.forEach((p) => combinedMap.set(p.id, p));
  mappedCotizaciones.forEach((c) => {
    const existing = combinedMap.get(c.id);
    if (existing && !existing.isCotizacion && !existing.folio.startsWith('C')) {
      return;
    }
    combinedMap.set(c.id, c);
  });
  result.pedidos = Array.from(combinedMap.values());

  if (pagos) result.pagos = pagos.map(fromPagoRow);
  if (ventas) result.ventas = ventas.map(fromVentaRow);
  if (gastos) result.gastos = gastos.map(fromGastoRow);
  if (usuarios) result.usuarios = usuarios.map(fromUsuarioRow);

  if (configRes.error) {
    errors.push(`configuracion: ${configRes.error.message}`);
  } else if (configRes.data) {
    result.config = fromConfigRow(configRes.data as Record<string, unknown>);
  }

  if (errors.length > 0) {
    console.error('[Supabase fetch]', errors);
  }

  return { data: result, errors };
}

function formatSupabaseSyncMessage(errors: string[]): string {
  if (errors.length === 0) {
    return 'Datos sincronizados correctamente con Supabase.';
  }
  const hasPermissionError = errors.some(
    (e) => e.toLowerCase().includes('permission denied') || e.includes('42501')
  );
  if (hasPermissionError) {
    return 'Supabase rechazó el acceso por falta de permisos GRANT en las tablas. Ejecuta los GRANT en SQL Editor.';
  }
  return 'Sincronización completada con avisos (verifica el SQL y permisos en Supabase).';
}

export async function pushStoreToSupabase(data: VindexStoreData): Promise<SupabaseSyncResult> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, message: 'Supabase no configurado.', errors: [] };
  }

  const errors: string[] = [];

  const upsertChunk = async (table: string, chunk: Record<string, unknown>[], retries = 2) => {
    if (chunk.length === 0) return true;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const { error } = await client.from(table).upsert(chunk, { onConflict: 'id' });
        if (!error) return true;
        if (table === 'cotizaciones' && (error.code === 'PGRST205' || error.message?.includes('schema cache'))) {
          return false;
        }
        const isTransient =
          error.message?.toLowerCase().includes('timeout') ||
          error.message?.toLowerCase().includes('canceling statement') ||
          error.message?.toLowerCase().includes('fetch') ||
          error.message?.toLowerCase().includes('network');
        if (isTransient && attempt < retries) {
          await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
          continue;
        }
        errors.push(`${table}: ${error.message}`);
        return false;
      } catch (err) {
        const isTransient =
          err instanceof Error &&
          (err.message.toLowerCase().includes('fetch') ||
            err.message.toLowerCase().includes('network') ||
            err.message.toLowerCase().includes('timeout'));
        if (isTransient && attempt < retries) {
          await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
          continue;
        }
        errors.push(`${table}: ${err instanceof Error ? err.message : 'Error desconocido'}`);
        return false;
      }
    }
    return false;
  };

  const upsertTable = async (table: string, rows: Record<string, unknown>[], chunkSize = 12) => {
    if (rows.length === 0) return true;
    let allOk = true;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      const ok = await upsertChunk(table, chunk);
      if (!ok) allOk = false;
    }
    return allOk;
  };

  const { error: cfgError } = await client
    .from('configuracion')
    .upsert([toConfigRow(data.config)], { onConflict: 'id' });
  if (cfgError) errors.push(`configuracion: ${cfgError.message}`);

  const cotizacionesList = data.pedidos.filter((p) => p.isCotizacion || p.folio.startsWith('C'));
  const pedidosList = data.pedidos.filter((p) => !p.isCotizacion && !p.folio.startsWith('C'));

  let cotizacionesSyncedToTable = false;
  if (cotizacionesList.length > 0) {
    const success = await upsertTable('cotizaciones', cotizacionesList.map(toCotizacionRow));
    if (success) cotizacionesSyncedToTable = true;
  }

  // If cotizaciones table does not exist yet, fallback to saving quotes into pedidos with is_cotizacion: true
  const pedidosToUpsert = cotizacionesSyncedToTable
    ? pedidosList
    : [...pedidosList, ...cotizacionesList];

  // Run in two balanced batches to avoid overwhelming the Postgres pool
  await Promise.all([
    upsertTable('clientes', data.clientes.map(toClienteRow)),
    upsertTable('productos', data.productos.map(toProductoRow)),
    upsertTable('usuarios', data.usuarios.map(toUsuarioRow)),
  ]);

  await Promise.all([
    upsertTable('pedidos', pedidosToUpsert.map(toPedidoRow)),
    upsertTable('pagos', data.pagos.map(toPagoRow)),
    upsertTable('ventas', data.ventas.map(toVentaRow)),
    upsertTable('gastos', data.gastos.map(toGastoRow)),
  ]);

  if (errors.length > 0) {
    console.error('[Supabase push]', errors);
  }

  return {
    ok: errors.length === 0,
    message: formatSupabaseSyncMessage(errors),
    errors,
  };
}

export async function deleteRowsInSupabase(table: string, ids: string[]): Promise<void> {
  const client = getSupabaseClient();
  if (!client || ids.length === 0) return;
  try {
    const { error } = await client.from(table).delete().in('id', ids);
    if (error && error.code !== 'PGRST205') {
      console.error(`[Supabase delete ${table}]`, error.message);
    }
    if (table === 'pedidos') {
      await client.from('cotizaciones').delete().in('id', ids);
    } else if (table === 'cotizaciones') {
      await client.from('pedidos').delete().in('id', ids);
    }
  } catch (err) {
    console.error(`[Supabase delete ${table}]`, err);
  }
}

export async function syncUpsertRow(table: string, row: Record<string, unknown>): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  try {
    const { error } = await client.from(table).upsert([row], { onConflict: 'id' });
    if (error) {
      console.error(`[Supabase upsert ${table}]`, error.message);
    }
  } catch (err) {
    console.error(`[Supabase upsert ${table}]`, err);
  }
}

export const supabaseMappers = {
  toClienteRow,
  toProductoRow,
  toPedidoRow,
  toPagoRow,
  toVentaRow,
  toGastoRow,
  toUsuarioRow,
  toConfigRow,
};

/**
 * Borra registros de muestra (is_sample = true) en Supabase cuando las variables
 * VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY están configuradas.
 */
export async function clearSampleRecordsInSupabase(
  sampleIdsByTable?: Partial<Record<string, string[]>>
): Promise<SupabaseCleanupResult> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      executed: false,
      tablesCleared: [],
      errors: [],
    };
  }

  const tablesCleared: string[] = [];
  const errors: string[] = [];

  for (const table of SUPABASE_SAMPLE_TABLES) {
    try {
      const ids = sampleIdsByTable?.[table];
      const { error } =
        ids && ids.length > 0
          ? await client.from(table).delete().in('id', ids)
          : await client.from(table).delete().eq('is_sample', true);

      if (error) {
        if (table === 'cotizaciones' && (error.code === 'PGRST205' || error.message?.includes('schema cache'))) {
          // Cotizaciones table not yet created in Supabase, ignore safely
        } else {
          errors.push(`${table}: ${error.message}`);
        }
      } else {
        tablesCleared.push(table);
      }
    } catch (err) {
      errors.push(`${table}: ${err instanceof Error ? err.message : 'Error desconocido'}`);
    }
  }

  return {
    executed: true,
    tablesCleared,
    errors,
  };
}
