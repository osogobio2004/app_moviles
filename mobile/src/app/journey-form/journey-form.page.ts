import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';
import { ContextoService } from '../services/contexto';
import { ImagenesService } from '../services/imagenes';
import { JourneyLocation, JourneyService } from '../services/journey';
import { StatusService } from '../services/status';

@Component({
  selector: 'app-journey-form',
  templateUrl: './journey-form.page.html',
  styleUrls: ['./journey-form.page.scss'],
  standalone: false
})
export class JourneyFormPage implements OnInit, OnDestroy {
  jouid?: number;
  locidExistente?: number;
  journeyForm!: FormGroup;
  loading: boolean = false;
  saving: boolean = false;

  archivoImagen: File | null = null;
  imagenIdExistente: string | null = null;
  imagenUrl = '';
  mensajeImagen = '';

  validationMessages: Record<string, Record<string, string>> = {
    destination: {
      required: 'El destino es obligatorio.',
      maxlength: 'El destino no puede exceder 255 caracteres.'
    },
    budget: {
      min: 'El presupuesto debe ser mayor o igual a 0.'
    },
    place_name: {
      maxlength: 'La dirección no puede exceder 100 caracteres.'
    },
    planned_day: {
      required: 'La fecha de viaje es obligatoria.'
    }
  };

  constructor(
    private formBuilder: FormBuilder,
    private alertController: AlertController,
    private route: ActivatedRoute,
    private router: Router,
    private journeyService: JourneyService,
    private statusService: StatusService,
    private imagenesService: ImagenesService,
    private contexto: ContextoService
  ) {}

  get isEdit(): boolean {
    return this.jouid !== undefined;
  }

  async ngOnInit(): Promise<void> {
    this.createForm();
    await this.cargarEstadoInicial();

    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam !== null) {
      const num = Number(idParam);
      if (!Number.isNaN(num)) {
        this.jouid = num;
        await this.loadJourney();
      }
    }
  }

  private createForm(): void {
    const hoy = new Date().toISOString().substring(0, 10);
    this.journeyForm = this.formBuilder.group({
      destination: ['', [Validators.required, Validators.maxLength(255)]],
      budget: [0, [Validators.min(0)]],
      place_name: ['', [Validators.maxLength(100)]],
      latitude: [''],
      longitude: [''],
      planned_day: [hoy, [Validators.required]],
      note: [''],
      staidfk: [1]
    });
  }

  private async cargarEstadoInicial(): Promise<void> {
    try {
      const estados: any[] = await firstValueFrom(this.statusService.listado(1, 20, ''));
      const pendiente = estados.find(e => String(e.description).toUpperCase() === 'PENDIENTE');
      if (pendiente) {
        this.journeyForm.patchValue({ staidfk: pendiente.staid });
      }
    } catch {
      // Mantiene 1 por defecto
    }
  }

  getError(controlName: string): string {
    const control = this.journeyForm.get(controlName);
    if (!control || !control.errors || !(control.touched || control.dirty)) {
      return '';
    }
    const errorType = Object.keys(control.errors)[0];
    return this.validationMessages[controlName]?.[errorType] ?? 'Valor inválido.';
  }

  private async loadJourney(): Promise<void> {
    if (this.jouid === undefined) return;
    this.loading = true;
    try {
      const journey = await firstValueFrom(this.journeyService.detalle(this.jouid));
      const plannedStr = journey.planned_day ? String(journey.planned_day).substring(0, 10) : '';
      const staId = typeof journey.staidfk === 'object' && journey.staidfk?.staid
        ? journey.staidfk.staid
        : Number(journey.staidfk || 1);

      const loc = journey.locations?.[0];
      this.locidExistente = loc?.locid;

      this.imagenIdExistente = journey.image ?? null;
      if (this.imagenIdExistente) {
        try {
          const blob = await this.imagenesService.obtener(this.imagenIdExistente);
          this.mostrarPreview(blob);
        } catch {
          this.mensajeImagen = 'No se pudo cargar la foto actual.';
        }
      }

      this.journeyForm.patchValue({
        destination: journey.destination || '',
        budget: journey.budget ?? 0,
        place_name: loc?.place_name ?? '',
        latitude: loc?.latitude ?? '',
        longitude: loc?.longitude ?? '',
        planned_day: plannedStr,
        note: journey.note ?? '',
        staidfk: staId
      });
    } catch (error) {
      console.error('Error al cargar aventura:', error);
    } finally {
      this.loading = false;
    }
  }

  onImagenSeleccionada(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.archivoImagen = input.files?.[0] ?? null;
    if (this.archivoImagen) {
      this.mensajeImagen = '';
      this.mostrarPreview(this.archivoImagen);
    }
  }

  private mostrarPreview(archivo: Blob): void {
    if (this.imagenUrl && this.imagenUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.imagenUrl);
    }
    this.imagenUrl = URL.createObjectURL(archivo);
  }

  async saveJourney(): Promise<void> {
    if (this.saving) return;
    if (this.journeyForm.invalid) {
      this.journeyForm.markAllAsTouched();
      return;
    }

    const couidfk = this.contexto.valor.perfil?.couidfk;
    if (!couidfk) {
      const alerta = await this.alertController.create({
        header: 'Sin pareja',
        message: 'Debes vincularte con tu pareja antes de crear aventuras.',
        buttons: ['Aceptar']
      });
      await alerta.present();
      return;
    }

    this.saving = true;
    const v = this.journeyForm.value;

    try {
      let fileId = this.imagenIdExistente;
      if (this.archivoImagen) {
        fileId = await this.imagenesService.subir(this.archivoImagen);
        this.archivoImagen = null;
        this.imagenIdExistente = fileId;
      }

      const cabecera: Record<string, any> = {
        destination: String(v.destination).trim(),
        budget: Number(v.budget || 0),
        planned_day: v.planned_day,
        note: v.note ? String(v.note).trim() : null,
        image: fileId || null,
        couidfk,
        staidfk: Number(v.staidfk || 1)
      };

      if (fileId && !this.isEdit) {
        cabecera['visited_at'] = new Date().toISOString().slice(0, 19).replace('T', ' ');
      }

      const placeName = String(v.place_name ?? '').trim();
      let ubicacion: JourneyLocation | null = null;
      if (placeName || v.latitude !== '' || v.longitude !== '') {
        ubicacion = {
          ...(this.locidExistente ? { locid: this.locidExistente } : {}),
          place_name: placeName || String(v.destination).trim(),
          latitude: v.latitude !== '' && v.latitude !== null ? Number(v.latitude) : null,
          longitude: v.longitude !== '' && v.longitude !== null ? Number(v.longitude) : null
        };
      }

      await this.journeyService.guardarConUbicacion(cabecera, ubicacion, this.jouid);

      const alert = await this.alertController.create({
        header: this.isEdit ? 'Aventura actualizada' : 'Aventura creada',
        message: this.isEdit ? 'La aventura se actualizó correctamente.' : 'La aventura se registró en el tablero.',
        buttons: ['Aceptar']
      });
      await alert.present();
      await alert.onDidDismiss();

      await this.router.navigateByUrl('/tabs/viajes', { replaceUrl: true });
    } catch (error) {
      console.error('Error al guardar aventura:', error);
      const alert = await this.alertController.create({
        header: 'Error',
        message: 'No fue posible guardar la aventura.',
        buttons: ['Aceptar']
      });
      await alert.present();
    } finally {
      this.saving = false;
    }
  }

  ngOnDestroy(): void {
    if (this.imagenUrl && this.imagenUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.imagenUrl);
    }
  }
}
