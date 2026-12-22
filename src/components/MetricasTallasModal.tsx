import React, { useState } from 'react';
import { BarChart3, Download, FileSpreadsheet, Printer, Users, X } from 'lucide-react';
import type { JugadorRosterItem, ResumenTallaFila } from '../types/vindex';
import { exportResumenTallasCSV } from '../utils/excelImportExport';

interface MetricasTallasModalProps {
  open: boolean;
  onClose: () => void;
  titulo?: string;
  subtitulo?: string;
  summary?: ResumenTallaFila[];
  roster?: JugadorRosterItem[];
}

export const DEFAULT_COCKTAIL_SUMMARY: ResumenTallaFila[] = [
  { talla: 'M', uniformesCampo: 9, portero: 1, playeraAdic: 0, total: 10 },
  { talla: 'L', uniformesCampo: 27, portero: 0, playeraAdic: 2, total: 29 },
  { talla: 'XL', uniformesCampo: 12, portero: 2, playeraAdic: 2, total: 16 },
  { talla: 'XXL', uniformesCampo: 5, portero: 0, playeraAdic: 0, total: 5 },
];

export const DEFAULT_COCKTAIL_ROSTER: JugadorRosterItem[] = [
  { numero: '100', nombre: 'Manuel navarro', talla: 'XL', tipoPrenda: 'PORTERO SOLO PLAYERA', observaciones: 'PORTERO SOLO PLAYERA' },
  { numero: '1', nombre: 'MILTON LA LIGA', talla: 'M', tipoPrenda: 'PORTERO SOLO PLAYERA', observaciones: 'PORTERO SOLO PLAYERA' },
  { numero: '58', nombre: 'J. PARRA', talla: 'XL', tipoPrenda: 'PORTERO SOLO PLAYERA', observaciones: 'PORTERO SOLO PLAYERA' },
  { numero: '2', nombre: 'FCO. MAC', talla: 'XXL', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '3', nombre: 'NOVEROLA', talla: 'XL', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '4', nombre: 'F. NIETO', talla: 'M', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '5', nombre: 'A. VÁSQUEZ', talla: 'M', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '6', nombre: 'R. MARZUCA', talla: 'XL', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '7', nombre: 'P. ZAVALA', talla: 'XXL', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '8', nombre: 'N. AMAR', talla: 'M', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '9', nombre: 'J. VEGA', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '10', nombre: 'JAVIER REGALADO', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '11', nombre: 'J.L. DOMINGUEZ', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '12', nombre: 'J.P. ORTEGA', talla: 'XXL', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '13', nombre: 'C. CALDERON', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '14', nombre: 'L. CODAS', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '15', nombre: 'MICKY RAMIREZ', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '16', nombre: 'PABLO TUN', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '17', nombre: 'GERARDO VEGA', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '18', nombre: 'J.L. CHAVEZ', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '19', nombre: 'SEXI MENDEZ', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '20', nombre: 'ANDRES TERENCIO', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '21', nombre: 'CARLOS MARTÍN FLACO', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '22', nombre: 'R. ROSADO PIOLO', talla: 'XL', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '23', nombre: 'EIDER ESCAMILLA', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '24', nombre: 'J. DÍAZ PAPO', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '25', nombre: 'E. ALAMILLA', talla: 'XL', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '26', nombre: 'G. BAEZ', talla: 'XL', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '27', nombre: 'MARIO CEBALLOS', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '28', nombre: 'R. SALAZAR', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '29', nombre: 'JULIAN VALDEZ', talla: 'XXL', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '30', nombre: 'MACHAIN', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '31', nombre: 'CAWI', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '32', nombre: 'ZAMUDIO CHAYOTE', talla: 'M', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '33', nombre: 'TONY SPAT', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '34', nombre: 'PABLITO', talla: 'M', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '35', nombre: 'CEVICHE', talla: 'M', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '36', nombre: 'RIZO', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '37', nombre: 'LIBRE', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '38', nombre: 'LIBRE', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '39', nombre: 'WERO OVANDO', talla: 'XXL', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '40', nombre: 'DANIEL PÉREZ', talla: 'XL', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '44', nombre: 'ASCARY', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '45', nombre: 'J. ROCH', talla: 'XL', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '55', nombre: 'ALBIN PIÑA', talla: 'XL', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '58', nombre: 'PARRA', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '77', nombre: 'ARREOLA', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '81', nombre: 'E. PAREDES', talla: 'XL', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '85', nombre: 'TRUJEQUE', talla: 'M', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '88', nombre: 'J.L. GALLEGOS', talla: 'L', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '97', nombre: 'BOLSAS MARTIN', talla: 'XL', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '98', nombre: 'GARMA', talla: 'XL', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '99', nombre: 'V. AGUILAR', talla: 'XL', tipoPrenda: 'UNIFORME (CAMPO)', observaciones: '2 uniformes', cantidad: 2 },
  { numero: '128', nombre: 'MILO SULÚ', talla: 'M', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '99', nombre: 'V. AGUILAR JR.', talla: 'M', tipoPrenda: 'UNIFORME (CAMPO)' },
  { numero: '13', nombre: 'MIGUEL', talla: 'L', tipoPrenda: 'SOLO PLAYERA ADIC.', observaciones: 'SOLO PLAYERA CON NOMBRE (MIGUEL)' },
  { numero: 'S/N', nombre: 'ESAU', talla: 'L', tipoPrenda: 'SOLO PLAYERA ADIC.', observaciones: 'SOLO PLAYERA' },
  { numero: 'S/N', nombre: 'ESAU', talla: 'XL', tipoPrenda: 'SOLO PLAYERA ADIC.', observaciones: 'SOLO PLAYERA' },
  { numero: '29', nombre: 'JULIAN', talla: 'XL', tipoPrenda: 'SOLO PLAYERA ADIC.', observaciones: 'SOLO PLAYERA' },
];

export const MetricasTallasModal: React.FC<MetricasTallasModalProps> = ({
  open,
  onClose,
  titulo = 'COCKTAIL-PALMAS — VETERANOS Y MASTER 2027',
  subtitulo = 'Resumen de prendas por talla y desglose de producción',
  summary = DEFAULT_COCKTAIL_SUMMARY,
  roster = DEFAULT_COCKTAIL_ROSTER,
}) => {
  const [activeTab, setActiveTab] = useState<'resumen' | 'roster'>('resumen');
  const [filterRoster, setFilterRoster] = useState<string>('ALL');

  if (!open) return null;

  const totals = summary.reduce(
    (acc, row) => ({
      campo: acc.campo + row.uniformesCampo,
      portero: acc.portero + row.portero,
      adic: acc.adic + row.playeraAdic,
      total: acc.total + row.total,
    }),
    { campo: 0, portero: 0, adic: 0, total: 0 }
  );

  const filteredRoster = roster.filter((r) => {
    if (filterRoster === 'ALL') return true;
    return r.tipoPrenda === filterRoster;
  });

  const handlePrint = () => {
    window.print();
  };

  const handleExport = () => {
    exportResumenTallasCSV(titulo, summary, roster);
  };

  const maxVal = 30; // Matches scale in user image (0 to 30)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto print:p-0 print:bg-white">
      <div className="w-full max-w-4xl bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh] print:max-h-none print:border-none print:shadow-none">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#282829] text-white shrink-0 print:bg-neutral-900">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
              <BarChart3 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold tracking-tight">
                {titulo}
              </h2>
              <p className="text-xs text-neutral-300">{subtitulo}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={handleExport}
              title="Descargar Excel / CSV"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Exportar Excel</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              title="Imprimir reporte"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">Imprimir</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              aria-label="Cerrar modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Sub-Header Tabs */}
        <div className="flex items-center justify-between px-6 py-2.5 bg-[#F6F7F9] border-b border-neutral-200 shrink-0 print:hidden">
          <div className="inline-flex p-1 bg-neutral-200/70 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('resumen')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'resumen'
                  ? 'bg-white text-[#282829] shadow-xs'
                  : 'text-neutral-600 hover:text-[#282829]'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Resumen por Talla (Excel)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('roster')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'roster'
                  ? 'bg-white text-[#282829] shadow-xs'
                  : 'text-neutral-600 hover:text-[#282829]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Lista de Jugadores ({roster.length})</span>
            </button>
          </div>

          <div className="text-xs font-medium text-neutral-600 hidden sm:flex items-center gap-3">
            <span>
              Total: <strong className="text-[#282829]">{totals.total} prendas</strong>
            </span>
            <span className="text-neutral-300">|</span>
            <span>
              Campo: <strong>{totals.campo}</strong>
            </span>
            <span>
              Portero: <strong>{totals.portero}</strong>
            </span>
            <span>
              Adic: <strong>{totals.adic}</strong>
            </span>
          </div>
        </div>

        {/* Content Area */}
        <div className="p-6 overflow-y-auto space-y-6">
          {activeTab === 'resumen' ? (
            <>
              {/* Tabla idéntica al archivo Excel proporcionado */}
              <div className="rounded-xl overflow-hidden border border-[#2B4C7E] shadow-sm">
                <div className="bg-[#1F4E79] text-white py-2.5 px-4 text-center font-bold tracking-wider text-sm sm:text-base uppercase">
                  RESUMEN DE PRENDAS POR TALLA
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-center border-collapse">
                    <thead>
                      <tr className="bg-[#2E5B88] text-white text-xs font-semibold tracking-wide">
                        <th className="py-2.5 px-3 border-r border-[#3E6C99]">TALLA</th>
                        <th className="py-2.5 px-3 border-r border-[#3E6C99]">UNIFORMES (CAMPO)</th>
                        <th className="py-2.5 px-3 border-r border-[#3E6C99]">PORTERO SOLO PLAYERA</th>
                        <th className="py-2.5 px-3 border-r border-[#3E6C99]">SOLO PLAYERA ADIC.</th>
                        <th className="py-2.5 px-3">TOTAL GENERAL</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 text-sm">
                      {summary.map((row, idx) => (
                        <tr
                          key={row.talla}
                          className={idx % 2 === 0 ? 'bg-white' : 'bg-[#F2F6FA]'}
                        >
                          <td className="py-2.5 px-3 font-bold text-[#1F4E79] border-r border-neutral-200">
                            {row.talla}
                          </td>
                          <td className="py-2.5 px-3 font-mono-num border-r border-neutral-200 text-neutral-800">
                            {row.uniformesCampo}
                          </td>
                          <td className="py-2.5 px-3 font-mono-num border-r border-neutral-200 text-neutral-800">
                            {row.portero}
                          </td>
                          <td className="py-2.5 px-3 font-mono-num border-r border-neutral-200 text-neutral-800">
                            {row.playeraAdic}
                          </td>
                          <td className="py-2.5 px-3 font-bold font-mono-num text-[#1F4E79]">
                            {row.total}
                          </td>
                        </tr>
                      ))}
                      {/* Fila TOTAL GENERAL */}
                      <tr className="bg-[#D9E1F2] font-bold text-[#1F4E79] border-t-2 border-[#1F4E79]">
                        <td className="py-3 px-3 uppercase border-r border-neutral-300">TOTAL</td>
                        <td className="py-3 px-3 font-mono-num border-r border-neutral-300">
                          {totals.campo}
                        </td>
                        <td className="py-3 px-3 font-mono-num border-r border-neutral-300">
                          {totals.portero}
                        </td>
                        <td className="py-3 px-3 font-mono-num border-r border-neutral-300">
                          {totals.adic}
                        </td>
                        <td className="py-3 px-3 font-mono-num text-base font-extrabold text-[#1F4E79]">
                          {totals.total}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Gráfica de Barras idéntica a la del Excel */}
              <div className="bg-white border border-neutral-200 rounded-2xl p-5 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 mb-4 border-b border-neutral-100 gap-2">
                  <h3 className="font-display text-base font-bold text-[#282829] text-center sm:text-left">
                    Cantidad de Prendas por Talla
                  </h3>
                  {/* Leyenda */}
                  <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
                    <div className="flex items-center gap-1.5">
                      <div className="w-3.5 h-3.5 rounded bg-[#4F81BD] shrink-0" />
                      <span className="text-neutral-700 font-medium">UNIFORMES (CAMPO)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-3.5 h-3.5 rounded bg-[#C0504D] shrink-0" />
                      <span className="text-neutral-700 font-medium">PORTERO SOLO PLAYERA</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-3.5 h-3.5 rounded bg-[#9BBB59] shrink-0" />
                      <span className="text-neutral-700 font-medium">SOLO PLAYERA ADIC.</span>
                    </div>
                  </div>
                </div>

                {/* SVG Bar Chart Area */}
                <div className="w-full h-64 sm:h-72 relative">
                  <svg className="w-full h-full" viewBox="0 0 600 240" preserveAspectRatio="none">
                    {/* Grid lines */}
                    {[0, 5, 10, 15, 20, 25, 30].map((val) => {
                      const y = 200 - (val / maxVal) * 180;
                      return (
                        <g key={val}>
                          <line
                            x1="45"
                            y1={y}
                            x2="590"
                            y2={y}
                            stroke="#E5E7EB"
                            strokeWidth="1"
                          />
                          <text
                            x="38"
                            y={y + 4}
                            textAnchor="end"
                            fontSize="11"
                            fill="#6B7280"
                            fontFamily="sans-serif"
                          >
                            {val}
                          </text>
                        </g>
                      );
                    })}

                    {/* Bars for M, L, XL, XXL */}
                    {summary.map((row, idx) => {
                      const groupWidth = 110;
                      const startX = 65 + idx * 130;
                      const barW = 24;

                      const hCampo = (row.uniformesCampo / maxVal) * 180;
                      const yCampo = 200 - hCampo;

                      const hPortero = (row.portero / maxVal) * 180;
                      const yPortero = 200 - hPortero;

                      const hAdic = (row.playeraAdic / maxVal) * 180;
                      const yAdic = 200 - hAdic;

                      return (
                        <g key={row.talla}>
                          {/* Campo Bar */}
                          {row.uniformesCampo > 0 && (
                            <rect
                              x={startX}
                              y={yCampo}
                              width={barW}
                              height={hCampo}
                              fill="#4F81BD"
                              rx="2"
                            >
                              <title>{`${row.talla} - Uniformes (Campo): ${row.uniformesCampo}`}</title>
                            </rect>
                          )}
                          {/* Portero Bar */}
                          {row.portero > 0 && (
                            <rect
                              x={startX + barW + 4}
                              y={yPortero}
                              width={barW}
                              height={hPortero}
                              fill="#C0504D"
                              rx="2"
                            >
                              <title>{`${row.talla} - Portero: ${row.portero}`}</title>
                            </rect>
                          )}
                          {/* Adicional Bar */}
                          {row.playeraAdic > 0 && (
                            <rect
                              x={startX + (barW + 4) * 2}
                              y={yAdic}
                              width={barW}
                              height={hAdic}
                              fill="#9BBB59"
                              rx="2"
                            >
                              <title>{`${row.talla} - Playera Adicional: ${row.playeraAdic}`}</title>
                            </rect>
                          )}

                          {/* X-Axis Label */}
                          <text
                            x={startX + groupWidth / 2 - 16}
                            y="222"
                            textAnchor="middle"
                            fontSize="12"
                            fontWeight="bold"
                            fill="#1F2937"
                            fontFamily="sans-serif"
                          >
                            {row.talla}
                          </text>
                        </g>
                      );
                    })}

                    {/* Y Axis line */}
                    <line x1="45" y1="20" x2="45" y2="200" stroke="#9CA3AF" strokeWidth="1" />
                    {/* X Axis line */}
                    <line x1="45" y1="200" x2="590" y2="200" stroke="#9CA3AF" strokeWidth="1" />
                  </svg>
                </div>
              </div>
            </>
          ) : (
            /* Lista completa de jugadores */
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-neutral-600">Filtrar por:</span>
                  <select
                    value={filterRoster}
                    onChange={(e) => setFilterRoster(e.target.value)}
                    className="text-xs px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-neutral-800"
                  >
                    <option value="ALL">Todas las prendas ({roster.length})</option>
                    <option value="UNIFORME (CAMPO)">Uniformes de campo ({totals.campo})</option>
                    <option value="PORTERO SOLO PLAYERA">Porteros ({totals.portero})</option>
                    <option value="SOLO PLAYERA ADIC.">Playeras adicionales ({totals.adic})</option>
                  </select>
                </div>
                <div className="text-xs text-neutral-500">
                  Mostrando {filteredRoster.length} de {roster.length} registros
                </div>
              </div>

              <div className="border border-neutral-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#282829] text-white uppercase text-[11px] font-semibold">
                    <tr>
                      <th className="py-2.5 px-3 w-16 text-center">Nº</th>
                      <th className="py-2.5 px-3">Nombre del Jugador</th>
                      <th className="py-2.5 px-3 w-20 text-center">Talla</th>
                      <th className="py-2.5 px-3">Tipo Prenda</th>
                      <th className="py-2.5 px-3">Observaciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {filteredRoster.map((item, i) => (
                      <tr key={i} className="hover:bg-neutral-50">
                        <td className="py-2 px-3 text-center font-bold font-mono-num text-[#282829] bg-neutral-50/50">
                          {item.numero}
                        </td>
                        <td className="py-2 px-3 font-semibold text-[#282829]">{item.nombre}</td>
                        <td className="py-2 px-3 text-center">
                          <span className="inline-block px-2 py-0.5 rounded bg-neutral-100 font-bold text-neutral-800">
                            {item.talla}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-neutral-600">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${
                              item.tipoPrenda === 'PORTERO SOLO PLAYERA'
                                ? 'bg-amber-100 text-amber-800'
                                : item.tipoPrenda === 'SOLO PLAYERA ADIC.'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {item.tipoPrenda}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-neutral-500 italic">
                          {item.observaciones || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-neutral-50 border-t border-neutral-200 flex items-center justify-between shrink-0 print:hidden">
          <div className="text-xs text-neutral-500">
            Fuente: Archivo <span className="font-mono text-neutral-700">LISTA_JUGADORES_COCKTAIL_PALMAS_2027</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="px-4 py-2 rounded-xl border border-neutral-300 bg-white text-xs font-semibold text-neutral-700 hover:bg-neutral-50 flex items-center gap-2 cursor-pointer shadow-2xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Descargar CSV para Excel</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#282829] text-xs font-semibold text-white hover:bg-black cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
