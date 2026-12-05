import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { BaseCrudService } from '@core/services/base-crud.service';
import { UrlConfig } from '@core/services/url-config';
import {
    ClotureSaisieDto,
    HabilitationDto,
    NominationSaisieDto,
    RemplacementSaisieDto
} from '../models/pilotage.models';
import { item, liste } from './processus-pilotage.service';

@Injectable({ providedIn: 'root' })
export class HabilitationService extends BaseCrudService<HabilitationDto, string> {

    constructor(public override http: HttpClient) {
        super(http, `${UrlConfig.PILOTAGE_BASE_URL}/habilitations`);
    }

    /** Liste les pilotes et copilotes nommés (en cours par défaut ; `enCours: false` inclut l'historique). */
    lister(filters?: { structureId?: string; enCours?: boolean }): Observable<HabilitationDto[]> {
        const query: Record<string, unknown> = {};
        if (filters?.structureId) query['structureId'] = filters.structureId;
        if (filters?.enCours !== undefined) query['enCours'] = filters.enCours;
        const params = Object.keys(query).length ? this.buildParams(query) : undefined;
        return this.http.get<unknown>(this.uri, params ? { params } : {})
            .pipe(map(res => liste<HabilitationDto>(res)));
    }

    /** Nomme un pilote ou un copilote sur un processus (prend effet le jour même). */
    nommer(payload: NominationSaisieDto): Observable<HabilitationDto> {
        return this.http.post<unknown>(this.uri, payload)
            .pipe(map(res => item<HabilitationDto>(res)));
    }

    /** Remplace le pilote d'un processus : clôt l'ancien et nomme le nouveau dans la même transaction. */
    remplacerPilote(structureId: string, payload: RemplacementSaisieDto): Observable<HabilitationDto> {
        return this.http.post<unknown>(`${this.uri}/processus/${structureId}/remplacer-pilote`, payload)
            .pipe(map(res => item<HabilitationDto>(res)));
    }

    /** Clôt une habilitation en cours (DEPART, ERREUR ou AUTRE). L'entrée reste dans l'historique. */
    cloturer(id: string, payload: ClotureSaisieDto): Observable<HabilitationDto> {
        return this.http.post<unknown>(`${this.uri}/${id}/cloturer`, payload)
            .pipe(map(res => item<HabilitationDto>(res)));
    }
}
