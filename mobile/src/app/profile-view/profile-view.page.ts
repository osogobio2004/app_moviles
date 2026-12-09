import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { LoadingController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';
import { Profile, ProfileService } from '../services/profile';
import { ContextoService, EstadoContexto } from '../services/contexto';
import { ImagenesService } from '../services/imagenes';
import { UnlockService } from '../services/unlock';

@Component({
  selector: 'app-profile-view',
  templateUrl: './profile-view.page.html',
  styleUrls: ['./profile-view.page.scss'],
  standalone: false,
})
export class ProfileViewPage implements OnInit, OnDestroy {
  profile: Profile | null = null;
  companero: Profile | null = null;
  estado: EstadoContexto = this.contexto.valor;
  logros: any[] = [];
  errorMessage: string = '';
  avatarBlobUrl: string = '';
  mensajeAvatar: string = '';

  constructor(
    private route: ActivatedRoute,
    private loading: LoadingController,
    private profileService: ProfileService,
    private contexto: ContextoService,
    private unlockService: UnlockService,
    private imagenesService: ImagenesService
  ) {}

  ngOnInit(): void {}

  ionViewWillEnter(): void {
    void this.loadProfile();
  }

  async loadProfile(): Promise<void> {
    if (this.avatarBlobUrl && this.avatarBlobUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.avatarBlobUrl);
    }
    this.avatarBlobUrl = '';
    this.mensajeAvatar = '';
    this.profile = null;
    this.companero = null;
    this.logros = [];
    this.errorMessage = '';

    const loader = await this.loading.create({
      message: 'Cargando perfil...',
      spinner: 'bubbles',
    });
    await loader.present();

    try {
      this.estado = await this.contexto.recargar();
      const paramId = this.route.snapshot.paramMap.get('id');

      if (paramId) {
        this.profile = await firstValueFrom(this.profileService.detalle(paramId));
      } else {
        this.profile = this.estado.perfil;
      }

      if (!this.profile) {
        this.errorMessage = 'No se encontró el perfil.';
        return;
      }

      if (this.profile.avatar) {
        await this.cargarAvatarBlob(this.profile.avatar);
      }

      if (this.profile.couidfk) {
        const [parejaPerfil, unlocks] = await Promise.all([
          this.profileService.companero(this.profile.couidfk, this.profile.proid),
          this.unlockService.porPareja(this.profile.couidfk),
        ]);
        this.companero = parejaPerfil;
        this.logros = unlocks;
      }
    } catch (error) {
      console.error('Error al cargar el perfil:', error);
      this.errorMessage = 'No fue posible cargar el perfil. Verifica la conexión y los permisos.';
    } finally {
      await loader.dismiss();
    }
  }

  private async cargarAvatarBlob(avatarOrId: string): Promise<void> {
    if (!avatarOrId) return;
    if (avatarOrId.startsWith('http://') || avatarOrId.startsWith('https://')) {
      this.avatarBlobUrl = avatarOrId;
      return;
    }
    try {
      const blob = await this.imagenesService.obtener(avatarOrId);
      if (this.avatarBlobUrl && this.avatarBlobUrl.startsWith('blob:')) {
        URL.revokeObjectURL(this.avatarBlobUrl);
      }
      this.avatarBlobUrl = URL.createObjectURL(blob);
    } catch {
      this.mensajeAvatar = 'No fue posible cargar la imagen del avatar.';
    }
  }

  ngOnDestroy(): void {
    if (this.avatarBlobUrl && this.avatarBlobUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.avatarBlobUrl);
    }
  }
}
