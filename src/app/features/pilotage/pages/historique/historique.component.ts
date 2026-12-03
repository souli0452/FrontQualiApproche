import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgPrimeModule } from '@prime-ng';
import { Subject, interval } from 'rxjs';
import { takeUntil, finalize, takeWhile, switchMap } from 'rxjs/operators';

import { AlertService } from '@shared/alert-message/alert-message.service';
import { LicenceOuverteDirective } from '@shared/licence/licence-ouverte.directive';
import { SelectInputComponent } from '@shared/ui/select-input/select-input.component';

import { ProcessusPilotageService } from '../../services/processus-pilotage.service';
import { JournalService } from '../../services/journal.service';
import { ExportPilotageService } from '../../services/export-pilotage.service';
import { AlerteService } from '../../services/alerte.service';
import { ParametragePilotageService } from '../../services/parametrage-pilotage.service';
import { TableauDeBordService } from '../../services/tableau-de-bord.service';

import {
    ProcessusPiloteDto, JournalDto, ExportDto, ExportSaisieDto,
    AlerteDto, ExerciceDto, FenetreDto
} from '../../models/pilotage.models';
import {
    ActionJournal, FormatExport, ModeleRapport, StatutAlerte, StatutExport
} from '../../models/pilotage.enums';
import { AlerteBadgeComponent } from '../../components/alerte-badge/alerte-badge.component';

@Component({
    selector: 'app-pilotage-historique',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        NgPrimeModule,
        AlerteBadgeComponent,
        SelectInputComponent,
        LicenceOuverteDirective
    ],
    templateUrl: './historique.component.html'
})
export class HistoriqueComponent implements OnInit, OnDestroy {

    private destroy$ = new Subject<void>();

    // ─── Listes de référence ─────────────────────────────────────────────────
    processus: ProcessusPiloteDto[] = [];
    exercices: ExerciceDto[] = [];
    fenetresExport: FenetreDto[] = [];
    selectedProcessus: ProcessusPiloteDto | null = null;

    // ─── Journal ──────────────────────────────────────────────────────────────
    journalEntries: JournalDto[] = [];
    journalTotal = 0;
    journalPage = 0;
    journalSize = 20;
    journalFiltreType: string | null = null;
    loadingJournal = false;

    // ─── Exports ──────────────────────────────────────────────────────────────
    exports: ExportDto[] = [];
    loadingExports = false;
    showExportForm = false;
    generatingExport = false;
    loadingFenetresExport = false;
    exportForm: ExportSaisieDto = this.viergeExport();

    // ─── Alertes ──────────────────────────────────────────────────────────────
    alertes: AlerteDto[] = [];
    loadingAlertes = false;
    traitantAlerte: string | null = null;
    afficherToutesAlertes = false;

    // ─── UI ───────────────────────────────────────────────────────────────────
    activeTab = 'journal';
    loadingProcessus = false;

    // ─── Enum pour template ───────────────────────────────────────────────────
    readonly StatutExport = StatutExport;
    readonly StatutAlerte = StatutAlerte;
    readonly ActionJournal = ActionJournal;

    readonly actionTypeOptions = [
        { label: 'Toutes les actions', value: null },
        { label: 'Création', value: ActionJournal.CREATION },
        { label: 'Modification', value: ActionJournal.MODIFICATION },
        { label: 'Soumission', value: ActionJournal.SOUMISSION },
        { label: 'Validation', value: ActionJournal.VALIDATION },
        { label: 'Rejet', value: ActionJournal.REJET },
        { label: 'Désactivation', value: ActionJournal.DESACTIVATION }
    ];

    readonly modeleOptions = [
        { label: 'Rapport complet', value: ModeleRapport.COMPLET },
        { label: 'Synthèse', value: ModeleRapport.SYNTHESE },
        { label: 'Indicateurs uniquement', value: ModeleRapport.INDICATEURS }
    ];

    readonly formatOptions = [
        { label: 'PDF', value: FormatExport.PDF },
        { label: 'Word (.docx)', value: FormatExport.WORD }
    ];

    constructor(
        private processusService: ProcessusPilotageService,
        private journalService: JournalService,
        private exportService: ExportPilotageService,
        private alerteService: AlerteService,
        private parametrageService: ParametragePilotageService,
        private tdbService: TableauDeBordService,
        private alertService: AlertService
    ) {}

    ngOnInit(): void {
        this.loadingProcessus = true;
        this.processusService.getProcessus()
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingProcessus = false))
            .subscribe({
                next: (liste) => {
                    this.processus = liste;
                    if (liste.length > 0) {
                        this.selectedProcessus = liste[0];
                        this.chargerTout();
                    }
                },
                error: (err) => this.alertService.handleHttpError(err, 'Impossible de charger les processus de pilotage.')
            });

        this.parametrageService.getExercices()
            .pipe(takeUntil(this.destroy$))
            .subscribe({ next: (e) => this.exercices = e });
    }

    onProcessusChange(): void {
        this.journalEntries = [];
        this.exports = [];
        this.alertes = [];
        this.journalPage = 0;
        this.chargerTout();
    }

    private chargerTout(): void {
        this.chargerJournal();
        this.chargerExports();
        this.chargerAlertes();
    }

    // ─── Journal ──────────────────────────────────────────────────────────────

    private chargerJournal(): void {
        if (!this.selectedProcessus) return;
        this.loadingJournal = true;
        const filters: Record<string, unknown> = { page: this.journalPage, size: this.journalSize };
        if (this.journalFiltreType) filters['type'] = this.journalFiltreType;

        this.journalService.getByProcessus(this.selectedProcessus.id, {
            type: this.journalFiltreType ?? undefined,
            page: this.journalPage,
            size: this.journalSize
        }).pipe(takeUntil(this.destroy$), finalize(() => this.loadingJournal = false))
            .subscribe({
                next: (res) => {
                    this.journalEntries = res.data.content;
                    this.journalTotal = res.data.totalElements;
                }
            });
    }

    onJournalPage(event: { first?: number; rows?: number }): void {
        this.journalPage = (event.first ?? 0) / (event.rows ?? this.journalSize);
        this.journalSize = event.rows ?? this.journalSize;
        this.chargerJournal();
    }

    onJournalFiltreChange(): void {
        this.journalPage = 0;
        this.chargerJournal();
    }

    // ─── Exports ──────────────────────────────────────────────────────────────

    private chargerExports(): void {
        if (!this.selectedProcessus) return;
        this.loadingExports = true;
        this.exportService.getByProcessus(this.selectedProcessus.id)
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingExports = false))
            .subscribe({
                next: (exports) => {
                    this.exports = exports;
                    if (this.exportsEnCours.length > 0) this.lancerPolling();
                }
            });
    }

    ouvrirFormulaireExport(): void {
        this.exportForm = this.viergeExport();
        this.fenetresExport = [];
        this.showExportForm = true;
        if (this.selectedProcessus) {
            this.loadingFenetresExport = true;
            this.tdbService.getFenetres(this.selectedProcessus.id)
                .pipe(takeUntil(this.destroy$), finalize(() => this.loadingFenetresExport = false))
                .subscribe({ next: (f) => this.fenetresExport = f });
        }
    }

    genererRapport(): void {
        if (!this.selectedProcessus) return;
        this.generatingExport = true;
        this.exportService.generer(this.selectedProcessus.id, this.exportForm)
            .pipe(takeUntil(this.destroy$), finalize(() => this.generatingExport = false))
            .subscribe({
                next: (exp) => {
                    this.showExportForm = false;
                    this.exports = [exp, ...this.exports];
                    this.alertService.showInfo('Le rapport est en cours de génération.', 'Génération lancée');
                    this.lancerPolling();
                },
                error: (err) => this.alertService.handleHttpError(err, 'La génération a échoué.')
            });
    }

    telecharger(exp: ExportDto): void {
        this.exportService.telecharger(exp.id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (blob) => {
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = exp.nomFichier ?? `rapport-${exp.id}.${exp.format.toLowerCase()}`;
                    a.click();
                    URL.revokeObjectURL(url);
                },
                error: (err) => this.alertService.handleHttpError(err, 'Le téléchargement a échoué.')
            });
    }

    relancer(exp: ExportDto): void {
        this.exportService.relancer(exp.id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (updated) => {
                    this.exports = this.exports.map(e => e.id === updated.id ? updated : e);
                    this.alertService.showInfo('Génération relancée.', 'Relancé');
                    this.lancerPolling();
                },
                error: (err) => this.alertService.handleHttpError(err, 'Impossible de relancer la génération.')
            });
    }

    private lancerPolling(): void {
        interval(5000).pipe(
            takeWhile(() => this.exportsEnCours.length > 0),
            takeUntil(this.destroy$),
            switchMap(() => {
                if (!this.selectedProcessus) return [];
                return this.exportService.getByProcessus(this.selectedProcessus.id);
            })
        ).subscribe({ next: (exports) => this.exports = exports });
    }

    // ─── Alertes ──────────────────────────────────────────────────────────────

    private chargerAlertes(): void {
        if (!this.selectedProcessus) return;
        this.loadingAlertes = true;
        this.alerteService.getByProcessus(this.selectedProcessus.id)
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingAlertes = false))
            .subscribe({ next: (a) => this.alertes = a });
    }

    traiterAlerte(alerte: AlerteDto): void {
        this.traitantAlerte = alerte.id;
        this.alerteService.traiter(alerte.id)
            .pipe(takeUntil(this.destroy$), finalize(() => this.traitantAlerte = null))
            .subscribe({
                next: (updated) => {
                    this.alertes = this.alertes.map(a => a.id === updated.id ? updated : a);
                    this.alertService.showSuccess('Alerte marquée comme traitée.', 'Traitée');
                },
                error: (err) => this.alertService.handleHttpError(err, 'Le traitement de cette alerte a échoué.')
            });
    }

    // ─── Helpers ──────────────────────────────────────────────────────────────

    get exportsEnCours(): ExportDto[] {
        return this.exports.filter(e => e.statut === StatutExport.EN_COURS);
    }

    get alertesFiltrees(): AlerteDto[] {
        return this.afficherToutesAlertes ? this.alertes : this.alertes.filter(a => a.statut === StatutAlerte.ACTIVE);
    }

    actionIcon(action: ActionJournal): string {
        switch (action) {
            case ActionJournal.CREATION:      return 'pi-plus-circle';
            case ActionJournal.MODIFICATION:  return 'pi-pencil';
            case ActionJournal.SOUMISSION:    return 'pi-send';
            case ActionJournal.VALIDATION:    return 'pi-check-circle';
            case ActionJournal.REJET:         return 'pi-times-circle';
            case ActionJournal.DESACTIVATION: return 'pi-ban';
            default: return 'pi-circle';
        }
    }

    actionColor(action: ActionJournal): string {
        switch (action) {
            case ActionJournal.CREATION:      return 'text-green-500';
            case ActionJournal.MODIFICATION:  return 'text-blue-500';
            case ActionJournal.SOUMISSION:    return 'text-orange-500';
            case ActionJournal.VALIDATION:    return 'text-green-600';
            case ActionJournal.REJET:         return 'text-red-500';
            case ActionJournal.DESACTIVATION: return 'text-surface-400';
            default: return 'text-surface-400';
        }
    }

    exportTaille(octets: number | null): string {
        if (!octets) return '';
        if (octets < 1024) return `${octets} o`;
        if (octets < 1024 * 1024) return `${(octets / 1024).toFixed(0)} Ko`;
        return `${(octets / 1024 / 1024).toFixed(1)} Mo`;
    }

    skeletonRange = [1, 2, 3, 4, 5];

    private viergeExport(): ExportSaisieDto {
        return {
            exerciceId: this.exercices[0]?.id ?? '',
            fenetre: '',
            modele: ModeleRapport.COMPLET,
            format: FormatExport.PDF
        };
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
