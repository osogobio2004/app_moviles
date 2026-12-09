import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';
import { ProfileService } from '../services/profile';
import { ImagenesService } from '../services/imagenes';
import { ContextoService } from '../services/contexto';

@Component({
  selector: 'app-profile-form',
  templateUrl: './profile-form.page.html',
  styleUrls: ['./profile-form.page.scss'],
  standalone: false,
})
export class ProfileFormPage implements OnInit, OnDestroy {
  proid?: number;
  profileForm!: FormGroup;
  loading: boolean = false;
  saving: boolean = false;

  archivoAvatar: File | null = null;
  avatarId: string | null = null;
  avatarUrl: string = '';
  mensajeAvatar: string = '';

  validationMessages: Record<string, Record<string, string>> = {
    nickname: {
      required: 'El apodo/usuario es obligatorio.',
      maxlength: 'El apodo no puede exceder 50 caracteres.'
    },
    last_name: {
      maxlength: 'El apellido no puede exceder 50 caracteres.'
    },
    birthdate: {
      required: 'La fecha de nacimiento es obligatoria.'
    }
  };

  constructor(
    private formBuilder: FormBuilder,
    private alertController: AlertController,
    private route: ActivatedRoute,
    private router: Router,
    private profileService: ProfileService,
    private imagenesService: ImagenesService,
    private contexto: ContextoService
  ) {}

  get isEdit(): boolean {
    return this.proid !== undefined;
  }

  async ngOnInit(): Promise<void> {
    this.createForm();
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam !== null) {
      const num = Number(idParam);
      if (!Number.isNaN(num)) {
        this.proid = num;
        await this.loadProfile();
      }
    } else if (this.contexto.valor.perfil && this.router.url.includes('/tabs/perfil')) {
      this.proid = this.contexto.valor.perfil.proid;
      await this.loadProfile();
    }
  }

  private createForm(): void {
    const today = new Date().toISOString().substring(0, 10);
    this.profileForm = this.formBuilder.group({
      nickname: ['', [Validators.required, Validators.maxLength(50)]],
      last_name: ['', [Validators.maxLength(50)]],
      birthdate: [today, [Validators.required]],
      gender: [''],
      avatar: ['']
    });
  }

  getError(controlName: string): string {
    const control = this.profileForm.get(controlName);
    if (!control || !control.errors || !(control.touched || control.dirty)) {
      return '';
    }
    const errorType = Object.keys(control.errors)[0];
    return this.validationMessages[controlName]?.[errorType] ?? 'Valor inválido.';
  }

  private async loadProfile(): Promise<void> {
    if (this.proid === undefined) return;
    this.loading = true;
    try {
      const profile = await firstValueFrom(this.profileService.detalle(this.proid));
      const birthdateFormatted = profile.birthdate ? String(profile.birthdate).substring(0, 10) : '';
      this.avatarId = profile.avatar ?? null;
      if (this.avatarId) {
        if (this.avatarId.startsWith('http://') || this.avatarId.startsWith('https://')) {
          this.avatarUrl = this.avatarId;
        } else {
          try {
            const blob = await this.imagenesService.obtener(this.avatarId);
            this.mostrarAvatarBlob(blob);
          } catch {
            this.mensajeAvatar = 'No fue posible cargar el avatar actual.';
          }
        }
      }

      this.profileForm.patchValue({
        nickname: profile.nickname,
        last_name: profile.last_name ?? '',
        birthdate: birthdateFormatted,
        gender: profile.gender ?? '',
        avatar: profile.avatar ?? ''
      });
    } catch (error) {
      console.error('Error al cargar el perfil:', error);
    } finally {
      this.loading = false;
    }
  }

  onAvatarSeleccionada(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.archivoAvatar = input.files?.[0] ?? null;
    if (this.archivoAvatar) {
      this.mensajeAvatar = '';
      this.mostrarAvatarBlob(this.archivoAvatar);
    }
  }

  private mostrarAvatarBlob(archivo: Blob): void {
    if (this.avatarUrl && this.avatarUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.avatarUrl);
    }
    this.avatarUrl = URL.createObjectURL(archivo);
  }

  async saveProfile(): Promise<void> {
    if (this.saving) return;
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    this.saving = true;
    const values = this.profileForm.value;

    try {
      if (this.archivoAvatar) {
        this.avatarId = await this.imagenesService.subir(this.archivoAvatar);
        this.archivoAvatar = null;
      }

      const payload: Record<string, any> = {
        nickname: String(values.nickname).trim(),
        last_name: values.last_name ? String(values.last_name).trim() : null,
        birthdate: values.birthdate,
        gender: values.gender || null,
        avatar: this.avatarId || (values.avatar ? String(values.avatar).trim() : null)
      };

      if (this.isEdit && this.proid !== undefined) {
        await firstValueFrom(this.profileService.actualizar(this.proid, payload));
      } else {
        await firstValueFrom(this.profileService.crear({ ...payload, couidfk: null }));
      }

      await this.contexto.recargar();

      const alerta = await this.alertController.create({
        header: this.isEdit ? 'Perfil actualizado' : 'Perfil creado',
        message: 'Los datos del perfil se guardaron correctamente.',
        buttons: ['Aceptar']
      });
      await alerta.present();
      await alerta.onDidDismiss();

      const destino = this.router.url.includes('/tabs/perfil') ? '/tabs/perfil' : '/profile-list';
      await this.router.navigateByUrl(destino, { replaceUrl: true });
    } catch (error) {
      console.error('Error al guardar el perfil:', error);
      const alerta = await this.alertController.create({
        header: 'Error',
        message: 'No fue posible guardar el perfil.',
        buttons: ['Aceptar']
      });
      await alerta.present();
    } finally {
      this.saving = false;
    }
  }

  ngOnDestroy(): void {
    if (this.avatarUrl && this.avatarUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.avatarUrl);
    }
  }
}
