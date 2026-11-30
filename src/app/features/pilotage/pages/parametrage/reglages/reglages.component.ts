import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgPrimeModule } from '@prime-ng';
import { MessageService } from 'primeng/api';
import { Subject, forkJoin } from 'rxjs';
import { takeUntil, finalize } from 'rxjs/operators';

import { ParametragePilotageService } from '../../../services/parametrage-pilotage.service';
import { ReglagesPilotageDto, ExerciceDto } from '../../../models/pilotage.models';
import { StatutExercice } from '../../../models/pilotage.enums';
import { HeaderPage } from '@shared/header-page/header-page';

@Component({
    selector: 'app-pilotage-reglages',
    standalone: true,
    imports: [CommonModule, FormsModule, NgPrimeModule, HeaderPage],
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

    // ─── Clôture ──────────────────────────────────────────────────────────────
    showCloturerDialog = false;
    cloturantExercice: ExerciceDto | null = null;
    cloturant = false;

    // ─── UI ───────────────────────────────────────────────────────────────────
    activeTab = 'reglages';
    skeletonRange = [1, 2, 3];
    readonly StatutExercice = StatutExercice;

    constructor(
        private parametrageService: ParametragePilotageService,
        private messageService: MessageService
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
            }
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
                    this.messageService.add({ severity: 'success', summary: 'Enregistré', detail: 'Réglages mis à jour.' });
                },
                error: (err) => this.messageService.add({
                    severity: 'error', summary: 'Erreur',
                    detail: err?.error?.message ?? 'L\'enregistrement a échoué.', life: 7000
                })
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
                    this.messageService.add({
                        severity: 'success', summary: 'Succès',
                        detail: this.editingExerciceId ? 'Exercice mis à jour.' : 'Exercice créé.'
                    });
                },
                error: (err) => this.messageService.add({
                    severity: 'error', summary: 'Erreur',
                    detail: err?.error?.message ?? 'L\'enregistrement a échoué.', life: 7000
                })
            });
    }

    ouvrirCloturer(ex: ExerciceDto): void {
        this.cloturantExercice = ex;
        this.showCloturerDialog = true;
    }

    confirmerCloture(): void {
        if (!this.cloturantExercice?.id) return;
        this.cloturant = true;
        this.parametrageService.cloturerExercice(this.cloturantExercice.id, true)
            .pipe(takeUntil(this.destroy$), finalize(() => this.cloturant = false))
            .subscribe({
                next: (ex) => {
                    this.showCloturerDialog = false;
                    this.exercices = this.exercices.map(e => e.id === ex.id ? ex : e);
                    this.messageService.add({
                        severity: 'warn', summary: 'Clôturé',
                        detail: `L'exercice ${ex.libelle} a été clôturé.`
                    });
                },
                error: (err) => this.messageService.add({
                    severity: 'error', summary: 'Erreur',
                    detail: err?.error?.message ?? 'La clôture a échoué.', life: 7000
                })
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
