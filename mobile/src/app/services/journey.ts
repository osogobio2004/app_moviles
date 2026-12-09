import { Injectable } from '@angular/core';
import { defer, map, Observable } from 'rxjs';
import { AuthService } from './auth';
import { environment } from '../../environments/environment';

export interface Status {
  staid: number;
  description: string;
}

export interface JourneyLocation {
  locid?: number;
  place_name: string;
  latitude?: number | null;
  longitude?: number | null;
  jouidfk?: number;
}

export interface Journey {
  jouid: number;
  destination: string;
  budget: number;
  planned_day: string;
  note?: string | null;
  image?: string | null;
  couidfk: number;
  staidfk: any;
  visited_at?: string | null;
  locations?: JourneyLocation[];
}

@Injectable({ providedIn: 'root' })
export class JourneyService {
  constructor(private auth: AuthService) {}
  private url = environment.apiUrl + '/items/journey';

  private filtro(busqueda: string, couidfk?: number | null): Record<string, string> {
    const condiciones: any[] = [];
    const texto = busqueda.trim();
    if (texto) {
      condiciones.push({
        _or: [
          { destination: { _icontains: texto } },
          { note: { _icontains: texto } }
        ]
      });
    }
    if (couidfk) condiciones.push({ couidfk: { _eq: couidfk } });
    if (!condiciones.length) return {};
    return {
      filter: JSON.stringify(condiciones.length === 1 ? condiciones[0] : { _and: condiciones })
    };
  }

  listado(pagina = 1, porPagina = 10, busqueda = '', couidfk?: number | null): Observable<Journey[]> {
    return defer(() => this.auth.cliente.get<{ data: Journey[] }>(this.url, {
      params: {
        fields: '*,staidfk.*,locations.*',
        page: pagina,
        limit: porPagina,
        sort: '-jouid',
        ...this.filtro(busqueda, couidfk)
      }
    })).pipe(map(response => response.data.data));
  }

  detalle(id: number | string): Observable<Journey> {
    return defer(() => this.auth.cliente.get<{ data: Journey }>(this.url + '/' + id, {
      params: { fields: '*,staidfk.*,locations.*' }
    })).pipe(map(response => response.data.data));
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

  total(busqueda = '', couidfk?: number | null): Observable<number> {
    return defer(() => this.auth.cliente.get<{ data: { count: string | number }[] }>(this.url, {
      params: { 'aggregate[count]': '*', ...this.filtro(busqueda, couidfk) }
    })).pipe(map(response => Number(response.data.data[0]?.count ?? 0)));
  }

  async guardarConUbicacion(
    cabecera: Record<string, any>,
    ubicacion: JourneyLocation | null,
    jouid?: number
  ): Promise<Journey> {
    if (jouid === undefined) {
      const cuerpo = ubicacion
        ? { ...cabecera, locations: [{ place_name: ubicacion.place_name, latitude: ubicacion.latitude ?? null, longitude: ubicacion.longitude ?? null }] }
        : cabecera;
      const r = await this.auth.cliente.post<{ data: Journey }>(this.url, cuerpo);
      return r.data.data;
    }

    let cuerpo: Record<string, any> = { ...cabecera };
    if (ubicacion) {
      if (ubicacion.locid) {
        cuerpo = {
          ...cabecera,
          locations: {
            update: [{
              locid: ubicacion.locid,
              place_name: ubicacion.place_name,
              latitude: ubicacion.latitude ?? null,
              longitude: ubicacion.longitude ?? null
            }]
          }
        };
      } else {
        cuerpo = {
          ...cabecera,
          locations: {
            create: [{
              place_name: ubicacion.place_name,
              latitude: ubicacion.latitude ?? null,
              longitude: ubicacion.longitude ?? null
            }]
          }
        };
      }
    }
    const r = await this.auth.cliente.patch<{ data: Journey }>(this.url + '/' + jouid, cuerpo);
    return r.data.data;
  }
}
