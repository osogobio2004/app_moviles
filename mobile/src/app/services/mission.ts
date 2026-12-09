import { Injectable } from '@angular/core';
import { defer, map, Observable } from 'rxjs';
import { AuthService } from './auth';
import axios from 'axios';
import { environment } from '../../environments/environment';

export interface Category {
  catid: number;
  name: string;
}

export interface Status {
  staid: number;
  description: string;
}

export interface Mission {
  misid: number;
  title: string;
  details: string;
  deadline: string;
  catidfk: Category | number;
  staidfk: Status | number;
  couidfk: number;
}

export interface MissionSave {
  title: string;
  details: string;
  deadline: string;
  catidfk: number;
  staidfk: number;
  couidfk: number;
}

@Injectable({ providedIn: 'root' })
export class MissionService {
  constructor(private auth: AuthService) {}
  private url = environment.apiUrl + '/items/mission';

  private filtro(busqueda: string, couidfk?: number | null, catidfk?: number | null): Record<string, string> {
    const condiciones: any[] = [];
    const texto = busqueda.trim();
    if (texto) {
      condiciones.push({
        _or: [
          { title: { _icontains: texto } },
          { details: { _icontains: texto } }
        ]
      });
    }
    if (couidfk) condiciones.push({ couidfk: { _eq: couidfk } });
    if (catidfk) condiciones.push({ catidfk: { _eq: catidfk } });
    if (!condiciones.length) return {};
    return {
      filter: JSON.stringify(condiciones.length === 1 ? condiciones[0] : { _and: condiciones })
    };
  }

  listado(pagina = 1, porPagina = 10, busqueda = '', couidfk?: number | null, catidfk?: number | null): Observable<any[]> {
    return defer(() => this.auth.cliente.get<{ data: any[] }>(this.url, {
      params: {
        fields: '*,catidfk.*,staidfk.*,steps.*', page: pagina,
        limit: porPagina,
        sort: '-misid',
        ...this.filtro(busqueda, couidfk, catidfk)
      }
    })).pipe(map(response => response.data.data));
  }

  detalle(id: number | string): Observable<any> {
    return defer(() => this.auth.cliente.get<{ data: any }>(this.url + '/' + id, { params: { fields: '*,catidfk.*,staidfk.*,steps.*' } }))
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

  total(busqueda = '', couidfk?: number | null, catidfk?: number | null): Observable<number> {
    return defer(() => this.auth.cliente.get<{ data: { count: string | number }[] }>(this.url, {
      params: { 'aggregate[count]': '*', ...this.filtro(busqueda, couidfk, catidfk) }
    })).pipe(map(response => Number(response.data.data[0]?.count ?? 0)));
  }

  async guardarConPasos(
    cabecera: MissionSave,
    pasos: { steid?: number; instruction: string; order_num: number; is_done: number }[],
    misid?: number,
    anteriores: number[] = []
  ): Promise<any> {
    if (misid === undefined) {
      const cuerpo = {
        ...cabecera,
        steps: pasos.map(({ steid: _ignorado, ...p }) => p)
      };
      const r = await this.auth.cliente.post<{ data: any }>(this.url, cuerpo);
      return r.data.data;
    }

    const cuerpo = {
      ...cabecera,
      steps: {
        create: pasos.filter(p => !p.steid).map(({ steid: _ignorado, ...p }) => p),
        update: pasos.filter(p => !!p.steid),
        delete: anteriores.filter(idAnt => !pasos.some(p => p.steid === idAnt))
      }
    };
    const r = await this.auth.cliente.patch<{ data: any }>(this.url + '/' + misid, cuerpo);
    return r.data.data;
  }
}
