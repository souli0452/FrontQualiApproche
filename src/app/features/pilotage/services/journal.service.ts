import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { BaseCrudService } from '@core/services/base-crud.service';
import { UrlConfig } from '@core/services/url-config';
import { JournalDto } from '../models/pilotage.models';
import { ApiResponse } from '../../../models/response.model';

@Injectable({ providedIn: 'root' })
export class JournalService extends BaseCrudService<JournalDto, string> {

    private readonly base = UrlConfig.PILOTAGE_BASE_URL;

    constructor(public override http: HttpClient) {
        super(http, `${UrlConfig.PILOTAGE_BASE_URL}/processus`);
    }

    getByProcessus(
        processusId: string,
        filters?: { type?: string; page?: number; size?: number }
    ): Observable<ApiResponse<JournalDto>> {
        return this.http.get<ApiResponse<JournalDto>>(
            `${this.base}/processus/${processusId}/journal`,
            { params: this.buildParams(filters) }
        );
    }
}
