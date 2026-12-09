import { Component, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertController, LoadingController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';
import { ImagenesService } from '../services/imagenes';
import { Journey, JourneyService } from '../services/journey';

@Component({
  selector: 'app-journey-view',
  templateUrl: './journey-view.page.html',
  styleUrls: ['./journey-view.page.scss'],
  standalone: false,
})
export class JourneyViewPage implements OnDestroy {
  journey: Journey | null = null;
  imagenUrl = '';
  errorMessage: string = '';
  eliminando = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private loading: LoadingController,
    private alertController: AlertController,
    private journeyService: JourneyService,
    private imagenesService: ImagenesService
  ) {}

  getStatusDescription(sta: any): string {
    if (!sta) return 'Sin estado';
    return typeof sta === 'object' && sta.description ? sta.description : String(sta);
  }

  ionViewWillEnter(): void {
    void this.loadJourney();
  }

  async loadJourney(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    if (this.imagenUrl && this.imagenUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.imagenUrl);
    }
    this.imagenUrl = '';
    this.journey = null;
    this.errorMessage = '';

    if (!id) {
      this.errorMessage = 'No se recibió el identificador de la aventura.';
      return;
    }

    const loader = await this.loading.create({
      message: 'Cargando aventura...',
      spinner: 'bubbles',
    });
    await loader.present();

    try {
      this.journey = await firstValueFrom(this.journeyService.detalle(id));
      if (this.journey?.image) {
        if (this.journey.image.startsWith('http://') || this.journey.image.startsWith('https://')) {
          this.imagenUrl = this.journey.image;
        } else {
          try {
            const blob = await this.imagenesService.obtener(this.journey.image);
            this.imagenUrl = URL.createObjectURL(blob);
          } catch {
            this.imagenUrl = '';
          }
        }
      }
    } catch (error) {
      console.error('Error al cargar la aventura:', error);
      this.errorMessage = 'No fue posible cargar la información de la aventura.';
    } finally {
      await loader.dismiss();
    }
  }

  async confirmarEliminar(): Promise<void> {
    if (!this.journey || this.eliminando) return;
    const alerta = await this.alertController.create({
      header: 'Eliminar aventura',
      message: `¿Estás seguro de eliminar "${this.journey.destination}"?`,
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
    if (!this.journey) return;
    this.eliminando = true;
    try {
      await firstValueFrom(this.journeyService.eliminar(this.journey.jouid));
      await this.router.navigateByUrl('/tabs/viajes', { replaceUrl: true });
    } catch {
      this.errorMessage = 'No fue posible eliminar la aventura. Verifica si tiene ubicaciones asociadas.';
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
