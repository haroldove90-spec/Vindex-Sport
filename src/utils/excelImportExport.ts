import type {
  JugadorRosterItem,
  Producto,
  ResumenTallaFila,
  VindexStoreData,
} from '../types/vindex';
import { downloadCSV } from './formatters';

/**
 * Parsea un archivo CSV en líneas y celdas limpias respetando comillas y delimitadores.
 */
export function parseCSVToRows(text: string): string[][] {
  const cleanText = text.replace(/^\uFEFF/, '').trim();
  const lines = cleanText.split(/\r?\n/);
  const rows: string[][] = [];

  for (const line of lines) {
    if (!line.trim()) continue;
    const row: string[] = [];
    let insideQuotes = false;
    let currentCell = '';

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (insideQuotes && line[i + 1] === '"') {
          currentCell += '"';
          i++;
        } else {
          insideQuotes = !insideQuotes;
        }
      } else if (char === ',' && !insideQuotes) {
        row.push(currentCell.trim());
        currentCell = '';
      } else {
        currentCell += char;
      }
    }
    row.push(currentCell.trim());
    rows.push(row);
  }

  return rows;
}

/**
 * Parsea específicamente el archivo de relación de jugadores / tallas (como Cocktail-Palmas 2027)
 * o archivos similares de pedidos deportivos.
 */
export function parseCocktailPalmasCSV(text: string): {
  items: JugadorRosterItem[];
  summary: ResumenTallaFila[];
  totalPrendas: number;
  totalCampo: number;
  totalPortero: number;
  totalAdicional: number;
} {
  const rows = parseCSVToRows(text);
  const items: JugadorRosterItem[] = [];

  let inAdicionales = false;

  for (const row of rows) {
    const col0 = (row[0] || '').trim().toUpperCase();
    const col1 = (row[1] || '').trim();
    const col2 = (row[2] || '').trim().toUpperCase();
    const col3 = (row[3] || '').trim();

    // Detectar encabezado o sección
    if (col0.includes('ADICIONALES') || col1.toUpperCase().includes('ADICIONALES')) {
      inAdicionales = true;
      continue;
    }

    if (
      col0 === 'NÚMERO' ||
      col0 === 'NUMERO' ||
      col0 === 'TOTAL' ||
      col0.includes('LISTA TALLAS') ||
      col0.includes('VETERANOS') ||
      (!col0 && !col1)
    ) {
      continue;
    }

    // Si tiene talla válida
    const validSizes = ['CH', 'M', 'L', 'XL', 'XXL', 'XXXL', '2XL', '3XL', '14', '16', 'S'];
    const tallaMatch = validSizes.find((s) => s === col2) || col2 || 'M';

    let tipoPrenda = 'UNIFORME (CAMPO)';
    const obsUpper = col3.toUpperCase();

    if (obsUpper.includes('PORTERO')) {
      tipoPrenda = 'PORTERO SOLO PLAYERA';
    } else if (inAdicionales || obsUpper.includes('SOLO PLAYERA') || obsUpper.includes('ADICIONAL')) {
      tipoPrenda = 'SOLO PLAYERA ADIC.';
    }

    // Detectar si pide más de 1 uniforme (ej. "2 uniformes")
    let cantidad = 1;
    if (obsUpper.includes('2 UNIFORMES')) {
      cantidad = 2;
    }

    items.push({
      numero: col0 || 'S/N',
      nombre: col1 || 'Jugador',
      talla: tallaMatch,
      tipoPrenda,
      observaciones: col3,
      cantidad,
    });
  }

  // Agrupar por tallas requeridas: M, L, XL, XXL y totales
  const sizesOrder = ['M', 'L', 'XL', 'XXL'];
  const summaryMap: Record<string, { campo: number; portero: number; adic: number }> = {
    M: { campo: 0, portero: 0, adic: 0 },
    L: { campo: 0, portero: 0, adic: 0 },
    XL: { campo: 0, portero: 0, adic: 0 },
    XXL: { campo: 0, portero: 0, adic: 0 },
  };

  let totalCampo = 0;
  let totalPortero = 0;
  let totalAdicional = 0;

  for (const item of items) {
    const t = item.talla === '2XL' ? 'XXL' : item.talla;
    if (!summaryMap[t]) {
      summaryMap[t] = { campo: 0, portero: 0, adic: 0 };
      if (!sizesOrder.includes(t)) sizesOrder.push(t);
    }

    const qty = item.cantidad || 1;
    if (item.tipoPrenda === 'PORTERO SOLO PLAYERA') {
      summaryMap[t].portero += qty;
      totalPortero += qty;
    } else if (item.tipoPrenda === 'SOLO PLAYERA ADIC.') {
      summaryMap[t].adic += qty;
      totalAdicional += qty;
    } else {
      summaryMap[t].campo += qty;
      totalCampo += qty;
    }
  }

  const summary: ResumenTallaFila[] = sizesOrder.map((t) => {
    const data = summaryMap[t] || { campo: 0, portero: 0, adic: 0 };
    return {
      talla: t,
      uniformesCampo: data.campo,
      portero: data.portero,
      playeraAdic: data.adic,
      total: data.campo + data.portero + data.adic,
    };
  });

  const totalPrendas = totalCampo + totalPortero + totalAdicional;

  return {
    items,
    summary,
    totalPrendas,
    totalCampo,
    totalPortero,
    totalAdicional,
  };
}

/**
 * Parsea un archivo CSV general de productos para importar al catálogo.
 */
export function parseProductosCSV(text: string, defaultAuthor: string): Omit<Producto, 'id'>[] {
  const rows = parseCSVToRows(text);
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.toLowerCase().trim());
  const nameIdx = headers.findIndex((h) => h.includes('producto') || h.includes('nombre'));
  const catIdx = headers.findIndex((h) => h.includes('categor') || h.includes('categoria'));
  const tecIdx = headers.findIndex((h) => h.includes('técnica') || h.includes('tecnica'));
  const tipoIdx = headers.findIndex((h) => h.includes('tipo'));
  const precioIdx = headers.findIndex((h) => h.includes('precio'));
  const piezasIdx = headers.findIndex((h) => h.includes('piezas') || h.includes('mínimo') || h.includes('minimo'));
  const varIdx = headers.findIndex((h) => h.includes('variante') || h.includes('detalle'));
  const estadoIdx = headers.findIndex((h) => h.includes('estado'));

  const validTechniques: Producto['tecnica'][] = [
    'Sublimación',
    'Bordados',
    'DTF',
    'Corte y Costura',
    'Vinil Textil',
  ];

  const results: Omit<Producto, 'id'>[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const nombre = (nameIdx >= 0 ? row[nameIdx] : row[0]) || '';
    if (!nombre.trim()) continue;

    const categoria = (catIdx >= 0 ? row[catIdx] : '') || 'Uniformes Deportivos / Clubes';
    const rawTec = (tecIdx >= 0 ? row[tecIdx] : '') || 'Sublimación';
    const tecnica = validTechniques.find((t) => t.toLowerCase() === rawTec.toLowerCase()) || 'Sublimación';
    const rawTipo = (tipoIdx >= 0 ? row[tipoIdx] : '') || 'Sobre pedido';
    const tipo = rawTipo.toLowerCase().includes('rápida') ? 'Venta rápida' : 'Sobre pedido';
    const rawPrecio = (precioIdx >= 0 ? row[precioIdx] : '0').replace(/[^0-9.-]/g, '');
    const precio = parseFloat(rawPrecio) || 0;
    const rawPiezas = (piezasIdx >= 0 ? row[piezasIdx] : '1').replace(/\D/g, '');
    const piezasDesde = parseInt(rawPiezas, 10) || 1;
    const variantesText = (varIdx >= 0 ? row[varIdx] : '') || 'Estándar';
    const rawEstado = (estadoIdx >= 0 ? row[estadoIdx] : '') || 'Disponible';
    const estado = rawEstado.toLowerCase().includes('agot') ? 'Agotado' : 'Disponible';

    results.push({
      nombre,
      categoria,
      tecnica,
      tipo,
      precio,
      piezasDesde,
      variantesText,
      estado,
      registradoPor: defaultAuthor,
      isSample: false,
    });
  }

  return results;
}

/**
 * Exporta el catálogo completo de productos en formato CSV para Excel.
 */
export function exportProductosCSV(productos: Producto[]): void {
  downloadCSV(
    `vindex-catalogo-productos-${new Date().toISOString().slice(0, 10)}.csv`,
    ['Producto', 'Categoría', 'Técnica', 'Tipo', 'Precio (MXN)', 'Mínimo Piezas', 'Variantes', 'Estado', 'Registrado Por'],
    productos.map((p) => [
      p.nombre,
      p.categoria || 'Uniformes Deportivos / Clubes',
      p.tecnica,
      p.tipo,
      p.precio,
      p.piezasDesde,
      p.variantesText,
      p.estado,
      p.registradoPor || 'admin',
    ])
  );
}

/**
 * Exporta el Resumen de Tallas y la Lista de Jugadores a CSV idéntico al reporte de Excel.
 */
export function exportResumenTallasCSV(
  titulo: string,
  summary: ResumenTallaFila[],
  roster: JugadorRosterItem[]
): void {
  const rows: (string | number)[][] = [];

  // Encabezado
  rows.push([titulo.toUpperCase(), '', '', '']);
  rows.push(['RESUMEN DE PRENDAS POR TALLA', '', '', '']);
  rows.push(['TALLA', 'UNIFORMES (CAMPO)', 'PORTERO SOLO PLAYERA', 'SOLO PLAYERA ADIC.', 'TOTAL GENERAL']);

  let totalCampo = 0;
  let totalPortero = 0;
  let totalAdic = 0;
  let totalGeneral = 0;

  for (const s of summary) {
    rows.push([s.talla, s.uniformesCampo, s.portero, s.playeraAdic, s.total]);
    totalCampo += s.uniformesCampo;
    totalPortero += s.portero;
    totalAdic += s.playeraAdic;
    totalGeneral += s.total;
  }
  rows.push(['TOTAL', totalCampo, totalPortero, totalAdic, totalGeneral]);
  rows.push(['', '', '', '', '']);
  rows.push(['RELACIÓN COMPLETA DE JUGADORES Y NÚMEROS', '', '', '', '']);
  rows.push(['NÚMERO', 'NOMBRE', 'TALLA', 'TIPO PRENDA', 'OBSERVACIONES']);

  for (const r of roster) {
    rows.push([r.numero, r.nombre, r.talla, r.tipoPrenda, r.observaciones || '']);
  }

  downloadCSV(
    `vindex-resumen-tallas-${titulo.toLowerCase().replace(/[^a-z0-9]/g, '-')}.csv`,
    ['SECCIÓN', 'COL_1', 'COL_2', 'COL_3', 'COL_4'],
    rows
  );
}

/**
 * Exporta toda la base de datos del sistema en un único archivo CSV estructurado por módulos para Excel.
 */
export function exportCompleteSystemCSV(data: VindexStoreData): void {
  const rows: (string | number)[][] = [];
  const addHeader = (title: string) => {
    rows.push(['=== ' + title + ' ===', '', '', '', '', '', '', '', '', '']);
  };

  // 1. PRODUCTOS
  addHeader('CATÁLOGO DE PRODUCTOS');
  rows.push(['ID', 'Producto', 'Categoría', 'Técnica', 'Tipo', 'Precio', 'Mínimo Piezas', 'Estado', 'Variantes']);
  data.productos.forEach((p) => {
    rows.push([p.id, p.nombre, p.categoria || 'Deportivo / Uniformes', p.tecnica, p.tipo, p.precio, p.piezasDesde, p.estado, p.variantesText]);
  });
  rows.push(['', '', '', '', '', '', '', '', '']);

  // 2. CLIENTES
  addHeader('CLIENTES REGISTRADOS');
  rows.push(['ID', 'Nombre', 'Razón Social', 'Celular', 'Categoría', 'Fecha Registro', 'Estado']);
  data.clientes.forEach((c) => {
    rows.push([c.id, c.nombre, c.razonSocial || '', c.celular || '', c.categoria, c.fechaRegistro, c.estado]);
  });
  rows.push(['', '', '', '', '', '', '', '', '']);

  // 3. PEDIDOS
  addHeader('PEDIDOS Y PRODUCCIÓN');
  rows.push(['Folio', 'Cliente', 'Trabajo', 'Técnica', 'Cantidad', 'Tallas', 'Fecha Entrega', 'Etapa', 'Total', 'Pagado']);
  data.pedidos.forEach((p) => {
    rows.push([p.folio, p.clienteNombre, p.tituloTrabajo, p.tecnica, p.cantidad, p.tallasResumen, p.fechaEntrega, p.etapa, p.total, p.pagado]);
  });
  rows.push(['', '', '', '', '', '', '', '', '']);

  // 4. PAGOS
  addHeader('PAGOS Y ABONOS');
  rows.push(['Fecha', 'Folio Pedido', 'Cliente', 'Tipo', 'Método', 'Monto', 'Saldo Restante']);
  data.pagos.forEach((p) => {
    rows.push([p.fecha, p.folio, p.clienteNombre, p.tipo, p.metodo, p.monto, p.saldoRestante]);
  });
  rows.push(['', '', '', '', '', '', '', '', '']);

  // 5. GASTOS
  addHeader('GASTOS REGISTRADOS');
  rows.push(['Fecha', 'Concepto', 'Categoría', 'Método', 'Monto', 'Registrado Por']);
  data.gastos.forEach((g) => {
    rows.push([g.fecha, g.concepto, g.categoria, g.metodo, g.monto, g.registradoPor]);
  });
  rows.push(['', '', '', '', '', '', '', '', '']);

  // 6. VENTAS MOSTRADOR
  addHeader('VENTAS MOSTRADOR / POS');
  rows.push(['Folio', 'Fecha', 'Cliente', 'Total', 'Método Pago']);
  data.ventas.forEach((v) => {
    rows.push([v.folio, v.fecha, v.clienteNombre, v.total, v.metodoPago]);
  });

  const today = new Date().toISOString().slice(0, 10);
  downloadCSV(`vindex-base-de-datos-completa-${today}.csv`, ['REGISTRO', 'CAMPO_1', 'CAMPO_2', 'CAMPO_3', 'CAMPO_4', 'CAMPO_5', 'CAMPO_6', 'CAMPO_7', 'CAMPO_8', 'CAMPO_9'], rows);
}
