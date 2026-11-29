import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { NgPrimeModule } from '@prime-ng';
import { Subject } from 'rxjs';
import { takeUntil, finalize } from 'rxjs/operators';
import {
    NgApexchartsModule,
    ApexAxisChartSeries, ApexChart, ApexXAxis, ApexYAxis,
    ApexStroke, ApexMarkers, ApexGrid, ApexTooltip, ApexDataLabels
} from 'ng-apexcharts';

import { ProcessusPilotageService } from '../../services/processus-pilotage.service';
import { TableauDeBordService } from '../../services/tableau-de-bord.service';
import {
    ProcessusPiloteDto, FenetreDto, TableauDeBordDto,
    DetailIndiceDto, MaitriseDto, AlerteDto
} from '../../models/pilotage.models';
import { StatutAlerte } from '../../models/pilotage.enums';
import { IndiceGaugeComponent } from '../../components/indice-gauge/indice-gauge.component';
import { StatutBadgeComponent } from '../../components/statut-badge/statut-badge.component';
import { AlerteBadgeComponent } from '../../components/alerte-badge/alerte-badge.component';
import { TendanceArrowComponent } from '../../components/tendance-arrow/tendance-arrow.component';
import { ValeurUniteComponent } from '../../components/valeur-unite/valeur-unite.component';

@Component({
    selector: 'app-pilotage-tableau-de-bord',
    standalone: true,
    imports: [
        CommonModule, FormsModule, RouterModule, NgPrimeModule, NgApexchartsModule,
        IndiceGaugeComponent, StatutBadgeComponent, AlerteBadgeComponent,
        TendanceArrowComponent, ValeurUniteComponent
    ],
    providers: [DecimalPipe],
    templateUrl: './tableau-de-bord.component.html'
})
export class TableauDeBordComponent implements OnInit, OnDestroy {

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
    activeMainTab = 'objectifs';

    // ─── Courbe ApexCharts ───────────────────────────────────────────────────────
    chartSeries: ApexAxisChartSeries = [];
    chartChart: ApexChart = {
        type: 'line', height: 250,
        toolbar: { show: false },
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
            formatter: (v: number) => v.toFixed(0)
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

    constructor(
        private processusService: ProcessusPilotageService,
        private tdbService: TableauDeBordService
    ) {}

    ngOnInit(): void {
        this.chargerProcessus();
    }

    // ─── Chargement ─────────────────────────────────────────────────────────────

    private chargerProcessus(): void {
        this.loadingProcessus = true;
        this.processusService.getProcessus()
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingProcessus = false))
            .subscribe({
                next: (liste) => {
                    this.processus = liste;
                    if (liste.length > 0) {
                        this.selectedProcessus = liste[0];
                        this.onProcessusChange();
                    }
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
                }
            });
    }

    private mettreAJourGraphe(tdb: TableauDeBordDto): void {
        const pts = tdb.courbeIndice ?? [];
        this.chartSeries = [{
            name: 'Indice de performance',
            data: pts.map(p => p.indice !== null ? parseFloat(p.indice.toFixed(1)) : null) as number[]
        }];
        this.chartXAxis = { ...this.chartXAxis, categories: pts.map(p => p.libelle) };
        this.chartColors = [tdb.couleurIndice ?? '#0084ca'];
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

    // ─── Maîtrise (lazy) ────────────────────────────────────────────────────────

    onMainTabChange(val: string | number): void {
        this.activeMainTab = String(val);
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

    pourcentageAtteinte(atteints: number, total: number): number {
        return total > 0 ? Math.round((atteints / total) * 100) : 0;
    }

    couvertureClass(pct: number): string {
        if (pct >= 80) return 'text-green-600';
        if (pct >= 50) return 'text-orange-500';
        return 'text-red-500';
    }

    skeletonRange = [1, 2, 3, 4];

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
