import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgPrimeModule } from '@prime-ng';
import { Subject, forkJoin } from 'rxjs';
import { takeUntil, finalize } from 'rxjs/operators';

import { AlertService } from '@shared/alert-message/alert-message.service';
import { AiAssistButtonComponent } from '@shared/ia/ai-assist-button.component';
import { LicenceOuverteDirective } from '@shared/licence/licence-ouverte.directive';
import { SelectInputComponent } from '@shared/ui/select-input/select-input.component';

import { ProcessusPilotageService } from '../../services/processus-pilotage.service';
import { ObjectifService } from '../../services/objectif.service';
import { IndicateurService } from '../../services/indicateur.service';
import { ParametragePilotageService } from '../../services/parametrage-pilotage.service';

import {
    ProcessusPiloteDto,
    ObjectifDto, ObjectifSaisieDto,
    IndicateurDto, IndicateurSaisieDto, DesactivationSaisieDto,
    ExerciceDto, TypeObjectifDto, UniteMesureDto, ListesPilotageDto
} from '../../models/pilotage.models';
import { FrequenceMesure, OrigineDonnee, SensPerformance, StatutExercice } from '../../models/pilotage.enums';
import { AuthService } from '@core/auth/auth.service';

/** Une personne de l'annuaire, pour choisir le responsable de la mesure ou l'autorité de validation. */
interface PersonneChoix {
    id: string;
    nom: string;
}

@Component({
    selector: 'app-pilotage-objectifs-indicateurs',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        NgPrimeModule,
        SelectInputComponent,
        LicenceOuverteDirective,
        AiAssistButtonComponent
    ],
    templateUrl: './objectifs-indicateurs.component.html'
})
export class ObjectifsIndicateursComponent implements OnInit, OnDestroy {

    private destroy$ = new Subject<void>();

    // ─── Listes de référence ─────────────────────────────────────────────────
    processus: ProcessusPiloteDto[] = [];
    exercices: ExerciceDto[] = [];
    typesObjectif: TypeObjectifDto[] = [];
    unitesMesure: UniteMesureDto[] = [];
    listes: ListesPilotageDto | null = null;

    // ─── Sélections ──────────────────────────────────────────────────────────
    selectedProcessus: ProcessusPiloteDto | null = null;
    selectedExerciceId: string | null = null;

    // ─── Données ─────────────────────────────────────────────────────────────
    objectifs: ObjectifDto[] = [];
    indicateurs: IndicateurDto[] = [];
    expandedObjectifs = new Set<string>();

    // ─── États UI ────────────────────────────────────────────────────────────
    loadingData = false;
    loadingObjInd = false;

    // ─── Dialog — Objectif ───────────────────────────────────────────────────
    showObjDialog = false;
    savingObj = false;
    editingObjId: string | null = null;
    objForm: ObjectifSaisieDto = this.viergeObj();
    objDateDebut: Date | null = null;
    objDateFin: Date | null = null;

    // ─── Dialog — Indicateur ─────────────────────────────────────────────────
    showIndDialog = false;
    savingInd = false;
    editingIndId: string | null = null;
    indForm: IndicateurSaisieDto = this.viergeInd();
    indDateActivation: Date | null = null;
    personnes: PersonneChoix[] = [];

    // ─── Dialog — Désactivation ──────────────────────────────────────────────
    showDesactDialog = false;
    savingDesact = false;
    desactIndId: string | null = null;
    desactForm: DesactivationSaisieDto = { dateArret: '', motif: '' };
    desactDate: Date | null = null;

    constructor(
        private processusService: ProcessusPilotageService,
        private objectifService: ObjectifService,
        private indicateurService: IndicateurService,
        private parametrageService: ParametragePilotageService,
        private alertService: AlertService,
        private authService: AuthService
    ) {}

    readonly sourceObjDescription = (): string => this.objForm.description ?? '';
    readonly sourceIndDefinition = (): string => this.indForm.definition ?? '';

    get unitesMesureOptions(): { label: string; value: string }[] {
        return this.unitesMesure.map(u => ({
            label: u.symbole ? `${u.libelle} (${u.symbole})` : u.libelle,
            value: u.id ?? ''
        }));
    }

    ngOnInit(): void {
        this.chargerPersonnes();
        this.loadingData = true;
        forkJoin({
            processus: this.processusService.getProcessus(),
            exercices: this.parametrageService.getExercices(),
            typesObjectif: this.parametrageService.getTypesObjectif(),
            unitesMesure: this.parametrageService.getUnitesMesure(),
            listes: this.indicateurService.getListes()
        }).pipe(
            takeUntil(this.destroy$),
            finalize(() => this.loadingData = false)
        ).subscribe({
            next: (res) => {
                this.processus = res.processus;
                this.exercices = res.exercices;
                this.typesObjectif = res.typesObjectif;
                this.unitesMesure = res.unitesMesure;
                this.listes = res.listes;
                if (res.processus.length > 0) {
                    this.selectedProcessus = res.processus[0];
                    const ouvert = res.exercices.find(e => e.statut === StatutExercice.OUVERT);
                    this.selectedExerciceId = ouvert?.id ?? res.exercices[0]?.id ?? null;
                    this.chargerObjectifsEtIndicateurs();
                }
            },
            error: (err) => this.alertService.handleHttpError(err, 'Impossible de charger les données de pilotage.')
        });
    }

    onProcessusChange(): void {
        this.objectifs = [];
        this.indicateurs = [];
        this.expandedObjectifs.clear();
        this.chargerObjectifsEtIndicateurs();
    }

    onExerciceChange(): void {
        this.chargerObjectifsEtIndicateurs();
    }

    private chargerObjectifsEtIndicateurs(): void {
        if (!this.selectedProcessus) return;
        this.loadingObjInd = true;
        const filters = this.selectedExerciceId ? { exerciceId: this.selectedExerciceId } : undefined;
        forkJoin({
            objectifs: this.objectifService.getByProcessus(this.selectedProcessus.id, filters),
            indicateurs: this.indicateurService.getByProcessus(this.selectedProcessus.id, filters)
        }).pipe(
            takeUntil(this.destroy$),
            finalize(() => this.loadingObjInd = false)
        ).subscribe({
            next: (res) => {
                this.objectifs = res.objectifs;
                this.indicateurs = res.indicateurs;
            }
        });
    }

    // ─── Expandable ──────────────────────────────────────────────────────────

    toggleObjectif(id: string): void {
        if (this.expandedObjectifs.has(id)) this.expandedObjectifs.delete(id);
        else this.expandedObjectifs.add(id);
    }

    indicateursParObjectif(objectifId: string): IndicateurDto[] {
        return this.indicateurs.filter(i => i.objectifId === objectifId);
    }

    // ─── Dialogs — Objectif ──────────────────────────────────────────────────

    ouvrirCreerObjectif(): void {
        this.editingObjId = null;
        this.objForm = this.viergeObj();
        this.objDateDebut = null;
        this.objDateFin = null;
        this.showObjDialog = true;
    }

    ouvrirEditerObjectif(obj: ObjectifDto): void {
        this.editingObjId = obj.id;
        this.objForm = {
            intitule: obj.intitule,
            description: obj.description ?? '',
            typeObjectifId: obj.typeObjectifId,
            exerciceId: obj.exerciceId,
            objectifParentId: obj.objectifParentId ?? null,
            responsableId: null,
            dateDebut: null,
            dateFin: null
        };
        this.objDateDebut = obj.dateDebut ? new Date(obj.dateDebut) : null;
        this.objDateFin = obj.dateFin ? new Date(obj.dateFin) : null;
        this.showObjDialog = true;
    }

    sauvegarderObjectif(): void {
        if (!this.selectedProcessus) return;
        this.savingObj = true;
        const payload: ObjectifSaisieDto = {
            ...this.objForm,
            dateDebut: this.toISO(this.objDateDebut),
            dateFin: this.toISO(this.objDateFin)
        };
        const req$ = this.editingObjId
            ? this.objectifService.modifier(this.editingObjId, payload)
            : this.objectifService.creer(this.selectedProcessus.id, payload);

        req$.pipe(takeUntil(this.destroy$), finalize(() => this.savingObj = false))
            .subscribe({
                next: () => {
                    this.showObjDialog = false;
                    this.alertService.showSuccess(this.editingObjId ? 'Objectif mis à jour.' : 'Objectif créé.');
                    this.chargerObjectifsEtIndicateurs();
                },
                error: (err) => this.alertService.handleHttpError(err, "L'enregistrement a échoué.")
            });
    }

    // ─── Dialogs — Indicateur ─────────────────────────────────────────────────

    ouvrirCreerIndicateur(objectifId: string): void {
        this.editingIndId = null;
        this.indForm = { ...this.viergeInd(), objectifId };
        this.indDateActivation = null;
        this.showIndDialog = true;
    }

    ouvrirEditerIndicateur(ind: IndicateurDto): void {
        this.editingIndId = ind.id;
        this.indForm = {
            objectifId: ind.objectifId,
            intitule: ind.intitule,
            definition: ind.definition ?? '',
            modeCalcul: ind.modeCalcul ?? '',
            sourceDonnees: ind.sourceDonnees ?? '',
            uniteMesureId: ind.uniteMesureId,
            sens: ind.sens,
            frequence: ind.frequence,
            poids: ind.poids,
            origine: ind.origine,
            cible: ind.cible,
            seuilCritique: ind.seuilCritique,
            delaiSaisieJours: ind.delaiSaisieJours ?? null,
            preuveObligatoire: ind.preuveObligatoire,
            responsableMesureId: ind.responsableMesureId ?? null,
            dateActivation: null,
            doubleValidation: ind.doubleValidation ?? false,
            autoriteValidationId: ind.autoriteValidationId ?? null
        };
        this.indDateActivation = ind.dateActivation ? new Date(ind.dateActivation) : null;
        this.showIndDialog = true;
    }

    sauvegarderIndicateur(): void {
        this.savingInd = true;
        const payload: IndicateurSaisieDto = {
            ...this.indForm,
            dateActivation: this.toISO(this.indDateActivation),
            autoriteValidationId: this.indForm.doubleValidation ? this.indForm.autoriteValidationId ?? null : null
        };
        const req$ = this.editingIndId
            ? this.indicateurService.modifier(this.editingIndId, payload)
            : this.indicateurService.creer(this.indForm.objectifId, payload);

        req$.pipe(takeUntil(this.destroy$), finalize(() => this.savingInd = false))
            .subscribe({
                next: () => {
                    this.showIndDialog = false;
                    this.alertService.showSuccess(this.editingIndId ? 'Indicateur mis à jour.' : 'Indicateur créé.');
                    this.chargerObjectifsEtIndicateurs();
                },
                error: (err) => this.alertService.handleHttpError(err, "L'enregistrement a échoué.")
            });
    }

    // ─── Dialogs — Désactivation ──────────────────────────────────────────────

    ouvrirDesactiver(ind: IndicateurDto): void {
        this.desactIndId = ind.id;
        this.desactForm = { dateArret: '', motif: '' };
        this.desactDate = null;
        this.showDesactDialog = true;
    }

    confirmerDesactivation(): void {
        if (!this.desactIndId || !this.desactDate) return;
        this.savingDesact = true;
        const payload: DesactivationSaisieDto = {
            dateArret: this.toISO(this.desactDate) ?? '',
            motif: this.desactForm.motif
        };
        this.indicateurService.desactiver(this.desactIndId, payload)
            .pipe(takeUntil(this.destroy$), finalize(() => this.savingDesact = false))
            .subscribe({
                next: () => {
                    this.showDesactDialog = false;
                    this.alertService.showWarning("L'indicateur a été désactivé.", 'Désactivé');
                    this.chargerObjectifsEtIndicateurs();
                },
                error: (err) => this.alertService.handleHttpError(err, 'La désactivation a échoué.')
            });
    }

    // ─── Computed helpers ────────────────────────────────────────────────────

    get ponderationsOptions(): { label: string; value: number }[] {
        return (this.listes?.ponderations ?? []).map(p => ({ label: String(p), value: p }));
    }

    get objectifsParents(): ObjectifDto[] {
        return this.objectifs.filter(o =>
            o.id !== this.editingObjId &&
            o.exerciceId === this.objForm.exerciceId
        );
    }

    get exerciceSelectionne(): ExerciceDto | undefined {
        return this.exercices.find(e => e.id === this.selectedExerciceId);
    }

    get objDialogTitre(): string {
        return this.editingObjId ? 'Modifier l\'objectif' : 'Nouvel objectif';
    }

    get indDialogTitre(): string {
        return this.editingIndId ? 'Modifier l\'indicateur' : 'Nouvel indicateur';
    }

    // ─── Utilitaires ────────────────────────────────────────────────────────
    private toISO(d: Date | null): string | null {
        return d ? d.toISOString().split('T')[0] : null;
    }

    private viergeObj(): ObjectifSaisieDto {
        return {
            intitule: '',
            description: '',
            typeObjectifId: this.typesObjectif[0]?.id ?? '',
            exerciceId: this.selectedExerciceId ?? '',
            objectifParentId: null,
            responsableId: null,
            dateDebut: null,
            dateFin: null
        };
    }

    private viergeInd(): IndicateurSaisieDto {
        return {
            objectifId: '',
            intitule: '',
            definition: '',
            modeCalcul: '',
            sourceDonnees: '',
            uniteMesureId: this.unitesMesure[0]?.id ?? '',
            sens: SensPerformance.MAXIMISER,
            frequence: FrequenceMesure.MENSUELLE,
            poids: this.listes?.ponderations[0] ?? 1,
            origine: OrigineDonnee.MANUELLE,
            cible: 0,
            seuilCritique: 0,
            preuveObligatoire: false,
            delaiSaisieJours: null,
            responsableMesureId: null,
            dateActivation: null,
            doubleValidation: false,
            autoriteValidationId: null
        };
    }

    /** L'annuaire, pour les choix de personnes ; son échec n'empêche pas d'ouvrir la page. */
    private chargerPersonnes(): void {
        this.authService.getAllUsers(0, 1000)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (res: unknown) => {
                    const r = res as { data?: { content?: unknown[] } | unknown[] };
                    const brut = Array.isArray(r?.data) ? r.data : (r?.data as { content?: unknown[] })?.content ?? [];
                    this.personnes = (brut as Array<Record<string, string>>).map(u => ({
                        id: u['userId'] ?? u['id'],
                        nom: [u['firstName'], u['lastName']].filter(Boolean).join(' ') || u['email'] || u['username']
                    })).filter(p => !!p.id);
                },
                error: () => this.personnes = []
            });
    }

    /** Le nom d'une personne choisie, pour l'afficher dans la liste des indicateurs. */
    nomDe(id: string | null): string {
        if (!id) return '—';
        return this.personnes.find(p => p.id === id)?.nom ?? id;
    }

    skeletonRange = [1, 2, 3];

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
