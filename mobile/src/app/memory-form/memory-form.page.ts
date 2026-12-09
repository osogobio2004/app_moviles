import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';
import { ContextoService } from '../services/contexto';
import { ImagenesService } from '../services/imagenes';
import { ImagesService } from '../services/images';
import { MemoryGuardar, MemoryService } from '../services/memory';
import { Tag, TagService } from '../services/tag';

@Component({
  selector: 'app-memory-form',
  templateUrl: './memory-form.page.html',
  styleUrls: ['./memory-form.page.scss'],
  standalone: false
})
export class MemoryFormPage implements OnInit, OnDestroy {
  memid?: number;

  tagsDisponibles: Tag[] = [];
  enlacesTags: { id: number; tagId: number }[] = [];
  mensajeTags: string = '';

  archivoImagen: File | null = null;
  imagenUrl = '';
  imagenIdExistente: string | null = null;
  imaidExistente?: number;
  mensajeImagen = '';

  memoryForm!: FormGroup;
  loading: boolean = false;
  saving: boolean = false;

  validationMessages: Record<string, Record<string, string>> = {
    title: {
      required: 'El título del recuerdo es obligatorio.',
      maxlength: 'El título no puede superar 100 caracteres.'
    },
    note: {
      maxlength: 'La nota no puede superar 1000 caracteres.'
    },
    captured_at: {
      required: 'La fecha del recuerdo es obligatoria.'
    }
  };

  constructor(
    private formBuilder: FormBuilder,
    private alertController: AlertController,
    private route: ActivatedRoute,
    private router: Router,
    private memoryService: MemoryService,
    private tagService: TagService,
    private imagenesService: ImagenesService,
    private imagesService: ImagesService,
    private contexto: ContextoService
  ) {}

  get isEdit(): boolean {
    return this.memid !== undefined;
  }

  get tagsFA(): FormArray {
    return this.memoryForm.get('tags') as FormArray;
  }

  agregarTag(): void {
    this.tagsFA.push(new FormControl(null, Validators.required));
  }

  eliminarTag(indice: number): void {
    this.tagsFA.removeAt(indice);
  }

  async ngOnInit(): Promise<void> {
    this.createForm();
    await this.cargarTags();

    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam !== null) {
      const num = Number(idParam);
      if (!Number.isNaN(num)) {
        this.memid = num;
        await this.loadMemory();
      }
    }
  }

  private createForm(): void {
    const now = new Date().toISOString().slice(0, 16);
    this.memoryForm = this.formBuilder.group({
      title: ['', [Validators.required, Validators.maxLength(100)]],
      note: ['', [Validators.maxLength(1000)]],
      captured_at: [now, [Validators.required]],
      favorite: [false]
    });
    this.memoryForm.addControl('tags', this.formBuilder.array([]));
  }

  private async cargarTags(): Promise<void> {
    try {
      this.tagsDisponibles = await firstValueFrom(this.tagService.listado(1, 100));
    } catch {
      this.mensajeTags = 'No fue posible consultar las etiquetas.';
    }
  }

  getError(controlName: string): string {
    const control = this.memoryForm.get(controlName);
    if (!control || !control.errors || !(control.touched || control.dirty)) {
      return '';
    }
    const errorType = Object.keys(control.errors)[0];
    return this.validationMessages[controlName]?.[errorType] ?? 'Valor inválido.';
  }

  private async loadMemory(): Promise<void> {
    if (this.memid === undefined) return;

    this.loading = true;
    try {
      const memory = await firstValueFrom(this.memoryService.detalle(this.memid));
      const capturedStr = memory.captured_at ? String(memory.captured_at).slice(0, 16) : '';

      this.enlacesTags = (memory.tags ?? []).map(enlace => ({
        id: enlace.labid,
        tagId: enlace.tagidfk?.tagid ?? (enlace.tagidfk as any)
      }));
      this.tagsFA.clear();
      for (const enlace of this.enlacesTags) {
        this.tagsFA.push(new FormControl(enlace.tagId, Validators.required));
      }

      const primeraImg = memory.images?.[0];
      if (primeraImg?.url) {
        this.imaidExistente = primeraImg.imaid;
        this.imagenIdExistente = primeraImg.url;
        try {
          const blob = await this.imagenesService.obtener(primeraImg.url);
          this.mostrarPreview(blob);
        } catch {
          this.mensajeImagen = 'No se pudo cargar la imagen actual.';
        }
      }

      this.memoryForm.patchValue({
        title: memory.title || '',
        note: memory.note || '',
        captured_at: capturedStr,
        favorite: Boolean(memory.favorite)
      });
    } catch (error) {
      console.error('Error al cargar el recuerdo:', error);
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

  async saveMemory(): Promise<void> {
    if (this.saving) return;
    if (this.memoryForm.invalid) {
      this.memoryForm.markAllAsTouched();
      return;
    }

    const couidfk = this.contexto.valor.perfil?.couidfk;
    if (!couidfk) {
      const alerta = await this.alertController.create({
        header: 'Sin pareja',
        message: 'Debes vincularte con tu pareja antes de crear recuerdos.',
        buttons: ['Aceptar']
      });
      await alerta.present();
      return;
    }

    this.saving = true;
    const values = this.memoryForm.value;
    const fechaSql = String(values.captured_at).replace('T', ' ').slice(0, 19);
    const capturedAtFinal = fechaSql.length === 16 ? `${fechaSql}:00` : fechaSql;

    const memory: MemoryGuardar = {
      title: String(values.title).trim(),
      note: String(values.note ?? '').trim(),
      captured_at: capturedAtFinal,
      favorite: values.favorite ? 1 : 0,
      couidfk
    };

    const ids = [...new Set(this.tagsFA.value.map(Number).filter(Boolean))] as number[];
    if (this.isEdit) {
      const anteriores = new Set(this.enlacesTags.map(e => e.tagId));
      memory.tags = {
        create: ids.filter(id => !anteriores.has(id)).map(id => ({ tagidfk: id })),
        delete: this.enlacesTags.filter(e => !ids.includes(e.tagId)).map(e => e.id)
      };
    } else if (ids.length) {
      memory.tags = ids.map(id => ({ tagidfk: id }));
    }

    try {
      let fileId = this.imagenIdExistente;
      if (this.archivoImagen) {
        fileId = await this.imagenesService.subir(this.archivoImagen);
        this.archivoImagen = null;
        this.imagenIdExistente = fileId;
      }

      let guardado: any;
      if (this.isEdit && this.memid !== undefined) {
        guardado = await firstValueFrom(this.memoryService.actualizar(this.memid, memory));
      } else {
        guardado = await firstValueFrom(this.memoryService.crear(memory));
      }

      const memIdFinal = guardado?.memid ?? this.memid;
      if (fileId && memIdFinal) {
        const hoy = new Date().toISOString().slice(0, 10);
        if (this.imaidExistente) {
          await firstValueFrom(this.imagesService.actualizar(this.imaidExistente, { url: fileId, date: hoy }));
        } else {
          await firstValueFrom(this.imagesService.crear({ url: fileId, date: hoy, memidfk: memIdFinal }));
        }
      }

      const alert = await this.alertController.create({
        header: this.isEdit ? 'Recuerdo actualizado' : 'Recuerdo creado',
        message: this.isEdit ? 'El recuerdo se actualizó correctamente.' : 'El recuerdo se guardó correctamente.',
        buttons: ['Aceptar']
      });
      await alert.present();
      await alert.onDidDismiss();

      await this.router.navigateByUrl('/tabs/recuerdos', { replaceUrl: true });
    } catch (error) {
      console.error('Error al guardar el recuerdo:', error);
      const alert = await this.alertController.create({
        header: 'Error',
        message: 'No fue posible guardar el recuerdo.',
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
