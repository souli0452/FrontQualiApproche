import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { BaseCrudService } from '@core/services/base-crud.service';
import { UrlConfig } from '@core/services/url-config';
import {
    IndicateurDto, IndicateurSaisieDto, IndicateurDetailDto,
    DesactivationSaisieDto, ListesPilotageDto
} from '../models/pilotage.models';
import { item, liste } from './processus-pilotage.service';

@Injectable({ providedIn: 'root' })
export class IndicateurService extends BaseCrudService<IndicateurDto, string> {

    private readonly base = UrlConfig.PILOTAGE_BASE_URL;

    constructor(public override http: HttpClient) {
        super(http, `${UrlConfig.PILOTAGE_BASE_URL}/indicateurs`);
    }

    getByProcessus(
        processusId: string,
        filters?: { exerciceId?: string; inactifs?: boolean }
    ): Observable<IndicateurDto[]> {
        return this.http.get<unknown>(
            `${this.base}/processus/${processusId}/indicateurs`,
            { params: this.buildParams(filters) }
        ).pipe(map(res => liste<IndicateurDto>(res)));
    }

    getDetail(id: string): Observable<IndicateurDetailDto> {
        return this.http.get<unknown>(`${this.uri}/${id}`)
            .pipe(map(res => item<IndicateurDetailDto>(res)));
    }

    creer(objectifId: string, payload: IndicateurSaisieDto): Observable<IndicateurDto> {
        return this.http.post<unknown>(`${this.base}/objectifs/${objectifId}/indicateurs`, payload)
            .pipe(map(res => item<IndicateurDto>(res)));
    }

    modifier(id: string, payload: IndicateurSaisieDto): Observable<IndicateurDto> {
        return this.http.put<unknown>(`${this.uri}/${id}`, payload)
            .pipe(map(res => item<IndicateurDto>(res)));
    }

    desactiver(id: string, payload: DesactivationSaisieDto): Observable<IndicateurDto> {
        return this.http.post<unknown>(`${this.uri}/${id}/desactiver`, payload)
            .pipe(map(res => item<IndicateurDto>(res)));
    }

    getListes(): Observable<ListesPilotageDto> {
        return this.http.get<unknown>(`${this.base}/listes`)
            .pipe(map(res => item<ListesPilotageDto>(res)));
    }
}
