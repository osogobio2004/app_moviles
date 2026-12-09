import { Component, OnDestroy } from '@angular/core';
import { ContextoService } from '../services/contexto';
import { ImagenesService } from '../services/imagenes';
import { InventoryService } from '../services/inventory';

@Component({
  selector: 'app-personalizar-perfil',
  templateUrl: './personalizar-perfil.page.html',
  styleUrls: ['./personalizar-perfil.page.scss'],
  standalone: false,
})
export class PersonalizarPerfilPage implements OnDestroy {
  pestana: 'frame' | 'theme' | 'badge' = 'frame';
  inventario: any[] = [];
  avatarUrl = '';
  cargando = false;
  mensaje = '';

  constructor(
    private contexto: ContextoService,
    private inventoryService: InventoryService,
    private imagenesService: ImagenesService
  ) {}

  async ionViewWillEnter(): Promise<void> {
    await this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando = true;
    this.mensaje = '';
    try {
      const estado = await this.contexto.recargar();
      if (estado.perfil?.avatar) {
        await this.cargarAvatar(estado.perfil.avatar);
      }
      if (estado.perfil?.couidfk) {
        this.inventario = await this.inventoryService.porPareja(estado.perfil.couidfk);
      } else {
        this.inventario = [];
      }
    } catch {
      this.mensaje = 'No se pudo cargar tu inventario de recompensas.';
    } finally {
      this.cargando = false;
    }
  }

  private async cargarAvatar(avatarId: string): Promise<void> {
    if (avatarId.startsWith('http://') || avatarId.startsWith('https://')) {
      this.avatarUrl = avatarId;
      return;
    }
    try {
      const blob = await this.imagenesService.obtener(avatarId);
      if (this.avatarUrl && this.avatarUrl.startsWith('blob:')) {
        URL.revokeObjectURL(this.avatarUrl);
      }
      this.avatarUrl = URL.createObjectURL(blob);
    } catch {
      this.avatarUrl = '';
    }
  }

  get filtrados(): any[] {
    return this.inventario.filter(item => item.rewidfk?.item_type === this.pestana);
  }

  async alternarEquipado(item: any): Promise<void> {
    const nuevoEstado = !Boolean(item.is_equipped);
    try {
      await this.inventoryService.equipar(item.invid, nuevoEstado);
      item.is_equipped = nuevoEstado ? 1 : 0;
    } catch {
      this.mensaje = 'No se pudo actualizar el elemento equipado.';
    }
  }

  ngOnDestroy(): void {
    if (this.avatarUrl && this.avatarUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.avatarUrl);
    }
  }
}
