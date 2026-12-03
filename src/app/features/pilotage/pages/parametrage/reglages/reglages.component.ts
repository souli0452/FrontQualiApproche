import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgPrimeModule } from '@prime-ng';
import { ConfirmationService } from 'primeng/api';
import { Subject, forkJoin } from 'rxjs';
import { takeUntil, finalize } from 'rxjs/operators';

import { ParametragePilotageService } from '../../../services/parametrage-pilotage.service';
import { ReglagesPilotageDto, ExerciceDto } from '../../../models/pilotage.models';
import { StatutExercice } from '../../../models/pilotage.enums';
import { AlertService } from '@shared/alert-message/alert-message.service';
import { HeaderPage } from '@shared/header-page/header-page';
import { LicenceOuverteDirective } from '@shared/licence/licence-ouverte.directive';

@Component({
    selector: 'app-pilotage-reglages',
    standalone: true,
    imports: [CommonModule, FormsModule, NgPrimeModule, HeaderPage, LicenceOuverteDirective],
    templateUrl: './reglages.component.html'
})
export class ReglagesComponent implements OnInit, OnDestroy {

    private destroy$ = new Subject<void>();

    breadcrumbs = [
        { label: 'Tableau de bord', routerLink: '/' },
        { label: 'Pilotage du processus', routerLink: '/pilotage' },
        { label: 'Réglages' }
    ];

    // ─── Réglages généraux ────────────────────────────────────────────────────
    reglages: ReglagesPilotageDto = this.viergeReglages();
    loadingReglages = false;
    savingReglages = false;

    // ─── Exercices ────────────────────────────────────────────────────────────
    exercices: ExerciceDto[] = [];
    loadingExercices = false;
    showExerciceDialog = false;
    savingExercice = false;
    editingExerciceId: string | null = null;
    exerciceForm: ExerciceDto = this.viergeExercice();
    exerciceDateDebut: Date | null = null;
    exerciceDateFin: Date | null = null;

    // ─── UI ───────────────────────────────────────────────────────────────────
    activeTab = 'reglages';
    skeletonRange = [1, 2, 3];
    readonly StatutExercice = StatutExercice;

    constructor(
        private parametrageService: ParametragePilotageService,
        private alertService: AlertService,
        private confirmationService: ConfirmationService
    ) {}

    ngOnInit(): void {
        this.loadingReglages = true;
        this.loadingExercices = true;
        forkJoin({
            reglages: this.parametrageService.getReglages(),
            exercices: this.parametrageService.getExercices()
        }).pipe(
            takeUntil(this.destroy$),
            finalize(() => { this.loadingReglages = false; this.loadingExercices = false; })
        ).subscribe({
            next: (res) => {
                this.reglages = res.reglages;
                this.exercices = res.exercices;
            },
            error: (err) => this.alertService.handleHttpError(err, 'Impossible de charger les réglages du pilotage.')
        });
    }

    // ─── Réglages ─────────────────────────────────────────────────────────────

    sauvegarderReglages(): void {
        this.savingReglages = true;
        this.parametrageService.sauvegarderReglages(this.reglages)
            .pipe(takeUntil(this.destroy$), finalize(() => this.savingReglages = false))
            .subscribe({
                next: (r) => {
                    this.reglages = r;
                    this.alertService.showSuccess('Réglages mis à jour.', 'Enregistré');
                },
                error: (err) => this.alertService.handleHttpError(err, "L'enregistrement a échoué.")
            });
    }

    // ─── Exercices ────────────────────────────────────────────────────────────

    ouvrirCreerExercice(): void {
        this.editingExerciceId = null;
        this.exerciceForm = this.viergeExercice();
        this.exerciceDateDebut = null;
        this.exerciceDateFin = null;
        this.showExerciceDialog = true;
    }

    ouvrirEditerExercice(ex: ExerciceDto): void {
        this.editingExerciceId = ex.id ?? null;
        this.exerciceForm = { ...ex };
        this.exerciceDateDebut = ex.dateDebut ? new Date(ex.dateDebut) : null;
        this.exerciceDateFin = ex.dateFin ? new Date(ex.dateFin) : null;
        this.showExerciceDialog = true;
    }

    sauvegarderExercice(): void {
        this.savingExercice = true;
        const payload: ExerciceDto = {
            ...this.exerciceForm,
            dateDebut: this.toISO(this.exerciceDateDebut) ?? '',
            dateFin: this.toISO(this.exerciceDateFin) ?? ''
        };
        const req$ = this.editingExerciceId
            ? this.parametrageService.modifierExercice(this.editingExerciceId, payload)
            : this.parametrageService.creerExercice(payload);

        req$.pipe(takeUntil(this.destroy$), finalize(() => this.savingExercice = false))
            .subscribe({
                next: (ex) => {
                    this.showExerciceDialog = false;
                    this.exercices = this.editingExerciceId
                        ? this.exercices.map(e => e.id === ex.id ? ex : e)
                        : [...this.exercices, ex];
                    this.alertService.showSuccess(this.editingExerciceId ? 'Exercice mis à jour.' : 'Exercice créé.');
                },
                error: (err) => this.alertService.handleHttpError(err, "L'enregistrement a échoué.")
            });
    }

    ouvrirCloturer(ex: ExerciceDto): void {
        if (!ex?.id) return;
        this.confirmationService.confirm({
            key: 'pilotageReglages',
            header: "Clôturer l'exercice",
            message: `Cette action est irréversible. L'exercice « ${ex.libelle} » sera clôturé et aucune nouvelle saisie ne sera possible. Confirmez-vous ?`,
            icon: 'pi pi-exclamation-triangle',
            rejectButtonProps: { label: 'Annuler', severity: 'secondary', outlined: true, size: 'small' },
            acceptButtonProps: { label: 'Clôturer', icon: 'pi pi-lock', severity: 'warn', size: 'small' },
            accept: () => {
                this.parametrageService.cloturerExercice(ex.id!, true)
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: (updated) => {
                            this.exercices = this.exercices.map(e => e.id === updated.id ? updated : e);
                            this.alertService.showWarning(`L'exercice ${updated.libelle} a été clôturé.`, 'Clôturé');
                        },
                        error: (err) => this.alertService.handleHttpError(err, 'La clôture a échoué.')
                    });
            }
        });
    }

    get exerciceDialogueTitre(): string {
        return this.editingExerciceId ? 'Modifier l\'exercice' : 'Nouvel exercice';
    }

    // ─── Utilitaires ──────────────────────────────────────────────────────────

    private toISO(d: Date | null): string | null {
        return d ? d.toISOString().split('T')[0] : null;
    }

    private viergeReglages(): ReglagesPilotageDto {
        return {
            seuilIndiceVert: 80,
            seuilIndiceOrange: 60,
            couvertureMinimalePct: 50,
            delaiSaisieDefautJours: 7,
            seuilTendancePct: 5,
            nbAlertesMax: 20
        };
    }

    private viergeExercice(): ExerciceDto {
        return {
            annee: new Date().getFullYear(),
            libelle: '',
            dateDebut: '',
            dateFin: ''
        };
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
