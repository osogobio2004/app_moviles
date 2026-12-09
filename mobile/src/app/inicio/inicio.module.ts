import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { InicioPageRoutingModule } from './inicio-routing.module';
import { InicioPage } from './inicio.page';
import { ToolbarModule } from '../components/toolbar/toolbar.module';

@NgModule({
  imports: [CommonModule, IonicModule, ToolbarModule, InicioPageRoutingModule],
  declarations: [InicioPage],
})
export class InicioPageModule {}
