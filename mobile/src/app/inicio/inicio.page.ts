import { Component, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { ActionSheetController } from '@ionic/angular';
import { ContextoService, EstadoContexto } from '../services/contexto';
import { ImagenesService } from '../services/imagenes';

@Component({
  selector: 'app-inicio',
  templateUrl: './inicio.page.html',
  styleUrls: ['./inicio.page.scss'],
  standalone: false,
})
export class InicioPage implements OnDestroy {
  estado: EstadoContexto = this.contexto.valor;
  avatarUrl = '';
  horaTexto = '';
  fechaTexto = '';
  private avatarIdCargado = '';

  constructor(
    private contexto: ContextoService,
    private imagenesService: ImagenesService,
    private actionSheetController: ActionSheetController,
    private router: Router
  ) {}

  async abrirMenuPerfil(): Promise<void> {
    const sheet = await this.actionSheetController.create({
      header: this.estado.perfil?.nickname || 'Perfil',
      buttons: [
        {
          text: 'Abrir Perfil',
          icon: 'person',
          handler: () => {
            void this.router.navigateByUrl('/tabs/perfil');
          },
        },
        {
          text: 'Personalizar Perfil',
          icon: 'color-palette',
          handler: () => {
            void this.router.navigateByUrl('/tabs/perfil/personalizar');
          },
        },
        {
          text: 'Cancelar',
          role: 'cancel',
        },
      ],
    });
    await sheet.present();
  }

  async ionViewWillEnter(): Promise<void> {
    this.actualizarReloj();
    this.estado = await this.contexto.recargar();
    await this.cargarAvatar();
  }

  private actualizarReloj(): void {
    const ahora = new Date();
    this.horaTexto = ahora.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    this.fechaTexto = ahora.toLocaleDateString('es-MX', { weekday: 'short', day: '2-digit' });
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

  ngOnDestroy(): void {
    if (this.avatarUrl) URL.revokeObjectURL(this.avatarUrl);
  }

  irA(ruta: string): void {
    void this.router.navigateByUrl(ruta);
  }
}
