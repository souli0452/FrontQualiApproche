import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { BaseCrudService } from '@core/services/base-crud.service';
import { UrlConfig } from '@core/services/url-config';
import { JournalDto } from '../models/pilotage.models';

export interface PageJournalResult {
    content: JournalDto[];
    totalElements: number;
}

@Injectable({ providedIn: 'root' })
export class JournalService extends BaseCrudService<JournalDto, string> {

    private readonly base = UrlConfig.PILOTAGE_BASE_URL;

    constructor(public override http: HttpClient) {
        super(http, `${UrlConfig.PILOTAGE_BASE_URL}/processus`);
    }

    getByProcessus(
        processusId: string,
        filters?: { type?: string; page?: number; size?: number }
    ): Observable<PageJournalResult> {
        return this.http.get<unknown>(
            `${this.base}/processus/${processusId}/journal`,
            { params: this.buildParams(filters) }
        ).pipe(map(res => {
            const r = res as Record<string, unknown>;
            const page = (r?.['data'] ?? r) as Partial<PageJournalResult>;
            return {
                content: Array.isArray(page?.content) ? page.content : [],
                totalElements: typeof page?.totalElements === 'number' ? page.totalElements : 0
            };
        }));
    }
}
