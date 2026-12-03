import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { NgPrimeModule } from '@prime-ng';
import { Subject } from 'rxjs';
import { takeUntil, finalize } from 'rxjs/operators';
import {
    NgApexchartsModule,
    ApexAxisChartSeries, ApexChart, ApexXAxis, ApexYAxis,
    ApexStroke, ApexMarkers, ApexGrid, ApexTooltip, ApexDataLabels
} from 'ng-apexcharts';

import { AlertService } from '@shared/alert-message/alert-message.service';
import { KpiCardComponent, KpiCardColor } from '@shared/kpi-card/kpi-card.component';
import { SmartAlertBannerComponent } from '@shared/smart-alert-banner/smart-alert-banner.component';
import { SmartAlertItem } from '@shared/smart-alert-banner/smart-alert-banner.model';
import { SelectInputComponent } from '@shared/ui/select-input/select-input.component';

import { ProcessusPilotageService } from '../../services/processus-pilotage.service';
import { TableauDeBordService } from '../../services/tableau-de-bord.service';
import {
    ProcessusPiloteDto, FenetreDto, TableauDeBordDto,
    DetailIndiceDto, MaitriseDto, AlerteDto, IndicateurSituationDto
} from '../../models/pilotage.models';
import { StatutAlerte } from '../../models/pilotage.enums';
import { IndiceGaugeComponent } from '../../components/indice-gauge/indice-gauge.component';
import { StatutBadgeComponent } from '../../components/statut-badge/statut-badge.component';
import { AlerteBadgeComponent } from '../../components/alerte-badge/alerte-badge.component';
import { TendanceArrowComponent } from '../../components/tendance-arrow/tendance-arrow.component';
import { ValeurUniteComponent } from '../../components/valeur-unite/valeur-unite.component';

interface PilotageKpiItem {
    key: 'indice' | 'objectifs' | 'indicateurs' | 'retards';
    label: string;
    value: string | number;
    icon: string;
    color: KpiCardColor;
    description: string;
    subText: string;
    percentage?: number;
    meterData: { label: string; value: number; color: string }[];
    meterMax: number;
}

@Component({
    selector: 'app-pilotage-vue-ensemble',
    standalone: true,
    imports: [
        CommonModule, FormsModule, RouterModule, NgPrimeModule, NgApexchartsModule,
        KpiCardComponent, SmartAlertBannerComponent, SelectInputComponent,
        IndiceGaugeComponent, StatutBadgeComponent, AlerteBadgeComponent,
        TendanceArrowComponent, ValeurUniteComponent
    ],
    providers: [DecimalPipe],
    templateUrl: './vue-ensemble.component.html'
})
export class VueEnsembleComponent implements OnInit, OnDestroy {

    private destroy$ = new Subject<void>();

    // ─── Données ────────────────────────────────────────────────────────────────
    processus: ProcessusPiloteDto[] = [];
    selectedProcessus: ProcessusPiloteDto | null = null;
    fenetres: FenetreDto[] = [];
    selectedFenetreCle: string | null = null;
    tdb: TableauDeBordDto | null = null;
    maitrise: MaitriseDto | null = null;
    detailIndice: DetailIndiceDto | null = null;

    // ─── États UI ───────────────────────────────────────────────────────────────
    loadingProcessus = false;
    loadingFenetres = false;
    loadingTdb = false;
    loadingMaitrise = false;
    loadingDetailIndice = false;
    showDetailIndice = false;
    maitriseChargee = false;
    activeMainTab: 'objectifs' | 'indicateurs' | 'maitrise' = 'objectifs';
    activeMaitriseTab: 'nc' | 'plans' | 'audits' | 'documents' = 'nc';
    filtreIndicateur = '';

    // ─── KPIs & Alertes bandeau ─────────────────────────────────────────────────
    kpiCards: PilotageKpiItem[] = [];
    smartAlerts: SmartAlertItem[] = [];

    // ─── Courbe ApexCharts ───────────────────────────────────────────────────────
    chartSeries: ApexAxisChartSeries = [];
    chartChart: ApexChart = {
        type: 'line', height: 245,
        toolbar: { show: false },
        fontFamily: 'inherit',
        animations: { enabled: true, speed: 400 }
    };
    chartXAxis: ApexXAxis = {
        categories: [],
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: { style: { colors: '#64748b', fontSize: '11px' } }
    };
    chartYAxis: ApexYAxis = {
        min: 0, max: 100, tickAmount: 4,
        labels: {
            style: { colors: '#64748b', fontSize: '11px' },
            formatter: (v: number) => `${v.toFixed(0)}`
        }
    };
    chartStroke: ApexStroke = { curve: 'smooth', width: 2.5 };
    chartMarkers: ApexMarkers = { size: 5, hover: { size: 7 } } as ApexMarkers;
    chartGrid: ApexGrid = { borderColor: '#e2e8f0', strokeDashArray: 4 };
    chartTooltip: ApexTooltip = {
        theme: 'light',
        y: { formatter: (v: number) => `${v?.toFixed(1) ?? '—'} / 100` }
    };
    chartDataLabels: ApexDataLabels = { enabled: false };
    chartColors: string[] = ['#0084ca'];

    skeletonRange = [1, 2, 3, 4];

    erreurChargementProcessus: string | null = null;

    constructor(
        private processusService: ProcessusPilotageService,
        private tdbService: TableauDeBordService,
        private alertService: AlertService,
        private router: Router
    ) {}

    ngOnInit(): void {
        this.construireKpis(null);
        this.chargerProcessus();
    }

    // ─── Chargement ─────────────────────────────────────────────────────────────

    chargerProcessus(): void {
        this.loadingProcessus = true;
        this.erreurChargementProcessus = null;
        this.processusService.getProcessus()
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingProcessus = false))
            .subscribe({
                next: (liste) => {
                    this.processus = liste;
                    if (liste.length > 0) {
                        this.selectedProcessus = liste[0];
                        this.onProcessusChange();
                    }
                },
                error: (err) => {
                    const detail = err?.error?.message
                        ?? (err?.status === 503
                            ? 'Le service de pilotage est momentanément indisponible.'
                            : 'Impossible de charger les processus de pilotage.');
                    this.erreurChargementProcessus = detail;
                    this.alertService.handleHttpError(err, detail);
                }
            });
    }

    onProcessusChange(): void {
        if (!this.selectedProcessus) return;
        this.tdb = null;
        this.maitrise = null;
        this.maitriseChargee = false;
        this.detailIndice = null;
        this.selectedFenetreCle = null;
        this.filtreIndicateur = '';
        this.chargerFenetres();
    }

    private chargerFenetres(): void {
        if (!this.selectedProcessus) return;
        this.loadingFenetres = true;
        this.tdbService.getFenetres(this.selectedProcessus.id)
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingFenetres = false))
            .subscribe({
                next: (fenetres) => {
                    this.fenetres = fenetres;
                    this.selectedFenetreCle = fenetres[0]?.cle ?? null;
                    this.chargerTdb();
                }
            });
    }

    onFenetreChange(): void {
        this.chargerTdb();
    }

    private chargerTdb(): void {
        if (!this.selectedProcessus) return;
        this.loadingTdb = true;
        this.tdb = null;
        this.tdbService.getTableauDeBord(this.selectedProcessus.id, this.selectedFenetreCle ?? undefined)
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingTdb = false))
            .subscribe({
                next: (tdb) => {
                    this.tdb = tdb;
                    this.mettreAJourGraphe(tdb);
                    this.construireKpis(tdb);
                    this.construireSmartAlerts(tdb);
                    if (this.activeMainTab === 'maitrise') {
                        this.onMaitriseTabActive();
                    }
                }
            });
    }

    private mettreAJourGraphe(tdb: TableauDeBordDto): void {
        const pts = tdb.courbeIndice;
        this.chartSeries = [{
            name: 'Indice de performance',
            data: pts.map(p => p.indice !== null ? parseFloat(p.indice.toFixed(1)) : null) as number[]
        }];
        this.chartXAxis = { ...this.chartXAxis, categories: pts.map(p => p.libelle) };
        this.chartColors = [tdb.couleurIndice || '#0084ca'];
    }

    private construireKpis(tdb: TableauDeBordDto | null): void {
        if (!tdb) {
            this.kpiCards = [
                { key: 'indice', label: 'Indice de performance', value: '—', icon: 'pi pi-gauge', color: 'solid-blue', description: 'Score global pondéré', subText: 'Chargement…', meterData: [{ label: 'Indice', value: 0, color: '#ffffff' }], meterMax: 100 },
                { key: 'objectifs', label: 'Objectifs atteints', value: '—', icon: 'pi pi-bullseye', color: 'green', description: 'Sur la période', subText: 'Chargement…', meterData: [{ label: 'Atteints', value: 0, color: '#10b981' }], meterMax: 100 },
                { key: 'indicateurs', label: 'Indicateurs atteints', value: '—', icon: 'pi pi-chart-line', color: 'blue', description: 'Sur la période', subText: 'Chargement…', meterData: [{ label: 'Atteints', value: 0, color: '#0084ca' }], meterMax: 100 },
                { key: 'retards', label: 'Mesures en retard', value: '—', icon: 'pi pi-clock', color: 'green', description: 'Saisies non effectuées', subText: 'Chargement…', meterData: [{ label: 'Retard', value: 0, color: '#10b981' }], meterMax: 1 }
            ];
            return;
        }

        const pctObj = this.pourcentageAtteinte(tdb.synthese.nbObjectifsAtteints, tdb.synthese.nbObjectifs);
        const pctInd = this.pourcentageAtteinte(tdb.synthese.nbIndicateursAtteints, tdb.synthese.nbIndicateurs);
        const retards = tdb.synthese.nbMesuresEnRetard;
        const indiceVal = tdb.indice !== null ? `${tdb.indice.toFixed(1)} %` : '—';
        const couverture = Math.round(tdb.couverturePct ?? 0);

        this.kpiCards = [
            {
                key: 'indice',
                label: 'Indice de performance',
                value: indiceVal,
                icon: 'pi pi-gauge',
                color: 'solid-blue',
                description: tdb.mesurePartielle ? 'Mesure partielle · Cliquer pour le détail' : 'Cliquer pour voir le détail du calcul',
                subText: `Couverture : ${couverture}%`,
                meterData: [{ label: 'Indice', value: tdb.indice ?? 0, color: '#ffffff' }],
                meterMax: 100
            },
            {
                key: 'objectifs',
                label: 'Objectifs atteints',
                value: `${tdb.synthese.nbObjectifsAtteints} / ${tdb.synthese.nbObjectifs}`,
                icon: 'pi pi-bullseye',
                color: 'green',
                description: 'Objectifs conformes sur la période',
                percentage: pctObj,
                subText: `${tdb.synthese.nbObjectifs} objectif(s) suivi(s)`,
                meterData: [{ label: 'Atteints', value: tdb.synthese.nbObjectifsAtteints, color: '#10b981' }],
                meterMax: Math.max(tdb.synthese.nbObjectifs, 1)
            },
            {
                key: 'indicateurs',
                label: 'Indicateurs atteints',
                value: `${tdb.synthese.nbIndicateursAtteints} / ${tdb.synthese.nbIndicateurs}`,
                icon: 'pi pi-chart-line',
                color: 'blue',
                description: 'Indicateurs dans les cibles',
                percentage: pctInd,
                subText: `${tdb.synthese.nbIndicateurs} indicateur(s) actif(s)`,
                meterData: [{ label: 'Atteints', value: tdb.synthese.nbIndicateursAtteints, color: '#0084ca' }],
                meterMax: Math.max(tdb.synthese.nbIndicateurs, 1)
            },
            {
                key: 'retards',
                label: 'Mesures en retard',
                value: retards,
                icon: retards > 0 ? 'pi pi-exclamation-triangle' : 'pi pi-check-circle',
                color: retards > 0 ? 'red' : 'green',
                description: 'Saisies non effectuées à échéance',
                subText: retards > 0 ? 'Action requise — cliquer pour saisir' : 'Toutes les saisies sont à jour',
                meterData: [{ label: 'Retards', value: retards > 0 ? retards : 1, color: retards > 0 ? '#ef4444' : '#10b981' }],
                meterMax: Math.max(tdb.synthese.nbIndicateurs, retards, 1)
            }
        ];
    }

    private construireSmartAlerts(tdb: TableauDeBordDto): void {
        const alerts: SmartAlertItem[] = [];
        const retards = tdb.synthese.nbMesuresEnRetard;
        const actives = this.alertesActives.length;

        if (retards > 0) {
            alerts.push({
                id: 'pilotage-retards',
                count: retards,
                badgeText: 'SAISIES EN RETARD',
                message: `${retards} mesure${retards > 1 ? 's' : ''} en attente de saisie pour ce processus.`,
                icon: 'pi pi-clock',
                color: 'rose',
                routerLink: '/pilotage/saisie',
                actionLabel: 'Saisir'
            });
        }

        if (actives > 0) {
            alerts.push({
                id: 'pilotage-alertes',
                count: actives,
                badgeText: 'ALERTES ACTIVES',
                message: `${actives} alerte${actives > 1 ? 's' : ''} de dégradation détectée${actives > 1 ? 's' : ''} sur les indicateurs.`,
                icon: 'pi pi-bell',
                color: 'amber',
                routerLink: '/pilotage/declaration-nc',
                actionLabel: 'Traiter'
            });
        }

        this.smartAlerts = alerts;
    }

    onKpiClick(kpi: PilotageKpiItem): void {
        if (!this.tdb) return;
        switch (kpi.key) {
            case 'indice':
                this.voirDetailIndice();
                break;
            case 'objectifs':
                this.onMainTabChange('objectifs');
                break;
            case 'indicateurs':
                this.onMainTabChange('indicateurs');
                break;
            case 'retards':
                this.router.navigate(['/pilotage/saisie']);
                break;
        }
    }

    // ─── Détail de l'indice (dialog) ────────────────────────────────────────────

    voirDetailIndice(): void {
        if (!this.selectedProcessus) return;
        this.showDetailIndice = true;
        if (!this.detailIndice) {
            this.loadingDetailIndice = true;
            this.tdbService.getDetailIndice(this.selectedProcessus.id)
                .pipe(takeUntil(this.destroy$), finalize(() => this.loadingDetailIndice = false))
                .subscribe({ next: (d) => this.detailIndice = d });
        }
    }

    // ─── Sections & Maîtrise (lazy) ─────────────────────────────────────────────

    onMainTabChange(val: 'objectifs' | 'indicateurs' | 'maitrise'): void {
        this.activeMainTab = val;
        if (val === 'maitrise') this.onMaitriseTabActive();
    }

    private onMaitriseTabActive(): void {
        if (this.maitriseChargee || !this.selectedProcessus) return;
        this.loadingMaitrise = true;
        this.tdbService.getMaitrise(this.selectedProcessus.id)
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingMaitrise = false))
            .subscribe({
                next: (m) => { this.maitrise = m; this.maitriseChargee = true; }
            });
    }

    // ─── Helpers ────────────────────────────────────────────────────────────────

    get alertesActives(): AlerteDto[] {
        return this.tdb?.alertes.filter(a => a.statut === StatutAlerte.ACTIVE) ?? [];
    }

    get indicateursFiltres(): IndicateurSituationDto[] {
        const liste = this.tdb?.indicateurs ?? [];
        const q = this.filtreIndicateur.trim().toLowerCase();
        if (!q) return liste;
        return liste.filter(i =>
            i.code.toLowerCase().includes(q) ||
            i.intitule.toLowerCase().includes(q) ||
            (i.objectifCode ?? '').toLowerCase().includes(q)
        );
    }

    pourcentageAtteinte(atteints: number, total: number): number {
        return total > 0 ? Math.round((atteints / total) * 100) : 0;
    }

    couvertureClass(pct: number): string {
        if (pct >= 80) return 'text-emerald-600 dark:text-emerald-400';
        if (pct >= 50) return 'text-amber-600 dark:text-amber-400';
        return 'text-rose-600 dark:text-rose-400';
    }

    trackByKpi(_index: number, item: PilotageKpiItem): string {
        return item.key;
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
