import { Injectable } from '@angular/core';
import { defer, map, Observable } from 'rxjs';
import { AuthService } from './auth';
import axios from 'axios';
import { environment } from '../../environments/environment';

export interface Profile {
  proid: number;
  nickname: string;
  last_name?: string | null;
  birthdate: string;
  gender?: 'Masculino' | 'Femenino' | null;
  avatar: string | null;
  user_id?: string | null;
  couidfk: number | null;
}

export interface ProfileCrear {
  nickname: string;
  last_name?: string | null;
  birthdate: string;
  gender?: 'Masculino' | 'Femenino' | null;
  avatar?: string | null;
  user_id: string;
  couidfk: number | null;
}

@Injectable({ providedIn: 'root' })
export class ProfileService {
  constructor(private auth: AuthService) {}
  private url = environment.apiUrl + '/items/profile';

  private filtro(busqueda: string): Record<string, string> {
    const texto = busqueda.trim();
    return texto ? {
      filter: JSON.stringify({
        nickname: { _icontains: texto }
      })
    } : {};
  }

  listado(pagina = 1, porPagina = 10, busqueda = ''): Observable<any[]> {
    return defer(() => this.auth.cliente.get<{ data: any[] }>(this.url, {
      params: {
        page: pagina,
        limit: porPagina,
        sort: '-proid',
        ...this.filtro(busqueda)
      }
    })).pipe(map(response => response.data.data));
  }

  detalle(id: number | string): Observable<any> {
    return defer(() => this.auth.cliente.get<{ data: any }>(this.url + '/' + id))
      .pipe(map(response => response.data.data));
  }

  crear(item: any): Observable<any> {
    return defer(() => this.auth.cliente.post<{ data: any }>(this.url, item, {
      headers: { 'Content-Type': 'application/json' }
    })).pipe(map(response => response.data.data));
  }

  actualizar(id: number | string, item: any): Observable<any> {
    return defer(() => this.auth.cliente.patch<{ data: any }>(this.url + '/' + id, item, {
      headers: { 'Content-Type': 'application/json' }
    })).pipe(map(response => response.data.data));
  }

  eliminar(id: number | string): Observable<void> {
    return defer(() => this.auth.cliente.delete(this.url + '/' + id)).pipe(map(() => undefined));
  }

  total(busqueda = ''): Observable<number> {
    return defer(() => this.auth.cliente.get<{ data: { count: string | number }[] }>(this.url, {
      params: { 'aggregate[count]': '*', ...this.filtro(busqueda) }
    })).pipe(map(response => Number(response.data.data[0]?.count ?? 0)));
  }

  async miPerfil(userId: string): Promise<Profile | null> {
    const response = await this.auth.cliente.get<{ data: Profile[] }>(this.url, {
      params: { 'filter[user_id][_eq]': userId, limit: 1 }
    });
    return response.data.data[0] ?? null;
  }

  async crearPerfil(datos: ProfileCrear): Promise<Profile> {
    const response = await this.auth.cliente.post<{ data: Profile }>(this.url, datos, {
      headers: { 'Content-Type': 'application/json' }
    });
    return response.data.data;
  }

  async companero(couid: number, miProid: number): Promise<Profile | null> {
    const response = await this.auth.cliente.get<{ data: Profile[] }>(this.url, {
      params: {
        filter: JSON.stringify({
          _and: [
            { couidfk: { _eq: couid } },
            { proid: { _neq: miProid } }
          ]
        }),
        limit: 1
      }
    });
    return response.data.data[0] ?? null;
  }
}
