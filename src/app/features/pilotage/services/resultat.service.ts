import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { BaseCrudService } from '@core/services/base-crud.service';
import { UrlConfig } from '@core/services/url-config';
import {
    ResultatDto, ResultatSaisieDto, ResultatDetailDto,
    DecisionSaisieDto, PeriodeASaisirDto, ApercuDto, PieceDto
} from '../models/pilotage.models';
import { item, liste } from './processus-pilotage.service';
import { ApiResponse } from '../../../models/response.model';

@Injectable({ providedIn: 'root' })
export class ResultatService extends BaseCrudService<ResultatDto, string> {

    private readonly base = UrlConfig.PILOTAGE_BASE_URL;

    constructor(public override http: HttpClient) {
        super(http, `${UrlConfig.PILOTAGE_BASE_URL}/resultats`);
    }

    getASaisirParProcessus(processusId: string): Observable<PeriodeASaisirDto[]> {
        return this.http.get<unknown>(`${this.base}/processus/${processusId}/a-saisir`)
            .pipe(map(res => liste<PeriodeASaisirDto>(res)));
    }

    getMesSaisies(): Observable<PeriodeASaisirDto[]> {
        return this.http.get<unknown>(`${this.base}/mes-saisies`)
            .pipe(map(res => liste<PeriodeASaisirDto>(res)));
    }

    getByProcessus(processusId: string, statuts?: string[]): Observable<ResultatDto[]> {
        const params = statuts?.length ? this.buildParams({ statuts: statuts.join(',') }) : undefined;
        return this.http.get<unknown>(
            `${this.base}/processus/${processusId}/resultats`,
            params ? { params } : {}
        ).pipe(map(res => liste<ResultatDto>(res)));
    }

    getByIndicateur(indicateurId: string): Observable<ResultatDto[]> {
        return this.http.get<unknown>(`${this.base}/indicateurs/${indicateurId}/resultats`)
            .pipe(map(res => liste<ResultatDto>(res)));
    }

    getDetail(id: string): Observable<ResultatDetailDto> {
        return this.http.get<unknown>(`${this.uri}/${id}`)
            .pipe(map(res => item<ResultatDetailDto>(res)));
    }

    getApercu(periodeId: string, valeur: number): Observable<ApercuDto> {
        return this.http.get<unknown>(
            `${this.base}/periodes/${periodeId}/apercu`,
            { params: this.buildParams({ valeur }) }
        ).pipe(map(res => item<ApercuDto>(res)));
    }

    saisir(periodeId: string, payload: ResultatSaisieDto): Observable<ResultatDto> {
        return this.http.put<unknown>(`${this.base}/periodes/${periodeId}/resultat`, payload)
            .pipe(map(res => item<ResultatDto>(res)));
    }

    soumettre(id: string): Observable<ResultatDto> {
        return this.http.post<unknown>(`${this.uri}/${id}/soumettre`, null)
            .pipe(map(res => item<ResultatDto>(res)));
    }

    valider(id: string, payload?: DecisionSaisieDto): Observable<ResultatDto> {
        return this.http.post<unknown>(`${this.uri}/${id}/valider`, payload ?? null)
            .pipe(map(res => item<ResultatDto>(res)));
    }

    rejeter(id: string, payload: DecisionSaisieDto): Observable<ResultatDto> {
        return this.http.post<unknown>(`${this.uri}/${id}/rejeter`, payload)
            .pipe(map(res => item<ResultatDto>(res)));
    }

    uploadPiece(id: string, fichier: File): Observable<PieceDto> {
        const formData = new FormData();
        formData.append('fichier', fichier);
        return this.http.post<unknown>(`${this.uri}/${id}/pieces`, formData)
            .pipe(map(res => item<PieceDto>(res)));
    }

    telechargerPiece(id: string, pieceId: string): Observable<Blob> {
        return this.http.get(`${this.uri}/${id}/pieces/${pieceId}`, { responseType: 'blob' });
    }

    supprimerPiece(id: string, pieceId: string): Observable<unknown> {
        return this.http.delete(`${this.uri}/${id}/pieces/${pieceId}`);
    }

    override findAll(page?: number, size?: number, filters?: Record<string, unknown>): Observable<ApiResponse<ResultatDto>> {
        const statuts = filters?.['statuts'];
        const processusId = filters?.['processusId'] as string | undefined;
        if (!processusId) return super.findAll(page, size, filters as Record<string, unknown>);
        return this.http.get<ApiResponse<ResultatDto>>(
            `${this.base}/processus/${processusId}/resultats`,
            { params: this.buildParams({ ...filters, page, size }) }
        );
    }
}
