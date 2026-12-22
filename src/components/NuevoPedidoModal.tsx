import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Calendar,
  Check,
  Clock,
  FileText,
  Scissors,
  Search,
  X,
} from 'lucide-react';
import { useVindexStore } from '../context/VindexStoreContext';
import type { Pago, Pedido } from '../types/vindex';
import {
  formatCurrency,
  getLocalDateOffsetIso,
  getLocalTodayIso,
} from '../utils/formatters';

interface NuevoPedidoModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (pedido: Pedido) => void;
  defaultClienteId?: string;
  sourceModule?: 'pedidos' | 'ventas';
  initialAsCotizacion?: boolean;
}

export const NuevoPedidoModal: React.FC<NuevoPedidoModalProps> = ({
  open,
  onClose,
  onCreated,
  defaultClienteId,
  sourceModule = 'pedidos',
  initialAsCotizacion = false,
}) => {
  const { data, activeRole, activeAuthorName, activeClientId, addPedido } = useVindexStore();
  const isClient = activeRole === 'cliente';

  const [step, setStep] = useState<1 | 2>(1);
  const [productSource, setProductSource] = useState<'catalogo' | 'especial'>('catalogo');
  const [clienteSearch, setClienteSearch] = useState('');
  const [showClienteResults, setShowClienteResults] = useState(false);

  const [form, setForm] = useState<{
    clienteId: string;
    clienteNombre: string;
    tituloTrabajo: string;
    categoria: string;
    productoId: string;
    productoNombre: string;
    variacion: string;
    precioUnitario: number;
    cantidad: number;
    tallasResumen: string;
    especificaciones: string;
    fechaPedido: string;
    fechaEntrega: string;
    horaEntrega: string;
    anticipo: number;
    metodoAnticipo: Pago['metodo'];
    etapaInicial: 'Diseño' | 'Por imprimir' | 'Producción general';
  }>({
    clienteId: '',
    clienteNombre: '',
    tituloTrabajo: '',
    categoria: 'Uniformes Deportivos / Clubes',
    productoId: '',
    productoNombre: '',
    variacion: 'Tallas surtidas (CH a XG)',
    precioUnitario: 240,
    cantidad: 15,
    tallasResumen: 'CH: 3 · M: 6 · G: 4 · XG: 2',
    especificaciones: '',
    fechaPedido: getLocalTodayIso(),
    fechaEntrega: getLocalDateOffsetIso(5),
    horaEntrega: '17:00',
    anticipo: 0,
    metodoAnticipo: 'Efectivo',
    etapaInicial: 'Diseño',
  });

  // Client search filter
  const matchingClientes = useMemo(() => {
    if (!clienteSearch.trim()) return data.clientes.slice(0, 5);
    const q = clienteSearch.toLowerCase();
    return data.clientes.filter(
      (c) =>
        c.nombre.toLowerCase().includes(q) ||
        (c.razonSocial && c.razonSocial.toLowerCase().includes(q)) ||
        (c.celular && c.celular.includes(q))
    );
  }, [data.clientes, clienteSearch]);

  // Categories list
  const categories = useMemo(() => {
    const set = new Set<string>();
    data.productos.forEach((p) => {
      if (p.categoria) set.add(p.categoria);
    });
    if (set.size === 0) set.add('Uniformes Deportivos / Clubes');
    return Array.from(set);
  }, [data.productos]);

  // Products filtered by selected category
  const filteredProducts = useMemo(() => {
    return data.productos.filter(
      (p) => !form.categoria || p.categoria === form.categoria
    );
  }, [data.productos, form.categoria]);

  useEffect(() => {
    if (!open) return;
    setStep(1);

    const initialCliente = isClient
      ? data.clientes.find((c) => c.id === activeClientId)
      : defaultClienteId
      ? data.clientes.find((c) => c.id === defaultClienteId)
      : data.clientes[0];

    const initialProd = data.productos[0];

    setForm((prev) => ({
      ...prev,
      clienteId: initialCliente?.id || '',
      clienteNombre: initialCliente?.nombre || '',
      categoria: initialProd?.categoria || 'Uniformes Deportivos / Clubes',
      productoId: initialProd?.id || '',
      productoNombre: initialProd?.nombre || '',
      precioUnitario: initialProd?.precio || 240,
      fechaPedido: getLocalTodayIso(),
      fechaEntrega: getLocalDateOffsetIso(5),
    }));

    if (initialCliente) {
      setClienteSearch(initialCliente.nombre);
    }
  }, [open, isClient, activeClientId, defaultClienteId, data.clientes, data.productos]);

  if (!open) return null;

  const totalCalculado = Math.max(1, form.cantidad || 1) * Math.max(0, form.precioUnitario || 0);

  const handleSelectCliente = (cli: { id: string; nombre: string }) => {
    setForm((prev) => ({
      ...prev,
      clienteId: cli.id,
      clienteNombre: cli.nombre,
    }));
    setClienteSearch(cli.nombre);
    setShowClienteResults(false);
  };

  const handleSaveOrderOrQuote = (isCotizacion: boolean) => {
    const cli = data.clientes.find((c) => c.id === form.clienteId) || {
      id: 'cli-directo',
      nombre: form.clienteNombre || clienteSearch || 'Cliente General',
    };

    const prod = data.productos.find((p) => p.id === form.productoId);
    const tecnica = prod?.tecnica || 'Sublimación';
    const finalTotal = totalCalculado;
    const finalAnticipo = isCotizacion ? 0 : form.anticipo;

    const created = addPedido(
      {
        clienteId: cli.id,
        clienteNombre: cli.nombre,
        tituloTrabajo: form.tituloTrabajo.trim() || form.productoNombre || 'Trabajo personalizado',
        productoId: form.productoId || 'prod-custom',
        productoNombre: form.productoNombre || 'Prenda deportiva',
        tecnica,
        cantidad: form.cantidad || 1,
        tallasResumen: form.tallasResumen,
        especificaciones: form.especificaciones || 'Sin observaciones.',
        fechaInicio: form.fechaPedido || getLocalTodayIso(),
        fechaEntrega: form.fechaEntrega,
        horaEntrega: form.horaEntrega || '17:00',
        etapa: form.etapaInicial,
        total: finalTotal,
        pagado: finalAnticipo,
        disenosSubidos: 0,
        disenosRequeridos: 2,
        disenoArchivos: [],
        sublimacionEstado: 'Por imprimir',
        rolloPapel: '',
        temperatura: '',
        piezasCortadas: 0,
        costuraEstado: 'En espera',
        paquetes: 0,
        responsableCostura: 'Por asignar',
        anotaciones: [],
        isCotizacion,
        cotizacionEstado: isCotizacion ? 'Pendiente' : undefined,
      },
      form.metodoAnticipo
    );

    onClose();
    onCreated?.(created);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white rounded-3xl border border-neutral-200 shadow-2xl overflow-hidden flex flex-col my-auto max-h-[94vh] animate-in fade-in zoom-in-95 duration-150">
        {/* Header matching screenshot */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shadow-xs">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#282829] tracking-tight">
                {step === 1 ? 'Nuevo pedido' : 'Registrar anticipo'}
              </h3>
              <p className="text-xs text-neutral-500">
                {step === 1
                  ? 'Llena los datos del trabajo y agrega sus productos.'
                  : 'Define el anticipo inicial del pedido o déjalo en cero.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Step indicator pill */}
            <div className="hidden sm:flex items-center gap-2 text-xs font-bold text-neutral-400 bg-neutral-100/80 px-3 py-1 rounded-full">
              <span
                className={`flex items-center gap-1.5 ${
                  step === 1 ? 'text-rose-600 font-extrabold' : 'text-neutral-500'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center text-[10px]">
                  1
                </span>
                <span>Pedido</span>
              </span>
              <span className="text-neutral-300">——</span>
              <span
                className={`flex items-center gap-1.5 ${
                  step === 2 ? 'text-rose-600 font-extrabold' : 'text-neutral-400'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-neutral-200 text-neutral-600 flex items-center justify-center text-[10px]">
                  2
                </span>
                <span>Anticipo</span>
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-full cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {step === 1 ? (
            <>
              {/* SECTION: DATOS DEL PEDIDO */}
              <div className="space-y-4">
                <div className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                  DATOS DEL PEDIDO
                </div>

                {/* Cliente */}
                <div className="relative">
                  <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                    Cliente <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={clienteSearch}
                      onChange={(e) => {
                        setClienteSearch(e.target.value);
                        setForm({
                          ...form,
                          clienteNombre: e.target.value,
                        });
                        setShowClienteResults(true);
                      }}
                      onFocus={() => setShowClienteResults(true)}
                      placeholder="Escribe el nombre, razón social o celular..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-neutral-200 text-xs font-medium focus:outline-none focus:border-rose-500 bg-[#F8F9FA]/60"
                    />
                  </div>

                  {/* Autocomplete Dropdown */}
                  {showClienteResults && matchingClientes.length > 0 && (
                    <div className="absolute left-0 right-0 mt-1 bg-white border border-neutral-200 rounded-2xl shadow-xl z-30 max-h-48 overflow-y-auto divide-y divide-neutral-100 p-1">
                      {matchingClientes.map((c) => (
                        <div
                          key={c.id}
                          onClick={() => handleSelectCliente(c)}
                          className="p-2.5 hover:bg-neutral-50 rounded-xl cursor-pointer flex items-center justify-between text-xs transition-colors"
                        >
                          <div>
                            <div className="font-bold text-[#282829]">{c.nombre}</div>
                            {c.razonSocial && (
                              <div className="text-[11px] text-neutral-400">{c.razonSocial}</div>
                            )}
                          </div>
                          <span className="text-[11px] text-neutral-400 font-mono-num">
                            {c.celular}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Nombre del trabajo */}
                <div>
                  <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                    Nombre del trabajo <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Briefcase className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      type="text"
                      value={form.tituloTrabajo}
                      onChange={(e) => setForm({ ...form, tituloTrabajo: e.target.value })}
                      placeholder="Ej. Graduación 2026 o UNIFORMES COCKTAIL-PALMAS"
                      className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-neutral-200 text-xs font-medium focus:outline-none focus:border-rose-500 bg-[#F8F9FA]/60"
                    />
                  </div>
                </div>

                {/* Row with 3 columns: Fecha Pedido, Fecha Entrega, Hora Entrega */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                      Fecha de pedido <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        required
                        type="date"
                        value={form.fechaPedido}
                        onChange={(e) => setForm({ ...form, fechaPedido: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-2xl border border-neutral-200 text-xs font-medium bg-[#F8F9FA]/60 focus:outline-none focus:border-rose-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                      Fecha de entrega <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        required
                        type="date"
                        value={form.fechaEntrega}
                        onChange={(e) => setForm({ ...form, fechaEntrega: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-2xl border border-neutral-200 text-xs font-medium bg-[#F8F9FA]/60 focus:outline-none focus:border-rose-500"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-neutral-700">Hora de entrega</label>
                      <span className="text-[10px] text-neutral-400">Opcional</span>
                    </div>
                    <div className="relative">
                      <input
                        type="time"
                        value={form.horaEntrega}
                        onChange={(e) => setForm({ ...form, horaEntrega: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-2xl border border-neutral-200 text-xs font-medium bg-[#F8F9FA]/60 focus:outline-none focus:border-rose-500"
                      />
                    </div>
                    <span className="text-[10px] text-neutral-400 block mt-1">
                      Si la dejas vacía, será a las <strong>5:00 PM</strong>.
                    </span>
                  </div>
                </div>
              </div>

              {/* SECTION: PRODUCTOS matching screenshot */}
              <div className="space-y-4 pt-2">
                <div className="flex items-center justify-between border-t border-neutral-100 pt-4">
                  <div className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                    PRODUCTOS
                  </div>
                  <span className="text-xs font-semibold text-neutral-500">1 producto</span>
                </div>

                {/* Product Card Container */}
                <div className="border border-neutral-200 rounded-3xl p-4 sm:p-5 bg-white space-y-4 shadow-2xs">
                  {/* Top Product Header & Tabs */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-rose-600 text-white font-extrabold text-xs flex items-center justify-center">
                        1
                      </span>
                      <span className="font-bold text-sm text-[#282829]">Producto</span>
                    </div>

                    {/* Del catálogo / Especial Toggle */}
                    <div className="inline-flex p-1 bg-[#F6F7F9] rounded-2xl">
                      <button
                        type="button"
                        onClick={() => setProductSource('catalogo')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                          productSource === 'catalogo'
                            ? 'bg-rose-50 text-rose-700 shadow-2xs'
                            : 'text-neutral-500 hover:text-[#282829]'
                        }`}
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Del catálogo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setProductSource('especial')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                          productSource === 'especial'
                            ? 'bg-rose-50 text-rose-700 shadow-2xs'
                            : 'text-neutral-500 hover:text-[#282829]'
                        }`}
                      >
                        <Scissors className="w-3.5 h-3.5" />
                        <span>Especial</span>
                      </button>
                    </div>
                  </div>

                  {/* Grid: Categoría, Producto, Variación */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Categoría */}
                    <div>
                      <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                        Categoría <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={form.categoria}
                        onChange={(e) => {
                          const cat = e.target.value;
                          const prods = data.productos.filter((p) => p.categoria === cat);
                          const firstProd = prods[0];
                          setForm((prev) => ({
                            ...prev,
                            categoria: cat,
                            productoId: firstProd?.id || prev.productoId,
                            productoNombre: firstProd?.nombre || prev.productoNombre,
                            precioUnitario: firstProd?.precio || prev.precioUnitario,
                          }));
                        }}
                        className="w-full px-3 py-2.5 rounded-2xl border border-neutral-200 text-xs font-medium bg-[#F8F9FA]/60"
                      >
                        {categories.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Producto */}
                    <div>
                      <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                        Producto <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={form.productoId}
                        onChange={(e) => {
                          const pId = e.target.value;
                          const prod = data.productos.find((p) => p.id === pId);
                          setForm((prev) => ({
                            ...prev,
                            productoId: pId,
                            productoNombre: prod?.nombre || '',
                            precioUnitario: prod?.precio || prev.precioUnitario,
                            tituloTrabajo: prev.tituloTrabajo || prod?.nombre || '',
                          }));
                        }}
                        className="w-full px-3 py-2.5 rounded-2xl border border-neutral-200 text-xs font-medium bg-[#F8F9FA]/60"
                      >
                        {filteredProducts.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nombre} ({formatCurrency(p.precio)})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Variación */}
                    <div>
                      <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                        Variación <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={form.variacion}
                        onChange={(e) => setForm({ ...form, variacion: e.target.value })}
                        placeholder="Ej. Tallas CH a 2XL"
                        className="w-full px-3 py-2.5 rounded-2xl border border-neutral-200 text-xs font-medium bg-[#F8F9FA]/60"
                      />
                    </div>
                  </div>

                  {/* Quantity and Unit Price */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                    <div>
                      <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                        Cantidad de prendas
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={form.cantidad}
                        onChange={(e) => setForm({ ...form, cantidad: Number(e.target.value) })}
                        className="w-full px-3 py-2.5 rounded-2xl border border-neutral-200 text-xs font-mono-num font-bold bg-[#F8F9FA]/60"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                        Precio unitario (MXN)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={form.precioUnitario}
                        onChange={(e) =>
                          setForm({ ...form, precioUnitario: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2.5 rounded-2xl border border-neutral-200 text-xs font-mono-num font-bold bg-[#F8F9FA]/60"
                      />
                    </div>

                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                        Subtotal producto
                      </label>
                      <div className="px-3 py-2.5 rounded-2xl bg-neutral-100 font-mono-num font-black text-sm text-[#282829] flex items-center">
                        {formatCurrency(totalCalculado)}
                      </div>
                    </div>
                  </div>

                  {/* Tallas resumen */}
                  <div>
                    <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                      Desglose de tallas
                    </label>
                    <input
                      type="text"
                      value={form.tallasResumen}
                      onChange={(e) => setForm({ ...form, tallasResumen: e.target.value })}
                      placeholder="Ej. CH: 3 · M: 6 · G: 4 · XG: 2"
                      className="w-full px-3.5 py-2 rounded-2xl border border-neutral-200 text-xs font-medium bg-[#F8F9FA]/60"
                    />
                  </div>

                  {/* Acceso rápido a relación Cocktail-Palmas */}
                  <div className="p-2.5 bg-blue-50/70 rounded-2xl border border-blue-200 flex items-center justify-between text-xs">
                    <span className="text-blue-900 font-semibold">¿Usar relación Cocktail-Palmas 2027?</span>
                    <button
                      type="button"
                      onClick={() => {
                        setForm((prev) => ({
                          ...prev,
                          tituloTrabajo: 'UNIFORMES COCKTAIL-PALMAS 2027',
                          cantidad: 60,
                          precioUnitario: 380,
                          tallasResumen:
                            'Campo: 53 (M:9, L:27, XL:12, XXL:5) · Portero: 3 · Adic: 4 (Total: 60)',
                          especificaciones:
                            'Relación oficial de 60 prendas según reporte de tallas, números y nombres.',
                        }));
                      }}
                      className="px-2.5 py-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] cursor-pointer"
                    >
                      Cargar 60 prendas
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            /* STEP 2: ANTICIPO */
            <div className="space-y-4 py-2">
              <div className="text-center space-y-1">
                <h4 className="font-display text-lg font-bold text-[#282829]">
                  Anticipo y condiciones de pago
                </h4>
                <p className="text-xs text-neutral-500">
                  Total del pedido: <strong className="text-[#282829] font-mono-num">{formatCurrency(totalCalculado)}</strong>
                </p>
              </div>

              <div className="max-w-md mx-auto space-y-4 pt-2">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                    Monto de anticipo (MXN)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={totalCalculado}
                    value={form.anticipo}
                    onChange={(e) => setForm({ ...form, anticipo: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-neutral-300 text-sm font-mono-num font-bold text-[#282829]"
                  />
                  <div className="flex items-center gap-2 mt-2">
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, anticipo: 0 })}
                      className="px-2.5 py-1 rounded-lg bg-neutral-100 text-xs font-semibold text-neutral-700 hover:bg-neutral-200"
                    >
                      Sin anticipo
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, anticipo: Math.round(totalCalculado * 0.5) })}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      50% ({formatCurrency(totalCalculado * 0.5)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, anticipo: totalCalculado })}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      100% Liquidado
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                    Método de pago
                  </label>
                  <select
                    value={form.metodoAnticipo}
                    onChange={(e) =>
                      setForm({ ...form, metodoAnticipo: e.target.value as Pago['metodo'] })
                    }
                    className="w-full px-3 py-2.5 rounded-2xl border border-neutral-300 text-xs font-semibold bg-white"
                  >
                    <option value="Efectivo">Efectivo</option>
                    <option value="Transferencia">Transferencia</option>
                    <option value="Tarjeta">Tarjeta de débito / crédito</option>
                  </select>
                </div>

                <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-600 flex items-center justify-between">
                  <span>Saldo pendiente resultante:</span>
                  <strong className="text-rose-600 font-mono-num font-bold text-sm">
                    {formatCurrency(Math.max(0, totalCalculado - form.anticipo))}
                  </strong>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer matching screenshot */}
        <div className="px-6 py-4 bg-white border-t border-neutral-100 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          {/* Total del pedido */}
          <div>
            <div className="text-[11px] font-semibold text-neutral-400">
              Total del pedido · 1 producto
            </div>
            <div className="font-display text-xl font-black text-[#282829] font-mono-num">
              {formatCurrency(totalCalculado)}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-end">
            {step === 2 && (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2.5 rounded-2xl border border-neutral-200 text-xs font-bold text-neutral-600 hover:bg-neutral-50 cursor-pointer"
              >
                Atrás
              </button>
            )}

            {/* BOTÓN: Guardar como cotización */}
            <button
              type="button"
              onClick={() => handleSaveOrderOrQuote(true)}
              className="px-4 py-2.5 rounded-2xl border border-neutral-200 hover:border-rose-300 bg-white hover:bg-rose-50/50 text-rose-600 text-xs font-bold flex items-center gap-2 cursor-pointer shadow-2xs transition-colors"
            >
              <FileText className="w-4 h-4 text-rose-600" />
              <span>Guardar como cotización</span>
            </button>

            {/* BOTÓN: Agregar pedido */}
            <button
              type="button"
              onClick={() => {
                if (step === 1) {
                  setStep(2);
                } else {
                  handleSaveOrderOrQuote(false);
                }
              }}
              className="px-5 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
            >
              <span>{step === 1 ? 'Agregar pedido' : 'Confirmar y guardar pedido'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
