import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { BaseCrudService } from '@core/services/base-crud.service';
import { UrlConfig } from '@core/services/url-config';
import { AlerteDto } from '../models/pilotage.models';
import { item, liste } from './processus-pilotage.service';

@Injectable({ providedIn: 'root' })
export class AlerteService extends BaseCrudService<AlerteDto, string> {

    private readonly base = UrlConfig.PILOTAGE_BASE_URL;

    constructor(public override http: HttpClient) {
        super(http, `${UrlConfig.PILOTAGE_BASE_URL}/alertes`);
    }

    getByProcessus(processusId: string, toutes = false): Observable<AlerteDto[]> {
        const params = toutes ? this.buildParams({ toutes: true }) : undefined;
        return this.http.get<unknown>(
            `${this.base}/processus/${processusId}/alertes`,
            params ? { params } : {}
        ).pipe(map(res => liste<AlerteDto>(res)));
    }

    traiter(id: string): Observable<AlerteDto> {
        return this.http.post<unknown>(`${this.uri}/${id}/traiter`, null)
            .pipe(map(res => item<AlerteDto>(res)));
    }
}
