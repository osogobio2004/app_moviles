import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { CodigoPageRoutingModule } from './codigo-routing.module';
import { CodigoPage } from './codigo.page';
import { ToolbarModule } from '../components/toolbar/toolbar.module';

@NgModule({
  imports: [CommonModule, ReactiveFormsModule, IonicModule, ToolbarModule, CodigoPageRoutingModule],
  declarations: [CodigoPage],
})
export class CodigoPageModule {}
