import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { BaseCrudService } from '@core/services/base-crud.service';
import { UrlConfig } from '@core/services/url-config';
import {
    ReglagesPilotageDto, ExerciceDto, TypeObjectifDto,
    UniteMesureDto, NiveauQualificationDto, TypeAlerteDto, NiveauAlerteDto,
    ParametreBaseDto
} from '../models/pilotage.models';
import { item, liste } from './processus-pilotage.service';

@Injectable({ providedIn: 'root' })
export class ParametragePilotageService extends BaseCrudService<ParametreBaseDto, string> {

    private readonly base = UrlConfig.PILOTAGE_BASE_URL;
    private readonly param = `${UrlConfig.PILOTAGE_BASE_URL}/parametrage`;

    constructor(public override http: HttpClient) {
        super(http, `${UrlConfig.PILOTAGE_BASE_URL}/parametrage`);
    }

    // ── Réglages généraux ────────────────────────────────────────────────────

    getReglages(): Observable<ReglagesPilotageDto> {
        return this.http.get<unknown>(`${this.base}/reglages`)
            .pipe(map(res => item<ReglagesPilotageDto>(res)));
    }

    sauvegarderReglages(payload: ReglagesPilotageDto): Observable<ReglagesPilotageDto> {
        return this.http.put<unknown>(`${this.base}/reglages`, payload)
            .pipe(map(res => item<ReglagesPilotageDto>(res)));
    }

    // ── Exercices ────────────────────────────────────────────────────────────

    getExercices(): Observable<ExerciceDto[]> {
        return this.http.get<unknown>(`${this.base}/exercices`)
            .pipe(map(res => liste<ExerciceDto>(res)));
    }

    getExercice(id: string): Observable<ExerciceDto> {
        return this.http.get<unknown>(`${this.base}/exercices/${id}`)
            .pipe(map(res => item<ExerciceDto>(res)));
    }

    creerExercice(payload: ExerciceDto): Observable<ExerciceDto> {
        return this.http.post<unknown>(`${this.base}/exercices`, payload)
            .pipe(map(res => item<ExerciceDto>(res)));
    }

    modifierExercice(id: string, payload: ExerciceDto): Observable<ExerciceDto> {
        return this.http.put<unknown>(`${this.base}/exercices/${id}`, payload)
            .pipe(map(res => item<ExerciceDto>(res)));
    }

    cloturerExercice(id: string, confirme: boolean): Observable<ExerciceDto> {
        return this.http.post<unknown>(
            `${this.base}/exercices/${id}/cloturer`,
            null,
            { params: this.buildParams({ confirme }) }
        ).pipe(map(res => item<ExerciceDto>(res)));
    }

    // ── Types d'objectif ─────────────────────────────────────────────────────

    getTypesObjectif(): Observable<TypeObjectifDto[]> {
        return this.http.get<unknown>(`${this.param}/types-objectif/all`)
            .pipe(map(res => liste<TypeObjectifDto>(res)));
    }

    creerTypeObjectif(payload: TypeObjectifDto): Observable<TypeObjectifDto> {
        return this.http.post<unknown>(`${this.param}/types-objectif/create`, payload)
            .pipe(map(res => item<TypeObjectifDto>(res)));
    }

    modifierTypeObjectif(id: string, payload: TypeObjectifDto): Observable<TypeObjectifDto> {
        return this.http.put<unknown>(`${this.param}/types-objectif/update/${id}`, payload)
            .pipe(map(res => item<TypeObjectifDto>(res)));
    }

    supprimerTypeObjectif(id: string): Observable<unknown> {
        return this.http.delete(`${this.param}/types-objectif/delete/${id}`);
    }

    // ── Unités de mesure ─────────────────────────────────────────────────────

    getUnitesMesure(): Observable<UniteMesureDto[]> {
        return this.http.get<unknown>(`${this.param}/unites-mesure/all`)
            .pipe(map(res => liste<UniteMesureDto>(res)));
    }

    creerUniteMesure(payload: UniteMesureDto): Observable<UniteMesureDto> {
        return this.http.post<unknown>(`${this.param}/unites-mesure/create`, payload)
            .pipe(map(res => item<UniteMesureDto>(res)));
    }

    modifierUniteMesure(id: string, payload: UniteMesureDto): Observable<UniteMesureDto> {
        return this.http.put<unknown>(`${this.param}/unites-mesure/update/${id}`, payload)
            .pipe(map(res => item<UniteMesureDto>(res)));
    }

    supprimerUniteMesure(id: string): Observable<unknown> {
        return this.http.delete(`${this.param}/unites-mesure/delete/${id}`);
    }

    // ── Niveaux de qualification ──────────────────────────────────────────────

    getNiveauxQualification(): Observable<NiveauQualificationDto[]> {
        return this.http.get<unknown>(`${this.param}/niveaux-qualification/all`)
            .pipe(map(res => liste<NiveauQualificationDto>(res)));
    }

    creerNiveauQualification(payload: NiveauQualificationDto): Observable<NiveauQualificationDto> {
        return this.http.post<unknown>(`${this.param}/niveaux-qualification/create`, payload)
            .pipe(map(res => item<NiveauQualificationDto>(res)));
    }

    modifierNiveauQualification(id: string, payload: NiveauQualificationDto): Observable<NiveauQualificationDto> {
        return this.http.put<unknown>(`${this.param}/niveaux-qualification/update/${id}`, payload)
            .pipe(map(res => item<NiveauQualificationDto>(res)));
    }

    supprimerNiveauQualification(id: string): Observable<unknown> {
        return this.http.delete(`${this.param}/niveaux-qualification/delete/${id}`);
    }

    // ── Types d'alerte ───────────────────────────────────────────────────────

    getTypesAlerte(): Observable<TypeAlerteDto[]> {
        return this.http.get<unknown>(`${this.param}/types-alerte/all`)
            .pipe(map(res => liste<TypeAlerteDto>(res)));
    }

    creerTypeAlerte(payload: TypeAlerteDto): Observable<TypeAlerteDto> {
        return this.http.post<unknown>(`${this.param}/types-alerte/create`, payload)
            .pipe(map(res => item<TypeAlerteDto>(res)));
    }

    modifierTypeAlerte(id: string, payload: TypeAlerteDto): Observable<TypeAlerteDto> {
        return this.http.put<unknown>(`${this.param}/types-alerte/update/${id}`, payload)
            .pipe(map(res => item<TypeAlerteDto>(res)));
    }

    supprimerTypeAlerte(id: string): Observable<unknown> {
        return this.http.delete(`${this.param}/types-alerte/delete/${id}`);
    }

    // ── Niveaux d'alerte ─────────────────────────────────────────────────────

    getNiveauxAlerte(): Observable<NiveauAlerteDto[]> {
        return this.http.get<unknown>(`${this.param}/niveaux-alerte/all`)
            .pipe(map(res => liste<NiveauAlerteDto>(res)));
    }

    creerNiveauAlerte(payload: NiveauAlerteDto): Observable<NiveauAlerteDto> {
        return this.http.post<unknown>(`${this.param}/niveaux-alerte/create`, payload)
            .pipe(map(res => item<NiveauAlerteDto>(res)));
    }

    modifierNiveauAlerte(id: string, payload: NiveauAlerteDto): Observable<NiveauAlerteDto> {
        return this.http.put<unknown>(`${this.param}/niveaux-alerte/update/${id}`, payload)
            .pipe(map(res => item<NiveauAlerteDto>(res)));
    }

    supprimerNiveauAlerte(id: string): Observable<unknown> {
        return this.http.delete(`${this.param}/niveaux-alerte/delete/${id}`);
    }
}
