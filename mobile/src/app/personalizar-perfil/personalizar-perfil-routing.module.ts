import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { PersonalizarPerfilPage } from './personalizar-perfil.page';

const routes: Routes = [{ path: '', component: PersonalizarPerfilPage }];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class PersonalizarPerfilPageRoutingModule {}
