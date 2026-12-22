import type { BusinessConfig, Cliente, Pedido } from '../types/vindex';
import { formatCurrency, formatShortDate } from './formatters';

/**
 * Normaliza un número telefónico a formato internacional para WhatsApp.
 * Si tiene 10 dígitos (formato estándar de México), le agrega '52'.
 */
export function normalizeWhatsAppPhone(rawPhone?: string): string {
  if (!rawPhone) return '';
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `52${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('52')) {
    return digits;
  }
  return digits;
}

/**
 * Genera el texto del comprobante y abre WhatsApp para compartir una cotización o pedido.
 */
export function shareOrderViaWhatsApp({
  order,
  cliente,
  config,
}: {
  order: Pedido;
  cliente?: Cliente;
  config?: BusinessConfig;
}): void {
  const isQuote = Boolean(order.isCotizacion) || order.folio.startsWith('C');
  const businessName = config?.nombreComercial || 'Vindex Sport';
  const saldo = Math.max(0, order.total - order.pagado);

  let message = '';

  if (isQuote) {
    message = [
      `*COTIZACIÓN · ${businessName.toUpperCase()}* 📋`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `📄 *Folio:* ${order.folio}`,
      `👤 *Cliente:* ${order.clienteNombre}`,
      `🏆 *Trabajo:* ${order.tituloTrabajo}`,
      `👕 *Prenda:* ${order.productoNombre} (${order.tecnica})`,
      `🔢 *Cantidad:* ${order.cantidad} pza(s)`,
      order.tallasResumen ? `📏 *Tallas:* ${order.tallasResumen}` : '',
      order.especificaciones ? `📝 *Especificaciones:* ${order.especificaciones}` : '',
      `📅 *Fecha de cotización:* ${formatShortDate(order.fechaInicio)}`,
      `⏰ *Entrega estimada:* ${formatShortDate(order.fechaEntrega)} a las ${order.horaEntrega || '17:00'}`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `💰 *TOTAL COTIZADO:* ${formatCurrency(order.total)} MXN`,
      `📌 *Estado:* ${order.cotizacionEstado || 'Pendiente de confirmación'}`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `¡Gracias por tu preferencia! Si deseas autorizar esta cotización o tienes dudas, responde directamente a este mensaje.`,
      config?.direccion ? `📍 *Ubicación:* ${config.direccion}` : '',
      config?.telefono ? `📞 *Tel:* ${config.telefono}` : '',
      config?.whatsapp ? `💬 *WhatsApp:* ${config.whatsapp}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  } else {
    message = [
      `*COMPROBANTE DE PEDIDO · ${businessName.toUpperCase()}* 🎽`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `📄 *Folio:* ${order.folio}`,
      `👤 *Cliente:* ${order.clienteNombre}`,
      `🏆 *Trabajo:* ${order.tituloTrabajo}`,
      `👕 *Prenda:* ${order.productoNombre} (${order.tecnica})`,
      `🔢 *Cantidad:* ${order.cantidad} pza(s)`,
      order.tallasResumen ? `📏 *Tallas:* ${order.tallasResumen}` : '',
      order.especificaciones ? `📝 *Especificaciones:* ${order.especificaciones}` : '',
      `📅 *Fecha de pedido:* ${formatShortDate(order.fechaInicio)}`,
      `📦 *Fecha de entrega:* ${formatShortDate(order.fechaEntrega)} a las ${order.horaEntrega || '17:00'}`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `💵 *Total del pedido:* ${formatCurrency(order.total)} MXN`,
      `✅ *Anticipo / Pagado:* ${formatCurrency(order.pagado)} MXN`,
      saldo > 0
        ? `⏳ *Saldo pendiente al recoger:* ${formatCurrency(saldo)} MXN`
        : `🎉 *Estado de cuenta:* LIQUIDADO (100%)`,
      `🔄 *Etapa actual:* ${order.etapa}`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `Conserva este comprobante para recoger tus prendas en taller.`,
      config?.mensajeTicket || '',
      config?.direccion ? `📍 *Ubicación:* ${config.direccion}` : '',
      config?.telefono ? `📞 *Tel:* ${config.telefono}` : '',
      config?.whatsapp ? `💬 *WhatsApp:* ${config.whatsapp}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  const clientPhone = normalizeWhatsAppPhone(cliente?.celular);

  let targetUrl = '';
  if (clientPhone) {
    targetUrl = `https://wa.me/${clientPhone}?text=${encodeURIComponent(message)}`;
  } else {
    targetUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
  }

  window.open(targetUrl, '_blank', 'noopener,noreferrer');
}
