import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NgPrimeModule } from '@prime-ng';
import { Subject, forkJoin, of } from 'rxjs';
import { catchError, finalize, takeUntil } from 'rxjs/operators';

import { AlertService } from '@shared/alert-message/alert-message.service';
import { AiAssistButtonComponent } from '@shared/ia/ai-assist-button.component';
import { FormModal } from '@shared/form-modal/form-modal';
import { LicenceOuverteDirective } from '@shared/licence/licence-ouverte.directive';
import { SelectInputComponent } from '@shared/ui/select-input/select-input.component';

import { ProcessusPilotageService } from '../../services/processus-pilotage.service';
import { AlerteService } from '../../services/alerte.service';
import { DeclarationNcService } from '../../services/declaration-nc.service';
import { TableauDeBordService } from '../../services/tableau-de-bord.service';
import { PilotageNotificationsService } from '../../services/pilotage-notifications.service';

import {
    ProcessusPiloteDto, AlerteDto, PropositionDeNcDto,
    DeclarationNcSaisieDto, DeclarationNcDto, IndicateurSituationDto
} from '../../models/pilotage.models';
import { ObjetCible, StatutAlerte } from '../../models/pilotage.enums';
import { AlerteBadgeComponent } from '../../components/alerte-badge/alerte-badge.component';
import { ProcessusSelecteurComponent } from '../../components/processus-selecteur/processus-selecteur.component';

export interface IndicateurNcContexte {
    id: string;
    code?: string;
    intitule?: string;
    cible?: number | null;
    seuilCritique?: number | null;
    uniteSymbole?: string;
    valeur?: number | null;
    periodeLibelle?: string;
}

@Component({
    selector: 'app-pilotage-declaration-nc',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        NgPrimeModule,
        AlerteBadgeComponent,
        ProcessusSelecteurComponent,
        SelectInputComponent,
        FormModal,
        LicenceOuverteDirective,
        AiAssistButtonComponent
    ],
    templateUrl: './declaration-nc.component.html'
})
export class DeclarationNcComponent implements OnInit, OnDestroy {

    private destroy$ = new Subject<void>();

    // ─── Données ─────────────────────────────────────────────────────────────
    processus: ProcessusPiloteDto[] = [];
    selectedProcessus: ProcessusPiloteDto | null = null;
    alertes: AlerteDto[] = [];
    indicateursTdb: IndicateurSituationDto[] = [];

    // ─── États UI ─────────────────────────────────────────────────────────────
    loadingProcessus = false;
    loadingAlertes = false;

    // ─── Dialog ───────────────────────────────────────────────────────────────
    showDialog = false;
    loadingProposition = false;
    proposition: PropositionDeNcDto | null = null;
    contexteIndicateurActif: IndicateurNcContexte | null = null;
    currentIndicateurId: string | null = null;
    currentAlerteId: string | null = null;
    form: DeclarationNcSaisieDto = this.vierge();
    declaring = false;

    // ─── Session ──────────────────────────────────────────────────────────────
    declarationsRecentes: DeclarationNcDto[] = [];

    // ─── Enum pour template ───────────────────────────────────────────────────
    readonly ObjetCible = ObjetCible;
    readonly StatutAlerte = StatutAlerte;

    skeletonRange = [1, 2, 3];

    private requestedProcessusId: string | null = null;
    private requestedIndicateurId: string | null = null;
    private requestedIndicateurContexte: IndicateurNcContexte | null = null;

    constructor(
        private processusService: ProcessusPilotageService,
        private alerteService: AlerteService,
        private declarationNcService: DeclarationNcService,
        private tdbService: TableauDeBordService,
        private pilotageNotifications: PilotageNotificationsService,
        private alertService: AlertService,
        private route: ActivatedRoute,
        private router: Router
    ) {}

    readonly sourceDescriptionNc = (): string => this.form.description ?? '';

    get contexteIaNc(): Record<string, string> {
        if (!this.proposition) return {};
        return {
            processus: this.proposition.processusLibelle,
            indicateur: this.contexteIndicateurActif?.intitule
                ? `${this.proposition.indicateurCode} — ${this.contexteIndicateurActif.intitule}`
                : this.proposition.indicateurCode,
            periode: this.proposition.periodeLibelle
        };
    }

    ngOnInit(): void {
        const navState = history.state as { indicateurContexte?: IndicateurNcContexte };
        this.requestedIndicateurContexte = navState?.indicateurContexte ?? null;

        this.route.queryParamMap.pipe(takeUntil(this.destroy$)).subscribe(params => {
            const procId = params.get('processusId');
            const indId = params.get('indicateurId');
            if (procId) this.requestedProcessusId = procId;
            if (indId) {
                this.requestedIndicateurId = indId;
                if (this.processus.length > 0) {
                    this.appliquerSelectionDemandee();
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
                        this.chargerDonneesProcessus();
                        this.consommerIndicateurDemande();
                    }
                },
                error: (err) => this.alertService.handleHttpError(err, 'Impossible de charger les processus de pilotage.')
            });
    }

    onProcessusChange(): void {
        this.alertes = [];
        this.indicateursTdb = [];
        this.declarationsRecentes = [];
        this.chargerDonneesProcessus();
    }

    private appliquerSelectionDemandee(): void {
        if (this.requestedProcessusId) {
            const cible = this.processus.find(p => p.id === this.requestedProcessusId);
            if (cible && cible.id !== this.selectedProcessus?.id) {
                this.selectedProcessus = cible;
                this.chargerDonneesProcessus();
            }
        }
        this.consommerIndicateurDemande();
    }

    private consommerIndicateurDemande(): void {
        if (!this.requestedIndicateurId) return;
        const indId = this.requestedIndicateurId;
        const ctx = this.requestedIndicateurContexte?.id === indId
            ? this.requestedIndicateurContexte
            : this.trouverContexteDansTdb(indId);
        this.requestedIndicateurId = null;
        this.ouvrirDeclarationParIndicateurId(indId, null, ctx);
    }

    private chargerDonneesProcessus(): void {
        if (!this.selectedProcessus) return;
        this.loadingAlertes = true;
        forkJoin({
            alertes: this.alerteService.getByProcessus(this.selectedProcessus.id).pipe(
                catchError(() => of([] as AlerteDto[]))
            ),
            tdb: this.tdbService.getTableauDeBord(this.selectedProcessus.id).pipe(
                catchError(() => of(null))
            )
        })
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingAlertes = false))
            .subscribe({
                next: ({ alertes, tdb }) => {
                    this.alertes = alertes;
                    this.indicateursTdb = tdb?.indicateurs ?? [];
                    if (this.currentIndicateurId && !this.contexteIndicateurActif?.intitule) {
                        const ctx = this.trouverContexteDansTdb(this.currentIndicateurId);
                        if (ctx) {
                            this.contexteIndicateurActif = ctx;
                            this.enrichirDescriptionSiBesoin();
                        }
                    }
                },
                error: (err) => this.alertService.handleHttpError(err, 'Impossible de charger les alertes du processus.')
            });
    }

    ouvrirDeclaration(alerte: AlerteDto): void {
        if (!alerte.objetId) return;
        const ctx = this.trouverContexteDansTdb(alerte.objetId);
        this.ouvrirDeclarationParIndicateurId(alerte.objetId, alerte.id, ctx);
    }

    ouvrirDeclarationIndicateur(ind: IndicateurSituationDto): void {
        const ctx: IndicateurNcContexte = {
            id: ind.id,
            code: ind.code,
            intitule: ind.intitule,
            cible: ind.cible,
            seuilCritique: ind.seuilCritique,
            uniteSymbole: ind.uniteSymbole,
            valeur: ind.valeur,
            periodeLibelle: ind.periodeLibelle
        };
        this.ouvrirDeclarationParIndicateurId(ind.id, null, ctx);
    }

    private ouvrirDeclarationParIndicateurId(
        indicateurId: string,
        alerteId: string | null,
        contexte: IndicateurNcContexte | null
    ): void {
        this.currentIndicateurId = indicateurId;
        this.currentAlerteId = alerteId;
        this.contexteIndicateurActif = contexte;
        this.proposition = null;
        this.form = this.vierge();
        this.showDialog = true;
        this.loadingProposition = true;

        this.declarationNcService.getProposition(indicateurId)
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingProposition = false))
            .subscribe({
                next: (p) => {
                    this.proposition = p;
                    if (!this.contexteIndicateurActif) {
                        this.contexteIndicateurActif = this.trouverContexteDansTdb(indicateurId);
                    }
                    const descriptionEnrichie = this.construireDescriptionEnrichie(p, this.contexteIndicateurActif);
                    this.form = {
                        typeNonConformiteId: p.typePropose ?? '',
                        niveauNonConformiteId: p.gravitePropose ?? '',
                        description: descriptionEnrichie,
                        alerteId: this.currentAlerteId ?? undefined
                    };
                },
                error: (err) => {
                    this.showDialog = false;
                    this.alertService.handleHttpError(
                        err,
                        "Cet indicateur n'est pas éligible à une déclaration de non-conformité pour le moment."
                    );
                }
            });
    }

    /**
     * Ouvre le formulaire complet de Non-Conformités (/non-conformite/create)
     * pré-rempli avec les informations de l'indicateur (utile si des pièces jointes ou
     * une correction immédiate doivent être renseignées).
     */
    ouvrirFormulaireCompletNc(): void {
        const justification = this.form.description?.trim()
            || (this.proposition ? this.construireDescriptionEnrichie(this.proposition, this.contexteIndicateurActif) : '');
        this.showDialog = false;
        this.router.navigate(['/non-conformite/create'], {
            state: {
                prefillNc: {
                    justification,
                    typeNonConformiteId: this.form.typeNonConformiteId || this.proposition?.typePropose || undefined,
                    niveauNonConformiteId: this.form.niveauNonConformiteId || this.proposition?.gravitePropose || undefined
                }
            }
        });
    }

    declarer(): void {
        if (!this.currentIndicateurId) return;
        this.declaring = true;
        this.declarationNcService.declarer(this.currentIndicateurId, this.form)
            .pipe(takeUntil(this.destroy$), finalize(() => this.declaring = false))
            .subscribe({
                next: (dec) => {
                    this.showDialog = false;
                    this.declarationsRecentes = [dec, ...this.declarationsRecentes];
                    this.alertService.showSuccess(`Non-conformité ${dec.numeroNc} créée avec succès.`, 'NC déclarée');
                    this.chargerDonneesProcessus();
                    this.pilotageNotifications.rafraichir().pipe(takeUntil(this.destroy$)).subscribe();
                },
                error: (err) => this.alertService.handleHttpError(err, 'La déclaration a échoué.')
            });
    }

    // ─── Helpers ──────────────────────────────────────────────────────────────

    get alertesIndicateurs(): AlerteDto[] {
        return this.alertes.filter(a =>
            a.objetType === ObjetCible.INDICATEUR && a.statut === StatutAlerte.ACTIVE
        );
    }

    /** Indicateurs actuellement hors seuil critique dans le tableau de bord, sans alerte AL-01 active. */
    get indicateursNonAtteintsSansAlerte(): IndicateurSituationDto[] {
        const idsAvecAlerte = new Set(this.alertesIndicateurs.map(a => a.objetId));
        return this.indicateursTdb.filter(ind =>
            ind.statut?.code === 'NON_ATTEINT' && !idsAvecAlerte.has(ind.id)
        );
    }

    get totalEligibles(): number {
        return this.alertesIndicateurs.length + this.indicateursNonAtteintsSansAlerte.length;
    }

    get formulaireValide(): boolean {
        return !!(this.form.typeNonConformiteId && this.form.niveauNonConformiteId && this.form.description?.trim());
    }

    private trouverContexteDansTdb(indicateurId: string): IndicateurNcContexte | null {
        const ind = this.indicateursTdb.find(i => i.id === indicateurId);
        if (!ind) return null;
        return {
            id: ind.id,
            code: ind.code,
            intitule: ind.intitule,
            cible: ind.cible,
            seuilCritique: ind.seuilCritique,
            uniteSymbole: ind.uniteSymbole,
            valeur: ind.valeur,
            periodeLibelle: ind.periodeLibelle
        };
    }

    private enrichirDescriptionSiBesoin(): void {
        if (!this.proposition || !this.contexteIndicateurActif) return;
        if (!this.form.description || this.form.description.trim() === (this.proposition.description ?? '').trim()) {
            this.form.description = this.construireDescriptionEnrichie(this.proposition, this.contexteIndicateurActif);
        }
    }

    private construireDescriptionEnrichie(
        p: PropositionDeNcDto,
        ctx: IndicateurNcContexte | null
    ): string {
        const base = (p.description ?? '').trim();
        const unite = ctx?.uniteSymbole ? ` ${ctx.uniteSymbole}` : '';
        const lignes: string[] = [];

        const intitule = ctx?.intitule ? `${p.indicateurCode} — ${ctx.intitule}` : p.indicateurCode;
        lignes.push(`Indicateur : ${intitule}`);
        if (p.periodeLibelle || ctx?.periodeLibelle) {
            lignes.push(`Période concernée : ${p.periodeLibelle || ctx?.periodeLibelle}`);
        }
        const mesures: string[] = [];
        if (ctx?.valeur !== null && ctx?.valeur !== undefined) {
            mesures.push(`Valeur mesurée : ${ctx.valeur}${unite}`);
        }
        if (ctx?.cible !== null && ctx?.cible !== undefined) {
            mesures.push(`Cible : ${ctx.cible}${unite}`);
        }
        if (ctx?.seuilCritique !== null && ctx?.seuilCritique !== undefined) {
            mesures.push(`Seuil critique : ${ctx.seuilCritique}${unite}`);
        }
        if (mesures.length > 0) {
            lignes.push(mesures.join(' · '));
        }

        const entete = lignes.join('\n');
        if (!base) return entete;
        if (ctx?.intitule && base.includes(ctx.intitule)) return base;
        return `${entete}\n\n${base}`;
    }

    private vierge(): DeclarationNcSaisieDto {
        return { typeNonConformiteId: '', niveauNonConformiteId: '', description: '' };
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
