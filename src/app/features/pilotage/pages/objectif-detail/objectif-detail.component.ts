import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { NgPrimeModule } from '@prime-ng';
import { Subject, forkJoin, of } from 'rxjs';
import { catchError, finalize, switchMap, takeUntil } from 'rxjs/operators';

import { AlertService } from '@shared/alert-message/alert-message.service';
import { LicenceOuverteDirective } from '@shared/licence/licence-ouverte.directive';
import { AuthService } from '@core/auth/auth.service';
import { hasAnyPermission } from '@core/auth/auth-utils';

import { ObjectifService } from '../../services/objectif.service';
import { TableauDeBordService } from '../../services/tableau-de-bord.service';
import { JournalService } from '../../services/journal.service';
import { ParametragePilotageService } from '../../services/parametrage-pilotage.service';
import { ProcessusPilotageService } from '../../services/processus-pilotage.service';

import {
    IndicateurDto,
    IndicateurSituationDto,
    JournalDto,
    NiveauQualificationDto,
    ObjectifDetailDto,
    ObjectifSituationDto,
    ProcessusPiloteDto
} from '../../models/pilotage.models';
import { ActionJournal, SensPerformance } from '../../models/pilotage.enums';
import { StatutBadgeComponent } from '../../components/statut-badge/statut-badge.component';
import { TendanceArrowComponent } from '../../components/tendance-arrow/tendance-arrow.component';
import { ValeurUniteComponent } from '../../components/valeur-unite/valeur-unite.component';

export interface IndicateurContributeurRow {
    indicateur: IndicateurDto;
    situation: IndicateurSituationDto | null;
    points: number | null;
}

@Component({
    selector: 'app-pilotage-objectif-detail',
    standalone: true,
    imports: [
        CommonModule,
        RouterModule,
        NgPrimeModule,
        LicenceOuverteDirective,
        StatutBadgeComponent,
        TendanceArrowComponent,
        ValeurUniteComponent
    ],
    templateUrl: './objectif-detail.component.html'
})
export class ObjectifDetailComponent implements OnInit, OnDestroy {

    private destroy$ = new Subject<void>();

    loading = true;
    detail: ObjectifDetailDto | null = null;
    situation: ObjectifSituationDto | null = null;
    processusLibelle = '';
    periodeLibelle = '';
    rows: IndicateurContributeurRow[] = [];
    journal: JournalDto[] = [];
    loadingJournal = false;
    private journalCharge = false;
    private nomsParId = new Map<string, string>();
    private niveaux: NiveauQualificationDto[] = [];

    activeTab: 'indicateurs' | 'informations' | 'historique' = 'indicateurs';
    readonly SensPerformance = SensPerformance;

    constructor(
        private route: ActivatedRoute,
        private router: Router,
        private location: Location,
        private objectifService: ObjectifService,
        private tdbService: TableauDeBordService,
        private journalService: JournalService,
        private parametrageService: ParametragePilotageService,
        private processusService: ProcessusPilotageService,
        private authService: AuthService,
        private alertService: AlertService
    ) {}

    get peutModifier(): boolean {
        return hasAnyPermission(['pilotage-write', 'CONFIG_GLOBAL_MANAGE']);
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
                this.situation = null;
                this.rows = [];
                this.journal = [];
                this.journalCharge = false;
                return this.objectifService.getDetail(id).pipe(
                    catchError(err => {
                        this.alertService.handleHttpError(err, "Impossible de charger la fiche de l'objectif.");
                        return of(null);
                    }),
                    finalize(() => this.loading = false)
                );
            })
        ).subscribe(detail => {
            if (!detail) return;
            this.detail = detail;
            this.chargerContexteEvaluation(detail);
        });
    }

    private chargerContexteEvaluation(detail: ObjectifDetailDto): void {
        const procId = detail.objectif.structureId;
        forkJoin({
            tdb: this.tdbService.getTableauDeBord(procId, undefined, detail.objectif.exerciceId).pipe(catchError(() => of(null))),
            niveaux: this.parametrageService.getNiveauxQualification().pipe(catchError(() => of([] as NiveauQualificationDto[]))),
            processus: this.processusService.getProcessus().pipe(catchError(() => of([] as ProcessusPiloteDto[]))),
            equipe: this.processusService.getEquipe(procId).pipe(catchError(() => of(null)))
        }).pipe(takeUntil(this.destroy$))
            .subscribe(({ tdb, niveaux, processus, equipe }) => {
                this.niveaux = niveaux;
                if (equipe) {
                    for (const p of [...(equipe.pilotes ?? []), ...(equipe.copilotes ?? [])]) {
                        if (p.userId && (p.nomComplet || p.email)) {
                            this.nomsParId.set(p.userId, p.nomComplet || p.email);
                        }
                    }
                }
                const proc = processus.find(p => p.id === procId);
                this.processusLibelle = proc
                    ? `${proc.libelleCourt ? proc.libelleCourt + ' — ' : ''}${proc.libelleLong}`
                    : (tdb?.processus?.libelleLong ?? '');
                this.periodeLibelle = tdb?.fenetre?.libelle ?? '';
                this.situation = tdb?.objectifs.find(o => o.id === detail.objectif.id) ?? null;

                const sitParId = new Map<string, IndicateurSituationDto>();
                for (const s of tdb?.indicateurs ?? []) {
                    sitParId.set(s.id, s);
                }

                this.rows = detail.indicateurs.map(ind => {
                    const sit = sitParId.get(ind.id) ?? null;
                    return {
                        indicateur: ind,
                        situation: sit,
                        points: this.pointsPourStatut(sit?.statut?.code ?? null)
                    };
                });
            });
    }

    private pointsPourStatut(code: string | null): number | null {
        if (!code || code === 'NON_RENSEIGNE') return null;
        const niv = this.niveaux.find(n => n.code === code);
        if (niv) return niv.inclusDansIndice ? niv.points : null;
        if (code === 'ATTEINT') return 100;
        if (code === 'VIGILANCE') return 50;
        if (code === 'NON_ATTEINT') return 0;
        return null;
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

    changerOnglet(tab: 'indicateurs' | 'informations' | 'historique'): void {
        this.activeTab = tab;
        if (tab === 'historique' && !this.journalCharge && this.detail) {
            this.chargerJournal(this.detail);
        }
    }

    private chargerJournal(detail: ObjectifDetailDto): void {
        this.loadingJournal = true;
        this.journalService.getByProcessus(detail.objectif.structureId, { type: 'OBJECTIF', page: 0, size: 100 })
            .pipe(takeUntil(this.destroy$), finalize(() => {
                this.loadingJournal = false;
                this.journalCharge = true;
            }))
            .subscribe({
                next: page => {
                    this.journal = page.content.filter(j =>
                        j.entiteId === detail.objectif.id || j.entiteCode === detail.objectif.code
                    );
                },
                error: () => this.journal = []
            });
    }

    nomResponsable(id: string | null): string {
        if (!id) return '—';
        return this.nomsParId.get(id) ?? id;
    }

    cibleFormatee(ind: IndicateurDto): string {
        const prefixe = ind.sens === SensPerformance.MAXIMISER ? '≥' : '≤';
        const unite = ind.uniteSymbole ? ` ${ind.uniteSymbole}` : '';
        return `${prefixe} ${ind.cible}${unite}`;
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

    ouvrirIndicateur(id: string): void {
        this.router.navigate(['/pilotage/indicateurs', id]);
    }

    ajouterIndicateur(): void {
        if (!this.detail) return;
        this.router.navigate(['/pilotage/objectifs-indicateurs'], {
            queryParams: { addIndFor: this.detail.objectif.id }
        });
    }

    modifierObjectif(): void {
        if (!this.detail) return;
        this.router.navigate(['/pilotage/objectifs-indicateurs'], {
            queryParams: { editObj: this.detail.objectif.id }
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
