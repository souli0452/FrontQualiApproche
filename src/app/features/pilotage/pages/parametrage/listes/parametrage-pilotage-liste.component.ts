import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { NgPrimeModule } from '@prime-ng';
import { MessageService } from 'primeng/api';
import { Subject, Observable } from 'rxjs';
import { takeUntil, finalize } from 'rxjs/operators';

import { ParametragePilotageService } from '../../../services/parametrage-pilotage.service';
import {
    ParametreBaseDto, TypeObjectifDto, UniteMesureDto,
    NiveauQualificationDto, TypeAlerteDto, NiveauAlerteDto
} from '../../../models/pilotage.models';
import { UniteSeuil } from '../../../models/pilotage.enums';
import { HeaderPage } from '@shared/header-page/header-page';

type ListeType = 'types-objectif' | 'unites-mesure' | 'niveaux-qualification' | 'types-alerte' | 'niveaux-alerte';

interface FormElement {
    id?: string;
    code: string;
    libelle: string;
    description?: string;
    ordre: number;
    actif: boolean;
    systeme?: boolean;
    // UniteMesure
    symbole?: string;
    nbDecimales?: number;
    valeurMin?: number | null;
    valeurMax?: number | null;
    // NiveauQualification
    couleur?: string;
    points?: number;
    inclusDansIndice?: boolean;
    rangGravite?: number;
    // TypeAlerte
    niveauAlerteId?: string;
    seuil?: number;
    uniteSeuil?: UniteSeuil;
    actionRecommandee?: string;
    // NiveauAlerte
    rang?: number;
    notifierCloche?: boolean;
    notifierEmail?: boolean;
}

@Component({
    selector: 'app-parametrage-pilotage-liste',
    standalone: true,
    imports: [CommonModule, FormsModule, NgPrimeModule, HeaderPage],
    templateUrl: './parametrage-pilotage-liste.component.html'
})
export class ParametragePilotageListe implements OnInit, OnDestroy {

    private destroy$ = new Subject<void>();

    get breadcrumbs() {
        return [
            { label: 'Tableau de bord', routerLink: '/' },
            { label: 'Pilotage du processus', routerLink: '/pilotage' },
            { label: this.titre || 'Paramétrage' }
        ];
    }

    // ─── Config selon le type ─────────────────────────────────────────────────
    listeType: ListeType | null = null;
    titre = '';
    description = '';

    // ─── Données ─────────────────────────────────────────────────────────────
    elements: FormElement[] = [];
    niveauxAlerte: NiveauAlerteDto[] = [];

    // ─── États UI ─────────────────────────────────────────────────────────────
    loading = false;
    saving = false;

    // ─── Dialog CRUD ──────────────────────────────────────────────────────────
    showDialog = false;
    editingId: string | null = null;
    form: FormElement = this.vierge();

    // ─── Suppression ──────────────────────────────────────────────────────────
    showSupprimerDialog = false;
    supprimantElement: FormElement | null = null;
    supprimant = false;

    // ─── Enum pour template ───────────────────────────────────────────────────
    readonly UniteSeuil = UniteSeuil;

    readonly uniteSSeuilOptions = [
        { label: 'Périodes', value: UniteSeuil.PERIODES },
        { label: 'Jours', value: UniteSeuil.JOURS }
    ];

    skeletonRange = [1, 2, 3, 4, 5];

    private readonly CONFIGS: Record<ListeType, { titre: string; description: string }> = {
        'types-objectif':      { titre: "Types d'objectif",      description: "Catégories d'objectifs de pilotage" },
        'unites-mesure':       { titre: "Unités de mesure",       description: "Unités utilisées pour les indicateurs" },
        'niveaux-qualification': { titre: "Niveaux de qualification", description: "Niveaux de performance pour le calcul de l'indice" },
        'types-alerte':        { titre: "Types d'alerte",         description: "Règles de déclenchement des alertes" },
        'niveaux-alerte':      { titre: "Niveaux d'alerte",       description: "Niveaux de criticité des alertes" }
    };

    constructor(
        private route: ActivatedRoute,
        private service: ParametragePilotageService,
        private messageService: MessageService
    ) {}

    ngOnInit(): void {
        this.route.params.pipe(takeUntil(this.destroy$)).subscribe(params => {
            this.listeType = params['liste'] as ListeType;
            const cfg = this.CONFIGS[this.listeType];
            if (cfg) {
                this.titre = cfg.titre;
                this.description = cfg.description;
            }
            this.elements = [];
            this.charger();
        });
    }

    private charger(): void {
        const req$ = this.getChargerReq();
        if (!req$) return;

        if (this.listeType === 'types-alerte' && this.niveauxAlerte.length === 0) {
            this.service.getNiveauxAlerte()
                .pipe(takeUntil(this.destroy$))
                .subscribe({ next: (n) => this.niveauxAlerte = n });
        }

        this.loading = true;
        req$.pipe(takeUntil(this.destroy$), finalize(() => this.loading = false))
            .subscribe({ next: (data) => this.elements = data as FormElement[] });
    }

    private getChargerReq(): Observable<ParametreBaseDto[]> | null {
        switch (this.listeType) {
            case 'types-objectif':     return this.service.getTypesObjectif();
            case 'unites-mesure':      return this.service.getUnitesMesure() as unknown as Observable<ParametreBaseDto[]>;
            case 'niveaux-qualification': return this.service.getNiveauxQualification() as unknown as Observable<ParametreBaseDto[]>;
            case 'types-alerte':       return this.service.getTypesAlerte() as unknown as Observable<ParametreBaseDto[]>;
            case 'niveaux-alerte':     return this.service.getNiveauxAlerte() as unknown as Observable<ParametreBaseDto[]>;
            default: return null;
        }
    }

    // ─── CRUD ─────────────────────────────────────────────────────────────────

    ouvrir(): void {
        this.editingId = null;
        this.form = this.vierge();
        this.showDialog = true;
    }

    ouvrirEditer(el: FormElement): void {
        this.editingId = el.id ?? null;
        this.form = { ...el };
        this.showDialog = true;
    }

    sauvegarder(): void {
        const req$ = this.getSauvegarderReq();
        if (!req$) return;
        this.saving = true;
        req$.pipe(takeUntil(this.destroy$), finalize(() => this.saving = false))
            .subscribe({
                next: (saved) => {
                    const s = saved as FormElement;
                    this.showDialog = false;
                    this.elements = this.editingId
                        ? this.elements.map(e => e.id === s.id ? s : e)
                        : [...this.elements, s];
                    this.messageService.add({
                        severity: 'success', summary: 'Succès',
                        detail: this.editingId ? 'Élément mis à jour.' : 'Élément créé.'
                    });
                },
                error: (err) => this.messageService.add({
                    severity: 'error', summary: 'Erreur',
                    detail: err?.error?.message ?? 'L\'enregistrement a échoué.', life: 7000
                })
            });
    }

    private getSauvegarderReq(): Observable<unknown> | null {
        const id = this.editingId;
        const p = this.form as unknown;
        switch (this.listeType) {
            case 'types-objectif':
                return id
                    ? this.service.modifierTypeObjectif(id, p as TypeObjectifDto)
                    : this.service.creerTypeObjectif(p as TypeObjectifDto);
            case 'unites-mesure':
                return id
                    ? this.service.modifierUniteMesure(id, p as UniteMesureDto)
                    : this.service.creerUniteMesure(p as UniteMesureDto);
            case 'niveaux-qualification':
                return id
                    ? this.service.modifierNiveauQualification(id, p as NiveauQualificationDto)
                    : this.service.creerNiveauQualification(p as NiveauQualificationDto);
            case 'types-alerte':
                return id
                    ? this.service.modifierTypeAlerte(id, p as TypeAlerteDto)
                    : this.service.creerTypeAlerte(p as TypeAlerteDto);
            case 'niveaux-alerte':
                return id
                    ? this.service.modifierNiveauAlerte(id, p as NiveauAlerteDto)
                    : this.service.creerNiveauAlerte(p as NiveauAlerteDto);
            default: return null;
        }
    }

    ouvrirSupprimer(el: FormElement): void {
        this.supprimantElement = el;
        this.showSupprimerDialog = true;
    }

    confirmerSuppression(): void {
        if (!this.supprimantElement?.id) return;
        const id = this.supprimantElement.id;
        const req$ = this.getSupprimerReq(id);
        if (!req$) return;
        this.supprimant = true;
        req$.pipe(takeUntil(this.destroy$), finalize(() => this.supprimant = false))
            .subscribe({
                next: () => {
                    this.showSupprimerDialog = false;
                    this.elements = this.elements.filter(e => e.id !== id);
                    this.messageService.add({ severity: 'warn', summary: 'Supprimé', detail: 'Élément supprimé.' });
                },
                error: (err) => this.messageService.add({
                    severity: 'error', summary: 'Erreur',
                    detail: err?.error?.message ?? 'La suppression a échoué.', life: 7000
                })
            });
    }

    private getSupprimerReq(id: string): Observable<unknown> | null {
        switch (this.listeType) {
            case 'types-objectif':     return this.service.supprimerTypeObjectif(id);
            case 'unites-mesure':      return this.service.supprimerUniteMesure(id);
            case 'niveaux-qualification': return this.service.supprimerNiveauQualification(id);
            case 'types-alerte':       return this.service.supprimerTypeAlerte(id);
            case 'niveaux-alerte':     return this.service.supprimerNiveauAlerte(id);
            default: return null;
        }
    }

    // ─── Helpers template ─────────────────────────────────────────────────────

    get dialogueTitre(): string {
        const prefix = this.editingId ? 'Modifier' : 'Nouveau';
        switch (this.listeType) {
            case 'types-objectif':     return `${prefix} type d'objectif`;
            case 'unites-mesure':      return `${prefix === 'Nouveau' ? 'Nouvelle' : prefix} unité de mesure`;
            case 'niveaux-qualification': return `${prefix} niveau de qualification`;
            case 'types-alerte':       return `${prefix} type d'alerte`;
            case 'niveaux-alerte':     return `${prefix} niveau d'alerte`;
            default: return prefix;
        }
    }

    get hasExtras(): boolean {
        return this.listeType !== 'types-objectif';
    }

    private vierge(): FormElement {
        const base: FormElement = { code: '', libelle: '', description: '', ordre: 0, actif: true };
        switch (this.listeType) {
            case 'unites-mesure':
                return { ...base, symbole: '', nbDecimales: 2, valeurMin: null, valeurMax: null };
            case 'niveaux-qualification':
                return { ...base, couleur: '#6b7280', points: 0, inclusDansIndice: true, rangGravite: 1 };
            case 'types-alerte':
                return { ...base, niveauAlerteId: '', seuil: 1, uniteSeuil: UniteSeuil.PERIODES, actionRecommandee: '' };
            case 'niveaux-alerte':
                return { ...base, couleur: '#6b7280', rang: 1, notifierCloche: true, notifierEmail: false };
            default:
                return base;
        }
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
