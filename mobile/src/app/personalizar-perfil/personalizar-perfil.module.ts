import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { PersonalizarPerfilPageRoutingModule } from './personalizar-perfil-routing.module';
import { PersonalizarPerfilPage } from './personalizar-perfil.page';

@NgModule({
  imports: [CommonModule, FormsModule, IonicModule, PersonalizarPerfilPageRoutingModule],
  declarations: [PersonalizarPerfilPage],
})
export class PersonalizarPerfilPageModule {}
