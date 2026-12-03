import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgPrimeModule } from '@prime-ng';
import { ConfirmationService } from 'primeng/api';
import { Observable, Subject, of } from 'rxjs';
import { takeUntil, finalize, debounceTime, distinctUntilChanged, switchMap, catchError } from 'rxjs/operators';

import { AlertService } from '@shared/alert-message/alert-message.service';
import { AiAssistButtonComponent } from '@shared/ia/ai-assist-button.component';
import { LicenceOuverteDirective } from '@shared/licence/licence-ouverte.directive';
import { SelectInputComponent } from '@shared/ui/select-input/select-input.component';

import { ProcessusPilotageService } from '../../services/processus-pilotage.service';
import { ResultatService } from '../../services/resultat.service';
import {
    ProcessusPiloteDto,
    PeriodeASaisirDto,
    ResultatDto, ResultatSaisieDto, DecisionSaisieDto,
    ApercuDto, PieceDto, ResultatDetailDto, RectificationSaisieDto
} from '../../models/pilotage.models';
import { RoleSurLeProcessus, StatutResultat } from '../../models/pilotage.enums';

type ModeDecision = 'valider' | 'rejeter' | 'confirmer' | 'renvoyer';
type ModeSauvegarde = 'brouillon' | 'soumettre' | 'valider';
import { hasAnyPermission } from '@core/auth/auth-utils';

@Component({
    selector: 'app-pilotage-saisie',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        NgPrimeModule,
        SelectInputComponent,
        LicenceOuverteDirective,
        AiAssistButtonComponent
    ],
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
    /** Les résultats validés du processus : on en demande la rectification. */
    valides: ResultatDto[] = [];
    /** Les résultats qui attendent ma confirmation, comme autorité de validation (tous processus). */
    aConfirmer: ResultatDto[] = [];

    // ─── États UI ─────────────────────────────────────────────────────────────
    loadingProcessus = false;
    loadingASaisir = false;
    loadingAValider = false;
    loadingValides = false;
    loadingAConfirmer = false;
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
    modeDecision: ModeDecision = 'valider';
    decidant = false;

    // ─── Dialog — Rectification ───────────────────────────────────────────────
    showRectifDialog = false;
    rectifCible: ResultatDto | null = null;
    rectifForm: RectificationSaisieDto = { valeur: 0, motif: '', commentaire: '', facteursContribution: '' };
    rectifFichier: File | null = null;
    rectifNomFichier = '';
    savingRectif = false;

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
        private alertService: AlertService,
        private confirmationService: ConfirmationService
    ) {}

    readonly sourceCommentaire = (): string => this.saisieForm.commentaire ?? '';
    readonly sourceFacteurs = (): string => this.saisieForm.facteursContribution ?? '';

    get contexteIaSaisie(): Record<string, string> {
        if (!this.saisieEnCours) return {};
        return {
            indicateur: `${this.saisieEnCours.indicateurCode} — ${this.saisieEnCours.indicateurIntitule}`,
            periode: this.saisieEnCours.libelle
        };
    }

    ngOnInit(): void {
        this.initApercuStream();
        this.chargerProcessus();
        // L'autorité de validation (SG, DG…) n'est pas forcément de l'équipe d'un processus.
        this.chargerAConfirmer();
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
                },
                error: (err) => this.alertService.handleHttpError(err, 'Impossible de charger les processus de pilotage.')
            });
    }

    onProcessusChange(): void {
        this.aSaisir = [];
        this.aValider = [];
        this.valides = [];
        this.chargerTout();
    }

    private chargerTout(): void {
        this.chargerASaisir();
        this.chargerValides();
        if (this.peutValider) this.chargerAValider();
        this.chargerAConfirmer();
    }

    private chargerValides(): void {
        if (!this.selectedProcessus) return;
        this.loadingValides = true;
        this.resultatService.getByProcessus(this.selectedProcessus.id,
                [StatutResultat.VALIDE, StatutResultat.EN_RECTIFICATION, StatutResultat.A_CONFIRMER])
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingValides = false))
            .subscribe({ next: (l) => this.valides = l });
    }

    private chargerAConfirmer(): void {
        this.loadingAConfirmer = true;
        this.resultatService.getMesConfirmations()
            .pipe(takeUntil(this.destroy$), catchError(() => of([] as ResultatDto[])),
                finalize(() => this.loadingAConfirmer = false))
            .subscribe({ next: (l) => this.aConfirmer = l });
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

    /**
     * Enregistre le brouillon (et sa pièce), puis : rien, le soumet au pilote, ou — le pilote seul —
     * le valide d'un geste (« Enregistrer et valider »).
     */
    sauvegarder(mode: ModeSauvegarde): void {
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
                if (mode === 'soumettre') {
                    return this.resultatService.soumettre(resultat.id);
                }
                if (mode === 'valider') {
                    return this.resultatService.enregistrerEtValider(periodeId, payload);
                }
                return of(resultat);
            }),
            takeUntil(this.destroy$),
            finalize(() => this.saving = false)
        ).subscribe({
            next: (resultat) => {
                this.showSaisieDialog = false;
                const msg = mode === 'soumettre' ? 'Résultat soumis à validation.'
                    : mode === 'brouillon' ? 'Brouillon enregistré.'
                    : resultat.statut === StatutResultat.A_CONFIRMER
                        ? "Résultat validé : il attend la confirmation de l'autorité de validation."
                        : 'Résultat validé.';
                this.alertService.showSuccess(msg);
                this.chargerTout();
            },
            error: (err) => this.alertService.handleHttpError(err, "L'enregistrement a échoué.")
        });
    }

    // ─── Soumission directe (depuis la liste, si brouillon) ───────────────────

    soumettreDirectement(p: PeriodeASaisirDto): void {
        if (!p.resultatId) return;
        this.resultatService.soumettre(p.resultatId)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: () => {
                    this.alertService.showSuccess('Résultat soumis à validation.', 'Soumis');
                    this.chargerTout();
                },
                error: (err) => this.alertService.handleHttpError(err, 'La soumission a échoué.')
            });
    }

    // ─── Validation ───────────────────────────────────────────────────────────

    ouvrirDecision(resultat: ResultatDto, mode: ModeDecision): void {
        this.decisionResultat = resultat;
        this.modeDecision = mode;
        this.decisionForm = { commentaire: '' };
        this.showDecisionDialog = true;
    }

    confirmerDecision(): void {
        if (!this.decisionResultat) return;
        this.decidant = true;
        const id = this.decisionResultat.id;
        const appels: Record<ModeDecision, () => Observable<ResultatDto>> = {
            valider: () => this.resultatService.valider(id, this.decisionForm),
            rejeter: () => this.resultatService.rejeter(id, this.decisionForm),
            confirmer: () => this.resultatService.confirmer(id, this.decisionForm),
            renvoyer: () => this.resultatService.renvoyerAuPilote(id, this.decisionForm)
        };

        appels[this.modeDecision]().pipe(takeUntil(this.destroy$), finalize(() => this.decidant = false))
            .subscribe({
                next: (resultat) => {
                    this.showDecisionDialog = false;
                    const messages: Record<ModeDecision, string> = {
                        valider: resultat.statut === StatutResultat.A_CONFIRMER
                            ? "Résultat validé : il attend la confirmation de l'autorité de validation." : 'Résultat validé.',
                        rejeter: 'Résultat rejeté.',
                        confirmer: 'Résultat confirmé : il est pris en compte.',
                        renvoyer: 'Résultat renvoyé au pilote.'
                    };
                    const msg = messages[this.modeDecision];
                    if (this.modeDecision === 'valider' || this.modeDecision === 'confirmer') {
                        this.alertService.showSuccess(msg, 'Décision enregistrée');
                    } else {
                        this.alertService.showWarning(msg, 'Décision enregistrée');
                    }
                    this.chargerTout();
                },
                error: (err) => this.alertService.handleHttpError(err, 'La décision a échoué.')
            });
    }

    get titreDecision(): string {
        switch (this.modeDecision) {
            case 'valider': return 'Valider le résultat';
            case 'rejeter': return 'Rejeter le résultat';
            case 'confirmer': return 'Confirmer le résultat';
            case 'renvoyer': return 'Renvoyer au pilote';
        }
    }

    /** Rejeter et renvoyer exigent leur motif. */
    get motifObligatoire(): boolean {
        return this.modeDecision === 'rejeter' || this.modeDecision === 'renvoyer';
    }

    // ─── Rectification d'un résultat validé ───────────────────────────────────

    ouvrirRectification(resultat: ResultatDto): void {
        this.rectifCible = resultat;
        this.rectifForm = { valeur: resultat.valeur ?? 0, motif: '', commentaire: '', facteursContribution: '' };
        this.rectifFichier = null;
        this.rectifNomFichier = '';
        this.showRectifDialog = true;
    }

    onRectifFichierChange(event: Event): void {
        const input = event.target as HTMLInputElement;
        this.rectifFichier = input.files?.[0] ?? null;
        this.rectifNomFichier = this.rectifFichier?.name ?? '';
    }

    /** La demande est une nouvelle version, en brouillon ; jointe de sa preuve, elle est soumise. */
    sauvegarderRectification(soumettreApres: boolean): void {
        if (!this.rectifCible) return;
        this.savingRectif = true;
        this.resultatService.demanderRectification(this.rectifCible.id, { ...this.rectifForm }).pipe(
            switchMap(demande => this.rectifFichier
                ? this.resultatService.uploadPiece(demande.id, this.rectifFichier).pipe(switchMap(() => of(demande)))
                : of(demande)),
            switchMap(demande => soumettreApres ? this.resultatService.soumettre(demande.id) : of(demande)),
            takeUntil(this.destroy$),
            finalize(() => this.savingRectif = false)
        ).subscribe({
            next: () => {
                this.showRectifDialog = false;
                this.alertService.showSuccess(
                    soumettreApres
                        ? "Demande de rectification soumise : l'ancienne valeur compte jusqu'à la décision."
                        : 'Demande de rectification enregistrée en brouillon.',
                    'Rectification'
                );
                this.chargerTout();
            },
            error: (err) => this.alertService.handleHttpError(err, 'La demande de rectification a échoué.')
        });
    }

    // ─── Détail / pièces ──────────────────────────────────────────────────────

    voirDetail(id: string): void {
        this.resultatDetail = null;
        this.showDetailDialog = true;
        this.loadingDetail = true;
        this.resultatService.getDetail(id)
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingDetail = false))
            .subscribe({
                next: (d) => this.resultatDetail = d,
                error: (err) => this.alertService.handleHttpError(err, 'Impossible de charger le détail du résultat.')
            });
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
                },
                error: (err) => this.alertService.handleHttpError(err, 'Le téléchargement a échoué.')
            });
    }

    supprimerPiece(piece: PieceDto): void {
        if (!this.resultatDetail) return;
        const resultatId = this.resultatDetail.resultat.id;
        this.confirmationService.confirm({
            key: 'pilotageSaisie',
            header: 'Supprimer la pièce jointe',
            message: `Voulez-vous vraiment supprimer « ${piece.nom} » ? Cette action est irréversible.`,
            icon: 'pi pi-exclamation-triangle',
            rejectButtonProps: { label: 'Annuler', severity: 'secondary', outlined: true, size: 'small' },
            acceptButtonProps: { label: 'Supprimer', icon: 'pi pi-trash', severity: 'danger', size: 'small' },
            accept: () => {
                this.suppressingPiece = piece.id;
                this.resultatService.supprimerPiece(resultatId, piece.id)
                    .pipe(takeUntil(this.destroy$), finalize(() => this.suppressingPiece = null))
                    .subscribe({
                        next: () => {
                            if (this.resultatDetail) {
                                this.resultatDetail = {
                                    ...this.resultatDetail,
                                    pieces: this.resultatDetail.pieces.filter(p => p.id !== piece.id)
                                };
                            }
                            this.alertService.showWarning('Pièce jointe supprimée.', 'Supprimée');
                        },
                        error: (err) => this.alertService.handleHttpError(err, 'La suppression de la pièce a échoué.')
                    });
            }
        });
    }

    // ─── Helpers ──────────────────────────────────────────────────────────────

    get peutValider(): boolean {
        return hasAnyPermission(['pilotage-validate']);
    }

    /** Le pilote du processus valide sa propre saisie d'un geste. */
    get estPilote(): boolean {
        return this.selectedProcessus?.monRole === RoleSurLeProcessus.PILOTE;
    }

    get aSaisirEnRetard(): PeriodeASaisirDto[] {
        return this.aSaisir.filter(p => p.enRetard);
    }

    statutLibelle(statut: StatutResultat | null): string {
        switch (statut) {
            case StatutResultat.BROUILLON: return 'Brouillon';
            case StatutResultat.SOUMIS:    return 'En attente';
            case StatutResultat.A_CONFIRMER: return 'À confirmer';
            case StatutResultat.VALIDE:    return 'Validé';
            case StatutResultat.REJETE:    return 'Rejeté';
            case StatutResultat.EN_RECTIFICATION: return 'En rectification';
            case StatutResultat.RECTIFIE:  return 'Rectifié';
            case StatutResultat.RECTIFICATION_REFUSEE: return 'Rectification refusée';
            default: return 'À saisir';
        }
    }

    statutSeverity(statut: StatutResultat | null): string {
        switch (statut) {
            case StatutResultat.VALIDE:    return 'success';
            case StatutResultat.REJETE:    return 'danger';
            case StatutResultat.RECTIFICATION_REFUSEE: return 'danger';
            case StatutResultat.SOUMIS:    return 'warn';
            case StatutResultat.A_CONFIRMER: return 'warn';
            case StatutResultat.EN_RECTIFICATION: return 'info';
            case StatutResultat.BROUILLON: return 'secondary';
            case StatutResultat.RECTIFIE:  return 'secondary';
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
