import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { BaseCrudService } from '@core/services/base-crud.service';
import { UrlConfig } from '@core/services/url-config';
import { ProcessusPiloteDto, EquipeDuProcessusDto } from '../models/pilotage.models';

export function item<T>(res: unknown): T {
    const r = res as Record<string, unknown>;
    return (r?.['data'] ?? r) as T;
}

export function liste<T>(res: unknown): T[] {
    const d = (res as Record<string, unknown>)?.['data'] ?? res;
    return (Array.isArray(d) ? d : (d as Record<string, unknown>)?.['content'] ?? []) as T[];
}

@Injectable({ providedIn: 'root' })
export class ProcessusPilotageService extends BaseCrudService<ProcessusPiloteDto, string> {

    constructor(public override http: HttpClient) {
        super(http, `${UrlConfig.PILOTAGE_BASE_URL}/processus`);
    }

    getProcessus(): Observable<ProcessusPiloteDto[]> {
        return this.http.get<unknown>(this.uri).pipe(map(res => liste<ProcessusPiloteDto>(res)));
    }

    getEquipe(processusId: string): Observable<EquipeDuProcessusDto> {
        return this.http.get<unknown>(`${this.uri}/${processusId}/equipe`).pipe(map(res => item<EquipeDuProcessusDto>(res)));
    }
}
