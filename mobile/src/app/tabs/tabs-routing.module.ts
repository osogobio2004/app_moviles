import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { TabsPage } from './tabs.page';
import { COLECCIONES } from '../catalogos/colecciones.config';
import { authGuard } from '../guard/auth.guard';
import { rutasColeccion } from '../catalogos/rutas-coleccion';

const routes: Routes = [{
  path: '',
  component: TabsPage,
  canActivateChild: [authGuard],
  children: [
    { path: 'inicio', loadChildren: () => import('../inicio/inicio.module').then(m => m.InicioPageModule) },
    { path: 'codigo', loadChildren: () => import('../codigo/codigo.module').then(m => m.CodigoPageModule) },
    { path: 'perfil/personalizar', loadChildren: () => import('../personalizar-perfil/personalizar-perfil.module').then(m => m.PersonalizarPerfilPageModule) },
    { path: 'perfil/editar/:id', loadChildren: () => import('../profile-form/profile-form.module').then(m => m.ProfileFormPageModule) },
    { path: 'perfil/editar', loadChildren: () => import('../profile-form/profile-form.module').then(m => m.ProfileFormPageModule) },
    { path: 'perfil', loadChildren: () => import('../profile-view/profile-view.module').then(m => m.ProfileViewPageModule) },
    { path: 'productos/formulario/:id', loadChildren: () => import('../productos-form/productos-form.module').then(m => m.ProductosFormPageModule) },
    { path: 'productos/formulario', loadChildren: () => import('../productos-form/productos-form.module').then(m => m.ProductosFormPageModule) },
    { path: 'productos/detalle/:id', loadChildren: () => import('../productos-view/productos-view.module').then(m => m.ProductosViewPageModule) },
    { path: 'productos/imagen/:id', loadChildren: () => import('../producto-imagen/producto-imagen.module').then(m => m.ProductoImagenPageModule) },
    { path: 'productos', loadChildren: () => import('../productos-list/productos-list.module').then(m => m.ProductosListPageModule) },
    { path: 'pedidos/formulario/:id', loadChildren: () => import('../pedidos-form/pedidos-form.module').then(m => m.PedidosFormPageModule) },
    { path: 'pedidos/formulario', loadChildren: () => import('../pedidos-form/pedidos-form.module').then(m => m.PedidosFormPageModule) },
    { path: 'pedidos/detalle/:id', loadChildren: () => import('../pedidos-view/pedidos-view.module').then(m => m.PedidosViewPageModule) },
    { path: 'pedidos', loadChildren: () => import('../pedidos-list/pedidos-list.module').then(m => m.PedidosListPageModule) },
    { path: 'resumen', loadChildren: () => import('../resumen/resumen.module').then(m => m.ResumenPageModule) },
    ...COLECCIONES.filter(c => c.tabla !== 'pedidos').reduce<Routes>((rutas, c) => [...rutas, ...rutasColeccion('catalogos/' + c.ruta, c.ruta)], []),
    { path: 'misiones/formulario/:id', loadChildren: () => import('../mission-form/mission-form.module').then(m => m.MissionFormPageModule) },
    { path: 'misiones/formulario', loadChildren: () => import('../mission-form/mission-form.module').then(m => m.MissionFormPageModule) },
    { path: 'misiones/detalle/:id', loadChildren: () => import('../mission-view/mission-view.module').then(m => m.MissionViewPageModule) },
    { path: 'misiones', loadChildren: () => import('../mission-list/mission-list.module').then(m => m.MissionListPageModule) },
    { path: 'viajes/formulario/:id', loadChildren: () => import('../journey-form/journey-form.module').then(m => m.JourneyFormPageModule) },
    { path: 'viajes/formulario', loadChildren: () => import('../journey-form/journey-form.module').then(m => m.JourneyFormPageModule) },
    { path: 'viajes/detalle/:id', loadChildren: () => import('../journey-view/journey-view.module').then(m => m.JourneyViewPageModule) },
    { path: 'viajes', loadChildren: () => import('../journey-list/journey-list.module').then(m => m.JourneyListPageModule) },
    { path: 'recuerdos/formulario/:id', loadChildren: () => import('../memory-form/memory-form.module').then(m => m.MemoryFormPageModule) },
    { path: 'recuerdos/formulario', loadChildren: () => import('../memory-form/memory-form.module').then(m => m.MemoryFormPageModule) },
    { path: 'recuerdos/detalle/:id', loadChildren: () => import('../memory-view/memory-view.module').then(m => m.MemoryViewPageModule) },
    { path: 'recuerdos', loadChildren: () => import('../memory-list/memory-list.module').then(m => m.MemoryListPageModule) },
    { path: 'catalogos', redirectTo: 'resumen', pathMatch: 'full' },
    { path: 'tab1', redirectTo: 'inicio', pathMatch: 'full' },
    { path: 'tab2', redirectTo: 'misiones', pathMatch: 'full' },
    { path: 'tab3', redirectTo: 'recuerdos', pathMatch: 'full' },
    { path: '', redirectTo: 'inicio', pathMatch: 'full' }
  ]
}];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class TabsPageRoutingModule {}
