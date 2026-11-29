import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { BaseCrudService } from '@core/services/base-crud.service';
import { UrlConfig } from '@core/services/url-config';
import { ExportDto, ExportSaisieDto } from '../models/pilotage.models';
import { item, liste } from './processus-pilotage.service';

@Injectable({ providedIn: 'root' })
export class ExportPilotageService extends BaseCrudService<ExportDto, string> {

    private readonly base = UrlConfig.PILOTAGE_BASE_URL;

    constructor(public override http: HttpClient) {
        super(http, `${UrlConfig.PILOTAGE_BASE_URL}/exports`);
    }

    generer(processusId: string, payload: ExportSaisieDto): Observable<ExportDto> {
        return this.http.post<unknown>(`${this.base}/processus/${processusId}/exports`, payload)
            .pipe(map(res => item<ExportDto>(res)));
    }

    getByProcessus(processusId: string): Observable<ExportDto[]> {
        return this.http.get<unknown>(`${this.base}/processus/${processusId}/exports`)
            .pipe(map(res => liste<ExportDto>(res)));
    }

    relancer(id: string): Observable<ExportDto> {
        return this.http.post<unknown>(`${this.uri}/${id}/relancer`, null)
            .pipe(map(res => item<ExportDto>(res)));
    }

    telecharger(id: string): Observable<Blob> {
        return this.http.get(`${this.uri}/${id}/fichier`, { responseType: 'blob' });
    }
}
