import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { AuthService } from '../services/auth';
import { ProfileService } from '../services/profile';

@Component({
  selector: 'app-registro',
  templateUrl: './registro.page.html',
  styleUrls: ['./registro.page.scss'],
  standalone: false
})
export class RegistroPage {
  form: FormGroup;
  enviando = false;
  mensaje = '';

  constructor(
    fb: FormBuilder,
    private auth: AuthService,
    private profileService: ProfileService,
    private router: Router,
    private alertController: AlertController
  ) {
    this.form = fb.group({
      nombre: ['', Validators.required],
      apellido: ['', [Validators.required, Validators.maxLength(50)]],
      usuario: ['', [Validators.required, Validators.maxLength(50)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      dia: ['', [Validators.required, Validators.min(1), Validators.max(31)]],
      mes: ['', [Validators.required, Validators.min(1), Validators.max(12)]],
      anio: ['', [Validators.required, Validators.min(1920), Validators.max(2025)]],
      genero: ['']
    });
  }

  seleccionarGenero(valor: 'Masculino' | 'Femenino'): void {
    const actual = this.form.value.genero;
    this.form.patchValue({ genero: actual === valor ? '' : valor });
  }

  private construirFecha(): string | null {
    const d = Number(this.form.value.dia);
    const m = Number(this.form.value.mes);
    const a = Number(this.form.value.anio);
    const fecha = new Date(Date.UTC(a, m - 1, d));
    if (
      fecha.getUTCFullYear() !== a ||
      fecha.getUTCMonth() !== m - 1 ||
      fecha.getUTCDate() !== d
    ) {
      return null;
    }
    return `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  async registrar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const birthdate = this.construirFecha();
    if (!birthdate) {
      this.mensaje = 'La fecha de cumpleaños no es válida.';
      return;
    }

    this.enviando = true;
    this.mensaje = '';
    const v = this.form.value;
    const email = String(v.email).trim();
    const datosPerfil = {
      nickname: String(v.usuario).trim(),
      last_name: String(v.apellido).trim(),
      birthdate,
      gender: (v.genero || null) as 'Masculino' | 'Femenino' | null
    };

    try {
      await this.auth.registrar(email, v.password, v.nombre, v.apellido);

      try {
        await this.auth.ingresar(email, v.password);
        const user = await this.auth.usuarioActual();
        await this.profileService.crearPerfil({ ...datosPerfil, user_id: user.id, couidfk: null });
        this.form.reset();
        await this.router.navigateByUrl('/tabs', { replaceUrl: true });
        return;
      } catch {
        localStorage.setItem('perfil_pendiente_' + email.toLowerCase(), JSON.stringify(datosPerfil));
      }

      this.mensaje = '¡Cuenta creada! Si Directus solicita verificación, revisa tu correo e inicia sesión.';
      this.form.reset();

      const alerta = await this.alertController.create({
        header: 'Registro exitoso',
        message: 'Tu cuenta ha sido creada. Ahora puedes iniciar sesión.',
        buttons: [{ text: 'Ir a Iniciar Sesión', handler: () => { void this.router.navigate(['/login']); } }]
      });
      await alerta.present();
    } catch {
      this.mensaje = 'No fue posible completar el registro. Revisa los datos y la configuración de registro de Directus.';
    } finally {
      this.enviando = false;
    }
  }
}
