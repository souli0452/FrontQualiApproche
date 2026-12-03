import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Observable, Subject, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, map, takeUntil } from 'rxjs/operators';

import { DropdownSelector } from '../../../../../models/generique.model';
import { ApiItemResponse } from '../../../../../models/response.model';
import { AlertService } from '@shared/alert-message/alert-message.service';
import { AppCrudGenericComponent } from '@shared/app-crud-generic/app-crud-generic.component';
import { HeaderPage } from '@shared/header-page/header-page';
import { BasePaginationComponent } from '@shared/pagination/pagination';
import { ParametragePilotageService } from '../../../services/parametrage-pilotage.service';
import { liste as extraireListe } from '../../../services/processus-pilotage.service';
import {
    CleListeParametragePilotage,
    LISTES_PARAMETRAGE_PILOTAGE,
    ListeParametragePilotage,
    OptionPilotage,
    UNITES_SEUIL_OPTIONS
} from './parametrage-pilotage.config';

/**
 * Les 5 listes du paramétrage Pilotage (types d'objectif, unités de mesure, niveaux de
 * qualification, types d'alerte, niveaux d'alerte), alignées sur le socle générique
 * `<app-crud-generic>` comme le paramétrage Audit.
 */
@Component({
    selector: 'app-parametrage-pilotage-liste',
    standalone: true,
    imports: [CommonModule, AppCrudGenericComponent, HeaderPage],
    templateUrl: './parametrage-pilotage-liste.component.html'
})
export class ParametragePilotageListe extends BasePaginationComponent implements OnInit, OnDestroy {

    @ViewChild('crudGeneric') crudGeneric!: AppCrudGenericComponent;

    private readonly destroy$ = new Subject<void>();
    private readonly recherche$ = new Subject<string>();
    private recherche = '';

    liste: ListeParametragePilotage = LISTES_PARAMETRAGE_PILOTAGE[0];
    formGroup!: UntypedFormGroup;
    dropdownList: DropdownSelector[] = [];
    closeDialog = false;

    private options: Record<string, OptionPilotage[]> = {
        unitesSeuil: UNITES_SEUIL_OPTIONS
    };

    readonly peutSupprimerLigne = (rowData: any): boolean => !rowData?.systeme;

    get breadcrumbs(): { label: string; routerLink?: string }[] {
        return [
            { label: 'Tableau de bord', routerLink: '/' },
            { label: 'Pilotage du processus', routerLink: '/pilotage' },
            { label: this.liste.titre }
        ];
    }

    constructor(
        private readonly fb: UntypedFormBuilder,
        private readonly http: HttpClient,
        private readonly route: ActivatedRoute,
        private readonly parametrageService: ParametragePilotageService,
        private readonly alertService: AlertService
    ) {
        super();
        this.construireFormulaire();
    }

    ngOnInit(): void {
        this.recherche$
            .pipe(debounceTime(300), distinctUntilChanged(), takeUntil(this.destroy$))
            .subscribe(texte => {
                this.recherche = texte;
                this.currentPage = 0;
                this.fetchObject();
            });

        this.route.params.pipe(takeUntil(this.destroy$)).subscribe(params => {
            const cle = params['liste'] as CleListeParametragePilotage;
            this.liste = LISTES_PARAMETRAGE_PILOTAGE.find(l => l.cle === cle) ?? LISTES_PARAMETRAGE_PILOTAGE[0];
            this.recherche = '';
            this.currentPage = 0;
            this.dataList = [];
            this.construireFormulaire();
            this.chargerListesLiees().pipe(takeUntil(this.destroy$)).subscribe(() => {
                this.poserLesOptions();
                this.fetchObject();
            });
        });
    }

    rechercher(texte: string): void {
        this.recherche$.next((texte ?? '').trim());
    }

    nouveau(): void {
        this.closeDialog = false;
        this.crudGeneric.openNew();
        this.formGroup.patchValue(this.liste.valeursParDefaut);
    }

    fetchObject(): void {
        this.loading = true;
        const params: Record<string, any> = {
            page: this.currentPage,
            size: this.pageSize,
            inactifs: true
        };
        if (this.recherche) {
            params['search'] = this.recherche;
        }
        this.http.get(this.liste.url, { params })
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (res: any) => {
                    const lignes = extraireListe<any>(res);
                    const enrichies = this.liste.enrichir
                        ? lignes.map(l => this.liste.enrichir!(l, this.options))
                        : lignes;
                    this.applyPagination(res, 150, enrichies);
                },
                error: (err) => {
                    this.loading = false;
                    this.alertService.handleHttpError(err, `Chargement de « ${this.liste.titre} » impossible.`);
                }
            });
    }

    onSave(object: any): void {
        const envoi: any = { ...object };
        if (typeof envoi.code === 'string') {
            envoi.code = envoi.code.trim().toUpperCase();
        }
        if (typeof envoi.couleur === 'string' && envoi.couleur && !envoi.couleur.startsWith('#')) {
            envoi.couleur = `#${envoi.couleur}`;
        }
        if (envoi.actif === null || envoi.actif === undefined) {
            envoi.actif = true;
        }

        const isEdit = !!object.id;
        const request = isEdit
            ? this.http.put<ApiItemResponse<any>>(`${this.liste.url}/update/${object.id}`, envoi)
            : this.http.post<ApiItemResponse<any>>(`${this.liste.url}/create`, envoi);

        request.pipe(takeUntil(this.destroy$)).subscribe({
            next: (res) => {
                this.closeDialog = true;
                this.fetchObject();
                this.alertService.showSuccess(
                    res?.message ?? (isEdit ? 'Élément mis à jour.' : 'Élément créé.')
                );
                setTimeout(() => (this.closeDialog = false));
            },
            error: (err) => this.alertService.handleHttpError(err, "L'enregistrement a échoué.")
        });
    }

    onDelete(ligne: any): void {
        if (!ligne?.id) return;
        this.http.delete<ApiItemResponse<any>>(`${this.liste.url}/delete/${ligne.id}`)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: () => {
                    this.fetchObject();
                    this.alertService.showWarning('Élément supprimé.', 'Supprimé');
                },
                error: (err) => this.alertService.handleHttpError(err, 'La suppression a échoué.')
            });
    }

    private construireFormulaire(): void {
        const controles: Record<string, any> = {};
        for (const c of this.liste.formCols) {
            controles[c.field!] = [null, c.required ? Validators.required : []];
        }
        this.formGroup = this.fb.group(controles);
    }

    private chargerListesLiees(): Observable<unknown> {
        const cles = new Set(Object.values(this.liste.listes ?? {}));
        if (!cles.has('niveauxAlerte')) {
            return of(null);
        }
        return this.parametrageService.getNiveauxAlerte().pipe(
            map(niveaux => {
                this.options = {
                    ...this.options,
                    niveauxAlerte: niveaux.map(n => ({ label: n.libelle, value: n.id }))
                };
            }),
            catchError(() => of(null))
        );
    }

    private poserLesOptions(): void {
        this.dropdownList = Object.entries(this.liste.listes ?? {})
            .map(([field, cle]) => ({ field, dropdownEntries: this.options[cle] ?? [] }));
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
