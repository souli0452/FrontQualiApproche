import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { NgPrimeModule } from '@prime-ng';
import { Subject, forkJoin, of } from 'rxjs';
import { catchError, finalize, switchMap, takeUntil } from 'rxjs/operators';
import {
    NgApexchartsModule,
    ApexAnnotations,
    ApexAxisChartSeries,
    ApexChart,
    ApexDataLabels,
    ApexGrid,
    ApexMarkers,
    ApexStroke,
    ApexTooltip,
    ApexXAxis,
    ApexYAxis
} from 'ng-apexcharts';

import { AlertService } from '@shared/alert-message/alert-message.service';
import { LicenceOuverteDirective } from '@shared/licence/licence-ouverte.directive';
import { SelectInputComponent } from '@shared/ui/select-input/select-input.component';
import { AuthService } from '@core/auth/auth.service';
import { hasAnyPermission } from '@core/auth/auth-utils';

import { IndicateurService } from '../../services/indicateur.service';
import { TableauDeBordService } from '../../services/tableau-de-bord.service';
import { ResultatService } from '../../services/resultat.service';
import { JournalService } from '../../services/journal.service';
import { ParametragePilotageService } from '../../services/parametrage-pilotage.service';
import { ProcessusPilotageService } from '../../services/processus-pilotage.service';

import {
    EvaluationDto,
    IndicateurDetailDto,
    IndicateurDto,
    JournalDto,
    ListesPilotageDto,
    NiveauQualificationDto,
    PeriodeMesureDto,
    ProcessusPiloteDto,
    ResultatDto,
    TypeAlerteDto
} from '../../models/pilotage.models';
import {
    ActionJournal,
    FrequenceMesure,
    OrigineDonnee,
    SensPerformance,
    StatutResultat
} from '../../models/pilotage.enums';
import { StatutBadgeComponent } from '../../components/statut-badge/statut-badge.component';
import { TendanceArrowComponent } from '../../components/tendance-arrow/tendance-arrow.component';

export interface LigneResultatPeriode {
    periode: PeriodeMesureDto;
    resultat: ResultatDto | null;
    evaluation: EvaluationDto | null;
    etatTemporel: 'echue' | 'en_cours' | 'a_venir';
    enRetard: boolean;
}

export interface PointComparaison {
    index: number;
    libelle: string;
    valeur: number;
    optionLabel: string;
}

@Component({
    selector: 'app-pilotage-indicateur-detail',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        RouterModule,
        NgPrimeModule,
        NgApexchartsModule,
        LicenceOuverteDirective,
        SelectInputComponent,
        StatutBadgeComponent,
        TendanceArrowComponent
    ],
    templateUrl: './indicateur-detail.component.html'
})
export class IndicateurDetailComponent implements OnInit, OnDestroy {

    private destroy$ = new Subject<void>();

    loading = true;
    detail: IndicateurDetailDto | null = null;
    evaluations: EvaluationDto[] = [];
    resultats: ResultatDto[] = [];
    lignesResultats: LigneResultatPeriode[] = [];
    niveaux: NiveauQualificationDto[] = [];
    typesAlerte: TypeAlerteDto[] = [];
    listes: ListesPilotageDto | null = null;
    processusLibelle = '';
    journal: JournalDto[] = [];
    loadingJournal = false;
    private journalCharge = false;
    private nomsParId = new Map<string, string>();

    activeTab: 'apercu' | 'resultats' | 'parametres' | 'seuils' | 'historique' = 'apercu';

    // ─── Comparateur de 2 périodes ───────────────────────────────────────────
    pointsComparaison: PointComparaison[] = [];
    cmpIndexA: number | null = null;
    cmpIndexB: number | null = null;

    // ─── ApexCharts ──────────────────────────────────────────────────────────
    chartSeries: ApexAxisChartSeries = [];
    chartChart: ApexChart = {
        type: 'line',
        height: 290,
        toolbar: { show: false },
        fontFamily: 'Golos Text, sans-serif',
        animations: { enabled: true, speed: 350 }
    };
    chartXAxis: ApexXAxis = {
        categories: [],
        axisBorder: { color: '#cbd5e1' },
        axisTicks: { show: false },
        labels: { style: { colors: '#64748b', fontSize: '12px' } }
    };
    chartYAxis: ApexYAxis = {
        labels: {
            style: { colors: '#64748b', fontSize: '12px' },
            formatter: (v: number) => Number.isFinite(v) ? String(Math.round(v * 10) / 10) : ''
        }
    };
    chartStroke: ApexStroke = { curve: 'straight', width: 2.5 };
    chartMarkers: ApexMarkers = { size: 6, strokeWidth: 2, strokeColors: '#ffffff', hover: { size: 8 } };
    chartGrid: ApexGrid = { borderColor: '#e2e8f0', strokeDashArray: 4 };
    chartDataLabels: ApexDataLabels = {
        enabled: true,
        offsetY: -8,
        background: { enabled: false },
        style: { fontSize: '12px', fontWeight: 600, colors: ['#334155'] },
        formatter: (val: number) => val !== null && val !== undefined ? String(Math.round(val * 10) / 10).replace('.', ',') : ''
    };
    chartTooltip: ApexTooltip = {
        theme: 'light',
        y: { formatter: (v: number) => v !== null && v !== undefined ? `${String(Math.round(v * 100) / 100).replace('.', ',')} ${this.detail?.indicateur?.uniteSymbole ?? ''}`.trim() : '—' }
    };
    chartAnnotations: ApexAnnotations = { yaxis: [] };
    chartColors: string[] = ['#1e3a5f'];

    readonly SensPerformance = SensPerformance;
    readonly StatutResultat = StatutResultat;

    constructor(
        private route: ActivatedRoute,
        private router: Router,
        private location: Location,
        private indicateurService: IndicateurService,
        private tdbService: TableauDeBordService,
        private resultatService: ResultatService,
        private journalService: JournalService,
        private parametrageService: ParametragePilotageService,
        private processusService: ProcessusPilotageService,
        private authService: AuthService,
        private alertService: AlertService
    ) {}

    get peutModifier(): boolean {
        return hasAnyPermission(['pilotage-write', 'CONFIG_GLOBAL_MANAGE']);
    }

    get derniereEvaluation(): EvaluationDto | null {
        const valides = this.evaluationsValides;
        return valides.length > 0 ? valides[valides.length - 1] : null;
    }

    get evaluationsValides(): EvaluationDto[] {
        return this.evaluations.filter(e => e.valeur !== null);
    }

    get estNonAtteint(): boolean {
        return this.derniereEvaluation?.statut?.code === 'NON_ATTEINT';
    }

    get dernierePeriodeLibelle(): string {
        const ev = this.derniereEvaluation;
        if (!ev) return '';
        const p = this.detail?.periodes.find(pr => pr.id === ev.periodeId);
        return p?.libelle ?? ev.fin;
    }

    get nbPeriodesSousSeuilNc(): number {
        const al = this.typesAlerte.find(t => t.code === 'AL-01' || t.code === 'SEUIL_CRITIQUE');
        return al?.seuil ?? 2;
    }

    ngOnInit(): void {
        this.chargerAnnuaire();
        this.route.paramMap.pipe(
            takeUntil(this.destroy$),
            switchMap(params => {
                const id = params.get('id');
                if (!id) return of(null);
                this.loading = true;
                this.detail = null;
                this.evaluations = [];
                this.resultats = [];
                this.lignesResultats = [];
                this.journal = [];
                this.journalCharge = false;
                return forkJoin({
                    detail: this.indicateurService.getDetail(id).pipe(
                        catchError(err => {
                            this.alertService.handleHttpError(err, "Impossible de charger la fiche de l'indicateur.");
                            return of(null);
                        })
                    ),
                    evaluations: this.tdbService.getEvaluations(id).pipe(catchError(() => of([] as EvaluationDto[]))),
                    resultats: this.resultatService.getByIndicateur(id).pipe(catchError(() => of([] as ResultatDto[]))),
                    niveaux: this.parametrageService.getNiveauxQualification().pipe(catchError(() => of([] as NiveauQualificationDto[]))),
                    typesAlerte: this.parametrageService.getTypesAlerte().pipe(catchError(() => of([] as TypeAlerteDto[]))),
                    listes: this.indicateurService.getListes().pipe(catchError(() => of(null))),
                    processus: this.processusService.getProcessus().pipe(catchError(() => of([] as ProcessusPiloteDto[])))
                }).pipe(finalize(() => this.loading = false));
            })
        ).subscribe(res => {
            if (!res || !res.detail) return;
            this.detail = res.detail;
            this.evaluations = res.evaluations;
            this.resultats = res.resultats;
            this.niveaux = res.niveaux;
            this.typesAlerte = res.typesAlerte;
            this.listes = res.listes;

            const procId = res.detail.indicateur.structureId;
            const proc = res.processus.find(p => p.id === procId);
            this.processusLibelle = proc
                ? `${proc.libelleCourt ? proc.libelleCourt + ' — ' : ''}${proc.libelleLong}`
                : '';

            this.chargerEquipeProcessus(procId);
            this.construireLignesResultats();
            this.construireGrapheEtComparateur();
        });
    }

    private chargerEquipeProcessus(procId: string): void {
        this.processusService.getEquipe(procId)
            .pipe(takeUntil(this.destroy$), catchError(() => of(null)))
            .subscribe(equipe => {
                if (!equipe) return;
                for (const p of [...(equipe.pilotes ?? []), ...(equipe.copilotes ?? [])]) {
                    if (p.userId && (p.nomComplet || p.email)) {
                        this.nomsParId.set(p.userId, p.nomComplet || p.email);
                    }
                }
            });
    }

    private chargerAnnuaire(): void {
        this.authService.getAllUsers(0, 1000)
            .pipe(takeUntil(this.destroy$), catchError(() => of(null)))
            .subscribe(res => {
                const r = res as { data?: { content?: unknown[] } | unknown[] } | null;
                const brut = Array.isArray(r?.data) ? r.data : (r?.data as { content?: unknown[] } | undefined)?.content ?? [];
                for (const u of brut as Array<Record<string, string>>) {
                    const id = u['userId'] ?? u['id'];
                    if (id && !this.nomsParId.has(id)) {
                        const nom = [u['firstName'], u['lastName']].filter(Boolean).join(' ') || u['email'] || u['username'];
                        if (nom) this.nomsParId.set(id, nom);
                    }
                }
            });
    }

    private construireLignesResultats(): void {
        if (!this.detail) return;
        const auj = this.toISO(new Date());
        const resParPeriode = new Map<string, ResultatDto>();
        for (const r of this.resultats) {
            const existant = resParPeriode.get(r.periodeMesureId);
            if (!existant || r.numeroVersion >= existant.numeroVersion) {
                resParPeriode.set(r.periodeMesureId, r);
            }
        }
        const evalParPeriode = new Map<string, EvaluationDto>();
        for (const e of this.evaluations) {
            evalParPeriode.set(e.periodeId, e);
        }

        this.lignesResultats = [...this.detail.periodes]
            .sort((a, b) => b.dateFin.localeCompare(a.dateFin))
            .map(periode => {
                const resultat = resParPeriode.get(periode.id) ?? null;
                const evaluation = evalParPeriode.get(periode.id) ?? null;
                const etatTemporel: 'echue' | 'en_cours' | 'a_venir' =
                    periode.dateFin < auj ? 'echue'
                        : (periode.dateDebut <= auj && auj <= periode.dateFin ? 'en_cours' : 'a_venir');
                const enRetard = etatTemporel === 'echue'
                    && periode.dateEcheance < auj
                    && (!resultat || resultat.statut === StatutResultat.BROUILLON || resultat.statut === StatutResultat.REJETE);
                return { periode, resultat, evaluation, etatTemporel, enRetard };
            });
    }

    private construireGrapheEtComparateur(): void {
        if (!this.detail) return;
        const ind = this.detail.indicateur;
        const periodesMap = new Map<string, PeriodeMesureDto>();
        for (const p of this.detail.periodes) periodesMap.set(p.id, p);

        const evs = [...this.evaluationsValides].sort((a, b) => a.fin.localeCompare(b.fin));

        // Comparateur de périodes
        this.pointsComparaison = evs.map((ev, idx) => {
            const libelle = periodesMap.get(ev.periodeId)?.libelle ?? ev.fin;
            const val = ev.valeur as number;
            const unite = ind.uniteSymbole ? ` ${ind.uniteSymbole}` : '';
            return {
                index: idx,
                libelle,
                valeur: val,
                optionLabel: `${libelle} : ${String(Math.round(val * 100) / 100).replace('.', ',')}${unite}`
            };
        });
        if (this.pointsComparaison.length >= 2) {
            this.cmpIndexA = this.pointsComparaison.length - 2;
            this.cmpIndexB = this.pointsComparaison.length - 1;
        } else {
            this.cmpIndexA = null;
            this.cmpIndexB = null;
        }

        if (evs.length === 0) {
            this.chartSeries = [];
            return;
        }

        const categories = evs.map(ev => periodesMap.get(ev.periodeId)?.libelle ?? ev.fin);
        const data = evs.map(ev => ev.valeur as number);

        const allVals = [...data, ind.cible, ind.seuilCritique];
        const minVal = Math.min(...allVals);
        const maxVal = Math.max(...allVals);
        const pad = (maxVal - minVal) * 0.2 || Math.max(Math.abs(ind.cible) * 0.1, 1);

        const discrete = evs.map((ev, i) => ({
            seriesIndex: 0,
            dataPointIndex: i,
            fillColor: ev.statut?.couleur || this.couleurParStatut(ev.statut?.code),
            strokeColor: '#ffffff',
            size: 6
        }));

        this.chartSeries = [{ name: ind.code, data }];
        this.chartXAxis = { ...this.chartXAxis, categories };
        this.chartYAxis = {
            ...this.chartYAxis,
            min: Math.floor((minVal - pad) * 10) / 10,
            max: Math.ceil((maxVal + pad) * 10) / 10
        };
        this.chartMarkers = {
            size: 6,
            strokeWidth: 2,
            strokeColors: '#ffffff',
            hover: { size: 8 },
            discrete
        };
        this.chartAnnotations = {
            yaxis: [
                {
                    y: ind.cible,
                    borderColor: '#f59e0b',
                    strokeDashArray: 6,
                    label: {
                        borderColor: '#f59e0b',
                        style: { color: '#92400e', background: '#fef3c7', fontSize: '12px', fontWeight: 600 },
                        text: `Cible ${this.cibleFormatee(ind)}`
                    }
                },
                {
                    y: ind.seuilCritique,
                    borderColor: '#dc2626',
                    strokeDashArray: 3,
                    label: {
                        borderColor: '#dc2626',
                        style: { color: '#b91c1c', background: '#fee2e2', fontSize: '12px', fontWeight: 600 },
                        text: `Seuil crit. ${this.valeurFormatee(ind.seuilCritique, ind.uniteSymbole)}`
                    }
                }
            ]
        };
    }

    get ecartComparaison(): { delta: number; favorable: boolean; stable: boolean; texte: string } | null {
        if (this.cmpIndexA === null || this.cmpIndexB === null || !this.detail) return null;
        const pa = this.pointsComparaison[this.cmpIndexA];
        const pb = this.pointsComparaison[this.cmpIndexB];
        if (!pa || !pb) return null;
        const delta = Math.round((pb.valeur - pa.valeur) * 100) / 100;
        const ind = this.detail.indicateur;
        const stable = delta === 0;
        const favorable = ind.sens === SensPerformance.MAXIMISER ? delta > 0 : delta < 0;
        const uniteEcart = ind.uniteSymbole === '%' ? ' pt' : (ind.uniteSymbole ? ` ${ind.uniteSymbole}` : '');
        const signe = delta > 0 ? '+' : '';
        const qualif = stable ? 'stable' : (favorable ? 'amélioration' : 'dégradation');
        return {
            delta,
            favorable,
            stable,
            texte: `Écart : ${signe}${String(delta).replace('.', ',')}${uniteEcart} (${qualif})`
        };
    }

    // ─── Onglets & Journal ───────────────────────────────────────────────────

    changerOnglet(tab: 'apercu' | 'resultats' | 'parametres' | 'seuils' | 'historique'): void {
        this.activeTab = tab;
        if (tab === 'historique' && !this.journalCharge && this.detail) {
            this.chargerJournal(this.detail);
        }
    }

    private chargerJournal(detail: IndicateurDetailDto): void {
        this.loadingJournal = true;
        this.journalService.getByProcessus(detail.indicateur.structureId, { type: 'INDICATEUR', page: 0, size: 100 })
            .pipe(takeUntil(this.destroy$), finalize(() => {
                this.loadingJournal = false;
                this.journalCharge = true;
            }))
            .subscribe({
                next: page => {
                    this.journal = page.content.filter(j =>
                        j.entiteId === detail.indicateur.id || j.entiteCode === detail.indicateur.code
                    );
                },
                error: () => this.journal = []
            });
    }

    // ─── Helpers d'affichage ─────────────────────────────────────────────────

    pointsPour(code: 'ATTEINT' | 'VIGILANCE' | 'NON_ATTEINT'): number {
        const niv = this.niveaux.find(n => n.code === code);
        if (niv) return niv.points;
        return code === 'ATTEINT' ? 100 : (code === 'VIGILANCE' ? 50 : 0);
    }

    couleurParStatut(code?: string): string {
        if (code === 'ATTEINT') return '#16a34a';
        if (code === 'VIGILANCE') return '#f59e0b';
        if (code === 'NON_ATTEINT') return '#dc2626';
        return '#0084ca';
    }

    nomPersonne(id: string | null): string {
        if (!id) return '—';
        return this.nomsParId.get(id) ?? id;
    }

    valeurFormatee(v: number | null | undefined, symbole?: string): string {
        if (v === null || v === undefined) return '—';
        const formatted = String(Math.round(v * 100) / 100).replace('.', ',');
        return symbole ? `${formatted} ${symbole}` : formatted;
    }

    cibleFormatee(ind: IndicateurDto): string {
        const prefixe = ind.sens === SensPerformance.MAXIMISER ? '≥' : '≤';
        return `${prefixe} ${this.valeurFormatee(ind.cible, ind.uniteSymbole)}`;
    }

    ecartFormate(ecart: number | null | undefined, ind: IndicateurDto): string {
        if (ecart === null || ecart === undefined) return '—';
        const signe = ecart > 0 ? '+' : '';
        const unite = ind.uniteSymbole === '%' ? ' pt' : (ind.uniteSymbole ? ` ${ind.uniteSymbole}` : '');
        return `${signe}${String(Math.round(ecart * 100) / 100).replace('.', ',')}${unite}`;
    }

    estEcartFavorable(ecart: number | null | undefined, ind: IndicateurDto): boolean {
        if (ecart === null || ecart === undefined) return false;
        return ind.sens === SensPerformance.MAXIMISER ? ecart >= 0 : ecart <= 0;
    }

    libelleFrequence(f: FrequenceMesure): string {
        return this.listes?.frequences?.find(o => o.code === f)?.libelle ?? f;
    }

    libelleOrigine(o: OrigineDonnee): string {
        return this.listes?.origines?.find(opt => opt.code === o)?.libelle ?? o;
    }

    statutResultatLibelle(statut: StatutResultat | null): string {
        switch (statut) {
            case StatutResultat.BROUILLON: return 'Brouillon';
            case StatutResultat.SOUMIS: return 'Soumis';
            case StatutResultat.A_CONFIRMER: return 'À confirmer';
            case StatutResultat.VALIDE: return 'Validé';
            case StatutResultat.REJETE: return 'Rejeté';
            case StatutResultat.EN_RECTIFICATION: return 'En rectification';
            case StatutResultat.RECTIFIE: return 'Rectifié';
            case StatutResultat.RECTIFICATION_REFUSEE: return 'Rectification refusée';
            default: return '—';
        }
    }

    statutResultatSeverity(statut: StatutResultat | null): string {
        switch (statut) {
            case StatutResultat.VALIDE: return 'success';
            case StatutResultat.REJETE:
            case StatutResultat.RECTIFICATION_REFUSEE: return 'danger';
            case StatutResultat.SOUMIS:
            case StatutResultat.A_CONFIRMER: return 'warn';
            case StatutResultat.EN_RECTIFICATION: return 'info';
            default: return 'secondary';
        }
    }

    libelleAction(action: ActionJournal): string {
        const map: Record<string, string> = {
            CREATION: 'Création',
            MODIFICATION: 'Modification',
            DESACTIVATION: 'Désactivation',
            SAISIE: 'Saisie',
            SOUMISSION: 'Soumission',
            VALIDATION: 'Validation',
            AUTO_VALIDATION: 'Auto-validation',
            REJET: 'Rejet',
            RECTIFICATION: 'Rectification',
            CONFIRMATION: 'Confirmation',
            RENVOI: 'Renvoi',
            EXPORT: 'Export',
            DECLARATION_NC: 'Déclaration NC'
        };
        return map[action] ?? action;
    }

    detailJournal(j: JournalDto): string {
        if (j.champ && j.ancienneValeur !== null && j.nouvelleValeur !== null) {
            return `${j.champ} : ${j.ancienneValeur} → ${j.nouvelleValeur}`;
        }
        if (j.champ && j.nouvelleValeur !== null) {
            return `${j.champ} : ${j.nouvelleValeur}`;
        }
        return j.nouvelleValeur || j.champ || '—';
    }

    private toISO(d: Date): string {
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
    }

    // ─── Navigation ──────────────────────────────────────────────────────────

    allerSaisir(): void {
        this.router.navigate(['/pilotage/saisie']);
    }

    modifierIndicateur(): void {
        if (!this.detail) return;
        this.router.navigate(['/pilotage/objectifs-indicateurs'], {
            queryParams: { editInd: this.detail.indicateur.id }
        });
    }

    declarerNc(): void {
        if (!this.detail) {
            this.router.navigate(['/pilotage/declaration-nc']);
            return;
        }
        const ind = this.detail.indicateur;
        const evalDerniere = this.derniereEvaluation;
        this.router.navigate(['/pilotage/declaration-nc'], {
            queryParams: {
                indicateurId: ind.id,
                processusId: ind.structureId
            },
            state: {
                indicateurContexte: {
                    id: ind.id,
                    code: ind.code,
                    intitule: ind.intitule,
                    cible: ind.cible,
                    seuilCritique: ind.seuilCritique,
                    uniteSymbole: ind.uniteSymbole,
                    valeur: evalDerniere?.valeur ?? null,
                    periodeLibelle: this.dernierePeriodeLibelle
                }
            }
        });
    }

    retour(): void {
        if (window.history.length > 1) {
            this.location.back();
        } else {
            this.router.navigate(['/pilotage/objectifs-indicateurs']);
        }
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
