/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppShell } from './components/AppShell';
import { RoleSelector } from './components/RoleSelector';
import { SplashScreen } from './components/SplashScreen';
import { VindexStoreProvider, useVindexStore } from './context/VindexStoreContext';
import { ClientesView } from './modules/ClientesView';
import { ConfiguracionView } from './modules/ConfiguracionView';
import { CosturaEmpaqueView } from './modules/CosturaEmpaqueView';
import { DashboardView } from './modules/DashboardView';
import { DisenoView } from './modules/DisenoView';
import { GastosView } from './modules/GastosView';
import { ImpresoView } from './modules/ImpresoView';
import { PagosView } from './modules/PagosView';
import { PedidosView } from './modules/PedidosView';
import { PorImprimirView } from './modules/PorImprimirView';
import { ProduccionGeneralView } from './modules/ProduccionGeneralView';
import { ProductosView } from './modules/ProductosView';
import { SublimacionCorteView } from './modules/SublimacionCorteView';
import { UsuariosView } from './modules/UsuariosView';
import { VentasPosView } from './modules/VentasPosView';

const ActiveModuleRouter: React.FC = () => {
  const { activeRole, activeModule } = useVindexStore();

  if (!activeRole) {
    return <RoleSelector />;
  }

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return <DashboardView />;
      case 'clientes':
        return <ClientesView />;
      case 'productos':
        return <ProductosView />;
      case 'pedidos':
        return <PedidosView />;
      case 'pagos':
        return <PagosView />;
      case 'ventas':
        return <VentasPosView />;
      case 'usuarios':
        return <UsuariosView />;
      case 'diseno':
        return <DisenoView />;
      case 'por_imprimir':
        return <PorImprimirView />;
      case 'impreso':
        return <ImpresoView />;
      case 'sublimacion_corte':
        return <SublimacionCorteView />;
      case 'produccion_general':
        return <ProduccionGeneralView />;
      case 'costura_empaque':
        return <CosturaEmpaqueView />;
      case 'gastos':
        return <GastosView />;
      case 'configuracion':
        return <ConfiguracionView />;
      default:
        return <DashboardView />;
    }
  };

  return <AppShell>{renderModule()}</AppShell>;
};

export default function App() {
  return (
    <VindexStoreProvider>
      <SplashScreen />
      <ActiveModuleRouter />
    </VindexStoreProvider>
  );
}
