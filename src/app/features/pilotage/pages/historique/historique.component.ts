import { Component, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { NgPrimeModule } from '@prime-ng';
import { Subject, interval } from 'rxjs';
import { takeUntil, finalize, takeWhile, switchMap } from 'rxjs/operators';

import { AlertService } from '@shared/alert-message/alert-message.service';
import { FormModal } from '@shared/form-modal/form-modal';
import { LicenceOuverteDirective } from '@shared/licence/licence-ouverte.directive';
import { SelectInputComponent } from '@shared/ui/select-input/select-input.component';

import { ProcessusPilotageService } from '../../services/processus-pilotage.service';
import { JournalService } from '../../services/journal.service';
import { ExportPilotageService } from '../../services/export-pilotage.service';
import { AlerteService } from '../../services/alerte.service';
import { ParametragePilotageService } from '../../services/parametrage-pilotage.service';
import { TableauDeBordService } from '../../services/tableau-de-bord.service';
import { PilotageNotificationsService } from '../../services/pilotage-notifications.service';

import {
    ProcessusPiloteDto, JournalDto, ExportDto, ExportSaisieDto,
    AlerteDto, ExerciceDto, FenetreDto
} from '../../models/pilotage.models';
import {
    ActionJournal, FormatExport, ModeleRapport, StatutAlerte, StatutExport
} from '../../models/pilotage.enums';
import { AlerteBadgeComponent } from '../../components/alerte-badge/alerte-badge.component';
import { ProcessusSelecteurComponent } from '../../components/processus-selecteur/processus-selecteur.component';
import { LightboxComponent } from '@features/non-conformite/components/lightbox/lightbox';

@Component({
    selector: 'app-pilotage-historique',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        NgPrimeModule,
        AlerteBadgeComponent,
        ProcessusSelecteurComponent,
        SelectInputComponent,
        FormModal,
        LightboxComponent,
        LicenceOuverteDirective
    ],
    templateUrl: './historique.component.html'
})
export class HistoriqueComponent implements OnInit, OnDestroy {

    private destroy$ = new Subject<void>();
    @ViewChild('lightbox') lightbox?: LightboxComponent;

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
    visualisantExportId: string | null = null;
    exportForm: ExportSaisieDto = this.viergeExport();

    // ─── Alertes ──────────────────────────────────────────────────────────────
    alertes: AlerteDto[] = [];
    loadingAlertes = false;
    traitantAlerte: string | null = null;
    afficherToutesAlertes = false;

    // ─── UI ───────────────────────────────────────────────────────────────────
    activeTab = 'journal';
    loadingProcessus = false;
    private requestedProcessusId: string | null = null;

    // ─── Enum pour template ───────────────────────────────────────────────────
    readonly StatutExport = StatutExport;
    readonly StatutAlerte = StatutAlerte;
    readonly ActionJournal = ActionJournal;
    readonly FormatExport = FormatExport;

    entiteTypeOptions: { label: string; value: string | null }[] = [
        { label: 'Tous les objets', value: null },
        { label: 'Objectifs', value: 'Objectif' },
        { label: 'Indicateurs', value: 'Indicateur' },
        { label: 'Résultats', value: 'ResultatMesure' }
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
        private alertService: AlertService,
        private route: ActivatedRoute,
        private pilotageNotifications: PilotageNotificationsService
    ) {}

    ngOnInit(): void {
        this.route.queryParamMap.pipe(takeUntil(this.destroy$)).subscribe(params => {
            const onglet = params.get('onglet');
            if (onglet === 'journal' || onglet === 'exports' || onglet === 'alertes') {
                this.activeTab = onglet;
            }
            const procId = params.get('processusId');
            if (procId) {
                this.requestedProcessusId = procId;
                const cible = this.processus.find(p => p.id === procId);
                if (cible && cible.id !== this.selectedProcessus?.id) {
                    this.selectedProcessus = cible;
                    this.onProcessusChange();
                }
            }
        });

        this.loadingProcessus = true;
        this.processusService.getProcessus()
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingProcessus = false))
            .subscribe({
                next: (liste) => {
                    this.processus = liste;
                    if (liste.length > 0) {
                        const cible = this.requestedProcessusId
                            ? liste.find(p => p.id === this.requestedProcessusId)
                            : undefined;
                        this.selectedProcessus = cible ?? liste[0];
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

        this.journalService.getByProcessus(this.selectedProcessus.id, {
            type: this.journalFiltreType ?? undefined,
            page: this.journalPage,
            size: this.journalSize
        }).pipe(takeUntil(this.destroy$), finalize(() => this.loadingJournal = false))
            .subscribe({
                next: (res) => {
                    this.journalEntries = res.content;
                    this.journalTotal = res.totalElements;
                    this.completerOptionsEntiteType(res.content);
                }
            });
    }

    private completerOptionsEntiteType(entries: JournalDto[]): void {
        const connus = new Set(this.entiteTypeOptions.map(o => o.value));
        const ajouts: { label: string; value: string | null }[] = [];
        for (const e of entries) {
            if (e.entiteType && !connus.has(e.entiteType)) {
                connus.add(e.entiteType);
                ajouts.push({ label: e.entiteType, value: e.entiteType });
            }
        }
        if (ajouts.length > 0) {
            this.entiteTypeOptions = [...this.entiteTypeOptions, ...ajouts];
        }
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
        this.showExportForm = true;
        this.chargerFenetresExport();
    }

    onExportExerciceChange(): void {
        this.exportForm.fenetre = '';
        this.chargerFenetresExport();
    }

    private chargerFenetresExport(): void {
        this.fenetresExport = [];
        if (!this.selectedProcessus) return;
        this.loadingFenetresExport = true;
        this.tdbService.getFenetres(this.selectedProcessus.id, this.exportForm.exerciceId || undefined)
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingFenetresExport = false))
            .subscribe({ next: (f) => this.fenetresExport = f });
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

    visualiser(exp: ExportDto): void {
        if (exp.format !== FormatExport.PDF) return;
        this.visualisantExportId = exp.id;
        this.exportService.telecharger(exp.id)
            .pipe(takeUntil(this.destroy$), finalize(() => this.visualisantExportId = null))
            .subscribe({
                next: (blob) => {
                    const nomFichier = exp.nomFichier ?? `rapport-${exp.id}.pdf`;
                    const titre = `${exp.modeleLibelle} — ${exp.fenetre}`;
                    this.lightbox?.openBlob(blob, nomFichier, titre);
                },
                error: (err) => this.alertService.handleHttpError(err, 'La visualisation du PDF a échoué.')
            });
    }

    telecharger(exp: ExportDto): void {
        this.exportService.telecharger(exp.id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (blob) => {
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    const ext = exp.format === FormatExport.WORD ? 'docx' : 'pdf';
                    a.href = url;
                    a.download = exp.nomFichier ?? `rapport-${exp.id}.${ext}`;
                    a.click();
                    URL.revokeObjectURL(url);
                },
                error: (err) => this.alertService.handleHttpError(err, 'Le téléchargement a échoué.')
            });
    }

    exportIcon(format: FormatExport): string {
        return format === FormatExport.PDF
            ? 'assets/images/pdf-file.png'
            : 'assets/images/doc-file.png';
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
        this.alerteService.getByProcessus(this.selectedProcessus.id, this.afficherToutesAlertes)
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingAlertes = false))
            .subscribe({ next: (a) => this.alertes = a });
    }

    toggleAfficherToutesAlertes(): void {
        this.afficherToutesAlertes = !this.afficherToutesAlertes;
        this.chargerAlertes();
    }

    traiterAlerte(alerte: AlerteDto): void {
        this.traitantAlerte = alerte.id;
        this.alerteService.traiter(alerte.id)
            .pipe(takeUntil(this.destroy$), finalize(() => this.traitantAlerte = null))
            .subscribe({
                next: (updated) => {
                    this.alertes = this.alertes.map(a => a.id === updated.id ? updated : a);
                    this.alertService.showSuccess('Alerte marquée comme traitée.', 'Traitée');
                    this.pilotageNotifications.rafraichir().pipe(takeUntil(this.destroy$)).subscribe();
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
            case ActionJournal.CREATION:        return 'pi-plus-circle';
            case ActionJournal.MODIFICATION:    return 'pi-pencil';
            case ActionJournal.SOUMISSION:      return 'pi-send';
            case ActionJournal.VALIDATION:      return 'pi-check-circle';
            case ActionJournal.AUTO_VALIDATION: return 'pi-verified';
            case ActionJournal.CONFIRMATION:    return 'pi-shield';
            case ActionJournal.RECTIFICATION:   return 'pi-history';
            case ActionJournal.RENVOI:          return 'pi-replay';
            case ActionJournal.REJET:           return 'pi-times-circle';
            case ActionJournal.DESACTIVATION:   return 'pi-ban';
            default: return 'pi-circle';
        }
    }

    actionColor(action: ActionJournal): string {
        switch (action) {
            case ActionJournal.CREATION:        return 'text-green-500';
            case ActionJournal.MODIFICATION:    return 'text-blue-500';
            case ActionJournal.SOUMISSION:      return 'text-orange-500';
            case ActionJournal.VALIDATION:      return 'text-green-600';
            case ActionJournal.AUTO_VALIDATION: return 'text-emerald-600';
            case ActionJournal.CONFIRMATION:    return 'text-violet-600';
            case ActionJournal.RECTIFICATION:   return 'text-amber-600';
            case ActionJournal.RENVOI:          return 'text-amber-500';
            case ActionJournal.REJET:           return 'text-red-500';
            case ActionJournal.DESACTIVATION:   return 'text-surface-400';
            default: return 'text-surface-400';
        }
    }

    actionLabel(action: ActionJournal): string {
        switch (action) {
            case ActionJournal.CREATION:        return 'Création';
            case ActionJournal.MODIFICATION:    return 'Modification';
            case ActionJournal.SOUMISSION:      return 'Soumission';
            case ActionJournal.VALIDATION:      return 'Validation';
            case ActionJournal.AUTO_VALIDATION: return 'Auto-validation';
            case ActionJournal.CONFIRMATION:    return 'Confirmation';
            case ActionJournal.RECTIFICATION:   return 'Rectification';
            case ActionJournal.RENVOI:          return 'Renvoi au pilote';
            case ActionJournal.REJET:           return 'Rejet';
            case ActionJournal.DESACTIVATION:   return 'Désactivation';
            default: return String(action).toLowerCase();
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
