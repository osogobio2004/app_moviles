import { Component, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';
import { Category, CategoryService } from '../services/category';
import { ContextoService } from '../services/contexto';
import { MissionSave, MissionService } from '../services/mission';
import { StatusService } from '../services/status';

@Component({
  selector: 'app-mission-form',
  templateUrl: './mission-form.page.html',
  styleUrls: ['./mission-form.page.scss'],
  standalone: false
})
export class MissionFormPage implements OnInit {
  misid?: number;
  missionForm!: FormGroup;
  categorias: Category[] = [];
  estados: any[] = [];
  anterioresPasos: number[] = [];
  loading: boolean = false;
  saving: boolean = false;

  validationMessages: Record<string, Record<string, string>> = {
    title: {
      required: 'El título de la misión es obligatorio.',
      maxlength: 'El título no puede superar 45 caracteres.'
    },
    deadline: {
      required: 'La fecha límite es obligatoria.'
    },
    catidfk: {
      required: 'Selecciona una categoría.',
      min: 'Selecciona una categoría válida.'
    }
  };

  constructor(
    private formBuilder: FormBuilder,
    private alertController: AlertController,
    private route: ActivatedRoute,
    private router: Router,
    private missionService: MissionService,
    private categoryService: CategoryService,
    private statusService: StatusService,
    private contexto: ContextoService
  ) {}

  get isEdit(): boolean {
    return this.misid !== undefined;
  }

  get pasosFA(): FormArray {
    return this.missionForm.get('steps') as FormArray;
  }

  async ngOnInit(): Promise<void> {
    this.createForm();
    await this.cargarCatalogos();

    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam !== null) {
      const num = Number(idParam);
      if (!Number.isNaN(num)) {
        this.misid = num;
        await this.loadMission();
      }
    }
  }

  private createForm(): void {
    const hoy = new Date().toISOString().substring(0, 10);
    this.missionForm = this.formBuilder.group({
      title: ['', [Validators.required, Validators.maxLength(45)]],
      details: [''],
      deadline: [hoy, [Validators.required]],
      catidfk: [null, [Validators.required, Validators.min(1)]],
      staidfk: [1],
      steps: this.formBuilder.array([])
    });
  }

  private async cargarCatalogos(): Promise<void> {
    try {
      const [cats, stas] = await Promise.all([
        firstValueFrom(this.categoryService.listado(1, 50, '')),
        firstValueFrom(this.statusService.listado(1, 20, ''))
      ]);
      this.categorias = cats.filter((c: Category) => Boolean(c.is_active));
      this.estados = stas;
      if (!this.isEdit && this.categorias.length) {
        this.missionForm.patchValue({ catidfk: this.categorias[0].catid });
      }
      const pendiente = stas.find((s: any) => String(s.description).toUpperCase() === 'PENDIENTE');
      if (pendiente && !this.isEdit) {
        this.missionForm.patchValue({ staidfk: pendiente.staid });
      }
    } catch {
      this.categorias = [];
    }
  }

  agregarPaso(paso?: { steid?: number; instruction?: string; is_done?: number | boolean }): void {
    this.pasosFA.push(
      this.formBuilder.group({
        steid: [paso?.steid ?? 0],
        instruction: [paso?.instruction ?? '', [Validators.required, Validators.maxLength(255)]],
        is_done: [Boolean(paso?.is_done)]
      })
    );
  }

  quitarPaso(index: number): void {
    this.pasosFA.removeAt(index);
  }

  getError(controlName: string): string {
    const control = this.missionForm.get(controlName);
    if (!control || !control.errors || !(control.touched || control.dirty)) {
      return '';
    }
    const errorType = Object.keys(control.errors)[0];
    return this.validationMessages[controlName]?.[errorType] ?? 'Valor inválido.';
  }

  private async loadMission(): Promise<void> {
    if (this.misid === undefined) return;
    this.loading = true;
    try {
      const mission = await firstValueFrom(this.missionService.detalle(this.misid));
      const deadlineStr = mission.deadline ? String(mission.deadline).substring(0, 10) : '';

      this.missionForm.patchValue({
        title: mission.title || '',
        details: mission.details || '',
        deadline: deadlineStr,
        catidfk: typeof mission.catidfk === 'object' ? mission.catidfk.catid : mission.catidfk,
        staidfk: typeof mission.staidfk === 'object' ? mission.staidfk.staid : mission.staidfk
      });

      const pasos: any[] = Array.isArray(mission.steps) ? mission.steps : [];
      pasos.sort((a, b) => Number(a.order_num ?? 0) - Number(b.order_num ?? 0));
      this.anterioresPasos = pasos.map(p => p.steid).filter(Boolean);
      this.pasosFA.clear();
      for (const p of pasos) {
        this.agregarPaso(p);
      }
    } catch (error) {
      console.error('Error al cargar misión:', error);
    } finally {
      this.loading = false;
    }
  }

  async saveMission(): Promise<void> {
    if (this.saving) return;
    if (this.missionForm.invalid) {
      this.missionForm.markAllAsTouched();
      return;
    }

    const couidfk = this.contexto.valor.perfil?.couidfk;
    if (!couidfk) {
      const alerta = await this.alertController.create({
        header: 'Sin pareja',
        message: 'Debes vincularte con tu pareja antes de crear misiones.',
        buttons: ['Aceptar']
      });
      await alerta.present();
      return;
    }

    this.saving = true;
    const v = this.missionForm.getRawValue();
    const fecha = String(v.deadline).length === 10 ? `${v.deadline} 23:59:59` : v.deadline;

    const cabecera: MissionSave = {
      title: String(v.title).trim(),
      details: String(v.details ?? '').trim(),
      deadline: fecha,
      catidfk: Number(v.catidfk),
      staidfk: Number(v.staidfk || 1),
      couidfk
    };

    const pasos = (v.steps as any[]).map((p, idx) => ({
      ...(p.steid ? { steid: Number(p.steid) } : {}),
      instruction: String(p.instruction).trim(),
      order_num: idx + 1,
      is_done: p.is_done ? 1 : 0
    }));

    try {
      await this.missionService.guardarConPasos(cabecera, pasos, this.misid, this.anterioresPasos);

      const alert = await this.alertController.create({
        header: this.isEdit ? 'Misión actualizada' : 'Misión creada',
        message: this.isEdit ? 'La misión se actualizó correctamente.' : 'La misión fue creada correctamente.',
        buttons: ['Aceptar']
      });
      await alert.present();
      await alert.onDidDismiss();

      await this.router.navigateByUrl('/tabs/misiones', { replaceUrl: true });
    } catch (error) {
      console.error('Error al guardar misión:', error);
      const alert = await this.alertController.create({
        header: 'Error',
        message: 'No fue posible guardar la misión. Verifica los permisos y campos.',
        buttons: ['Aceptar']
      });
      await alert.present();
    } finally {
      this.saving = false;
    }
  }
}
