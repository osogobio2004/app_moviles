import { Component, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ContextoService, EstadoContexto } from '../services/contexto';
import { ImagenesService } from '../services/imagenes';
import { Memory, MemoryService } from '../services/memory';

@Component({
  selector: 'app-memory-list',
  templateUrl: './memory-list.page.html',
  styleUrls: ['./memory-list.page.scss'],
  standalone: false,
})
export class MemoryListPage implements OnDestroy {
  memories: Memory[] = [];
  estado: EstadoContexto = this.contexto.valor;
  avatarUrl = '';
  private avatarIdCargado = '';
  miniaturas: Record<number, string> = {};

  busqueda: string = '';
  orden: 'fecha' | 'az' | 'favoritos' = 'fecha';
  total: number = 0;
  paginaActual: number = 1;
  porPagina: number = 9;

  constructor(
    private memoryService: MemoryService,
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

  cambiarOrden(valor: 'fecha' | 'az' | 'favoritos'): void {
    this.orden = valor;
    this.paginaActual = 1;
    void this.cargarDatos();
  }

  async cargarDatos(): Promise<void> {
    const couidfk = this.estado.perfil?.couidfk ?? null;
    const soloFavoritos = this.orden === 'favoritos';
    try {
      const [total, lista] = await Promise.all([
        firstValueFrom(this.memoryService.total(this.busqueda, couidfk, soloFavoritos)),
        firstValueFrom(this.memoryService.listado(this.paginaActual, this.porPagina, this.busqueda, couidfk, this.orden)),
      ]);
      this.total = total;
      this.memories = lista;
      this.ajustarPaginaActual();
      void this.cargarMiniaturas(lista);
    } catch {
      this.total = 0;
      this.memories = [];
    }
  }

  private async cargarMiniaturas(lista: Memory[]): Promise<void> {
    this.limpiarMiniaturas();
    await Promise.all(
      lista.map(async (m) => {
        const fileId = m.images?.[0]?.url;
        if (!fileId) return;
        if (fileId.startsWith('http://') || fileId.startsWith('https://')) {
          this.miniaturas[m.memid] = fileId;
          return;
        }
        try {
          const blob = await this.imagenesService.obtener(fileId);
          this.miniaturas[m.memid] = URL.createObjectURL(blob);
        } catch {
          // Si falla una miniatura, la tarjeta sigue mostrando el ícono de cámara
        }
      })
    );
  }

  private limpiarMiniaturas(): void {
    for (const url of Object.values(this.miniaturas)) {
      if (url && url.startsWith('blob:')) URL.revokeObjectURL(url);
    }
    this.miniaturas = {};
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

  async alternarFavorito(event: Event, memory: Memory): Promise<void> {
    event.stopPropagation();
    const nuevo = Boolean(memory.favorite) ? 0 : 1;
    try {
      await firstValueFrom(this.memoryService.actualizar(memory.memid, { favorite: nuevo }));
      memory.favorite = nuevo;
      if (this.orden === 'favoritos' && !nuevo) {
        await this.cargarDatos();
      }
    } catch {
      // No cambiar estado si falló la API
    }
  }

  editar(event: Event, memid: number): void {
    event.stopPropagation();
    void this.router.navigate(['/tabs/recuerdos/formulario', memid]);
  }

  verDetalle(memid: number): void {
    void this.router.navigate(['/tabs/recuerdos/detalle', memid]);
  }

  ngOnDestroy(): void {
    if (this.avatarUrl) URL.revokeObjectURL(this.avatarUrl);
    this.limpiarMiniaturas();
  }
}
