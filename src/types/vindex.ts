export type RoleId =
  | 'admin'
  | 'ventas'
  | 'diseno'
  | 'produccion'
  | 'costura'
  | 'cliente';

export type ModuleId =
  | 'dashboard'
  | 'clientes'
  | 'productos'
  | 'pedidos'
  | 'pagos'
  | 'ventas'
  | 'usuarios'
  | 'diseno'
  | 'por_imprimir'
  | 'impreso'
  | 'sublimacion_corte'
  | 'produccion_general'
  | 'costura_empaque'
  | 'gastos'
  | 'configuracion';

export interface RoleDefinition {
  id: RoleId;
  name: string;
  modules: ModuleId[];
  defaultModule: ModuleId;
}

export interface Cliente {
  id: string;
  nombre: string;
  razonSocial: string;
  celular: string;
  categoria: 'Moda / Textil' | 'Deportivo / Clubes' | 'Corporativo' | 'Escolar';
  fechaRegistro: string;
  registradoPor: string;
  estado: 'Activo' | 'Inactivo';
  isSample?: boolean;
}

export interface Producto {
  id: string;
  nombre: string;
  categoria?: string;
  variantesText: string;
  tecnica: 'Sublimación' | 'Bordados' | 'DTF' | 'Corte y Costura' | 'Vinil Textil';
  tipo: 'Sobre pedido' | 'Venta rápida';
  precio: number;
  piezasDesde: number;
  registradoPor: string;
  estado: 'Disponible' | 'Agotado';
  isSample?: boolean;
}

export interface JugadorRosterItem {
  id?: string;
  numero: string;
  nombre: string;
  talla: string;
  tipoPrenda: 'UNIFORME (CAMPO)' | 'PORTERO SOLO PLAYERA' | 'SOLO PLAYERA ADIC.' | string;
  observaciones?: string;
  cantidad?: number;
}

export interface ResumenTallaFila {
  talla: string;
  uniformesCampo: number;
  portero: number;
  playeraAdic: number;
  total: number;
}

export type EtapaPedido =
  | 'Diseño'
  | 'Por imprimir'
  | 'Sublimación y corte'
  | 'Producción general'
  | 'Costura y empaque'
  | 'Terminado'
  | 'Entregado';

export type SublimacionEstado =
  | 'Por imprimir'
  | 'Impreso'
  | 'En plancha'
  | 'En corte'
  | 'Listo';

export type CosturaEstado =
  | 'En espera'
  | 'En confección'
  | 'Control calidad'
  | 'Empacado'
  | 'Listo';

export interface AnotacionPedido {
  id: string;
  texto: string;
  autor: string;
  rol: RoleId;
  modulo: ModuleId;
  fechaHora: string; // ISO string
  especial?: boolean;
  interna?: boolean;
}

export interface Pedido {
  id: string;
  folio: string;
  clienteId: string;
  clienteNombre: string;
  tituloTrabajo: string;
  productoId: string;
  productoNombre: string;
  tecnica: Producto['tecnica'];
  cantidad: number;
  tallasResumen: string;
  especificaciones: string;
  fechaInicio: string; // YYYY-MM-DD
  fechaEntrega: string; // YYYY-MM-DD
  horaEntrega: string;
  etapa: EtapaPedido;
  total: number;
  pagado: number;
  disenosSubidos: number;
  disenosRequeridos: number;
  disenoArchivos: string[];
  sublimacionEstado: SublimacionEstado;
  fechaImpresion?: string; // ISO string
  impresoPor?: string;
  rolloPapel: string;
  temperatura: string;
  piezasCortadas: number;
  costuraEstado: CosturaEstado;
  paquetes: number;
  responsableCostura: string;
  anotaciones?: AnotacionPedido[];
  isCotizacion?: boolean;
  cotizacionEstado?: 'Pendiente' | 'Convertida' | 'Cancelada';
  pedidoFolioConvertido?: string;
  pedidoIdConvertido?: string;
  requiereFactura?: boolean;
  isSample?: boolean;
}

export interface Pago {
  id: string;
  fecha: string; // YYYY-MM-DD
  pedidoId: string;
  folio: string;
  clienteNombre: string;
  trabajo: string;
  tipo: 'Anticipo' | 'Abono' | 'Liquidación' | 'Venta mostrador';
  metodo: 'Efectivo' | 'Transferencia' | 'Tarjeta';
  monto: number;
  saldoRestante: number;
  registradoPor: string;
  isSample?: boolean;
}

export interface VentaItem {
  productoId: string;
  nombre: string;
  precio: number;
  cantidad: number;
}

export interface VentaPos {
  id: string;
  folio: string;
  fecha: string;
  clienteNombre: string;
  items: VentaItem[];
  requiereFactura: boolean;
  subtotal: number;
  iva: number;
  total: number;
  metodoPago: 'Efectivo' | 'Transferencia' | 'Tarjeta';
  isSample?: boolean;
}

export interface Gasto {
  id: string;
  fecha: string; // YYYY-MM-DD
  concepto: string;
  categoria:
    | 'Insumos / Tinturas'
    | 'Telas y Textiles'
    | 'Servicios / Luz'
    | 'Nómina / Maquila'
    | 'Mantenimiento'
    | 'Otros';
  metodo: 'Efectivo' | 'Transferencia' | 'Tarjeta';
  monto: number;
  registradoPor: string;
  isSample?: boolean;
}

export interface Usuario {
  id: string;
  nombre: string;
  username: string;
  rol: RoleId;
  permisos: ModuleId[];
  ultimoAcceso: string;
  conectado: boolean;
  estado: 'Activo' | 'Inactivo';
  isSample?: boolean;
}

export interface BusinessConfig {
  nombreComercial: string;
  razonSocial: string;
  rfc: string;
  eslogan: string;
  telefono: string;
  whatsapp: string;
  direccion: string;
  mensajeTicket: string;
  pieMembretada: string;
  mostrarLogoEnTicket: boolean;
  ivaPorcentaje: number;
}

export interface VindexStoreData {
  clientes: Cliente[];
  productos: Producto[];
  pedidos: Pedido[];
  pagos: Pago[];
  ventas: VentaPos[];
  gastos: Gasto[];
  usuarios: Usuario[];
  config: BusinessConfig;
}
