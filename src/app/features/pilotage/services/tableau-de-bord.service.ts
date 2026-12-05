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

    getFenetres(processusId: string, exerciceId?: string): Observable<FenetreDto[]> {
        const params = exerciceId ? this.buildParams({ exerciceId }) : undefined;
        return this.http.get<unknown>(
            `${this.base}/processus/${processusId}/fenetres`,
            params ? { params } : {}
        ).pipe(map(res => liste<FenetreDto>(res)));
    }

    getTableauDeBord(processusId: string, fenetre?: string, exerciceId?: string): Observable<TableauDeBordDto> {
        const filters: Record<string, unknown> = {};
        if (fenetre) filters['fenetre'] = fenetre;
        if (exerciceId) filters['exerciceId'] = exerciceId;
        const params = Object.keys(filters).length ? this.buildParams(filters) : undefined;
        return this.http.get<unknown>(
            `${this.base}/processus/${processusId}/tableau-de-bord`,
            params ? { params } : {}
        ).pipe(map(res => item<TableauDeBordDto>(res)));
    }

    getDetailIndice(processusId: string, fenetre?: string, exerciceId?: string): Observable<DetailIndiceDto> {
        const filters: Record<string, unknown> = {};
        if (fenetre) filters['fenetre'] = fenetre;
        if (exerciceId) filters['exerciceId'] = exerciceId;
        const params = Object.keys(filters).length ? this.buildParams(filters) : undefined;
        return this.http.get<unknown>(
            `${this.base}/processus/${processusId}/tableau-de-bord/indice`,
            params ? { params } : {}
        ).pipe(map(res => item<DetailIndiceDto>(res)));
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
