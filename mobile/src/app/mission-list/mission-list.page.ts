import { Component, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Category, CategoryService } from '../services/category';
import { ContextoService, EstadoContexto } from '../services/contexto';
import { ImagenesService } from '../services/imagenes';
import { MissionService } from '../services/mission';

@Component({
  selector: 'app-mission-list',
  templateUrl: './mission-list.page.html',
  styleUrls: ['./mission-list.page.scss'],
  standalone: false,
})
export class MissionListPage implements OnDestroy {
  missions: any[] = [];
  categorias: Category[] = [];
  categoriaActiva: number | null = null;
  estado: EstadoContexto = this.contexto.valor;
  avatarUrl = '';
  private avatarIdCargado = '';

  busqueda: string = '';
  total: number = 0;
  paginaActual: number = 1;
  porPagina: number = 4;

  constructor(
    private missionService: MissionService,
    private categoryService: CategoryService,
    private contexto: ContextoService,
    private imagenesService: ImagenesService,
    private router: Router
  ) {}

  async ionViewWillEnter(): Promise<void> {
    this.estado = await this.contexto.recargar();
    await Promise.all([this.cargarAvatar(), this.cargarCategorias(), this.cargarDatos()]);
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

  private async cargarCategorias(): Promise<void> {
    try {
      const lista: Category[] = await firstValueFrom(this.categoryService.listado(1, 20, ''));
      this.categorias = lista.filter(c => Boolean(c.is_active));
    } catch {
      this.categorias = [];
    }
  }

  seleccionarCategoria(catid: number | null): void {
    this.categoriaActiva = catid;
    this.paginaActual = 1;
    void this.cargarDatos();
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
        firstValueFrom(this.missionService.total(this.busqueda, couidfk, this.categoriaActiva)),
        firstValueFrom(this.missionService.listado(this.paginaActual, this.porPagina, this.busqueda, couidfk, this.categoriaActiva)),
      ]);
      this.total = total;
      this.missions = lista;
      this.ajustarPaginaActual();
    } catch {
      this.total = 0;
      this.missions = [];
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

  progresoPasos(mission: any): string {
    const pasos: any[] = Array.isArray(mission.steps) ? mission.steps : [];
    if (!pasos.length) return '';
    const hechos = pasos.filter(p => Boolean(p.is_done)).length;
    return `${hechos}/${pasos.length}`;
  }

  colorCategoria(mission: any): string {
    if (mission.catidfk && typeof mission.catidfk === 'object' && mission.catidfk.color_hex) {
      return mission.catidfk.color_hex;
    }
    return '#2dd36f';
  }

  estaCompletada(mission: any): boolean {
    const desc = typeof mission.staidfk === 'object' ? mission.staidfk?.description : '';
    return String(desc).toUpperCase() === 'COMPLETADO';
  }

  verDetalle(misid: number): void {
    void this.router.navigate(['/tabs/misiones/detalle', misid]);
  }

  ngOnDestroy(): void {
    if (this.avatarUrl) URL.revokeObjectURL(this.avatarUrl);
  }
}
