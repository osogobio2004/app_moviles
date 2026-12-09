import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { MemoryFormPage } from './memory-form.page';

const routes: Routes = [
  { path: ':id', component: MemoryFormPage },
  { path: '', component: MemoryFormPage }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class MemoryFormPageRoutingModule {}
