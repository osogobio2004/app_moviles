import { Injectable } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { AuthService } from './auth';
import { Couple, CoupleService } from './couple';
import { Profile, ProfileService } from './profile';
import { Rank, RankService } from './rank';

export interface EstadoContexto {
  cargando: boolean;
  perfil: Profile | null;
  pareja: Couple | null;
  nivelActual: Rank | null;
  siguienteNivel: Rank | null;
  progresoXp: number;
  tienePareja: boolean;
}

const ESTADO_INICIAL: EstadoContexto = {
  cargando: false,
  perfil: null,
  pareja: null,
  nivelActual: null,
  siguienteNivel: null,
  progresoXp: 0,
  tienePareja: false,
};

@Injectable({ providedIn: 'root' })
export class ContextoService {
  private readonly estadoSubject = new BehaviorSubject<EstadoContexto>(ESTADO_INICIAL);
  readonly estado$ = this.estadoSubject.asObservable();

  constructor(
    private auth: AuthService,
    private profileService: ProfileService,
    private coupleService: CoupleService,
    private rankService: RankService
  ) {}

  get valor(): EstadoContexto {
    return this.estadoSubject.value;
  }

  limpiar(): void {
    this.estadoSubject.next(ESTADO_INICIAL);
  }

  async recargar(): Promise<EstadoContexto> {
    this.estadoSubject.next({ ...this.estadoSubject.value, cargando: true });
    try {
      const user = await this.auth.usuarioActual();
      const perfil = await this.profileService.miPerfil(user.id);

      let pareja: Couple | null = null;
      if (perfil?.couidfk) {
        pareja = await firstValueFrom(this.coupleService.detalle(perfil.couidfk));
      }

      const rangos: Rank[] = await firstValueFrom(this.rankService.listado(1, 50, ''));
      const ordenados = [...rangos].sort((a, b) => Number(a.min_xp) - Number(b.min_xp));
      const xp = Number(pareja?.total_xp ?? 0);

      let nivelActual: Rank | null = ordenados[0] ?? null;
      let siguienteNivel: Rank | null = null;
      for (const r of ordenados) {
        if (xp >= Number(r.min_xp)) {
          nivelActual = r;
        } else if (!siguienteNivel) {
          siguienteNivel = r;
          break;
        }
      }

      let progresoXp = 0;
      if (nivelActual && siguienteNivel) {
        const base = Number(nivelActual.min_xp);
        const meta = Number(siguienteNivel.min_xp);
        progresoXp = meta > base ? Math.min(1, Math.max(0, (xp - base) / (meta - base))) : 1;
      } else if (nivelActual && !siguienteNivel && ordenados.length > 0) {
        progresoXp = 1;
      }

      const nuevoEstado: EstadoContexto = {
        cargando: false,
        perfil,
        pareja,
        nivelActual,
        siguienteNivel,
        progresoXp,
        tienePareja: !!perfil?.couidfk,
      };
      this.estadoSubject.next(nuevoEstado);
      return nuevoEstado;
    } catch {
      const fallo: EstadoContexto = { ...ESTADO_INICIAL, cargando: false };
      this.estadoSubject.next(fallo);
      return fallo;
    }
  }
}
