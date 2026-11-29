import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { BaseCrudService } from '@core/services/base-crud.service';
import { UrlConfig } from '@core/services/url-config';
import {
    TableauDeBordDto, FenetreDto, DetailIndiceDto,
    EvaluationDto, MaitriseDto
} from '../models/pilotage.models';
import { item, liste } from './processus-pilotage.service';

@Injectable({ providedIn: 'root' })
export class TableauDeBordService extends BaseCrudService<TableauDeBordDto, string> {

    private readonly base = UrlConfig.PILOTAGE_BASE_URL;

    constructor(public override http: HttpClient) {
        super(http, `${UrlConfig.PILOTAGE_BASE_URL}/processus`);
    }

    getFenetres(processusId: string): Observable<FenetreDto[]> {
        return this.http.get<unknown>(`${this.base}/processus/${processusId}/fenetres`)
            .pipe(map(res => liste<FenetreDto>(res)));
    }

    getTableauDeBord(processusId: string, fenetreId?: string): Observable<TableauDeBordDto> {
        const params = fenetreId ? this.buildParams({ fenetreId }) : undefined;
        return this.http.get<unknown>(
            `${this.base}/processus/${processusId}/tableau-de-bord`,
            params ? { params } : {}
        ).pipe(map(res => item<TableauDeBordDto>(res)));
    }

    getDetailIndice(processusId: string): Observable<DetailIndiceDto> {
        return this.http.get<unknown>(`${this.base}/processus/${processusId}/tableau-de-bord/indice`)
            .pipe(map(res => item<DetailIndiceDto>(res)));
    }

    getEvaluations(indicateurId: string): Observable<EvaluationDto[]> {
        return this.http.get<unknown>(`${this.base}/indicateurs/${indicateurId}/evaluations`)
            .pipe(map(res => liste<EvaluationDto>(res)));
    }

    getMaitrise(processusId: string): Observable<MaitriseDto> {
        return this.http.get<unknown>(`${this.base}/processus/${processusId}/maitrise`)
            .pipe(map(res => item<MaitriseDto>(res)));
    }
}
