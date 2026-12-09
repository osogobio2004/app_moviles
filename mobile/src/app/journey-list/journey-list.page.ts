import { Component, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ContextoService, EstadoContexto } from '../services/contexto';
import { ImagenesService } from '../services/imagenes';
import { Journey, JourneyService } from '../services/journey';

@Component({
  selector: 'app-journey-list',
  templateUrl: './journey-list.page.html',
  styleUrls: ['./journey-list.page.scss'],
  standalone: false,
})
export class JourneyListPage implements OnDestroy {
  journeys: Journey[] = [];
  estado: EstadoContexto = this.contexto.valor;
  avatarUrl = '';
  private avatarIdCargado = '';

  busqueda: string = '';
  total: number = 0;
  paginaActual: number = 1;
  porPagina: number = 6;

  constructor(
    private journeyService: JourneyService,
    private contexto: ContextoService,
    private imagenesService: ImagenesService,
    private router: Router
  ) {}

  async ionViewWillEnter(): Promise<void> {
    this.estado = await this.contexto.recargar();
    await Promise.all([this.cargarAvatar(), this.cargarDatos()]);
  }

  private async cargarAvatar(): Promise<void> {
    const avatarId = this.estado.perfil?.avatar ?? '';
    if (!avatarId || avatarId === this.avatarIdCargado) return;
    try {
      const blob = await this.imagenesService.obtener(avatarId);
      if (this.avatarUrl) URL.revokeObjectURL(this.avatarUrl);
      this.avatarUrl = URL.createObjectURL(blob);
      this.avatarIdCargado = avatarId;
    } catch {
      this.avatarUrl = '';
    }
  }

  async handleInput(event: CustomEvent<{ value?: string | null }>): Promise<void> {
    this.busqueda = event.detail.value ?? '';
    this.paginaActual = 1;
    await this.cargarDatos();
  }

  async cargarDatos(): Promise<void> {
    const couidfk = this.estado.perfil?.couidfk ?? null;
    try {
      const [total, lista] = await Promise.all([
        firstValueFrom(this.journeyService.total(this.busqueda, couidfk)),
        firstValueFrom(this.journeyService.listado(this.paginaActual, this.porPagina, this.busqueda, couidfk)),
      ]);
      this.total = total;
      this.journeys = lista;
      this.ajustarPaginaActual();
    } catch {
      this.total = 0;
      this.journeys = [];
    }
  }

  private ajustarPaginaActual(): void {
    const totalPaginas = Math.ceil(this.total / this.porPagina);
    if (totalPaginas === 0) {
      this.paginaActual = 1;
      return;
    }
    if (this.paginaActual > totalPaginas) {
      this.paginaActual = totalPaginas;
    }
  }

  async cambiarPagina(pagina: number): Promise<void> {
    this.paginaActual = pagina;
    await this.cargarDatos();
  }

  verDetalle(jouid: number): void {
    void this.router.navigate(['/tabs/viajes/detalle', jouid]);
  }

  ngOnDestroy(): void {
    if (this.avatarUrl) URL.revokeObjectURL(this.avatarUrl);
  }
}
