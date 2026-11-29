import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { BaseCrudService } from '@core/services/base-crud.service';
import { UrlConfig } from '@core/services/url-config';
import { ObjectifDto, ObjectifSaisieDto, ObjectifDetailDto } from '../models/pilotage.models';
import { item, liste } from './processus-pilotage.service';

@Injectable({ providedIn: 'root' })
export class ObjectifService extends BaseCrudService<ObjectifDto, string> {

    private readonly base = UrlConfig.PILOTAGE_BASE_URL;

    constructor(public override http: HttpClient) {
        super(http, `${UrlConfig.PILOTAGE_BASE_URL}/objectifs`);
    }

    getByProcessus(
        processusId: string,
        filters?: { exerciceId?: string; inactifs?: boolean }
    ): Observable<ObjectifDto[]> {
        return this.http.get<unknown>(
            `${this.base}/processus/${processusId}/objectifs`,
            { params: this.buildParams(filters) }
        ).pipe(map(res => liste<ObjectifDto>(res)));
    }

    getDetail(id: string): Observable<ObjectifDetailDto> {
        return this.http.get<unknown>(`${this.uri}/${id}`)
            .pipe(map(res => item<ObjectifDetailDto>(res)));
    }

    creer(processusId: string, payload: ObjectifSaisieDto): Observable<ObjectifDto> {
        return this.http.post<unknown>(`${this.base}/processus/${processusId}/objectifs`, payload)
            .pipe(map(res => item<ObjectifDto>(res)));
    }

    modifier(id: string, payload: ObjectifSaisieDto): Observable<ObjectifDto> {
        return this.http.put<unknown>(`${this.uri}/${id}`, payload)
            .pipe(map(res => item<ObjectifDto>(res)));
    }
}
