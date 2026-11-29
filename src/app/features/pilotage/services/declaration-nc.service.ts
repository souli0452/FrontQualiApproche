import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { BaseCrudService } from '@core/services/base-crud.service';
import { UrlConfig } from '@core/services/url-config';
import { DeclarationNcDto, PropositionDeNcDto, DeclarationNcSaisieDto } from '../models/pilotage.models';
import { item } from './processus-pilotage.service';

@Injectable({ providedIn: 'root' })
export class DeclarationNcService extends BaseCrudService<DeclarationNcDto, string> {

    private readonly base = UrlConfig.PILOTAGE_BASE_URL;

    constructor(public override http: HttpClient) {
        super(http, `${UrlConfig.PILOTAGE_BASE_URL}/indicateurs`);
    }

    getProposition(indicateurId: string): Observable<PropositionDeNcDto> {
        return this.http.get<unknown>(`${this.uri}/${indicateurId}/declaration-nc`)
            .pipe(map(res => item<PropositionDeNcDto>(res)));
    }

    declarer(indicateurId: string, payload: DeclarationNcSaisieDto): Observable<DeclarationNcDto> {
        return this.http.post<unknown>(`${this.uri}/${indicateurId}/declaration-nc`, payload)
            .pipe(map(res => item<DeclarationNcDto>(res)));
    }
}
