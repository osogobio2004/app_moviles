import { Component } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';
import { ContextoService } from '../services/contexto';
import { AuthService } from '../services/auth';
import { CoupleService } from '../services/couple';
import { ProfileService } from '../services/profile';
import { TokenService } from '../services/token';

@Component({
  selector: 'app-codigo',
  templateUrl: './codigo.page.html',
  standalone: false,
})
export class CodigoPage {
  form = this.fb.group({
    codigo: ['', [Validators.required, Validators.minLength(4), Validators.maxLength(8)]],
  });

  codigoGenerado = '';
  procesando = false;
  mensaje = '';

  constructor(
    private fb: FormBuilder,
    private auth: AuthService,
    private contexto: ContextoService,
    private tokenService: TokenService,
    private coupleService: CoupleService,
    private profileService: ProfileService,
    private alertController: AlertController,
    private router: Router
  ) {}

  async ionViewWillEnter(): Promise<void> {
    this.mensaje = '';
    const estado = await this.contexto.recargar();
    if (estado.tienePareja) {
      await this.router.navigateByUrl('/tabs/inicio', { replaceUrl: true });
    }
  }

  async generarCodigo(): Promise<void> {
    if (this.procesando) return;
    const perfil = this.contexto.valor.perfil;
    if (!perfil) {
      this.mensaje = 'No se pudo identificar tu perfil.';
      return;
    }
    this.procesando = true;
    this.mensaje = '';
    try {
      const token = await this.tokenService.generarCodigo(perfil.proid);
      this.codigoGenerado = token.code;
    } catch {
      this.mensaje = 'No fue posible generar el código. Revisa tus permisos en Directus.';
    } finally {
      this.procesando = false;
    }
  }

  async copiarCodigo(): Promise<void> {
    if (!this.codigoGenerado) return;
    await navigator.clipboard?.writeText(this.codigoGenerado);
    this.mensaje = 'Código copiado al portapapeles.';
  }

  async iniciarAventura(): Promise<void> {
    if (this.procesando) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const miPerfil = this.contexto.valor.perfil;
    if (!miPerfil) {
      this.mensaje = 'No se pudo identificar tu perfil.';
      return;
    }

    this.procesando = true;
    this.mensaje = '';
    try {
      const token = await this.tokenService.buscarVigente(this.form.value.codigo ?? '');
      if (!token || !token.proidfk) {
        this.mensaje = 'El código no existe, ya fue usado o expiró.';
        return;
      }
      if (token.proidfk === miPerfil.proid) {
        this.mensaje = 'No puedes usar tu propio código. Compártelo con tu pareja.';
        return;
      }

      const ahora = new Date();
      const fechaHoy = ahora.toISOString().slice(0, 10);
      const fechaHoraSql = ahora.toISOString().slice(0, 19).replace('T', ' ');

      const pareja = await firstValueFrom(
        this.coupleService.crear({
          start_date: fechaHoy,
          total_xp: 0,
          last_interaction: fechaHoraSql,
        })
      );

      await Promise.all([
        firstValueFrom(this.profileService.actualizar(token.proidfk, { couidfk: pareja.couid })),
        firstValueFrom(this.profileService.actualizar(miPerfil.proid, { couidfk: pareja.couid })),
        firstValueFrom(this.tokenService.actualizar(token.tokid, { is_used: 1, couidfk: pareja.couid })),
      ]);

      try {
        await this.auth.renovar();
      } catch {
        // Si el refresh token aún no refleja el cambio inmediato, continúa con la sesión actual
      }

      await this.contexto.recargar();

      const alerta = await this.alertController.create({
        header: '¡Aventura iniciada!',
        message: 'Se ha vinculado tu cuenta con tu pareja.',
        buttons: ['Continuar'],
      });
      await alerta.present();
      await alerta.onDidDismiss();

      await this.router.navigateByUrl('/tabs/inicio', { replaceUrl: true });
    } catch {
      this.mensaje = 'No fue posible vincular la pareja. Revisa los permisos y la conexión.';
    } finally {
      this.procesando = false;
    }
  }
}
