import React, { useState } from 'react';
import {
  BarChart3,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  Flame,
  Layers,
  LogOut,
  MoreHorizontal,
  Package,
  Palette,
  Printer,
  Receipt,
  Scissors,
  Settings,
  Shirt,
  ShoppingBag,
  Trash2,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useVindexStore } from '../context/VindexStoreContext';
import {
  CANONICAL_MODULE_ORDER,
  MODULE_LABELS,
  ROLE_MAP,
  VINDEX_LOGO_FALLBACK,
  VINDEX_LOGO_URL,
} from '../data/seedData';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { ModuleId } from '../types/vindex';
import { ClearSampleDataModal } from './ClearSampleDataModal';
import { PWAInstallModal } from './PWAInstallModal';

const MODULE_ICONS: Record<ModuleId, React.FC<{ className?: string }>> = {
  dashboard: BarChart3,
  clientes: Users,
  pedidos: Package,
  pagos: CreditCard,
  ventas: ShoppingBag,
  productos: Shirt,
  usuarios: UserCog,
  diseno: Palette,
  por_imprimir: Printer,
  impreso: CheckCheck,
  sublimacion_corte: Flame,
  produccion_general: Layers,
  costura_empaque: Scissors,
  gastos: Receipt,
  configuracion: Settings,
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeRole,
    activeModule,
    effectiveRoleModules,
    setActiveModule,
    logout,
    data,
    hasSampleData,
  } = useVindexStore();
  const { canNativeInstall, isInstalled, isIOS, isAndroid, triggerInstall } = usePWAInstall();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [clearModalOpen, setClearModalOpen] = useState(false);

  if (!activeRole) return null;

  const roleDef = ROLE_MAP[activeRole];
  const rawAllowed = effectiveRoleModules.length > 0 ? effectiveRoleModules : roleDef.modules;

  // Garantizar el orden canónico con Productos debajo de Ventas
  const allowedModules = [...rawAllowed].sort((a, b) => {
    const idxA = CANONICAL_MODULE_ORDER.indexOf(a);
    const idxB = CANONICAL_MODULE_ORDER.indexOf(b);
    return (idxA === -1 ? 999 : idxA) - (idxB === -1 ? 999 : idxB);
  });

  // Primary navigation modules vs footer items (Configuración)
  const mainNavModules = allowedModules.filter((m) => m !== 'configuracion');
  const hasConfig = allowedModules.includes('configuracion');

  // Mobile bottom bar: up to 4 items directly, or 3 + "Más" sheet when > 4 modules
  const needsMoreSheet = allowedModules.length > 4;
  const mobileBarModules = needsMoreSheet ? allowedModules.slice(0, 3) : allowedModules;
  const extraModules = needsMoreSheet ? allowedModules.slice(3) : [];

  const handleInstallClick = async () => {
    if (canNativeInstall) {
      const outcome = await triggerInstall();
      if (outcome === 'manual') {
        setInstallModalOpen(true);
      }
    } else {
      setInstallModalOpen(true);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#282829] flex flex-col lg:flex-row">
      {/* Desktop Collapsible Drawer Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-white border-r border-neutral-200 transition-all duration-200 sticky top-0 h-screen z-30 ${
          sidebarOpen ? 'w-64' : 'w-[76px]'
        }`}
        aria-label="Menú lateral de módulos"
      >
        {/* Top Brand Card inside Drawer */}
        <div className="h-16 px-4 border-b border-neutral-100 flex items-center justify-between gap-2">
          {sidebarOpen ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={VINDEX_LOGO_URL}
                onError={(e) => {
                  e.currentTarget.src = VINDEX_LOGO_FALLBACK;
                }}
                referrerPolicy="no-referrer"
                alt="Vindex Sport"
                className="h-8 w-auto object-contain shrink-0"
              />
              <span className="font-display text-sm font-bold text-[#282829] truncate">
                {data.config.nombreComercial}
              </span>
            </div>
          ) : (
            <img
              src={VINDEX_LOGO_URL}
              onError={(e) => {
                e.currentTarget.src = VINDEX_LOGO_FALLBACK;
              }}
              referrerPolicy="no-referrer"
              alt="Vindex Sport"
              className="h-7 w-auto object-contain mx-auto"
            />
          )}
          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-[#282829] transition-colors shrink-0 cursor-pointer"
            title={sidebarOpen ? 'Contraer menú' : 'Expandir menú'}
            aria-label={sidebarOpen ? 'Contraer menú lateral' : 'Expandir menú lateral'}
          >
            {sidebarOpen ? (
              <ChevronLeft className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {mainNavModules.map((mod) => {
            const Icon = MODULE_ICONS[mod];
            const isActive = activeModule === mod;
            return (
              <button
                key={mod}
                type="button"
                onClick={() => setActiveModule(mod)}
                title={!sidebarOpen ? MODULE_LABELS[mod] : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#282829] text-white'
                    : 'text-neutral-600 hover:bg-neutral-100 hover:text-[#282829]'
                } ${!sidebarOpen ? 'justify-center px-0' : ''}`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                {sidebarOpen && <span className="truncate">{MODULE_LABELS[mod]}</span>}
              </button>
            );
          })}
        </nav>

        {/* Footer Actions inside Sidebar */}
        <div className="p-3 border-t border-neutral-100 space-y-1">
          {hasConfig && (
            <button
              type="button"
              onClick={() => setActiveModule('configuracion')}
              title={!sidebarOpen ? 'Configuración' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeModule === 'configuracion'
                  ? 'bg-[#282829] text-white'
                  : 'text-neutral-600 hover:bg-neutral-100 hover:text-[#282829]'
              } ${!sidebarOpen ? 'justify-center px-0' : ''}`}
            >
              <Settings className="w-[18px] h-[18px] shrink-0" />
              {sidebarOpen && <span>Configuración</span>}
            </button>
          )}

          {activeRole === 'admin' && hasSampleData && (
            <button
              type="button"
              onClick={() => setClearModalOpen(true)}
              title={!sidebarOpen ? 'Borrar datos de muestra' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer whitespace-nowrap ${
                !sidebarOpen ? 'justify-center px-0' : ''
              }`}
            >
              <Trash2 className="w-[18px] h-[18px] shrink-0" />
              {sidebarOpen && <span className="truncate">Borrar datos muestra</span>}
            </button>
          )}

          <button
            type="button"
            onClick={logout}
            title={!sidebarOpen ? 'Cerrar sesión' : undefined}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-[#282829] transition-colors cursor-pointer whitespace-nowrap ${
              !sidebarOpen ? 'justify-center px-0' : ''
            }`}
          >
            <LogOut className="w-[18px] h-[18px] shrink-0" />
            {sidebarOpen && <span>Cerrar sesión</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area with Unified Institutional Header */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Cabecera Institucional Unificada */}
        <header className="sticky top-0 z-30 h-14 sm:h-16 bg-white border-b border-neutral-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={VINDEX_LOGO_URL}
              onError={(e) => {
                e.currentTarget.src = VINDEX_LOGO_FALLBACK;
              }}
              referrerPolicy="no-referrer"
              alt="Vindex Sport"
              className="h-7 sm:h-8 w-auto object-contain shrink-0 lg:hidden"
            />
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-display text-sm sm:text-base font-bold text-[#282829] truncate">
                {MODULE_LABELS[activeModule]}
              </span>
              <span className="text-neutral-300" aria-hidden="true">
                ·
              </span>
              <span className="text-xs sm:text-sm font-medium text-neutral-500 truncate">
                {roleDef.name}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isInstalled && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="min-h-[38px] px-3 sm:px-3.5 py-1.5 rounded-xl bg-[#282829] text-white text-xs sm:text-sm font-medium hover:bg-black transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>Instalar</span>
              </button>
            )}

            <button
              type="button"
              onClick={logout}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs sm:text-sm font-medium text-[#282829] hover:bg-neutral-50 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Cerrar sesión"
            >
              <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">Cerrar sesión</span>
            </button>
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile & Tablet Fixed Bottom Bar */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-neutral-200 pb-safe"
        aria-label="Navegación rápida móvil"
      >
        <div
          className={`grid h-16 items-center ${
            needsMoreSheet
              ? 'grid-cols-4'
              : mobileBarModules.length === 3
                ? 'grid-cols-3'
                : mobileBarModules.length === 2
                  ? 'grid-cols-2'
                  : 'grid-cols-4'
          }`}
        >
          {mobileBarModules.map((mod) => {
            const Icon = MODULE_ICONS[mod];
            const isActive = activeModule === mod;
            return (
              <button
                key={mod}
                type="button"
                onClick={() => {
                  setActiveModule(mod);
                  setMoreSheetOpen(false);
                }}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 px-1 transition-colors cursor-pointer ${
                  isActive ? 'text-[#282829]' : 'text-neutral-400 hover:text-neutral-600'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
                <span className="text-[10px] font-medium leading-none truncate max-w-full px-1">
                  {MODULE_LABELS[mod]}
                </span>
              </button>
            );
          })}

          {needsMoreSheet && (
            <button
              type="button"
              onClick={() => setMoreSheetOpen((prev) => !prev)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 px-1 transition-colors cursor-pointer ${
                moreSheetOpen || extraModules.includes(activeModule)
                  ? 'text-[#282829]'
                  : 'text-neutral-400 hover:text-neutral-600'
              }`}
            >
              <MoreHorizontal className="w-5 h-5" />
              <span className="text-[10px] font-medium leading-none">Módulos</span>
            </button>
          )}
        </div>
      </nav>

      {/* Mobile Bottom Sheet for Extra Modules */}
      {moreSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/45 backdrop-blur-xs"
          onClick={() => setMoreSheetOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-3xl border-t border-neutral-200 p-5 pb-8 max-h-[75vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-neutral-300 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-base font-bold text-[#282829]">
                Módulos de {roleDef.name}
              </h3>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {allowedModules.map((mod) => {
                const Icon = MODULE_ICONS[mod];
                const isActive = activeModule === mod;
                return (
                  <button
                    key={mod}
                    type="button"
                    onClick={() => {
                      setActiveModule(mod);
                      setMoreSheetOpen(false);
                    }}
                    className={`min-h-[48px] flex items-center gap-2.5 px-3.5 py-3 rounded-xl border text-left text-sm font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#282829] text-white border-[#282829]'
                        : 'bg-neutral-50 text-[#282829] border-neutral-200 hover:bg-neutral-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{MODULE_LABELS[mod]}</span>
                  </button>
                );
              })}
            </div>

            {activeRole === 'admin' && hasSampleData && (
              <button
                type="button"
                onClick={() => {
                  setMoreSheetOpen(false);
                  setClearModalOpen(true);
                }}
                className="mt-4 w-full min-h-[46px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm font-medium cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Borrar datos de muestra</span>
              </button>
            )}
          </div>
        </div>
      )}

      <PWAInstallModal
        open={installModalOpen}
        isIOS={isIOS}
        isAndroid={isAndroid}
        onClose={() => setInstallModalOpen(false)}
      />

      <ClearSampleDataModal open={clearModalOpen} onClose={() => setClearModalOpen(false)} />
    </div>
  );
};
