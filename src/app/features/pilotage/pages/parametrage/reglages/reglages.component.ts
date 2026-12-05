import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgPrimeModule } from '@prime-ng';
import { ConfirmationService, MenuItem } from 'primeng/api';
import { Menu } from 'primeng/menu';
import { Subject, forkJoin } from 'rxjs';
import { takeUntil, finalize } from 'rxjs/operators';

import { ParametragePilotageService } from '../../../services/parametrage-pilotage.service';
import { ReglagesPilotageDto, ExerciceDto } from '../../../models/pilotage.models';
import { StatutExercice } from '../../../models/pilotage.enums';
import { LicenceService } from '@core/licence/services/licence.service';
import { AlertService } from '@shared/alert-message/alert-message.service';
import { FormModal } from '@shared/form-modal/form-modal';
import { HeaderPage } from '@shared/header-page/header-page';
import { KpiCardComponent } from '@shared/kpi-card/kpi-card.component';
import { LicenceOuverteDirective } from '@shared/licence/licence-ouverte.directive';

@Component({
    selector: 'app-pilotage-reglages',
    standalone: true,
    imports: [CommonModule, FormsModule, NgPrimeModule, HeaderPage, FormModal, KpiCardComponent, LicenceOuverteDirective],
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
    private reglagesInitiaux: ReglagesPilotageDto = this.viergeReglages();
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
    rechercheExercice = '';
    filtreStatutExercice: 'TOUS' | StatutExercice = 'TOUS';
    menuActionsExercice: MenuItem[] = [];

    // ─── UI ───────────────────────────────────────────────────────────────────
    activeTab = 'reglages';
    skeletonRange = [1, 2, 3];
    readonly StatutExercice = StatutExercice;

    constructor(
        private parametrageService: ParametragePilotageService,
        private alertService: AlertService,
        private confirmationService: ConfirmationService,
        private licenceService: LicenceService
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
                this.reglages = { ...res.reglages };
                this.reglagesInitiaux = { ...res.reglages };
                this.exercices = res.exercices;
            },
            error: (err) => this.alertService.handleHttpError(err, 'Impossible de charger les réglages du pilotage.')
        });
    }

    // ─── Réglages ─────────────────────────────────────────────────────────────

    sauvegarderReglages(): void {
        if (this.seuilsInvalides) return;
        this.savingReglages = true;
        this.parametrageService.sauvegarderReglages(this.reglages)
            .pipe(takeUntil(this.destroy$), finalize(() => this.savingReglages = false))
            .subscribe({
                next: (r) => {
                    this.reglages = { ...r };
                    this.reglagesInitiaux = { ...r };
                    this.alertService.showSuccess('Réglages mis à jour.', 'Enregistré');
                },
                error: (err) => this.alertService.handleHttpError(err, "L'enregistrement a échoué.")
            });
    }

    reinitialiserReglages(): void {
        this.reglages = { ...this.reglagesInitiaux };
    }

    get seuilsInvalides(): boolean {
        const vert = this.seuilVertBorne;
        const orange = this.seuilOrangeBorne;
        return orange >= vert;
    }

    get seuilVertBorne(): number {
        return Math.max(0, Math.min(100, this.reglages.seuilIndiceVert ?? 0));
    }

    get seuilOrangeBorne(): number {
        return Math.max(0, Math.min(100, this.reglages.seuilIndiceOrange ?? 0));
    }

    get largeurRougePct(): number {
        return this.seuilsInvalides ? 50 : this.seuilOrangeBorne;
    }

    get largeurOrangePct(): number {
        return this.seuilsInvalides ? 0 : Math.max(0, this.seuilVertBorne - this.seuilOrangeBorne);
    }

    get largeurVertPct(): number {
        return this.seuilsInvalides ? 50 : Math.max(0, 100 - this.seuilVertBorne);
    }

    get borneRougeMax(): number {
        return Math.max(0, this.seuilOrangeBorne - 1);
    }

    get borneOrangeMax(): number {
        return Math.max(this.seuilOrangeBorne, this.seuilVertBorne - 1);
    }

    get reglagesModifies(): boolean {
        return this.reglages.seuilIndiceVert !== this.reglagesInitiaux.seuilIndiceVert
            || this.reglages.seuilIndiceOrange !== this.reglagesInitiaux.seuilIndiceOrange
            || this.reglages.couvertureMinimalePct !== this.reglagesInitiaux.couvertureMinimalePct
            || this.reglages.seuilTendancePct !== this.reglagesInitiaux.seuilTendancePct
            || this.reglages.delaiSaisieDefautJours !== this.reglagesInitiaux.delaiSaisieDefautJours
            || this.reglages.nbAlertesMax !== this.reglagesInitiaux.nbAlertesMax;
    }

    // ─── Exercices ────────────────────────────────────────────────────────────

    ouvrirCreerExercice(): void {
        this.editingExerciceId = null;
        const annee = new Date().getFullYear();
        this.exerciceForm = {
            annee,
            libelle: `Exercice ${annee}`,
            dateDebut: '',
            dateFin: ''
        };
        this.exerciceDateDebut = new Date(annee, 0, 1);
        this.exerciceDateFin = new Date(annee, 11, 31);
        this.showExerciceDialog = true;
    }

    onExerciceAnneeChange(annee: number | null): void {
        if (this.editingExerciceId || !annee || annee < 2000 || annee > 2100) return;
        if (!this.exerciceForm.libelle || /^Exercice \d{4}$/.test(this.exerciceForm.libelle.trim())) {
            this.exerciceForm.libelle = `Exercice ${annee}`;
        }
        this.exerciceDateDebut = new Date(annee, 0, 1);
        this.exerciceDateFin = new Date(annee, 11, 31);
    }

    get exerciceDatesInvalides(): boolean {
        if (!this.exerciceDateDebut || !this.exerciceDateFin) return false;
        return this.exerciceDateFin.getTime() <= this.exerciceDateDebut.getTime();
    }

    get exerciceDureeCourte(): boolean {
        if (!this.exerciceDateDebut || !this.exerciceDateFin || this.exerciceDatesInvalides) return false;
        const jours = (this.exerciceDateFin.getTime() - this.exerciceDateDebut.getTime()) / 86_400_000;
        return jours < 180;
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

    get exercicesFiltres(): ExerciceDto[] {
        const q = this.rechercheExercice.trim().toLowerCase();
        return this.exercices.filter(ex => {
            if (this.filtreStatutExercice !== 'TOUS' && ex.statut !== this.filtreStatutExercice) {
                return false;
            }
            if (q && !(String(ex.annee).includes(q) || (ex.libelle ?? '').toLowerCase().includes(q))) {
                return false;
            }
            return true;
        });
    }

    get exerciceActif(): ExerciceDto | null {
        const ouverts = this.exercices
            .filter(e => e.statut === StatutExercice.OUVERT)
            .sort((a, b) => (b.annee ?? 0) - (a.annee ?? 0));
        return ouverts[0] ?? null;
    }

    get nbExercicesOuverts(): number {
        return this.exercices.filter(e => e.statut === StatutExercice.OUVERT).length;
    }

    get nbExercicesClotures(): number {
        return this.exercices.filter(e => e.statut === StatutExercice.CLOTURE).length;
    }

    get meterMaxExercices(): number {
        return Math.max(this.exercices.length, 1);
    }

    get meterExerciceActif(): { label: string; value: number; color: string }[] {
        const pct = this.exerciceActif ? this.avancementExercicePct(this.exerciceActif) : 0;
        return [{ label: 'Avancement', value: pct, color: '#0084ca' }];
    }

    get meterExercicesOuverts(): { label: string; value: number; color: string }[] {
        return [{ label: 'Ouverts', value: this.nbExercicesOuverts, color: '#10b981' }];
    }

    get meterExercicesClotures(): { label: string; value: number; color: string }[] {
        return [{ label: 'Clôturés', value: this.nbExercicesClotures, color: '#9333ea' }];
    }

    get sousTexteExerciceActif(): string {
        const ex = this.exerciceActif;
        if (!ex) return 'Aucun exercice ouvert actuellement';
        return `${this.formatDateFr(ex.dateDebut)} → ${this.formatDateFr(ex.dateFin)} · ${this.libelleAvancementExercice(ex)}`;
    }

    avancementExercicePct(ex: ExerciceDto): number {
        if (ex.statut === StatutExercice.CLOTURE) return 100;
        if (!ex.dateDebut || !ex.dateFin) return 0;
        const debut = new Date(ex.dateDebut).getTime();
        const fin = new Date(ex.dateFin).getTime();
        if (Number.isNaN(debut) || Number.isNaN(fin) || fin <= debut) return 0;
        const maintenant = Date.now();
        if (maintenant <= debut) return 0;
        if (maintenant >= fin) return 100;
        return Math.round(((maintenant - debut) / (fin - debut)) * 100);
    }

    libelleAvancementExercice(ex: ExerciceDto): string {
        if (ex.statut === StatutExercice.CLOTURE) return 'Clôturé';
        if (!ex.dateDebut || !ex.dateFin) return 'En cours';
        const maintenant = Date.now();
        const debut = new Date(ex.dateDebut).getTime();
        const fin = new Date(ex.dateFin).getTime();
        const unJour = 86_400_000;
        if (maintenant < debut) {
            const j = Math.ceil((debut - maintenant) / unJour);
            return `Débute dans ${j} j`;
        }
        if (maintenant > fin) {
            return 'Échéance atteinte';
        }
        const restants = Math.max(0, Math.ceil((fin - maintenant) / unJour));
        return `${restants} j restant${restants > 1 ? 's' : ''}`;
    }

    ouvrirMenuExercice(event: Event, menu: Menu, ex: ExerciceDto): void {
        event.stopPropagation();
        const actionsOuvertes = this.licenceService.etat === null ? true : this.licenceService.etat.actionsOuvertes;
        const lectureSeule = !actionsOuvertes;
        const items: MenuItem[] = [
            {
                label: "Modifier l'exercice",
                icon: 'pi pi-pencil',
                disabled: lectureSeule,
                state: { tone: 'primary' },
                command: () => this.ouvrirEditerExercice(ex)
            }
        ];

        if (ex.statut === StatutExercice.OUVERT) {
            items.push({ separator: true });
            items.push({
                label: "Clôturer l'exercice",
                icon: 'pi pi-lock',
                disabled: lectureSeule,
                state: { tone: 'warn' },
                command: () => this.ouvrirCloturer(ex)
            });
        }

        this.menuActionsExercice = items;
        menu.toggle(event);
    }

    private formatDateFr(iso: string | null | undefined): string {
        if (!iso) return '—';
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return iso;
        const dd = String(d.getDate()).padStart(2, '0');
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        return `${dd}/${mm}/${d.getFullYear()}`;
    }

    // ─── Utilitaires ──────────────────────────────────────────────────────────

    private toISO(d: Date | null): string | null {
        if (!d) return null;
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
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
