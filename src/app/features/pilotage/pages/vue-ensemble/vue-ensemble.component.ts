import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { NgPrimeModule } from '@prime-ng';
import { Subject } from 'rxjs';
import { takeUntil, finalize } from 'rxjs/operators';
import {
    NgApexchartsModule,
    ApexAnnotations,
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
    DetailIndiceDto, MaitriseDto, AlerteDto, IndicateurSituationDto, PointDIndiceDto
} from '../../models/pilotage.models';
import { StatutAlerte, SensPerformance, Tendance, TypeFenetre } from '../../models/pilotage.enums';
import { IndiceGaugeComponent } from '../../components/indice-gauge/indice-gauge.component';
import { StatutBadgeComponent } from '../../components/statut-badge/statut-badge.component';
import { AlerteBadgeComponent } from '../../components/alerte-badge/alerte-badge.component';
import { TendanceArrowComponent } from '../../components/tendance-arrow/tendance-arrow.component';
import { ValeurUniteComponent } from '../../components/valeur-unite/valeur-unite.component';
import { ProcessusSelecteurComponent } from '../../components/processus-selecteur/processus-selecteur.component';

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
        TendanceArrowComponent, ValeurUniteComponent, ProcessusSelecteurComponent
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
    activeMainTab: 'objectifs' | 'indicateurs' | 'analyse' | 'maitrise' = 'objectifs';
    activeMaitriseTab: 'nc' | 'plans' | 'audits' | 'documents' = 'nc';
    filtreIndicateur = '';
    selectedAnalyseIndId: string | null = null;

    // ─── Courbe Analyse (Évolution par rapport à la cible) ──────────────────────
    analyseChartSeries: ApexAxisChartSeries = [];
    analyseChartChart: ApexChart = {
        type: 'line', height: 245,
        toolbar: { show: false },
        fontFamily: 'Golos Text, sans-serif',
        animations: { enabled: true, speed: 350 }
    };
    analyseChartXAxis: ApexXAxis = {
        categories: [],
        axisBorder: { color: '#cbd5e1' },
        axisTicks: { show: false },
        labels: { style: { colors: '#64748b', fontSize: '12px' } }
    };
    analyseChartYAxis: ApexYAxis = {
        labels: {
            style: { colors: '#64748b', fontSize: '12px' },
            formatter: (v: number) => Number.isFinite(v) ? String(Math.round(v * 10) / 10) : ''
        }
    };
    analyseChartStroke: ApexStroke = { curve: 'straight', width: 2.5 };
    analyseChartMarkers: ApexMarkers = { size: 5, strokeWidth: 2, strokeColors: '#ffffff', hover: { size: 7 } };
    analyseChartGrid: ApexGrid = { borderColor: '#e2e8f0', strokeDashArray: 4 };
    analyseChartDataLabels: ApexDataLabels = {
        enabled: true,
        offsetY: -8,
        background: { enabled: false },
        style: { fontSize: '12px', fontWeight: 600, colors: ['#334155'] },
        formatter: (val: number) => val !== null && val !== undefined ? String(Math.round(val * 10) / 10).replace('.', ',') : ''
    };
    analyseChartTooltip: ApexTooltip = {
        theme: 'light',
        y: {
            formatter: (v: number) => {
                if (v === null || v === undefined) return '—';
                const u = this.indAnalyseSelectionne?.uniteSymbole ?? '';
                return `${String(Math.round(v * 100) / 100).replace('.', ',')} ${u}`.trim();
            }
        }
    };
    analyseChartAnnotations: ApexAnnotations = { yaxis: [] };
    analyseChartColors: string[] = ['#1e3a5f'];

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
                    // Sans fenêtre explicite, le backend sélectionne automatiquement le dernier mois terminé.
                    this.selectedFenetreCle = null;
                    this.chargerTdb();
                }
            });
    }

    onFenetreChange(): void {
        this.detailIndice = null;
        this.chargerTdb();
    }

    fenetrePourPoint(pt: PointDIndiceDto): FenetreDto | undefined {
        return this.fenetres.find(f => f.type === TypeFenetre.MOIS && f.fin === pt.fin)
            ?? this.fenetres.find(f => f.fin === pt.fin && f.libelle === pt.libelle)
            ?? this.fenetres.find(f => f.libelle === pt.libelle);
    }

    estPointActif(pt: PointDIndiceDto): boolean {
        const f = this.fenetrePourPoint(pt);
        if (f && this.selectedFenetreCle) return f.cle === this.selectedFenetreCle;
        return this.tdb?.fenetre?.fin === pt.fin && this.tdb?.fenetre?.libelle === pt.libelle;
    }

    selectionnerPoint(pt: PointDIndiceDto): void {
        const f = this.fenetrePourPoint(pt);
        if (!f || f.cle === this.selectedFenetreCle) return;
        this.selectedFenetreCle = f.cle;
        this.onFenetreChange();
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
                    if (!this.selectedFenetreCle && tdb.fenetre?.cle) {
                        this.selectedFenetreCle = tdb.fenetre.cle;
                    }
                    this.mettreAJourGraphe(tdb);
                    this.construireKpis(tdb);
                    this.construireSmartAlerts(tdb);
                    this.initialiserAnalyse(tdb);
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
            this.tdbService.getDetailIndice(
                this.selectedProcessus.id,
                this.selectedFenetreCle ?? undefined,
                this.tdb?.exerciceId
            )
                .pipe(takeUntil(this.destroy$), finalize(() => this.loadingDetailIndice = false))
                .subscribe({ next: (d) => this.detailIndice = d });
        }
    }

    // ─── Sections & Maîtrise (lazy) ─────────────────────────────────────────────

    onMainTabChange(val: 'objectifs' | 'indicateurs' | 'analyse' | 'maitrise'): void {
        this.activeMainTab = val;
        if (val === 'maitrise') this.onMaitriseTabActive();
        if (val === 'analyse' && this.tdb) this.construireGrapheAnalyse();
    }

    // ─── Onglet Analyse (Évolution cible/seuil + barres taux/tendance) ─────────

    private initialiserAnalyse(tdb: TableauDeBordDto): void {
        const existe = this.selectedAnalyseIndId
            && tdb.indicateurs.some(i => i.id === this.selectedAnalyseIndId);
        if (!existe) {
            this.selectedAnalyseIndId = tdb.indicateurs[0]?.id ?? null;
        }
        this.construireGrapheAnalyse();
    }

    selectionnerIndicateurAnalyse(indId: string): void {
        this.selectedAnalyseIndId = indId;
        this.construireGrapheAnalyse();
    }

    get indAnalyseSelectionne(): IndicateurSituationDto | null {
        if (!this.tdb || !this.selectedAnalyseIndId) return null;
        return this.tdb.indicateurs.find(i => i.id === this.selectedAnalyseIndId) ?? null;
    }

    get aPointsSerieAnalyse(): boolean {
        return this.analyseChartSeries.length > 0
            && Array.isArray(this.analyseChartSeries[0]?.data)
            && (this.analyseChartSeries[0].data as Array<number | null>).some(v => v !== null && v !== undefined);
    }

    get syntheseTendancesAnalyse(): { progressions: number; stables: number; degradations: number; sansHistorique: number } {
        const res = { progressions: 0, stables: 0, degradations: 0, sansHistorique: 0 };
        for (const ind of this.tdb?.indicateurs ?? []) {
            if (!ind.tendance) {
                res.sansHistorique++;
            } else if (ind.tendance === Tendance.STABLE) {
                res.stables++;
            } else if (ind.progression === true) {
                res.progressions++;
            } else if (ind.progression === false) {
                res.degradations++;
            } else {
                res.stables++;
            }
        }
        return res;
    }

    codeCourt(code: string): string {
        return code.replace(/^IND-/, '');
    }

    private construireGrapheAnalyse(): void {
        const ind = this.indAnalyseSelectionne;
        if (!this.tdb || !ind) {
            this.analyseChartSeries = [];
            return;
        }
        const serie = this.tdb.series?.find(s => s.indicateurId === ind.id);
        const pts = (serie?.points ?? []).filter(p => p.valeur !== null);
        if (pts.length === 0) {
            this.analyseChartSeries = [];
            return;
        }

        const categories = pts.map(p => this.libelleMoisCourt(p.fin));
        const data = pts.map(p => p.valeur as number);

        const bornes: number[] = [...data];
        if (ind.cible !== null) bornes.push(ind.cible);
        if (ind.seuilCritique !== null) bornes.push(ind.seuilCritique);
        const minVal = Math.min(...bornes);
        const maxVal = Math.max(...bornes);
        const pad = (maxVal - minVal) * 0.2 || Math.max(Math.abs(ind.cible ?? 1) * 0.1, 1);

        const discrete = pts.map((p, i) => ({
            seriesIndex: 0,
            dataPointIndex: i,
            fillColor: this.couleurStatutPoint(p.statut),
            strokeColor: '#ffffff',
            size: 5.5
        }));

        const yaxisAnnotations: NonNullable<ApexAnnotations['yaxis']> = [];
        if (ind.cible !== null) {
            const pref = ind.sens === SensPerformance.MAXIMISER ? '≥' : '≤';
            const u = ind.uniteSymbole ? ` ${ind.uniteSymbole}` : '';
            yaxisAnnotations.push({
                y: ind.cible,
                borderColor: '#f59e0b',
                strokeDashArray: 6,
                label: {
                    borderColor: '#f59e0b',
                    style: { color: '#92400e', background: '#fef3c7', fontSize: '12px', fontWeight: 600 },
                    text: `Cible ${pref} ${String(ind.cible).replace('.', ',')}${u}`
                }
            });
        }
        if (ind.seuilCritique !== null) {
            const u = ind.uniteSymbole ? ` ${ind.uniteSymbole}` : '';
            yaxisAnnotations.push({
                y: ind.seuilCritique,
                borderColor: '#dc2626',
                strokeDashArray: 3,
                label: {
                    borderColor: '#dc2626',
                    style: { color: '#b91c1c', background: '#fee2e2', fontSize: '12px', fontWeight: 600 },
                    text: `Seuil crit. ${String(ind.seuilCritique).replace('.', ',')}${u}`
                }
            });
        }

        this.analyseChartSeries = [{ name: ind.code, data }];
        this.analyseChartXAxis = { ...this.analyseChartXAxis, categories };
        this.analyseChartYAxis = {
            ...this.analyseChartYAxis,
            min: Math.floor((minVal - pad) * 10) / 10,
            max: Math.ceil((maxVal + pad) * 10) / 10
        };
        this.analyseChartMarkers = {
            size: 5.5,
            strokeWidth: 2,
            strokeColors: '#ffffff',
            hover: { size: 7.5 },
            discrete
        };
        this.analyseChartAnnotations = { yaxis: yaxisAnnotations };
    }

    private couleurStatutPoint(statut: string): string {
        if (statut === 'ATTEINT') return '#16a34a';
        if (statut === 'VIGILANCE') return '#f59e0b';
        if (statut === 'NON_ATTEINT') return '#dc2626';
        return '#0084ca';
    }

    private libelleMoisCourt(iso: string): string {
        const mois = ['Janv.', 'Fév.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];
        const parts = (iso || '').split('-');
        const idx = Number(parts[1]) - 1;
        return idx >= 0 && idx < 12 ? mois[idx] : iso;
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

    libelleStatutMaitrise(statut: string | null | undefined): string {
        if (!statut) return '—';
        const map: Record<string, string> = {
            EN_COURS: 'En cours',
            PLANIFIE: 'Planifié',
            BROUILLON: 'Brouillon',
            CLOTURE: 'Clôturé',
            TERMINE: 'Terminé',
            SOLDE: 'Soldé',
            VALIDE: 'Validé',
            ANNULE: 'Annulé',
            EN_RETARD: 'En retard',
            A_VALIDER: 'À valider',
            OUVERT: 'Ouvert'
        };
        return map[statut] ?? statut.replace(/_/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase());
    }

    trackByKpi(_index: number, item: PilotageKpiItem): string {
        return item.key;
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
