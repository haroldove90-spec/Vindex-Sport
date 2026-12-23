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
  const descColX = margin + 8;
  const descColWidth = 222;
  const tecnicaColX = margin + 238;
  const tecnicaColWidth = 84;
  const cantidadColX = margin + 332;
  const cantidadColWidth = 60;
  const importeColX = pageWidth - margin - 8;

  doc.setFillColor(40, 40, 41);
  doc.rect(margin, y, contentWidth, 20, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('DESCRIPCIÓN DEL TRABAJO / PRENDA', descColX, y + 13);
  doc.text('TÉCNICA', tecnicaColX, y + 13);
  doc.text('CANTIDAD', cantidadColX, y + 13);
  doc.text(canViewPrices ? 'IMPORTE' : 'ESTADO', importeColX, y + 13, { align: 'right' });

  y += 20;

  // Item Row with auto-wrapping to guarantee columns never collide
  const rawTitle = (order.tituloTrabajo || order.productoNombre || 'Trabajo personalizado').trim();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  const titleLines = doc.splitTextToSize(rawTitle, descColWidth);

  // Show secondary garment line only if it brings distinct useful context
  const rawProduct = (order.productoNombre || '').trim();
  const isDistinctProduct =
    Boolean(rawProduct) &&
    rawProduct.toLowerCase() !== rawTitle.toLowerCase() &&
    !rawTitle.toLowerCase().includes(rawProduct.toLowerCase()) &&
    !rawProduct.toLowerCase().includes(rawTitle.toLowerCase());

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const prendaLines = isDistinctProduct
    ? doc.splitTextToSize(`Prenda: ${rawProduct}`, descColWidth)
    : [];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const tecnicaLines = doc.splitTextToSize(order.tecnica || 'Sublimación', tecnicaColWidth);

  const titleBlockHeight = titleLines.length * 11;
  const prendaBlockHeight = prendaLines.length > 0 ? prendaLines.length * 9.5 + 3 : 0;
  const tecnicaBlockHeight = tecnicaLines.length * 10;
  const contentRowHeight = Math.max(titleBlockHeight + prendaBlockHeight, tecnicaBlockHeight);
  const itemRowHeight = Math.max(38, contentRowHeight + 14);

  // Background and bottom row border
  doc.setFillColor(255, 255, 255);
  doc.rect(margin, y, contentWidth, itemRowHeight, 'F');
  doc.setDrawColor(229, 231, 235);
  doc.line(margin, y + itemRowHeight, pageWidth - margin, y + itemRowHeight);

  // Render Col 1: Title & optional distinct product line
  let textY = y + 13;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(40, 40, 41);
  doc.text(titleLines, descColX, textY);

  if (prendaLines.length > 0) {
    const afterTitleY = textY + titleLines.length * 10.5 + 2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(110, 110, 110);
    doc.text(prendaLines, descColX, afterTitleY);
  }

  // Render Col 2: Técnica
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(40, 40, 41);
  doc.text(tecnicaLines, tecnicaColX, y + 13);

  // Render Col 3: Cantidad
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(40, 40, 41);
  doc.text(`${order.cantidad} pza(s)`, cantidadColX, y + 13);

  // Render Col 4: Importe or Estado
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(40, 40, 41);
  doc.text(
    canViewPrices ? formatCurrency(order.total) : order.etapa,
    importeColX,
    y + 13,
    { align: 'right' }
  );

  y += itemRowHeight + 10;

  // Tallas & Especificaciones Box with dynamic height calculation
  const rawTallas = (order.tallasResumen || '').trim();
  const rawSpecs = (order.especificaciones || '').trim();
  const hasTallas = Boolean(rawTallas);
  const hasSpecs = Boolean(rawSpecs);

  if (hasTallas || hasSpecs) {
    const labelWidth = 115;
    const valueWidth = contentWidth - labelWidth - 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);

    const tallasLines = hasTallas ? doc.splitTextToSize(rawTallas, valueWidth) : [];
    const specsLines = hasSpecs ? doc.splitTextToSize(rawSpecs, valueWidth) : [];

    const padY = 10;
    let computedBoxHeight = padY * 2;
    if (tallasLines.length > 0) {
      computedBoxHeight += tallasLines.length * 11 + (specsLines.length > 0 ? 8 : 0);
    }
    if (specsLines.length > 0) {
      computedBoxHeight += specsLines.length * 11;
    }
    computedBoxHeight = Math.max(34, computedBoxHeight);

    doc.setFillColor(250, 250, 250);
    doc.setDrawColor(229, 231, 235);
    doc.roundedRect(margin, y, contentWidth, computedBoxHeight, 4, 4, 'FD');

    let currentInnerY = y + padY + 3;

    if (tallasLines.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(115, 115, 115);
      doc.text('DESGLOSE DE TALLAS:', margin + 10, currentInnerY + 6);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(40, 40, 41);
      doc.text(tallasLines, margin + labelWidth + 6, currentInnerY + 6);

      currentInnerY += tallasLines.length * 11 + 8;
    }

    if (specsLines.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(115, 115, 115);
      doc.text('ESPECIFICACIONES:', margin + 10, currentInnerY + 6);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(40, 40, 41);
      doc.text(specsLines, margin + labelWidth + 6, currentInnerY + 6);
    }

    y += computedBoxHeight + 12;
  }

  // Financial or Technical Summary Box
  const linkedPagos = pagos.filter(
    (p) =>
      p.pedidoId === order.id ||
      (Boolean(p.folio && order.folio) &&
        p.folio === order.folio &&
        p.clienteNombre?.toLowerCase() === order.clienteNombre?.toLowerCase())
  );
  const totalPagado = linkedPagos.length > 0
    ? linkedPagos.reduce((acc, p) => acc + (Number(p.monto) || 0), 0)
    : Number(order.pagado || 0);
  const saldo = Math.max(0, Number(order.total || 0) - totalPagado);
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
      doc.text('Total pagado a la fecha:', financialX + 12, y + 36);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(16, 185, 129); // emerald-600
      doc.text(formatCurrency(totalPagado) + ' MXN', financialX + financialBoxWidth - 12, y + 36, {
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
  const orderPagos = linkedPagos.sort((a, b) => a.fecha.localeCompare(b.fecha));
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
