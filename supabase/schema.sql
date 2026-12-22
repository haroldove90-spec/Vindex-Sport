-- ============================================================================
-- Vindex Sport · Esquema completo para Supabase (PostgreSQL)
-- Proyecto: pclsxqgwaobaotovygyd
-- Ejecutar completo en: Supabase Dashboard > SQL Editor > New query > Run
-- ============================================================================

-- 1. Función para actualizar automáticamente updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. Tabla: configuracion (datos comerciales, ticket y hoja membretada)
create table if not exists public.configuracion (
  id text primary key default 'default',
  nombre_comercial text not null default 'Vindex Sport',
  razon_social text not null default '',
  rfc text not null default '',
  eslogan text not null default '',
  telefono text not null default '',
  whatsapp text not null default '',
  direccion text not null default '',
  mensaje_ticket text not null default '',
  pie_membretada text not null default '',
  mostrar_logo_en_ticket boolean not null default true,
  iva_porcentaje numeric(5,2) not null default 16,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_configuracion_updated_at on public.configuracion;
create trigger trg_configuracion_updated_at
  before update on public.configuracion
  for each row execute function public.set_updated_at();

-- 3. Tabla: clientes
create table if not exists public.clientes (
  id text primary key,
  nombre text not null,
  razon_social text not null default '',
  celular text not null default '',
  categoria text not null default 'Deportivo / Clubes'
    check (categoria in ('Moda / Textil', 'Deportivo / Clubes', 'Corporativo', 'Escolar')),
  fecha_registro text not null default '',
  registrado_por text not null default 'Administración',
  estado text not null default 'Activo'
    check (estado in ('Activo', 'Inactivo')),
  is_sample boolean not null default false,
  updated_at timestamptz not null default now()
);

create index if not exists idx_clientes_nombre on public.clientes (nombre);
create index if not exists idx_clientes_is_sample on public.clientes (is_sample);

drop trigger if exists trg_clientes_updated_at on public.clientes;
create trigger trg_clientes_updated_at
  before update on public.clientes
  for each row execute function public.set_updated_at();

-- 4. Tabla: productos
create table if not exists public.productos (
  id text primary key,
  nombre text not null,
  categoria text not null default 'Deportivo / Uniformes',
  variantes_text text not null default '',
  tecnica text not null default 'Sublimación'
    check (tecnica in ('Sublimación', 'Bordados', 'DTF', 'Corte y Costura', 'Vinil Textil')),
  tipo text not null default 'Sobre pedido'
    check (tipo in ('Sobre pedido', 'Venta rápida')),
  precio numeric(12,2) not null default 0,
  piezas_desde integer not null default 1,
  registrado_por text not null default 'Administración',
  estado text not null default 'Disponible'
    check (estado in ('Disponible', 'Agotado')),
  is_sample boolean not null default false,
  updated_at timestamptz not null default now()
);

-- Migración segura si la tabla ya existía
alter table public.productos add column if not exists categoria text not null default 'Deportivo / Uniformes';

create index if not exists idx_productos_tipo on public.productos (tipo);
create index if not exists idx_productos_categoria on public.productos (categoria);
create index if not exists idx_productos_is_sample on public.productos (is_sample);

drop trigger if exists trg_productos_updated_at on public.productos;
create trigger trg_productos_updated_at
  before update on public.productos
  for each row execute function public.set_updated_at();

-- 5. Tabla: pedidos (incluye flujo completo Diseño -> Por imprimir -> Impreso / Sublimación -> Costura -> Entrega y anotaciones JSONB)
create table if not exists public.pedidos (
  id text primary key,
  folio text not null,
  cliente_id text not null default '',
  cliente_nombre text not null default '',
  titulo_trabajo text not null default '',
  producto_id text not null default '',
  producto_nombre text not null default '',
  tecnica text not null default 'Sublimación'
    check (tecnica in ('Sublimación', 'Bordados', 'DTF', 'Corte y Costura', 'Vinil Textil')),
  cantidad integer not null default 1,
  tallas_resumen text not null default '',
  especificaciones text not null default '',
  fecha_inicio text not null default '',
  fecha_entrega text not null default '',
  hora_entrega text not null default '17:00',
  etapa text not null default 'Diseño'
    check (etapa in (
      'Diseño',
      'Por imprimir',
      'Sublimación y corte',
      'Producción general',
      'Costura y empaque',
      'Terminado',
      'Entregado'
    )),
  total numeric(12,2) not null default 0,
  pagado numeric(12,2) not null default 0,
  disenos_subidos integer not null default 0,
  disenos_requeridos integer not null default 2,
  diseno_archivos jsonb not null default '[]'::jsonb,
  sublimacion_estado text not null default 'Por imprimir'
    check (sublimacion_estado in ('Por imprimir', 'Impreso', 'En plancha', 'En corte', 'Listo')),
  fecha_impresion timestamptz null,
  impreso_por text null,
  rollo_papel text not null default '',
  temperatura text not null default '',
  piezas_cortadas integer not null default 0,
  costura_estado text not null default 'En espera'
    check (costura_estado in ('En espera', 'En confección', 'Control calidad', 'Empacado', 'Listo')),
  paquetes integer not null default 0,
  responsable_costura text not null default 'Por asignar',
  anotaciones jsonb not null default '[]'::jsonb,
  is_cotizacion boolean not null default false,
  is_sample boolean not null default false
);

-- Migración segura si la tabla ya existía
alter table public.pedidos add column if not exists diseno_archivos jsonb not null default '[]'::jsonb;
alter table public.pedidos add column if not exists disenos_subidos integer not null default 0;
alter table public.pedidos add column if not exists is_cotizacion boolean not null default false;
alter table public.pedidos add column if not exists cotizacion_estado text null;
alter table public.pedidos add column if not exists pedido_folio_convertido text null;
alter table public.pedidos add column if not exists pedido_id_convertido text null;

create index if not exists idx_pedidos_etapa on public.pedidos (etapa);
create index if not exists idx_pedidos_cliente_id on public.pedidos (cliente_id);
create index if not exists idx_pedidos_fecha_entrega on public.pedidos (fecha_entrega);
create index if not exists idx_pedidos_is_sample on public.pedidos (is_sample);

drop trigger if exists trg_pedidos_updated_at on public.pedidos;
create trigger trg_pedidos_updated_at
  before update on public.pedidos
  for each row execute function public.set_updated_at();

-- 5.1 Tabla: cotizaciones (Historial separado e independiente de cotizaciones y presupuestos)
create table if not exists public.cotizaciones (
  id text primary key,
  folio text not null,
  cliente_id text not null default '',
  cliente_nombre text not null default '',
  titulo_trabajo text not null default '',
  producto_id text not null default '',
  producto_nombre text not null default '',
  tecnica text not null default 'Sublimación',
  cantidad integer not null default 1,
  tallas_resumen text not null default '',
  especificaciones text not null default '',
  fecha_inicio text not null default '',
  fecha_entrega text not null default '',
  hora_entrega text not null default '17:00',
  etapa text not null default 'Diseño',
  total numeric(12,2) not null default 0,
  pagado numeric(12,2) not null default 0,
  disenos_subidos integer not null default 0,
  disenos_requeridos integer not null default 2,
  diseno_archivos jsonb not null default '[]'::jsonb,
  estado text not null default 'Pendiente'
    check (estado in ('Pendiente', 'Convertida', 'Cancelada')),
  pedido_folio_convertido text null,
  pedido_id_convertido text null,
  anotaciones jsonb not null default '[]'::jsonb,
  is_sample boolean not null default false,
  updated_at timestamptz not null default now()
);

create index if not exists idx_cotizaciones_folio on public.cotizaciones (folio);
create index if not exists idx_cotizaciones_cliente_id on public.cotizaciones (cliente_id);
create index if not exists idx_cotizaciones_estado on public.cotizaciones (estado);
create index if not exists idx_cotizaciones_is_sample on public.cotizaciones (is_sample);

drop trigger if exists trg_cotizaciones_updated_at on public.cotizaciones;
create trigger trg_cotizaciones_updated_at
  before update on public.cotizaciones
  for each row execute function public.set_updated_at();

-- 6. Tabla: pagos
create table if not exists public.pagos (
  id text primary key,
  fecha text not null default '',
  pedido_id text not null default '',
  folio text not null default '',
  cliente_nombre text not null default '',
  trabajo text not null default '',
  tipo text not null default 'Abono'
    check (tipo in ('Anticipo', 'Abono', 'Liquidación', 'Venta mostrador')),
  metodo text not null default 'Efectivo'
    check (metodo in ('Efectivo', 'Transferencia', 'Tarjeta')),
  monto numeric(12,2) not null default 0,
  saldo_restante numeric(12,2) not null default 0,
  registrado_por text not null default 'Administración',
  is_sample boolean not null default false,
  updated_at timestamptz not null default now()
);

create index if not exists idx_pagos_pedido_id on public.pagos (pedido_id);
create index if not exists idx_pagos_fecha on public.pagos (fecha);
create index if not exists idx_pagos_is_sample on public.pagos (is_sample);

drop trigger if exists trg_pagos_updated_at on public.pagos;
create trigger trg_pagos_updated_at
  before update on public.pagos
  for each row execute function public.set_updated_at();

-- 7. Tabla: ventas (Punto de venta / mostrador)
create table if not exists public.ventas (
  id text primary key,
  folio text not null,
  fecha text not null default '',
  cliente_nombre text not null default 'Público en general',
  items jsonb not null default '[]'::jsonb,
  requiere_factura boolean not null default false,
  subtotal numeric(12,2) not null default 0,
  iva numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  metodo_pago text not null default 'Efectivo'
    check (metodo_pago in ('Efectivo', 'Transferencia', 'Tarjeta')),
  is_sample boolean not null default false,
  updated_at timestamptz not null default now()
);

create index if not exists idx_ventas_fecha on public.ventas (fecha);
create index if not exists idx_ventas_is_sample on public.ventas (is_sample);

drop trigger if exists trg_ventas_updated_at on public.ventas;
create trigger trg_ventas_updated_at
  before update on public.ventas
  for each row execute function public.set_updated_at();

-- 8. Tabla: gastos
create table if not exists public.gastos (
  id text primary key,
  fecha text not null default '',
  concepto text not null,
  categoria text not null default 'Insumos / Tinturas'
    check (categoria in (
      'Insumos / Tinturas',
      'Telas y Textiles',
      'Servicios / Luz',
      'Nómina / Maquila',
      'Mantenimiento',
      'Otros'
    )),
  metodo text not null default 'Efectivo'
    check (metodo in ('Efectivo', 'Transferencia', 'Tarjeta')),
  monto numeric(12,2) not null default 0,
  registrado_por text not null default 'Administración',
  is_sample boolean not null default false,
  updated_at timestamptz not null default now()
);

create index if not exists idx_gastos_fecha on public.gastos (fecha);
create index if not exists idx_gastos_is_sample on public.gastos (is_sample);

drop trigger if exists trg_gastos_updated_at on public.gastos;
create trigger trg_gastos_updated_at
  before update on public.gastos
  for each row execute function public.set_updated_at();

-- 9. Tabla: usuarios (equipo y permisos por rol)
create table if not exists public.usuarios (
  id text primary key,
  nombre text not null,
  username text not null,
  rol text not null
    check (rol in ('admin', 'ventas', 'diseno', 'produccion', 'costura', 'cliente')),
  permisos jsonb not null default '[]'::jsonb,
  ultimo_acceso text not null default '',
  conectado boolean not null default false,
  estado text not null default 'Activo'
    check (estado in ('Activo', 'Inactivo')),
  is_sample boolean not null default false,
  updated_at timestamptz not null default now()
);

create index if not exists idx_usuarios_rol on public.usuarios (rol);
create index if not exists idx_usuarios_is_sample on public.usuarios (is_sample);

drop trigger if exists trg_usuarios_updated_at on public.usuarios;
create trigger trg_usuarios_updated_at
  before update on public.usuarios
  for each row execute function public.set_updated_at();

-- 10. Permisos de esquema y tabla (necesarios en proyectos nuevos de Supabase con clave sb_publishable_...)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table
  public.configuracion,
  public.clientes,
  public.productos,
  public.pedidos,
  public.cotizaciones,
  public.pagos,
  public.ventas,
  public.gastos,
  public.usuarios
to anon, authenticated;

-- 11. Row Level Security (RLS)
-- Nota: estas políticas permiten operación directa con la clave pública (sb_publishable_...)
-- mientras la app utilice acceso por roles sin inicio de sesión Supabase Auth.
-- Si más adelante activas Supabase Auth, restringe estas políticas a "to authenticated".
alter table public.configuracion enable row level security;
alter table public.clientes enable row level security;
alter table public.productos enable row level security;
alter table public.pedidos enable row level security;
alter table public.cotizaciones enable row level security;
alter table public.pagos enable row level security;
alter table public.ventas enable row level security;
alter table public.gastos enable row level security;
alter table public.usuarios enable row level security;

drop policy if exists "vindex_all_configuracion" on public.configuracion;
create policy "vindex_all_configuracion" on public.configuracion
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "vindex_all_clientes" on public.clientes;
create policy "vindex_all_clientes" on public.clientes
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "vindex_all_productos" on public.productos;
create policy "vindex_all_productos" on public.productos
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "vindex_all_pedidos" on public.pedidos;
create policy "vindex_all_pedidos" on public.pedidos
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "vindex_all_cotizaciones" on public.cotizaciones;
create policy "vindex_all_cotizaciones" on public.cotizaciones
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "vindex_all_pagos" on public.pagos;
create policy "vindex_all_pagos" on public.pagos
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "vindex_all_ventas" on public.ventas;
create policy "vindex_all_ventas" on public.ventas
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "vindex_all_gastos" on public.gastos;
create policy "vindex_all_gastos" on public.gastos
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "vindex_all_usuarios" on public.usuarios;
create policy "vindex_all_usuarios" on public.usuarios
  for all to anon, authenticated using (true) with check (true);

-- 11. Registro inicial de configuración y administrador base
insert into public.configuracion (
  id, nombre_comercial, razon_social, rfc, eslogan, telefono, whatsapp, direccion,
  mensaje_ticket, pie_membretada, mostrar_logo_en_ticket, iva_porcentaje
) values (
  'default',
  'Vindex Sport',
  'Invernadero Vindex Sport S.A. de C.V.',
  'VSP240812K90',
  'Sublimación deportiva y confección de alto rendimiento',
  '983 180 3812',
  '983 130 9089',
  'Av. Aarón Merino Fernández Mz 64 Lt 27, Col. Forjadores de Quintana Roo, C.P. 77025, Chetumal, Q. Roo (entre Onésimo Poot y Enrique Barocio Barrios)',
  'Gracias por confiar en Vindex Sport. Conserva tu ticket para recoger tu pedido.',
  'Vindex Sport · Calidad textil en cada prenda · Tel. 983 180 3812 / WhatsApp 983 130 9089',
  true,
  16
) on conflict (id) do nothing;

insert into public.usuarios (
  id, nombre, username, rol, permisos, ultimo_acceso, conectado, estado, is_sample
) values (
  'usr-admin-root',
  'Víctor Aguilar Piña',
  'admin',
  'admin',
  '["dashboard","clientes","productos","pedidos","pagos","ventas","usuarios","diseno","por_imprimir","impreso","sublimacion_corte","produccion_general","costura_empaque","gastos","configuracion"]'::jsonb,
  'Activo',
  true,
  'Activo',
  false
) on conflict (id) do nothing;
