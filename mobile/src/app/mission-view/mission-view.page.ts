import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertController, LoadingController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';
import { ContextoService } from '../services/contexto';
import { CoupleService } from '../services/couple';
import { MissionService } from '../services/mission';
import { StatusService } from '../services/status';
import { StepService } from '../services/step';

@Component({
  selector: 'app-mission-view',
  templateUrl: './mission-view.page.html',
  styleUrls: ['./mission-view.page.scss'],
  standalone: false,
})
export class MissionViewPage {
  mission: any = null;
  pasos: any[] = [];
  errorMessage: string = '';
  procesando = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private loading: LoadingController,
    private alertController: AlertController,
    private missionService: MissionService,
    private stepService: StepService,
    private statusService: StatusService,
    private coupleService: CoupleService,
    private contexto: ContextoService
  ) {}

  getCategoryName(cat: any): string {
    if (!cat) return '';
    return typeof cat === 'object' && cat.name ? cat.name : String(cat);
  }

  getCategoryXp(cat: any): number {
    return typeof cat === 'object' && cat.xp_value ? Number(cat.xp_value) : 0;
  }

  getStatusDescription(sta: any): string {
    if (!sta) return '';
    return typeof sta === 'object' && sta.description ? sta.description : String(sta);
  }

  get estaCompletada(): boolean {
    return this.getStatusDescription(this.mission?.staidfk).toUpperCase() === 'COMPLETADO';
  }

  ionViewWillEnter(): void {
    void this.loadMission();
  }

  async loadMission(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    this.mission = null;
    this.pasos = [];
    this.errorMessage = '';

    if (!id) {
      this.errorMessage = 'No se recibió el ID de la misión.';
      return;
    }

    const loader = await this.loading.create({
      message: 'Cargando misión...',
      spinner: 'bubbles',
    });
    await loader.present();

    try {
      this.mission = await firstValueFrom(this.missionService.detalle(id));
      const lista = Array.isArray(this.mission?.steps) ? [...this.mission.steps] : [];
      lista.sort((a, b) => Number(a.order_num ?? 0) - Number(b.order_num ?? 0));
      this.pasos = lista;
    } catch (error) {
      console.error('Error al cargar misión:', error);
      this.errorMessage = 'No se pudo cargar la misión. Verifica la conexión y el ID.';
    } finally {
      await loader.dismiss();
    }
  }

  async togglePaso(paso: any): Promise<void> {
    if (this.procesando) return;
    const nuevoValor = Boolean(paso.is_done) ? 0 : 1;
    try {
      await firstValueFrom(this.stepService.actualizar(paso.steid, { is_done: nuevoValor }));
      paso.is_done = nuevoValor;
    } catch {
      this.errorMessage = 'No se pudo actualizar el estado del paso.';
    }
  }

  async completarMision(): Promise<void> {
    if (!this.mission || this.estaCompletada || this.procesando) return;
    this.procesando = true;
    try {
      const estados: any[] = await firstValueFrom(this.statusService.listado(1, 20, ''));
      const completado = estados.find(e => String(e.description).toUpperCase() === 'COMPLETADO');
      if (!completado) {
        this.errorMessage = 'No se encontró el estado COMPLETADO en el catálogo.';
        return;
      }

      await firstValueFrom(
        this.missionService.actualizar(this.mission.misid, { staidfk: completado.staid })
      );

      const xpGanada = this.getCategoryXp(this.mission.catidfk);
      const pareja = this.contexto.valor.pareja;
      if (pareja && xpGanada > 0) {
        const nuevoTotal = Number(pareja.total_xp ?? 0) + xpGanada;
        const ahoraSql = new Date().toISOString().slice(0, 19).replace('T', ' ');
        await firstValueFrom(
          this.coupleService.actualizar(pareja.couid, {
            total_xp: nuevoTotal,
            last_interaction: ahoraSql,
          })
        );
      }

      await this.contexto.recargar();
      await this.loadMission();

      const alerta = await this.alertController.create({
        header: '¡Misión completada!',
        message: xpGanada > 0
          ? `Has ganado +${xpGanada} XP para tu pareja.`
          : 'La misión se marcó como completada.',
        buttons: ['Genial'],
      });
      await alerta.present();
    } catch {
      this.errorMessage = 'No se pudo completar la misión.';
    } finally {
      this.procesando = false;
    }
  }

  async confirmarEliminar(): Promise<void> {
    if (!this.mission) return;
    const alerta = await this.alertController.create({
      header: 'Eliminar misión',
      message: `¿Estás seguro de eliminar "${this.mission.title}"?`,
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
    if (!this.mission) return;
    this.procesando = true;
    try {
      await firstValueFrom(this.missionService.eliminar(this.mission.misid));
      await this.router.navigateByUrl('/tabs/misiones', { replaceUrl: true });
    } catch {
      this.errorMessage = 'No fue posible eliminar la misión. Revisa si tiene pasos asociados o permisos.';
    } finally {
      this.procesando = false;
    }
  }
}
