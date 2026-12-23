import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Image as ImageIcon,
  Loader2,
  Scissors,
  Search,
  Trash2,
  UploadCloud,
  UserPlus,
  X,
} from 'lucide-react';
import { useVindexStore } from '../context/VindexStoreContext';
import type { Cliente, Pago, Pedido } from '../types/vindex';
import {
  formatCurrency,
  getLocalDateOffsetIso,
  getLocalTodayIso,
} from '../utils/formatters';
import { compressImageFile } from '../utils/imageCompressor';

export interface UploadedFileItem {
  id: string;
  name: string;
  dataUrl: string;
  size: string;
  type: string;
}

export interface UploadTaskItem {
  id: string;
  name: string;
  size: string;
  progress: number;
  status: 'uploading' | 'completed';
}

interface NuevoPedidoModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (pedido: Pedido) => void;
  defaultClienteId?: string;
  sourceModule?: 'pedidos' | 'ventas';
  initialAsCotizacion?: boolean;
  editingOrder?: Pedido | null;
}

export const NuevoPedidoModal: React.FC<NuevoPedidoModalProps> = ({
  open,
  onClose,
  onCreated,
  defaultClienteId,
  sourceModule = 'pedidos',
  initialAsCotizacion = false,
  editingOrder = null,
}) => {
  const { data, activeRole, activeAuthorName, activeClientId, addPedido, updatePedido, addCliente } = useVindexStore();
  const isClient = activeRole === 'cliente';

  const [step, setStep] = useState<1 | 2>(1);
  const [productSource, setProductSource] = useState<'catalogo' | 'especial'>('catalogo');
  const [clienteSearch, setClienteSearch] = useState('');
  const [showClienteResults, setShowClienteResults] = useState(false);

  // Quick Client Registration Modal state
  const [newClientModalOpen, setNewClientModalOpen] = useState(false);
  const [newClientForm, setNewClientForm] = useState<{
    nombre: string;
    razonSocial: string;
    celular: string;
    categoria: Cliente['categoria'];
  }>({
    nombre: '',
    razonSocial: 'Persona física',
    celular: '',
    categoria: 'Deportivo / Clubes',
  });

  // File drag-and-drop / upload state
  const [uploadedImages, setUploadedImages] = useState<UploadedFileItem[]>([]);
  const [uploadTasks, setUploadTasks] = useState<UploadTaskItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [previewModalImage, setPreviewModalImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<{
    clienteId: string;
    clienteNombre: string;
    tituloTrabajo: string;
    categoria: string;
    productoId: string;
    productoNombre: string;
    variacion: string;
    precioUnitario: number | '';
    cantidad: number | '';
    tallasResumen: string;
    especificaciones: string;
    fechaPedido: string;
    fechaEntrega: string;
    horaEntrega: string;
    anticipo: number | '';
    metodoAnticipo: Pago['metodo'];
    etapaInicial: 'Diseño' | 'Por imprimir' | 'Producción general';
  }>({
    clienteId: '',
    clienteNombre: '',
    tituloTrabajo: '',
    categoria: 'Playeras y Jerseys',
    productoId: '',
    productoNombre: '',
    variacion: 'Tallas surtidas (CH a XG)',
    precioUnitario: '',
    cantidad: '',
    tallasResumen: '',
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

  // Handle image files from drag-drop or file input with live percentage
  const handleImageFiles = (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    const fileArray = Array.from(files);

    fileArray.forEach((file) => {
      const taskId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const sizeFormatted =
        file.size > 1024 * 1024
          ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
          : `${Math.max(1, Math.round(file.size / 1024))} KB`;

      // Registrar tarea con progreso inicial
      setUploadTasks((prev) => [
        ...prev,
        {
          id: taskId,
          name: file.name,
          size: sizeFormatted,
          progress: 18,
          status: 'uploading',
        },
      ]);

      const reader = new FileReader();

      // Animación suave de porcentaje mientras se lee y procesa el archivo
      const progressTimer = setInterval(() => {
        setUploadTasks((prev) =>
          prev.map((t) => {
            if (t.id === taskId && t.status === 'uploading') {
              const increment = Math.floor(Math.random() * 20 + 12);
              const next = Math.min(92, t.progress + increment);
              return { ...t, progress: next };
            }
            return t;
          })
        );
      }, 85);

      compressImageFile(file)
        .then((result) => {
          clearInterval(progressTimer);
          if (result) {
            setUploadTasks((prev) =>
              prev.map((t) => (t.id === taskId ? { ...t, progress: 100, status: 'completed' } : t))
            );

            setUploadedImages((prev) => [
              ...prev,
              {
                id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                name: file.name,
                dataUrl: result,
                size: sizeFormatted,
                type: file.type || 'image/png',
              },
            ]);

            setTimeout(() => {
              setUploadTasks((prev) => prev.filter((t) => t.id !== taskId));
            }, 3500);
          }
        })
        .catch(() => {
          clearInterval(progressTimer);
          setUploadTasks((prev) => prev.filter((t) => t.id !== taskId));
        });
    });
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleImageFiles(e.dataTransfer.files);
    }
  };

  const removeImage = (id: string) => {
    setUploadedImages((prev) => prev.filter((img) => img.id !== id));
  };

  // Clipboard paste listener (e.g., Ctrl+V screenshot from WhatsApp or clipping tool)
  useEffect(() => {
    if (!open) return;
    const handlePaste = (e: ClipboardEvent) => {
      if (e.clipboardData?.files && e.clipboardData.files.length > 0) {
        handleImageFiles(e.clipboardData.files);
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [open]);

  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!open) return;
    setStep(1);

    if (editingOrder) {
      const parsedQty = Number(editingOrder.cantidad) || 1;
      const unitPrice =
        parsedQty > 0
          ? Math.round((Number(editingOrder.total || 0) / parsedQty) * 100) / 100
          : Number(editingOrder.total || 0);

      const matchedProd = data.productos.find((p) => p.id === editingOrder.productoId);

      setForm({
        clienteId: editingOrder.clienteId || '',
        clienteNombre: editingOrder.clienteNombre || '',
        tituloTrabajo: editingOrder.tituloTrabajo || '',
        categoria: matchedProd?.categoria || 'Playeras y Jerseys',
        productoId: editingOrder.productoId || '',
        productoNombre: editingOrder.productoNombre || '',
        variacion: 'Tallas surtidas (CH a XG)',
        precioUnitario: unitPrice || '',
        cantidad: editingOrder.cantidad || '',
        tallasResumen: editingOrder.tallasResumen || '',
        especificaciones: editingOrder.especificaciones || '',
        fechaPedido: editingOrder.fechaInicio || getLocalTodayIso(),
        fechaEntrega: editingOrder.fechaEntrega || getLocalDateOffsetIso(5),
        horaEntrega: editingOrder.horaEntrega || '17:00',
        anticipo: editingOrder.pagado || 0,
        metodoAnticipo: 'Efectivo',
        etapaInicial: (editingOrder.etapa as any) || 'Diseño',
      });
      setClienteSearch(editingOrder.clienteNombre || '');
      setUploadedImages(
        (editingOrder.disenoArchivos || []).map((url, idx) => ({
          id: `img-edit-${idx}`,
          name: `Archivo ${idx + 1}`,
          dataUrl: url,
          size: 'Guardado',
          type: 'image/png',
        }))
      );
      setUploadTasks([]);
      setFormError('');
      return;
    }

    setUploadedImages([]);
    setUploadTasks([]);

    const initialCliente = isClient
      ? data.clientes.find((c) => c.id === activeClientId)
      : defaultClienteId
      ? data.clientes.find((c) => c.id === defaultClienteId)
      : undefined;

    const initialProd = data.productos[0];

    setForm({
      clienteId: initialCliente?.id || '',
      clienteNombre: initialCliente?.nombre || '',
      tituloTrabajo: '',
      categoria: initialProd?.categoria || 'Playeras y Jerseys',
      productoId: initialProd?.id || '',
      productoNombre: initialProd?.nombre || '',
      variacion: 'Tallas surtidas (CH a XG)',
      precioUnitario: initialProd?.precio || '',
      cantidad: '',
      tallasResumen: '',
      especificaciones: '',
      fechaPedido: getLocalTodayIso(),
      fechaEntrega: getLocalDateOffsetIso(5),
      horaEntrega: '17:00',
      anticipo: 0,
      metodoAnticipo: 'Efectivo',
      etapaInicial: 'Diseño',
    });

    setClienteSearch(initialCliente?.nombre || '');
    setFormError('');
  }, [open, editingOrder, isClient, activeClientId, defaultClienteId, data.clientes, data.productos]);

  if (!open) return null;

  const parsedCantidad = typeof form.cantidad === 'number' ? form.cantidad : Number(form.cantidad) || 0;
  const parsedPrecio = typeof form.precioUnitario === 'number' ? form.precioUnitario : Number(form.precioUnitario) || 0;
  const parsedAnticipo = typeof form.anticipo === 'number' ? form.anticipo : Number(form.anticipo) || 0;

  const totalCalculado = (parsedCantidad > 0 ? parsedCantidad : 0) * (parsedPrecio > 0 ? parsedPrecio : 0);

  const handleSelectCliente = (cli: { id: string; nombre: string }) => {
    setForm((prev) => ({
      ...prev,
      clienteId: cli.id,
      clienteNombre: cli.nombre,
    }));
    setClienteSearch(cli.nombre);
    setShowClienteResults(false);
  };

  const openNewClientModal = (initialName = '') => {
    setNewClientForm({
      nombre: initialName.trim(),
      razonSocial: 'Persona física',
      celular: '',
      categoria: 'Deportivo / Clubes',
    });
    setNewClientModalOpen(true);
    setShowClienteResults(false);
  };

  const handleSaveNewClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClientForm.nombre.trim()) return;

    const created = addCliente({
      nombre: newClientForm.nombre.trim(),
      razonSocial: newClientForm.razonSocial.trim() || 'Persona física',
      celular: newClientForm.celular.trim(),
      categoria: newClientForm.categoria,
      estado: 'Activo',
      registradoPor: activeAuthorName || 'ventas',
    });

    handleSelectCliente(created);
    setNewClientModalOpen(false);
  };

  const handleSaveOrderOrQuote = (isCotizacion: boolean) => {
    if (!parsedCantidad || parsedCantidad <= 0) {
      setFormError('Por favor ingresa la cantidad de prendas del pedido.');
      return;
    }
    if (parsedPrecio < 0) {
      setFormError('El precio unitario no puede ser negativo.');
      return;
    }

    setFormError('');
    const rawSearchName = (form.clienteNombre || clienteSearch).trim();
    let cli = data.clientes.find(
      (c) => c.id === form.clienteId || (rawSearchName && c.nombre.toLowerCase() === rawSearchName.toLowerCase())
    );

    // Si el cliente no existe aún en el catálogo y no es cliente externo, registrarlo automáticamente
    if (!cli && rawSearchName && !isClient) {
      cli = addCliente({
        nombre: rawSearchName,
        razonSocial: 'Persona física',
        celular: '',
        categoria: 'Deportivo / Clubes',
        estado: 'Activo',
        registradoPor: activeAuthorName || 'ventas',
      });
    }

    if (!cli) {
      cli = {
        id: 'cli-directo',
        nombre: rawSearchName || 'Cliente General',
        razonSocial: '',
        celular: '',
        categoria: 'Deportivo / Clubes',
        fechaRegistro: getLocalTodayIso(),
        registradoPor: activeAuthorName || 'ventas',
        estado: 'Activo',
      };
    }

    const prod = data.productos.find((p) => p.id === form.productoId);
    const tecnica = prod?.tecnica || 'Sublimación';
    const finalTotal = totalCalculado;
    const finalAnticipo = isCotizacion ? 0 : parsedAnticipo;
    const fileUrls = uploadedImages.map((img) => img.dataUrl);

    if (editingOrder) {
      const patch: Partial<Pedido> = {
        clienteId: cli.id,
        clienteNombre: cli.nombre,
        tituloTrabajo: form.tituloTrabajo.trim() || form.productoNombre || 'Trabajo personalizado',
        productoId: form.productoId || editingOrder.productoId || 'prod-custom',
        productoNombre: form.productoNombre || editingOrder.productoNombre || 'Prenda deportiva',
        tecnica,
        cantidad: Math.max(1, parsedCantidad || 1),
        tallasResumen: form.tallasResumen,
        especificaciones: form.especificaciones || 'Sin observaciones.',
        fechaInicio: form.fechaPedido || editingOrder.fechaInicio || getLocalTodayIso(),
        fechaEntrega: form.fechaEntrega || editingOrder.fechaEntrega,
        horaEntrega: form.horaEntrega || editingOrder.horaEntrega || '17:00',
        total: finalTotal,
        disenosSubidos: fileUrls.length,
        disenosRequeridos: Math.max(2, fileUrls.length),
        disenoArchivos: fileUrls,
      };

      if (!isCotizacion) {
        patch.pagado = finalAnticipo;
      }

      updatePedido(editingOrder.id, patch);
      onClose();
      onCreated?.({ ...editingOrder, ...patch });
      return;
    }

    const created = addPedido(
      {
        clienteId: cli.id,
        clienteNombre: cli.nombre,
        tituloTrabajo: form.tituloTrabajo.trim() || form.productoNombre || 'Trabajo personalizado',
        productoId: form.productoId || 'prod-custom',
        productoNombre: form.productoNombre || 'Prenda deportiva',
        tecnica,
        cantidad: Math.max(1, parsedCantidad || 1),
        tallasResumen: form.tallasResumen,
        especificaciones: form.especificaciones || 'Sin observaciones.',
        fechaInicio: form.fechaPedido || getLocalTodayIso(),
        fechaEntrega: form.fechaEntrega,
        horaEntrega: form.horaEntrega || '17:00',
        etapa: form.etapaInicial,
        total: finalTotal,
        pagado: finalAnticipo,
        disenosSubidos: fileUrls.length,
        disenosRequeridos: Math.max(2, fileUrls.length),
        disenoArchivos: fileUrls,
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
                {editingOrder
                  ? editingOrder.isCotizacion
                    ? `Editar cotización · ${editingOrder.folio}`
                    : `Editar pedido · ${editingOrder.folio}`
                  : initialAsCotizacion
                    ? 'Nueva cotización'
                    : step === 1
                      ? 'Nuevo pedido'
                      : 'Registrar anticipo'}
              </h3>
              <p className="text-xs text-neutral-500">
                {editingOrder
                  ? 'Modifica los productos, prendas, desglose de tallas o fechas.'
                  : initialAsCotizacion
                    ? 'Captura las prendas, tallas y precio para generar la cotización formal.'
                    : step === 1
                      ? 'Llena los datos del trabajo y agrega sus productos.'
                      : 'Define el anticipo inicial del pedido o déjalo en cero.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Step indicator pill */}
            {!editingOrder && (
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
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-full cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {formError && (
          <div className="mx-6 mt-3 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between shrink-0">
            <span>{formError}</span>
            <button
              type="button"
              onClick={() => setFormError('')}
              className="text-rose-500 hover:text-rose-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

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
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-neutral-700">
                      Cliente <span className="text-rose-500">*</span>
                    </label>
                    {!isClient && (
                      <button
                        type="button"
                        onClick={() => openNewClientModal(clienteSearch)}
                        className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-xl cursor-pointer transition-colors shadow-2xs"
                        title="Registrar un nuevo cliente en el sistema"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>+ Registrar nuevo cliente</span>
                      </button>
                    )}
                  </div>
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

                  {/* Backdrop for closing autocomplete */}
                  {showClienteResults && (
                    <div
                      className="fixed inset-0 z-20"
                      onClick={() => setShowClienteResults(false)}
                    />
                  )}

                  {/* Autocomplete Dropdown */}
                  {showClienteResults && (
                    <div className="absolute left-0 right-0 mt-1 bg-white border border-neutral-200 rounded-2xl shadow-xl z-30 max-h-56 overflow-y-auto divide-y divide-neutral-100 p-1.5">
                      {!isClient && (
                        <div
                          onClick={() => openNewClientModal(clienteSearch)}
                          className="p-2.5 hover:bg-rose-50 rounded-xl cursor-pointer flex items-center justify-between text-xs text-rose-600 font-bold transition-colors bg-rose-50/40 mb-1 border border-rose-100"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <UserPlus className="w-4 h-4 text-rose-600 shrink-0" />
                            <span className="truncate">
                              {clienteSearch.trim()
                                ? `Registrar "${clienteSearch.trim()}" como nuevo cliente`
                                : '+ Registrar un nuevo cliente'}
                            </span>
                          </div>
                          <span className="text-[10px] bg-rose-100 text-rose-700 px-2 py-0.5 rounded-md font-semibold shrink-0">
                            Nuevo
                          </span>
                        </div>
                      )}

                      {matchingClientes.map((c) => (
                        <div
                          key={c.id}
                          onClick={() => handleSelectCliente(c)}
                          className="p-2.5 hover:bg-neutral-50 rounded-xl cursor-pointer flex items-center justify-between text-xs transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-[#282829] truncate">{c.nombre}</div>
                            {c.razonSocial && (
                              <div className="text-[11px] text-neutral-400 truncate">{c.razonSocial}</div>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-[11px] text-neutral-500 font-mono-num block">
                              {c.celular || 'Sin celular'}
                            </span>
                            <span className="text-[10px] text-neutral-400">
                              {c.categoria}
                            </span>
                          </div>
                        </div>
                      ))}

                      {matchingClientes.length === 0 && (
                        <div className="p-3 text-center text-xs text-neutral-400">
                          No se encontraron clientes existentes con "{clienteSearch}".
                        </div>
                      )}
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
                        Cantidad de prendas <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="number"
                        min={1}
                        placeholder="Ej. 20"
                        value={form.cantidad}
                        onChange={(e) => {
                          const val = e.target.value;
                          setForm((prev) => ({
                            ...prev,
                            cantidad: val === '' ? '' : Number(val),
                          }));
                        }}
                        className="w-full px-3 py-2.5 rounded-2xl border border-neutral-200 text-xs font-mono-num font-bold bg-[#F8F9FA]/60"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                        Precio unitario (MXN) <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        placeholder="0.00"
                        value={form.precioUnitario}
                        onChange={(e) => {
                          const val = e.target.value;
                          setForm((prev) => ({
                            ...prev,
                            precioUnitario: val === '' ? '' : Number(val),
                          }));
                        }}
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
                      placeholder="Ej. CH: 5 · M: 5 · G: 5 · XG: 5"
                      className="w-full px-3.5 py-2 rounded-2xl border border-neutral-200 text-xs font-medium bg-[#F8F9FA]/60"
                    />
                  </div>

                  {/* Especificaciones y observaciones del trabajo - SIEMPRE ACTIVO */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-bold text-neutral-700">
                        Especificaciones y observaciones del trabajo
                      </label>
                      <span className="text-[10px] text-neutral-400 font-medium">Siempre activo</span>
                    </div>
                    <textarea
                      rows={3}
                      value={form.especificaciones}
                      onChange={(e) => setForm({ ...form, especificaciones: e.target.value })}
                      placeholder="Escribe aquí todas las especificaciones de confección, corte, tela, cuello, colores, números, nombres o notas especiales..."
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-neutral-300 text-xs font-medium text-[#282829] placeholder:text-neutral-400 focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 bg-white shadow-2xs resize-y"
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

              {/* SECCIÓN: MUESTRAS / ARCHIVOS DE DISEÑO O LOGOS (Arrastrar y Soltar) */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider flex items-center gap-2">
                    <ImageIcon className="w-3.5 h-3.5 text-rose-500" />
                    <span>MUESTRAS / ARCHIVOS DE DISEÑO O LOGOS</span>
                  </div>
                  {uploadedImages.length > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-600 text-[10px] font-bold border border-rose-200">
                      {uploadedImages.length} {uploadedImages.length === 1 ? 'archivo cargado' : 'archivos cargados'}
                    </span>
                  )}
                </div>

                {/* Indicador interactivo de progreso y porcentaje de subida */}
                {uploadTasks.length > 0 && (
                  <div className="p-3.5 bg-rose-50/80 border border-rose-200/90 rounded-2xl space-y-2.5 animate-in fade-in duration-200 shadow-2xs">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 font-bold text-rose-900">
                        <Loader2 className="w-4 h-4 text-rose-600 animate-spin shrink-0" />
                        <span>Subiendo imagen al sistema...</span>
                      </div>
                      <span className="text-[11px] font-mono-num font-bold text-rose-700 bg-white px-2 py-0.5 rounded-lg border border-rose-200/60 shadow-2xs">
                        {uploadTasks.filter((t) => t.status === 'completed').length} de {uploadTasks.length} listo(s)
                      </span>
                    </div>

                    <div className="space-y-2">
                      {uploadTasks.map((task) => (
                        <div
                          key={task.id}
                          className="bg-white p-2.5 rounded-xl border border-rose-100 shadow-2xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-xs gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {task.status === 'completed' ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              ) : (
                                <UploadCloud className="w-4 h-4 text-rose-500 shrink-0 animate-bounce" />
                              )}
                              <span className="font-semibold text-neutral-800 truncate text-[11px] max-w-[180px] sm:max-w-[280px]">
                                {task.name}
                              </span>
                              <span className="text-[10px] text-neutral-400 shrink-0">
                                ({task.size})
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 font-mono-num">
                              <span
                                className={`text-[11px] font-bold ${
                                  task.progress === 100 ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {task.progress}%
                              </span>
                              {task.status === 'completed' && (
                                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                  Listo
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Barra de porcentaje de subida */}
                          <div className="w-full h-2 rounded-full bg-neutral-100 overflow-hidden relative">
                            <div
                              className={`h-full rounded-full transition-all duration-150 ease-out ${
                                task.progress === 100
                                  ? 'bg-emerald-500'
                                  : 'bg-gradient-to-r from-rose-500 to-rose-600'
                              }`}
                              style={{ width: `${task.progress}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Dropzone Container */}
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`group relative p-5 rounded-3xl border-2 border-dashed transition-all cursor-pointer text-center flex flex-col items-center justify-center gap-2.5 ${
                    isDragging
                      ? 'border-rose-500 bg-rose-50/90 scale-[1.01] shadow-md'
                      : 'border-neutral-200 hover:border-rose-300 bg-[#F8F9FA]/70 hover:bg-rose-50/20'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      handleImageFiles(e.target.files);
                      if (e.target) e.target.value = '';
                    }}
                  />

                  <div className="w-12 h-12 rounded-2xl bg-white border border-neutral-200/80 shadow-xs text-rose-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <UploadCloud className="w-6 h-6" />
                  </div>

                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-neutral-800">
                      Arrastra tus imágenes aquí o <span className="text-rose-600 underline">haz clic para examinar</span>
                    </p>
                    <p className="text-[11px] text-neutral-400 font-medium">
                      PNG, JPG, WEBP, SVG o PDF · También puedes pegar una captura directamente con <kbd className="px-1 py-0.5 bg-neutral-100 border border-neutral-200 rounded text-[10px] text-neutral-600">Ctrl + V</kbd>
                    </p>
                  </div>
                </div>

                {/* Previews Grid */}
                {uploadedImages.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                    {uploadedImages.map((img) => (
                      <div
                        key={img.id}
                        className="group relative rounded-2xl border border-neutral-200 bg-white p-2 shadow-2xs overflow-hidden flex flex-col gap-1.5 hover:shadow-sm transition-all"
                      >
                        <div className="relative w-full h-24 rounded-xl bg-neutral-100 overflow-hidden flex items-center justify-center">
                          {img.type.startsWith('image/') || img.dataUrl.startsWith('data:image') ? (
                            <img
                              src={img.dataUrl}
                              alt={img.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="flex flex-col items-center gap-1 text-neutral-400">
                              <FileText className="w-8 h-8 text-rose-500" />
                              <span className="text-[9px] font-bold uppercase">PDF / DOC</span>
                            </div>
                          )}

                          {/* Badge de subida confirmada */}
                          <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-emerald-600/90 text-white text-[9px] font-bold flex items-center gap-1 backdrop-blur-xs shadow-xs">
                            <Check className="w-2.5 h-2.5" />
                            <span>100% Subido</span>
                          </div>

                          {/* Quick preview overlay */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewModalImage(img.dataUrl);
                            }}
                            className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity cursor-pointer"
                            title="Ver tamaño completo"
                          >
                            <Eye className="w-5 h-5 drop-shadow" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-1 px-1">
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-bold text-neutral-700 truncate" title={img.name}>
                              {img.name}
                            </p>
                            <p className="text-[10px] text-neutral-400">{img.size}</p>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeImage(img.id);
                            }}
                            className="p-1 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                            title="Eliminar archivo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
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
                    placeholder="0"
                    value={form.anticipo === 0 ? '' : form.anticipo}
                    onFocus={(e) => {
                      e.target.select();
                      if (form.anticipo === 0) setForm((prev) => ({ ...prev, anticipo: '' }));
                    }}
                    onBlur={() => {
                      if (form.anticipo === '' || Number.isNaN(Number(form.anticipo))) {
                        setForm((prev) => ({ ...prev, anticipo: 0 }));
                      }
                    }}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        anticipo: val === '' ? '' : Number(val),
                      }));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-neutral-300 text-sm font-mono-num font-bold text-[#282829]"
                  />
                  <div className="grid grid-cols-3 gap-2 mt-2">
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, anticipo: 0 })}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                        form.anticipo === 0 || form.anticipo === ''
                          ? 'bg-neutral-800 text-white border-neutral-800 shadow-2xs'
                          : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
                      }`}
                    >
                      Sin anticipo ($0)
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, anticipo: Math.round(totalCalculado * 0.5) })}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                        Number(form.anticipo) === Math.round(totalCalculado * 0.5)
                          ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                          : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                      }`}
                    >
                      50% ({formatCurrency(totalCalculado * 0.5)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, anticipo: totalCalculado })}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                        Number(form.anticipo) === totalCalculado && totalCalculado > 0
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                          : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                      }`}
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
                    {formatCurrency(Math.max(0, totalCalculado - parsedAnticipo))}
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
            {step === 2 && !editingOrder && (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2.5 rounded-2xl border border-neutral-200 text-xs font-bold text-neutral-600 hover:bg-neutral-50 cursor-pointer"
              >
                Atrás
              </button>
            )}

            {editingOrder ? (
              <button
                type="button"
                onClick={() => handleSaveOrderOrQuote(Boolean(editingOrder.isCotizacion))}
                className="px-5 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>
                  {editingOrder.isCotizacion
                    ? 'Guardar cambios en cotización'
                    : 'Guardar cambios en pedido'}
                </span>
              </button>
            ) : (
              <>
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
                  <span>{step === 1 ? 'Siguiente: Anticipo o Liquidación' : 'Confirmar y guardar pedido'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Lightbox / Preview Modal */}
      {previewModalImage && (
        <div
          className="fixed inset-0 z-60 bg-black/80 flex items-center justify-center p-4 backdrop-blur-xs"
          onClick={() => setPreviewModalImage(null)}
        >
          <div className="relative max-w-3xl max-h-[90vh] bg-neutral-900 rounded-3xl overflow-hidden shadow-2xl p-2 flex flex-col items-center">
            <button
              type="button"
              onClick={() => setPreviewModalImage(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors z-10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewModalImage}
              alt="Muestra de diseño"
              className="max-h-[82vh] w-auto object-contain rounded-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}

      {/* Quick Register New Client Modal */}
      {newClientModalOpen && (
        <div
          className="fixed inset-0 z-60 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setNewClientModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl border border-neutral-200 shadow-2xl overflow-hidden p-6 space-y-4 animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shadow-2xs">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-display text-base font-bold text-[#282829]">
                    Registrar nuevo cliente
                  </h4>
                  <p className="text-[11px] text-neutral-400">
                    Se guardará en el catálogo y se seleccionará de inmediato.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNewClientModalOpen(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveNewClient} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Nombre completo / Contacto <span className="text-rose-500">*</span>
                </label>
                <input
                  required
                  autoFocus
                  type="text"
                  placeholder="Ej. Roberto Sánchez o Club Tigres"
                  value={newClientForm.nombre}
                  onChange={(e) =>
                    setNewClientForm((prev) => ({ ...prev, nombre: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-xs font-medium focus:outline-none focus:border-rose-500 bg-[#F8F9FA]/60"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Celular / WhatsApp (10 dígitos)
                </label>
                <input
                  type="tel"
                  placeholder="Ej. 9831234567"
                  value={newClientForm.celular}
                  onChange={(e) =>
                    setNewClientForm((prev) => ({ ...prev, celular: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-xs font-medium focus:outline-none focus:border-rose-500 bg-[#F8F9FA]/60 font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Razón social / Empresa (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej. Comercializadora del Sureste S.A. o Persona física"
                  value={newClientForm.razonSocial}
                  onChange={(e) =>
                    setNewClientForm((prev) => ({ ...prev, razonSocial: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-xs font-medium focus:outline-none focus:border-rose-500 bg-[#F8F9FA]/60"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Categoría
                </label>
                <select
                  value={newClientForm.categoria}
                  onChange={(e) =>
                    setNewClientForm((prev) => ({
                      ...prev,
                      categoria: e.target.value as Cliente['categoria'],
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-xs font-semibold focus:outline-none focus:border-rose-500 bg-[#F8F9FA]/60"
                >
                  <option value="Deportivo / Clubes">Deportivo / Clubes</option>
                  <option value="Moda / Textil">Moda / Textil</option>
                  <option value="Corporativo">Corporativo</option>
                  <option value="Escolar">Escolar</option>
                </select>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setNewClientModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-neutral-600 hover:bg-neutral-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  <Check className="w-4 h-4" />
                  <span>Guardar y seleccionar</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
