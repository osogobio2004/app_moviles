import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth';
import { ProfileService } from '../services/profile';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: false
})
export class LoginPage {
  form: FormGroup;
  enviando = false;
  mensaje = '';

  constructor(
    fb: FormBuilder,
    private auth: AuthService,
    private profileService: ProfileService,
    private router: Router
  ) {
    this.form = fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', Validators.required]
    });
  }

  private async asegurarPerfil(email: string): Promise<void> {
    const user = await this.auth.usuarioActual();
    const existente = await this.profileService.miPerfil(user.id);
    if (existente) return;

    const clave = 'perfil_pendiente_' + email.trim().toLowerCase();
    const guardado = localStorage.getItem(clave);
    if (guardado) {
      const datos = JSON.parse(guardado);
      await this.profileService.crearPerfil({ ...datos, user_id: user.id, couidfk: null });
      localStorage.removeItem(clave);
      return;
    }

    await this.profileService.crearPerfil({
      nickname: user.first_name || email.split('@')[0],
      last_name: user.last_name || null,
      birthdate: '2000-01-01',
      gender: null,
      user_id: user.id,
      couidfk: null
    });
  }

  async ingresar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviando = true;
    this.mensaje = '';
    try {
      const email = String(this.form.value.email).trim();
      await this.auth.ingresar(email, this.form.value.password);
      await this.asegurarPerfil(email);
      const destino = new URLSearchParams(location.search).get('returnUrl');
      await this.router.navigateByUrl(
        destino?.startsWith('/') && !destino.startsWith('//') ? destino : '/tabs',
        { replaceUrl: true }
      );
      this.form.reset();
    } catch {
      this.mensaje = 'No fue posible iniciar sesión. Revisa tus datos y el acceso al servidor.';
    } finally {
      this.enviando = false;
    }
  }
}