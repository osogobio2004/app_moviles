import { Component, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertController, LoadingController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';
import { ImagenesService } from '../services/imagenes';
import { Memory, MemoryService } from '../services/memory';

@Component({
  selector: 'app-memory-view',
  templateUrl: './memory-view.page.html',
  styleUrls: ['./memory-view.page.scss'],
  standalone: false,
})
export class MemoryViewPage implements OnDestroy {
  memory: Memory | null = null;
  imagenUrl = '';
  errorMessage: string = '';
  eliminando = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private loading: LoadingController,
    private alertController: AlertController,
    private memoryService: MemoryService,
    private imagenesService: ImagenesService
  ) {}

  ionViewWillEnter(): void {
    void this.loadMemory();
  }

  async loadMemory(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    if (this.imagenUrl && this.imagenUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.imagenUrl);
    }
    this.imagenUrl = '';
    this.memory = null;
    this.errorMessage = '';

    if (!id) {
      this.errorMessage = 'No se recibió el identificador del recuerdo.';
      return;
    }

    const loader = await this.loading.create({
      message: 'Cargando recuerdo...',
      spinner: 'bubbles',
    });
    await loader.present();

    try {
      this.memory = await firstValueFrom(this.memoryService.detalle(id));
      const fileId = this.memory?.images?.[0]?.url;
      if (fileId) {
        if (fileId.startsWith('http://') || fileId.startsWith('https://')) {
          this.imagenUrl = fileId;
        } else {
          try {
            const blob = await this.imagenesService.obtener(fileId);
            this.imagenUrl = URL.createObjectURL(blob);
          } catch {
            this.imagenUrl = '';
          }
        }
      }
    } catch (error) {
      console.error('Error al cargar el recuerdo:', error);
      this.errorMessage = 'No fue posible cargar el recuerdo.';
    } finally {
      await loader.dismiss();
    }
  }

  async confirmarEliminar(): Promise<void> {
    if (!this.memory || this.eliminando) return;
    const alerta = await this.alertController.create({
      header: 'Eliminar recuerdo',
      message: `¿Estás seguro de eliminar "${this.memory.title || 'este recuerdo'}"?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: () => {
            void this.eliminar();
          },
        },
      ],
    });
    await alerta.present();
  }

  private async eliminar(): Promise<void> {
    if (!this.memory) return;
    this.eliminando = true;
    try {
      await firstValueFrom(this.memoryService.eliminar(this.memory.memid));
      await this.router.navigateByUrl('/tabs/recuerdos', { replaceUrl: true });
    } catch {
      this.errorMessage = 'No fue posible eliminar el recuerdo. Revisa si tiene imágenes o etiquetas asociadas.';
    } finally {
      this.eliminando = false;
    }
  }

  ngOnDestroy(): void {
    if (this.imagenUrl && this.imagenUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.imagenUrl);
    }
  }
}
