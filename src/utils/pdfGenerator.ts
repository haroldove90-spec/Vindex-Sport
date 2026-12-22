import { jsPDF } from 'jspdf';
import type { BusinessConfig, Pago, Pedido } from '../types/vindex';
import { formatCurrency, formatShortDate } from './formatters';

interface ExportPDFOptions {
  config?: BusinessConfig;
  pagos?: Pago[];
  canViewPrices?: boolean;
}

/**
 * Genera y descarga un documento PDF formal y profesional para un pedido o cotización.
 * Diseñado con estética limpia, tipografía vectorial nítida y apto para impresión directa.
 */
export function exportOrderPDF(order: Pedido, options: ExportPDFOptions = {}): void {
  const { config, pagos = [], canViewPrices = true } = options;
  const isQuote = Boolean(order.isCotizacion) || order.folio.startsWith('C');
  const businessName = config?.nombreComercial || 'Vindex Sport';

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 36;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  // Header Background Bar (Accento superior)
  doc.setFillColor(40, 40, 41); // #282829
  doc.rect(margin, y, contentWidth, 4, 'F');
  y += 16;

  // Header Title & Business Information
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(40, 40, 41);
  doc.text(businessName.toUpperCase(), margin, y + 4);

  if (config?.eslogan) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(115, 115, 115);
    doc.text(config.eslogan, margin, y + 16);
  }

  // Right-aligned Document Badge (Folio & Type)
  const badgeTitle = !canViewPrices
    ? 'FICHA TÉCNICA DE PRODUCCIÓN'
    : isQuote
      ? 'COTIZACIÓN'
      : 'REMISIÓN DE PEDIDO';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(225, 29, 72); // rose-600
  doc.text(badgeTitle, pageWidth - margin, y + 4, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(40, 40, 41);
  doc.text(order.folio, pageWidth - margin, y + 22, { align: 'right' });

  y += 34;

  // Sub-header details (RFC, address, phone)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);

  const contactLines: string[] = [];
  if (config?.razonSocial) contactLines.push(config.razonSocial);
  if (config?.rfc) contactLines.push(`RFC: ${config.rfc}`);
  if (config?.telefono || config?.whatsapp) {
    contactLines.push(
      `Tel: ${config?.telefono || '983 180 3812'} · WhatsApp: ${config?.whatsapp || '983 130 9089'}`
    );
  }
  if (config?.direccion) {
    contactLines.push(config.direccion);
  }

  for (const line of contactLines) {
    const splitLines = doc.splitTextToSize(line, contentWidth);
    doc.text(splitLines, margin, y);
    y += splitLines.length * 10;
  }

  y += 6;

  // Thin separator line
  doc.setDrawColor(229, 231, 235);
  doc.setLineWidth(0.8);
  doc.line(margin, y, pageWidth - margin, y);
  y += 12;

  // Client & Dates Metadata Card
  doc.setFillColor(248, 249, 250);
  doc.roundedRect(margin, y, contentWidth, 54, 6, 6, 'F');
  doc.setDrawColor(229, 231, 235);
  doc.roundedRect(margin, y, contentWidth, 54, 6, 6, 'S');

  const colWidth = contentWidth / 3;

  // Col 1: Cliente
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(120, 120, 120);
  doc.text('CLIENTE REGISTRADO', margin + 12, y + 16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(40, 40, 41);
  const clientLines = doc.splitTextToSize(order.clienteNombre, colWidth - 16);
  doc.text(clientLines[0] || '', margin + 12, y + 30);
  if (clientLines.length > 1) {
    doc.setFontSize(8.5);
    doc.text(clientLines[1], margin + 12, y + 42);
  }

  // Col 2: Fecha de registro
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(120, 120, 120);
  doc.text(isQuote ? 'FECHA COTIZACIÓN' : 'FECHA DE PEDIDO', margin + colWidth + 8, y + 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(40, 40, 41);
  doc.text(formatShortDate(order.fechaInicio), margin + colWidth + 8, y + 32);

  // Col 3: Entrega
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(120, 120, 120);
  doc.text(isQuote ? 'ENTREGA ESTIMADA' : 'FECHA DE ENTREGA', margin + colWidth * 2 + 8, y + 16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(225, 29, 72);
  doc.text(
    `${formatShortDate(order.fechaEntrega)} (${order.horaEntrega || '17:00'} hrs)`,
    margin + colWidth * 2 + 8,
    y + 32
  );

  y += 66;

  // Items / Job Specification Section
  doc.setFillColor(40, 40, 41);
  doc.rect(margin, y, contentWidth, 20, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('DESCRIPCIÓN DEL TRABAJO / PRENDA', margin + 8, y + 13);
  doc.text('TÉCNICA', margin + 260, y + 13);
  doc.text('CANTIDAD', margin + 370, y + 13);
  doc.text(canViewPrices ? 'IMPORTE' : 'ESTADO', pageWidth - margin - 8, y + 13, { align: 'right' });

  y += 20;

  // Item Row
  const itemRowHeight = 44;
  doc.setFillColor(255, 255, 255);
  doc.rect(margin, y, contentWidth, itemRowHeight, 'F');
  doc.setDrawColor(229, 231, 235);
  doc.line(margin, y + itemRowHeight, pageWidth - margin, y + itemRowHeight);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(40, 40, 41);
  doc.text(order.tituloTrabajo || order.productoNombre, margin + 8, y + 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 100, 100);
  doc.text(`Prenda: ${order.productoNombre}`, margin + 8, y + 30);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(40, 40, 41);
  doc.text(order.tecnica || 'Sublimación', margin + 260, y + 20);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`${order.cantidad} pza(s)`, margin + 370, y + 20);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(
    canViewPrices ? formatCurrency(order.total) : order.etapa,
    pageWidth - margin - 8,
    y + 20,
    { align: 'right' }
  );

  y += itemRowHeight + 10;

  // Tallas & Especificaciones Box
  const specsPresent = Boolean(order.tallasResumen || order.especificaciones);
  if (specsPresent) {
    doc.setFillColor(250, 250, 250);
    doc.setDrawColor(229, 231, 235);

    let specsHeight = 16;
    if (order.tallasResumen) specsHeight += 18;
    if (order.especificaciones) {
      const wrappedSpecs = doc.splitTextToSize(`Notas: ${order.especificaciones}`, contentWidth - 24);
      specsHeight += wrappedSpecs.length * 11 + 6;
    }

    doc.roundedRect(margin, y, contentWidth, specsHeight, 4, 4, 'FD');

    let innerY = y + 14;
    if (order.tallasResumen) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(120, 120, 120);
      doc.text('DESGLOSE DE TALLAS:', margin + 10, innerY);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(40, 40, 41);
      doc.text(order.tallasResumen, margin + 115, innerY);
      innerY += 16;
    }

    if (order.especificaciones) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(120, 120, 120);
      doc.text('ESPECIFICACIONES:', margin + 10, innerY);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(40, 40, 41);
      const wrapped = doc.splitTextToSize(order.especificaciones, contentWidth - 130);
      doc.text(wrapped, margin + 115, innerY);
    }

    y += specsHeight + 12;
  }

  // Financial or Technical Summary Box
  const saldo = Math.max(0, order.total - order.pagado);
  const financialBoxWidth = 240;
  const financialX = pageWidth - margin - financialBoxWidth;

  if (canViewPrices) {
    doc.setFillColor(248, 249, 250);
    doc.roundedRect(financialX, y, financialBoxWidth, isQuote ? 50 : 80, 6, 6, 'F');
    doc.setDrawColor(229, 231, 235);
    doc.roundedRect(financialX, y, financialBoxWidth, isQuote ? 50 : 80, 6, 6, 'S');

    // Total
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(100, 100, 100);
    doc.text('TOTAL:', financialX + 12, y + 18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(40, 40, 41);
    doc.text(formatCurrency(order.total) + ' MXN', financialX + financialBoxWidth - 12, y + 18, {
      align: 'right',
    });

    if (!isQuote) {
      // Anticipo / Pagado
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 100, 100);
      doc.text('Anticipo / Pagado:', financialX + 12, y + 36);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(16, 185, 129); // emerald-600
      doc.text(formatCurrency(order.pagado) + ' MXN', financialX + financialBoxWidth - 12, y + 36, {
        align: 'right',
      });

      // Saldo Pendiente
      doc.setDrawColor(229, 231, 235);
      doc.line(financialX + 12, y + 46, financialX + financialBoxWidth - 12, y + 46);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(saldo > 0 ? 225 : 40, saldo > 0 ? 29 : 40, saldo > 0 ? 72 : 41);
      doc.text(saldo > 0 ? 'SALDO AL RECOGER:' : 'ESTADO:', financialX + 12, y + 64);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(
        saldo > 0 ? formatCurrency(saldo) + ' MXN' : '100% LIQUIDADO',
        financialX + financialBoxWidth - 12,
        y + 64,
        { align: 'right' }
      );
    } else {
      // Quote conditions
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(115, 115, 115);
      doc.text('Anticipo del 50% requerido al autorizar pedido.', financialX + 12, y + 36);
    }

    y += isQuote ? 65 : 95;
  } else {
    doc.setFillColor(248, 249, 250);
    doc.roundedRect(financialX, y, financialBoxWidth, 54, 6, 6, 'F');
    doc.setDrawColor(229, 231, 235);
    doc.roundedRect(financialX, y, financialBoxWidth, 54, 6, 6, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 100, 100);
    doc.text('TOTAL PRENDAS:', financialX + 12, y + 18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(40, 40, 41);
    doc.text(`${order.cantidad} pzs`, financialX + financialBoxWidth - 12, y + 18, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(115, 115, 115);
    doc.text('Ficha técnica de producción para taller y diseño.', financialX + 12, y + 36);

    y += 65;
  }

  // Payments breakdown table (for orders with registered payments)
  const orderPagos = pagos.filter((p) => p.pedidoId === order.id);
  if (canViewPrices && !isQuote && orderPagos.length > 0 && y < pageHeight - 140) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(40, 40, 41);
    doc.text('HISTORIAL DE PAGOS Y ABONOS REGISTRADOS', margin, y);
    y += 8;

    doc.setFillColor(243, 244, 246);
    doc.rect(margin, y, contentWidth, 15, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 100, 100);
    doc.text('FECHA', margin + 6, y + 10);
    doc.text('TIPO DE PAGO', margin + 85, y + 10);
    doc.text('MÉTODO', margin + 195, y + 10);
    doc.text('REGISTRADO POR', margin + 295, y + 10);
    doc.text('MONTO', pageWidth - margin - 6, y + 10, { align: 'right' });

    y += 15;

    for (const p of orderPagos) {
      if (y > pageHeight - 80) break;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(60, 60, 60);
      doc.text(formatShortDate(p.fecha), margin + 6, y + 11);
      doc.text(p.tipo || 'Abono', margin + 85, y + 11);
      doc.text(p.metodo || 'Efectivo', margin + 195, y + 11);
      doc.text(p.registradoPor || 'admin', margin + 295, y + 11);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(16, 185, 129);
      doc.text(`+${formatCurrency(p.monto)}`, pageWidth - margin - 6, y + 11, { align: 'right' });

      doc.setDrawColor(240, 240, 240);
      doc.line(margin, y + 15, pageWidth - margin, y + 15);
      y += 15;
    }

    y += 10;
  }

  // Footer Terms & Signature Section
  const footerY = Math.max(y + 10, pageHeight - 65);
  doc.setDrawColor(229, 231, 235);
  doc.line(margin, footerY, pageWidth - margin, footerY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(120, 120, 120);

  const footerText = isQuote
    ? 'Cotización válida por 15 días naturales. Precios sujetos a confirmación de tallas, diseño y anticipo del 50%.'
    : config?.mensajeTicket ||
      'Conserva tu comprobante de remisión para recoger tus prendas en taller. No se entregan pedidos con saldo pendiente.';

  doc.text(footerText, margin, footerY + 12);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(40, 40, 41);
  const pieText =
    config?.pieMembretada ||
    'Vindex Sport · Calidad textil en cada prenda · Tel. 983 180 3812 / WhatsApp 983 130 9089';
  doc.text(pieText, margin, footerY + 24);

  // Watermark date
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(160, 160, 160);
  doc.text(
    `Generado: ${new Date().toLocaleDateString('es-MX')} ${new Date().toLocaleTimeString('es-MX', {
      hour: '2-digit',
      minute: '2-digit',
    })}`,
    pageWidth - margin,
    footerY + 24,
    { align: 'right' }
  );

  // Trigger download
  const cleanName = (order.clienteNombre || 'Cliente').replace(/[^\w\d-_]/g, '_');
  const filename = isQuote
    ? `Cotizacion-${order.folio}-${cleanName}.pdf`
    : `Comprobante-Pedido-${order.folio}-${cleanName}.pdf`;

  doc.save(filename);
}
