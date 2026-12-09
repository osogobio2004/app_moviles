import { Injectable } from '@angular/core';
import { defer, map, Observable } from 'rxjs';
import { AuthService } from './auth';
import axios from 'axios';
import { environment } from '../../environments/environment';

export interface TokenItem {
  tokid: number;
  code: string;
  created_at: string;
  expires_at: string;
  is_used: number | boolean;
  couidfk: number | null;
  proidfk?: number | null;
}

@Injectable({ providedIn: 'root' })
export class TokenService {
  constructor(private auth: AuthService) {}
  private url = environment.apiUrl + '/items/token';

  private filtro(busqueda: string): Record<string, string> {
    const texto = busqueda.trim();
    return texto ? {
      filter: JSON.stringify({
        code: { _icontains: texto }
      })
    } : {};
  }

  listado(pagina = 1, porPagina = 10, busqueda = ''): Observable<any[]> {
    return defer(() => this.auth.cliente.get<{ data: any[] }>(this.url, {
      params: {
        page: pagina,
        limit: porPagina,
        sort: '-tokid',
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

  private formatoSql(fecha: Date): string {
    return fecha.toISOString().slice(0, 19).replace('T', ' ');
  }

  async generarCodigo(proid: number): Promise<TokenItem> {
    const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += alfabeto[Math.floor(Math.random() * alfabeto.length)];
    }
    const ahora = new Date();
    const expira = new Date(ahora.getTime() + 24 * 60 * 60 * 1000);
    const response = await this.auth.cliente.post<{ data: TokenItem }>(this.url, {
      code,
      created_at: this.formatoSql(ahora),
      expires_at: this.formatoSql(expira),
      is_used: 0,
      couidfk: null,
      proidfk: proid
    });
    return response.data.data;
  }

  async buscarVigente(codigo: string): Promise<TokenItem | null> {
    const limpio = codigo.trim().toUpperCase();
    if (!limpio) return null;
    const response = await this.auth.cliente.get<{ data: TokenItem[] }>(this.url, {
      params: {
        filter: JSON.stringify({
          _and: [
            { code: { _eq: limpio } },
            { is_used: { _eq: 0 } }
          ]
        }),
        limit: 1
      }
    });
    const token = response.data.data[0] ?? null;
    if (!token) return null;
    if (new Date(token.expires_at).getTime() < Date.now()) return null;
    return token;
  }
}
