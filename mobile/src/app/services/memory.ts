import { Injectable } from '@angular/core';
import { defer, map, Observable } from 'rxjs';
import { AuthService } from './auth';
import { environment } from '../../environments/environment';

export interface TagLink {
  labid: number;
  tagidfk: {
    tagid: number;
    keyword: string;
  };
}

export interface MemoryImage {
  imaid: number;
  url: string | null;
  date: string | null;
  memidfk?: number;
}

export interface Memory {
  memid: number;
  title: string;
  note: string;
  captured_at: string;
  favorite: number | boolean;
  couidfk: number;
  images?: MemoryImage[];
  tags?: TagLink[];
}

export interface MemoryGuardar {
  title: string;
  note: string;
  captured_at: string;
  favorite: number;
  couidfk: number;
  tags?: { tagidfk: number }[] | { create: { tagidfk: number }[]; delete: number[] };
}

@Injectable({ providedIn: 'root' })
export class MemoryService {
  constructor(private auth: AuthService) {}
  private url = environment.apiUrl + '/items/memory';

  private filtro(busqueda: string, couidfk?: number | null, soloFavoritos = false): Record<string, string> {
    const condiciones: any[] = [];
    const texto = busqueda.trim();
    if (texto) {
      condiciones.push({
        _or: [
          { title: { _icontains: texto } },
          { note: { _icontains: texto } }
        ]
      });
    }
    if (couidfk) condiciones.push({ couidfk: { _eq: couidfk } });
    if (soloFavoritos) condiciones.push({ favorite: { _eq: 1 } });
    if (!condiciones.length) return {};
    return {
      filter: JSON.stringify(condiciones.length === 1 ? condiciones[0] : { _and: condiciones })
    };
  }

  listado(
    pagina = 1,
    porPagina = 9,
    busqueda = '',
    couidfk?: number | null,
    orden: 'fecha' | 'az' | 'favoritos' = 'fecha'
  ): Observable<Memory[]> {
    const sort = orden === 'az' ? 'title' : '-captured_at,-memid';
    const soloFavoritos = orden === 'favoritos';
    return defer(() => this.auth.cliente.get<{ data: Memory[] }>(this.url, {
      params: {
        fields: '*,images.*',
        page: pagina,
        limit: porPagina,
        sort,
        ...this.filtro(busqueda, couidfk, soloFavoritos)
      }
    })).pipe(map(response => response.data.data));
  }

  detalle(id: number | string): Observable<Memory> {
    return defer(() => this.auth.cliente.get<{ data: Memory }>(this.url + '/' + id, {
      params: { fields: '*,images.*,tags.labid,tags.tagidfk.tagid,tags.tagidfk.keyword' }
    })).pipe(map(response => response.data.data));
  }

  crear(item: MemoryGuardar): Observable<Memory> {
    return defer(() => this.auth.cliente.post<{ data: Memory }>(this.url, item, {
      headers: { 'Content-Type': 'application/json' }
    })).pipe(map(response => response.data.data));
  }

  actualizar(id: number | string, item: Partial<MemoryGuardar>): Observable<Memory> {
    return defer(() => this.auth.cliente.patch<{ data: Memory }>(this.url + '/' + id, item, {
      headers: { 'Content-Type': 'application/json' }
    })).pipe(map(response => response.data.data));
  }

  eliminar(id: number | string): Observable<void> {
    return defer(() => this.auth.cliente.delete(this.url + '/' + id)).pipe(map(() => undefined));
  }

  total(busqueda = '', couidfk?: number | null, soloFavoritos = false): Observable<number> {
    return defer(() => this.auth.cliente.get<{ data: { count: string | number }[] }>(this.url, {
      params: { 'aggregate[count]': '*', ...this.filtro(busqueda, couidfk, soloFavoritos) }
    })).pipe(map(response => Number(response.data.data[0]?.count ?? 0)));
  }
}
