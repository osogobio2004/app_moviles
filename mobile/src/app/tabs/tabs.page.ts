import { Component, OnInit } from '@angular/core';
import { ContextoService } from '../services/contexto';

@Component({
  selector: 'app-tabs',
  templateUrl: 'tabs.page.html',
  styleUrls: ['tabs.page.scss'],
  standalone: false,
})
export class TabsPage implements OnInit {
  tienePareja = false;

  constructor(private contexto: ContextoService) {
    this.contexto.estado$.subscribe(estado => {
      this.tienePareja = estado.tienePareja;
    });
  }

  ngOnInit(): void {
    void this.contexto.recargar();
  }
}
