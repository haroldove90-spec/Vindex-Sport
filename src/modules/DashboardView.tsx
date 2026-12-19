import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Package,
  Receipt,
  ShoppingBag,
  TrendingUp,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { useVindexStore } from '../context/VindexStoreContext';
import { formatCurrency } from '../utils/formatters';

const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const MiniSparkline: React.FC<{ color: string; values: number[] }> = ({ color, values }) => {
  const safeValues = values.length >= 2 ? values : [0, 0];
  const max = Math.max(...safeValues, 1);
  const points = safeValues
    .map((v, idx) => {
      const x = (idx / Math.max(safeValues.length - 1, 1)) * 88;
      const y = 26 - (v / max) * 20;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const lastX = 88;
  const lastY = 26 - ((safeValues[safeValues.length - 1] ?? 0) / max) * 20;

  return (
    <svg width="92" height="30" viewBox="0 0 92 30" className="shrink-0 overflow-visible">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
      <circle cx={lastX} cy={lastY} r="2.5" fill="#ffffff" stroke={color} strokeWidth="2" />
    </svg>
  );
};

function bucketByWeek(items: { date: string; value: number }[]): number[] {
  const buckets = [0, 0, 0, 0];
  for (const item of items) {
    const day = parseInt(item.date.slice(8, 10), 10);
    if (Number.isNaN(day)) continue;
    const idx = day <= 7 ? 0 : day <= 14 ? 1 : day <= 21 ? 2 : 3;
    buckets[idx] += item.value;
  }
  return buckets;
}

export const DashboardView: React.FC = () => {
  const { data, setActiveModule } = useVindexStore();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());

  const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
  const prevMonthDate = new Date(year, month - 1, 1);
  const prevMonthKey = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;
  const prevMonthName = MONTH_NAMES[prevMonthDate.getMonth()];

  const stats = useMemo(() => {
    const pagosMes = data.pagos.filter((p) => p.fecha.startsWith(monthKey));
    const gastosMes = data.gastos.filter((g) => g.fecha.startsWith(monthKey));
    const ventasMes = data.ventas.filter((v) => v.fecha.startsWith(monthKey));
    const pedidosMes = data.pedidos.filter((p) => p.fechaInicio.startsWith(monthKey));
    const clientesMes = data.clientes.filter((c) => c.fechaRegistro.startsWith(monthKey));

    const prevIngresos = data.pagos
      .filter((p) => p.fecha.startsWith(prevMonthKey))
      .reduce((s, p) => s + p.monto, 0);
    const prevGastos = data.gastos
      .filter((g) => g.fecha.startsWith(prevMonthKey))
      .reduce((s, g) => s + g.monto, 0);

    const ingresos = pagosMes.reduce((s, p) => s + p.monto, 0);
    const gastos = gastosMes.reduce((s, g) => s + g.monto, 0);
    const utilidad = ingresos - gastos;
    const totalVentas =
      pedidosMes.reduce((s, p) => s + p.total, 0) +
      ventasMes.reduce((s, v) => s + v.total, 0);

    const retencionPct = ingresos > 0 ? Math.max(0, Math.round((utilidad / ingresos) * 100)) : 0;
    const gastosPct = ingresos > 0 ? Math.min(100, Math.round((gastos / ingresos) * 100)) : 0;

    const ingresosTrend = bucketByWeek(pagosMes.map((p) => ({ date: p.fecha, value: p.monto })));
    const gastosTrend = bucketByWeek(gastosMes.map((g) => ({ date: g.fecha, value: g.monto })));
    const ventasTrend = bucketByWeek([
      ...pedidosMes.map((p) => ({ date: p.fechaInicio, value: p.total })),
      ...ventasMes.map((v) => ({ date: v.fecha, value: v.total })),
    ]);
    const pedidosTrend = bucketByWeek(pedidosMes.map((p) => ({ date: p.fechaInicio, value: 1 })));
    const clientesTrend = bucketByWeek(
      clientesMes.map((c) => ({ date: c.fechaRegistro, value: 1 }))
    );

    const urgentNotesOrders = data.pedidos.filter(
      (p) => p.etapa !== 'Entregado' && (p.anotaciones || []).some((n) => n.especial)
    ).length;

    return {
      ingresos,
      gastos,
      prevIngresos,
      prevGastos,
      utilidad,
      totalVentas,
      pedidosCount: pedidosMes.length,
      clientesCount: clientesMes.length,
      retencionPct,
      gastosPct,
      ingresosTrend,
      gastosTrend,
      ventasTrend,
      pedidosTrend,
      clientesTrend,
      urgentNotesOrders,
    };
  }, [data, monthKey, prevMonthKey]);

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  return (
    <div className="space-y-6">
      {/* Header & Month Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#282829] tracking-tight">
            Estadísticas
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Resumen operativo y financiero de {MONTH_NAMES[month].toLowerCase()}, comparado con{' '}
            {prevMonthName.toLowerCase()}.
          </p>
        </div>

        <div className="inline-flex items-center bg-white border border-neutral-200 rounded-xl p-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-neutral-600 hover:bg-neutral-100 hover:text-[#282829] cursor-pointer"
            aria-label="Mes anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="px-3 flex items-center gap-2 text-sm font-semibold text-[#282829] tabular-nums whitespace-nowrap">
            <Calendar className="w-4 h-4 text-neutral-500" />
            <span>
              {MONTH_NAMES[month]} {year}
            </span>
          </div>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-neutral-600 hover:bg-neutral-100 hover:text-[#282829] cursor-pointer"
            aria-label="Mes siguiente"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Urgent Notes Alert Strip */}
      {stats.urgentNotesOrders > 0 && (
        <button
          type="button"
          onClick={() => setActiveModule('pedidos')}
          className="w-full bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-amber-100/70 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong className="tabular-nums">{stats.urgentNotesOrders}</strong>{' '}
              {stats.urgentNotesOrders === 1
                ? 'pedido activo tiene una anotación especial / urgente'
                : 'pedidos activos tienen anotaciones especiales / urgentes'}
              .
            </span>
          </div>
          <span className="text-xs font-semibold text-amber-900 whitespace-nowrap shrink-0">
            Revisar →
          </span>
        </button>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Highlight Dark Card (#282829): Utilidad del mes */}
        <div className="lg:col-span-5 bg-[#282829] text-white rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-sm font-medium text-neutral-300">
                <Wallet className="w-4 h-4 text-white" />
                <span>Utilidad del mes</span>
              </div>
              <span className="text-xs font-medium text-emerald-400 tabular-nums">
                {stats.retencionPct}% margen
              </span>
            </div>

            <div className="mt-4 font-display text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
              {formatCurrency(stats.utilidad)}
            </div>

            <p className="mt-2 text-xs text-neutral-300 tabular-nums">
              Ingresos {formatCurrency(stats.ingresos)} − Gastos {formatCurrency(stats.gastos)}
            </p>
          </div>

          <div className="mt-6 space-y-2">
            <div className="w-full h-2 bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-400 rounded-full transition-all duration-300"
                style={{ width: `${stats.retencionPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-neutral-300 tabular-nums">
              <span>Retención neta: {stats.retencionPct}%</span>
              <span>Gastos: {stats.gastosPct}%</span>
            </div>
          </div>
        </div>

        {/* Ingresos & Gastos */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setActiveModule('pagos')}
            className="bg-white border border-neutral-200 rounded-2xl p-5 text-left hover:border-[#282829] transition-colors flex flex-col justify-between cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-medium text-neutral-600">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                <span>Ingresos cobrados</span>
              </div>
            </div>
            <div className="mt-4 flex items-end justify-between gap-3">
              <div>
                <div className="font-display text-2xl font-bold text-[#282829] tabular-nums">
                  {formatCurrency(stats.ingresos)}
                </div>
                <p className="mt-1 text-xs text-neutral-500 tabular-nums">
                  {prevMonthName}: {formatCurrency(stats.prevIngresos)}
                </p>
              </div>
              <MiniSparkline color="#16A34A" values={stats.ingresosTrend} />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveModule('gastos')}
            className="bg-white border border-neutral-200 rounded-2xl p-5 text-left hover:border-[#282829] transition-colors flex flex-col justify-between cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-medium text-neutral-600">
                <Receipt className="w-4 h-4 text-red-600" />
                <span>Gastos operativos</span>
              </div>
            </div>
            <div className="mt-4 flex items-end justify-between gap-3">
              <div>
                <div className="font-display text-2xl font-bold text-[#282829] tabular-nums">
                  {formatCurrency(stats.gastos)}
                </div>
                <p className="mt-1 text-xs text-neutral-500 tabular-nums">
                  {prevMonthName}: {formatCurrency(stats.prevGastos)}
                </p>
              </div>
              <MiniSparkline color="#DC2626" values={stats.gastosTrend} />
            </div>
          </button>
        </div>
      </div>

      {/* Secondary Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => setActiveModule('ventas')}
          className="bg-white border border-neutral-200 rounded-2xl p-5 text-left hover:border-[#282829] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 text-sm font-medium text-neutral-600">
            <ShoppingBag className="w-4 h-4 text-[#282829]" />
            <span>Ventas totales</span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div>
              <div className="font-display text-2xl font-bold text-[#282829] tabular-nums">
                {formatCurrency(stats.totalVentas)}
              </div>
              <p className="mt-1 text-xs text-neutral-500">Pedidos y mostrador</p>
            </div>
            <MiniSparkline color="#282829" values={stats.ventasTrend} />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveModule('pedidos')}
          className="bg-white border border-neutral-200 rounded-2xl p-5 text-left hover:border-[#282829] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 text-sm font-medium text-neutral-600">
            <Package className="w-4 h-4 text-blue-600" />
            <span>Pedidos</span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div>
              <div className="font-display text-2xl font-bold text-[#282829] tabular-nums">
                {stats.pedidosCount}
              </div>
              <p className="mt-1 text-xs text-neutral-500">
                {data.pedidos.filter((p) => p.etapa !== 'Entregado').length} activos en planta
              </p>
            </div>
            <MiniSparkline color="#2563EB" values={stats.pedidosTrend} />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveModule('clientes')}
          className="bg-white border border-neutral-200 rounded-2xl p-5 text-left hover:border-[#282829] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 text-sm font-medium text-neutral-600">
            <UserPlus className="w-4 h-4 text-violet-600" />
            <span>Clientes nuevos</span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div>
              <div className="font-display text-2xl font-bold text-[#282829] tabular-nums">
                {stats.clientesCount}
              </div>
              <p className="mt-1 text-xs text-neutral-500">
                {data.clientes.length} registrados en total
              </p>
            </div>
            <MiniSparkline color="#7C3AED" values={stats.clientesTrend} />
          </div>
        </button>
      </div>

      {/* Pipeline Summary Bar across Taller */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <h2 className="font-display text-base font-bold text-[#282829]">
            Flujo de planta en tiempo real
          </h2>
          <button
            type="button"
            onClick={() => setActiveModule('produccion_general')}
            className="text-xs font-semibold text-[#282829] hover:underline self-start sm:self-auto cursor-pointer"
          >
            Ver tablero general →
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {(
            [
              { label: 'Diseño', stage: 'Diseño', mod: 'diseno' },
              { label: 'Por imprimir', stage: 'Por imprimir', mod: 'por_imprimir' },
              { label: 'Sublimación y corte', stage: 'Sublimación y corte', mod: 'sublimacion_corte' },
              { label: 'Producción general', stage: 'Producción general', mod: 'produccion_general' },
              { label: 'Costura y empaque', stage: 'Costura y empaque', mod: 'costura_empaque' },
              { label: 'Terminado', stage: 'Terminado', mod: 'pedidos' },
              { label: 'Entregado', stage: 'Entregado', mod: 'pedidos' },
            ] as const
          ).map((item) => {
            const count = data.pedidos.filter((p) => p.etapa === item.stage).length;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => setActiveModule(item.mod)}
                className="p-3.5 rounded-xl bg-[#F6F7F9] hover:bg-neutral-200/70 transition-colors text-left cursor-pointer"
              >
                <div className="text-xs text-neutral-500 truncate">{item.label}</div>
                <div className="mt-1 font-display text-xl font-bold text-[#282829] tabular-nums">
                  {count}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
