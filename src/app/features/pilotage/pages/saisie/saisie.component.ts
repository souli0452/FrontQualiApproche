import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgPrimeModule } from '@prime-ng';
import { MessageService } from 'primeng/api';
import { Subject, of } from 'rxjs';
import { takeUntil, finalize, debounceTime, distinctUntilChanged, switchMap, catchError } from 'rxjs/operators';

import { ProcessusPilotageService } from '../../services/processus-pilotage.service';
import { ResultatService } from '../../services/resultat.service';
import {
    ProcessusPiloteDto,
    PeriodeASaisirDto,
    ResultatDto, ResultatSaisieDto, DecisionSaisieDto,
    ApercuDto, PieceDto, ResultatDetailDto
} from '../../models/pilotage.models';
import { StatutResultat } from '../../models/pilotage.enums';
import { hasAnyPermission } from '@core/auth/auth-utils';
import { StatutBadgeComponent } from '../../components/statut-badge/statut-badge.component';

@Component({
    selector: 'app-pilotage-saisie',
    standalone: true,
    imports: [CommonModule, FormsModule, NgPrimeModule, StatutBadgeComponent],
    providers: [MessageService],
    templateUrl: './saisie.component.html'
})
export class SaisieComponent implements OnInit, OnDestroy {

    private destroy$ = new Subject<void>();
    private valeurChange$ = new Subject<number | null>();

    // ─── Données ─────────────────────────────────────────────────────────────
    processus: ProcessusPiloteDto[] = [];
    selectedProcessus: ProcessusPiloteDto | null = null;
    aSaisir: PeriodeASaisirDto[] = [];
    aValider: ResultatDto[] = [];

    // ─── États UI ─────────────────────────────────────────────────────────────
    loadingProcessus = false;
    loadingASaisir = false;
    loadingAValider = false;
    activeTab = 'saisir';

    // ─── Dialog — Saisie ──────────────────────────────────────────────────────
    showSaisieDialog = false;
    saisieEnCours: PeriodeASaisirDto | null = null;
    saisieForm: ResultatSaisieDto = this.vierge();
    savedResultatId: string | null = null;
    apercu: ApercuDto | null = null;
    apercuLoading = false;
    loadingFormDetail = false;
    fichierPreuve: File | null = null;
    nomFichierChoisi = '';
    saving = false;

    // ─── Dialog — Validation ──────────────────────────────────────────────────
    showDecisionDialog = false;
    decisionResultat: ResultatDto | null = null;
    decisionForm: DecisionSaisieDto = { commentaire: '' };
    modeDecision: 'valider' | 'rejeter' = 'valider';
    decidant = false;

    // ─── Dialog — Détail lecture ──────────────────────────────────────────────
    showDetailDialog = false;
    resultatDetail: ResultatDetailDto | null = null;
    loadingDetail = false;
    uploadingPiece = false;
    suppressingPiece: string | null = null;

    // ─── Enum exposé au template ──────────────────────────────────────────────
    readonly StatutResultat = StatutResultat;

    constructor(
        private processusService: ProcessusPilotageService,
        private resultatService: ResultatService,
        private messageService: MessageService
    ) {}

    ngOnInit(): void {
        this.initApercuStream();
        this.chargerProcessus();
    }

    private initApercuStream(): void {
        this.valeurChange$.pipe(
            debounceTime(500),
            distinctUntilChanged(),
            switchMap(valeur => {
                if (!this.saisieEnCours || valeur === null || valeur === undefined) {
                    this.apercu = null;
                    return of(null);
                }
                this.apercuLoading = true;
                return this.resultatService.getApercu(this.saisieEnCours.periodeId, valeur).pipe(
                    catchError(() => of(null)),
                    finalize(() => this.apercuLoading = false)
                );
            }),
            takeUntil(this.destroy$)
        ).subscribe(apercu => this.apercu = apercu);
    }

    // ─── Chargement ───────────────────────────────────────────────────────────

    private chargerProcessus(): void {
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
                }
            });
    }

    onProcessusChange(): void {
        this.aSaisir = [];
        this.aValider = [];
        this.chargerTout();
    }

    private chargerTout(): void {
        this.chargerASaisir();
        if (this.peutValider) this.chargerAValider();
    }

    private chargerASaisir(): void {
        if (!this.selectedProcessus) return;
        this.loadingASaisir = true;
        this.resultatService.getASaisirParProcessus(this.selectedProcessus.id)
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingASaisir = false))
            .subscribe({ next: (l) => this.aSaisir = l });
    }

    private chargerAValider(): void {
        if (!this.selectedProcessus) return;
        this.loadingAValider = true;
        this.resultatService.getByProcessus(this.selectedProcessus.id, [StatutResultat.SOUMIS])
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingAValider = false))
            .subscribe({ next: (l) => this.aValider = l });
    }

    // ─── Saisie ───────────────────────────────────────────────────────────────

    ouvrirSaisie(p: PeriodeASaisirDto): void {
        this.saisieEnCours = p;
        this.apercu = null;
        this.fichierPreuve = null;
        this.nomFichierChoisi = '';
        this.savedResultatId = p.resultatId ?? null;
        this.saisieForm = this.vierge();

        if (p.resultatId) {
            this.loadingFormDetail = true;
            this.showSaisieDialog = true;
            this.resultatService.getDetail(p.resultatId)
                .pipe(takeUntil(this.destroy$), finalize(() => this.loadingFormDetail = false))
                .subscribe({
                    next: (detail) => {
                        this.saisieForm = {
                            valeur: detail.resultat.valeur ?? 0,
                            commentaire: detail.resultat.commentaire ?? '',
                            facteursContribution: detail.resultat.facteursContribution ?? ''
                        };
                        if (detail.resultat.valeur !== null) {
                            this.valeurChange$.next(detail.resultat.valeur);
                        }
                    }
                });
        } else {
            this.showSaisieDialog = true;
        }
    }

    onValeurSaisieChange(v: number | null): void {
        this.valeurChange$.next(v);
    }

    onFichierChange(event: Event): void {
        const input = event.target as HTMLInputElement;
        this.fichierPreuve = input.files?.[0] ?? null;
        this.nomFichierChoisi = this.fichierPreuve?.name ?? '';
    }

    sauvegarder(soumettreApres: boolean): void {
        if (!this.saisieEnCours) return;
        this.saving = true;

        const payload: ResultatSaisieDto = { ...this.saisieForm };
        const periodeId = this.saisieEnCours.periodeId;

        this.resultatService.saisir(periodeId, payload).pipe(
            switchMap(resultat => {
                this.savedResultatId = resultat.id;
                if (this.fichierPreuve) {
                    return this.resultatService.uploadPiece(resultat.id, this.fichierPreuve).pipe(
                        catchError(() => of(null)),
                        switchMap(() => of(resultat))
                    );
                }
                return of(resultat);
            }),
            switchMap(resultat => {
                if (soumettreApres) {
                    return this.resultatService.soumettre(resultat.id);
                }
                return of(resultat);
            }),
            takeUntil(this.destroy$),
            finalize(() => this.saving = false)
        ).subscribe({
            next: () => {
                this.showSaisieDialog = false;
                const msg = soumettreApres ? 'Résultat soumis à validation.' : 'Brouillon enregistré.';
                this.messageService.add({ severity: 'success', summary: 'Succès', detail: msg });
                this.chargerTout();
            },
            error: (err) => this.messageService.add({
                severity: 'error', summary: 'Erreur',
                detail: err?.error?.message ?? 'L\'enregistrement a échoué.', life: 7000
            })
        });
    }

    // ─── Soumission directe (depuis la liste, si brouillon) ───────────────────

    soumettreDirectement(p: PeriodeASaisirDto): void {
        if (!p.resultatId) return;
        this.resultatService.soumettre(p.resultatId)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: () => {
                    this.messageService.add({ severity: 'success', summary: 'Soumis', detail: 'Résultat soumis à validation.' });
                    this.chargerTout();
                },
                error: (err) => this.messageService.add({
                    severity: 'error', summary: 'Erreur',
                    detail: err?.error?.message ?? 'La soumission a échoué.', life: 7000
                })
            });
    }

    // ─── Validation ───────────────────────────────────────────────────────────

    ouvrirDecision(resultat: ResultatDto, mode: 'valider' | 'rejeter'): void {
        this.decisionResultat = resultat;
        this.modeDecision = mode;
        this.decisionForm = { commentaire: '' };
        this.showDecisionDialog = true;
    }

    confirmerDecision(): void {
        if (!this.decisionResultat) return;
        this.decidant = true;
        const id = this.decisionResultat.id;
        const req$ = this.modeDecision === 'valider'
            ? this.resultatService.valider(id, this.decisionForm)
            : this.resultatService.rejeter(id, this.decisionForm);

        req$.pipe(takeUntil(this.destroy$), finalize(() => this.decidant = false))
            .subscribe({
                next: () => {
                    this.showDecisionDialog = false;
                    const msg = this.modeDecision === 'valider' ? 'Résultat validé.' : 'Résultat rejeté.';
                    const sev = this.modeDecision === 'valider' ? 'success' : 'warn';
                    this.messageService.add({ severity: sev, summary: 'Décision enregistrée', detail: msg });
                    this.chargerTout();
                },
                error: (err) => this.messageService.add({
                    severity: 'error', summary: 'Erreur',
                    detail: err?.error?.message ?? 'La décision a échoué.', life: 7000
                })
            });
    }

    // ─── Détail / pièces ──────────────────────────────────────────────────────

    voirDetail(id: string): void {
        this.resultatDetail = null;
        this.showDetailDialog = true;
        this.loadingDetail = true;
        this.resultatService.getDetail(id)
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingDetail = false))
            .subscribe({ next: (d) => this.resultatDetail = d });
    }

    telechargerPiece(piece: PieceDto): void {
        if (!this.resultatDetail) return;
        this.resultatService.telechargerPiece(this.resultatDetail.resultat.id, piece.id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (blob) => {
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url; a.download = piece.nom; a.click();
                    URL.revokeObjectURL(url);
                }
            });
    }

    supprimerPiece(piece: PieceDto): void {
        if (!this.resultatDetail) return;
        this.suppressingPiece = piece.id;
        this.resultatService.supprimerPiece(this.resultatDetail.resultat.id, piece.id)
            .pipe(takeUntil(this.destroy$), finalize(() => this.suppressingPiece = null))
            .subscribe({
                next: () => {
                    if (this.resultatDetail) {
                        this.resultatDetail = {
                            ...this.resultatDetail,
                            pieces: this.resultatDetail.pieces.filter(p => p.id !== piece.id)
                        };
                    }
                }
            });
    }

    // ─── Helpers ──────────────────────────────────────────────────────────────

    get peutValider(): boolean {
        return hasAnyPermission(['pilotage-validate']);
    }

    get aSaisirEnRetard(): PeriodeASaisirDto[] {
        return this.aSaisir.filter(p => p.enRetard);
    }

    statutLibelle(statut: StatutResultat | null): string {
        switch (statut) {
            case StatutResultat.BROUILLON: return 'Brouillon';
            case StatutResultat.SOUMIS:    return 'En attente';
            case StatutResultat.VALIDE:    return 'Validé';
            case StatutResultat.REJETE:    return 'Rejeté';
            default: return 'À saisir';
        }
    }

    statutSeverity(statut: StatutResultat | null): string {
        switch (statut) {
            case StatutResultat.VALIDE:    return 'success';
            case StatutResultat.REJETE:    return 'danger';
            case StatutResultat.SOUMIS:    return 'warn';
            case StatutResultat.BROUILLON: return 'secondary';
            default: return 'info';
        }
    }

    tauxCouleur(taux: number | null): string {
        if (taux === null) return 'text-surface-400';
        if (taux >= 100) return 'text-green-600';
        if (taux >= 70)  return 'text-orange-500';
        return 'text-red-500';
    }

    skeletonRange = [1, 2, 3, 4, 5];

    private vierge(): ResultatSaisieDto {
        return { valeur: 0, commentaire: '', facteursContribution: '' };
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
