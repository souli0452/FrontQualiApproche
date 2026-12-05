import { Component, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { NgPrimeModule } from '@prime-ng';
import { ConfirmationService, MenuItem } from 'primeng/api';
import { Menu } from 'primeng/menu';
import { Observable, Subject, concat, of } from 'rxjs';
import { takeUntil, finalize, debounceTime, distinctUntilChanged, switchMap, catchError, toArray } from 'rxjs/operators';

import { AlertService } from '@shared/alert-message/alert-message.service';
import { AiAssistButtonComponent } from '@shared/ia/ai-assist-button.component';
import { LicenceOuverteDirective } from '@shared/licence/licence-ouverte.directive';
import { LicenceService } from '@core/licence/services/licence.service';
import { FileUploadComponent } from '@features/non-conformite/components/file-upload/file-upload.component';
import { LightboxComponent } from '@features/non-conformite/components/lightbox/lightbox';
import { ProcessusSelecteurComponent } from '../../components/processus-selecteur/processus-selecteur.component';

import { ProcessusPilotageService } from '../../services/processus-pilotage.service';
import { ResultatService } from '../../services/resultat.service';
import { PilotageNotificationsService } from '../../services/pilotage-notifications.service';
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
        ProcessusSelecteurComponent,
        LicenceOuverteDirective,
        AiAssistButtonComponent,
        FileUploadComponent,
        LightboxComponent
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
    private requestedProcessusId: string | null = null;
    loadingASaisir = false;
    erreurASaisir = false;
    loadingAValider = false;
    loadingValides = false;
    loadingAConfirmer = false;
    activeTab = 'saisir';

    // ─── Dialog — Saisie ──────────────────────────────────────────────────────
    @ViewChild('saisieUploader') private saisieUploader?: FileUploadComponent;
    @ViewChild('rectifUploader') private rectifUploader?: FileUploadComponent;
    @ViewChild('lightbox') private lightbox?: LightboxComponent;

    showSaisieDialog = false;
    saisieEnCours: PeriodeASaisirDto | null = null;
    saisieForm: ResultatSaisieDto = this.vierge();
    savedResultatId: string | null = null;
    apercu: ApercuDto | null = null;
    apercuLoading = false;
    loadingFormDetail = false;
    fichiersPreuve: File[] = [];
    saisiePiecesExistantes: PieceDto[] = [];
    saving = false;

    readonly extensionsPreuves = [
        'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods', 'odp',
        'txt', 'csv', 'rtf', 'png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'svg', 'zip'
    ];
    readonly tailleMaxPreuveMo = 25;
    readonly hintPreuves = 'PDF, bureau, images, ZIP · 25 Mo max';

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
    rectifFichiers: File[] = [];
    savingRectif = false;

    // ─── Dialog — Détail lecture ──────────────────────────────────────────────
    showDetailDialog = false;
    resultatDetail: ResultatDetailDto | null = null;
    loadingDetail = false;
    uploadingPiece = false;
    suppressingPiece: string | null = null;

    // ─── Menu popup ⋮ ─────────────────────────────────────────────────────────
    menuActions: MenuItem[] = [];

    // ─── Enum exposé au template ──────────────────────────────────────────────
    readonly StatutResultat = StatutResultat;

    constructor(
        private processusService: ProcessusPilotageService,
        private resultatService: ResultatService,
        private alertService: AlertService,
        private confirmationService: ConfirmationService,
        private licenceService: LicenceService,
        private route: ActivatedRoute,
        private pilotageNotifications: PilotageNotificationsService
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
        this.route.queryParamMap.pipe(takeUntil(this.destroy$)).subscribe(params => {
            const onglet = params.get('onglet');
            if (onglet === 'saisir' || onglet === 'valider' || onglet === 'valides' || onglet === 'confirmer') {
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
                        const cible = this.requestedProcessusId
                            ? liste.find(p => p.id === this.requestedProcessusId)
                            : undefined;
                        this.selectedProcessus = cible ?? liste[0];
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
            .subscribe({
                next: (l) => this.valides = l,
                error: (err) => this.alertService.handleHttpError(err, 'Impossible de charger les résultats validés.')
            });
    }

    private chargerAConfirmer(): void {
        this.loadingAConfirmer = true;
        this.resultatService.getMesConfirmations()
            .pipe(takeUntil(this.destroy$), catchError(() => of([] as ResultatDto[])),
                finalize(() => this.loadingAConfirmer = false))
            .subscribe({ next: (l) => this.aConfirmer = l });
    }

    chargerASaisir(): void {
        if (!this.selectedProcessus) return;
        this.loadingASaisir = true;
        this.erreurASaisir = false;
        this.resultatService.getASaisirParProcessus(this.selectedProcessus.id)
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingASaisir = false))
            .subscribe({
                next: (l) => this.aSaisir = l,
                error: (err) => {
                    this.erreurASaisir = true;
                    this.aSaisir = [];
                    this.alertService.handleHttpError(err, 'Impossible de charger les périodes à saisir.');
                }
            });
    }

    private chargerAValider(): void {
        if (!this.selectedProcessus) return;
        this.loadingAValider = true;
        this.resultatService.getByProcessus(this.selectedProcessus.id, [StatutResultat.SOUMIS])
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingAValider = false))
            .subscribe({
                next: (l) => this.aValider = l.filter(r => r.statut === StatutResultat.SOUMIS),
                error: (err) => this.alertService.handleHttpError(err, 'Impossible de charger les résultats à valider.')
            });
    }

    // ─── Saisie ───────────────────────────────────────────────────────────────

    ouvrirSaisie(p: PeriodeASaisirDto): void {
        this.saisieEnCours = p;
        this.apercu = null;
        this.fichiersPreuve = [];
        this.saisiePiecesExistantes = [];
        this.saisieUploader?.clear(false);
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
                        this.saisiePiecesExistantes = detail.pieces ?? [];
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

    onSaisieFilesChange(items: { file: File }[]): void {
        this.fichiersPreuve = (items ?? []).map(x => x.file);
    }

    telechargerPieceSaisie(index: number): void {
        const piece = this.saisiePiecesExistantes[index];
        if (!piece || !this.savedResultatId) return;
        this.telechargerPieceParIds(this.savedResultatId, piece);
    }

    visualiserPieceSaisie(index: number): void {
        const piece = this.saisiePiecesExistantes[index];
        if (!piece || !this.savedResultatId) return;
        this.visualiserPieceParIds(this.savedResultatId, piece);
    }

    supprimerPieceSaisie(index: number): void {
        const piece = this.saisiePiecesExistantes[index];
        if (!piece || !this.savedResultatId) return;
        const resultatId = this.savedResultatId;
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
                            this.saisiePiecesExistantes = this.saisiePiecesExistantes.filter(p => p.id !== piece.id);
                            this.alertService.showWarning('Pièce jointe supprimée.', 'Supprimée');
                        },
                        error: (err) => this.alertService.handleHttpError(err, 'La suppression de la pièce a échoué.')
                    });
            }
        });
    }

    private uploaderFichiers(resultatId: string, fichiers: File[]): Observable<unknown> {
        if (!fichiers.length) return of([]);
        return concat(...fichiers.map(f => this.resultatService.uploadPiece(resultatId, f))).pipe(toArray());
    }

    /**
     * Enregistre le brouillon (et ses pièces), puis : rien, le soumet au pilote, ou — le pilote seul —
     * le valide d'un geste (« Enregistrer et valider »).
     */
    sauvegarder(mode: ModeSauvegarde): void {
        if (!this.saisieEnCours) return;
        this.saving = true;

        const payload: ResultatSaisieDto = { ...this.saisieForm };
        const periodeId = this.saisieEnCours.periodeId;
        const fichiers = [...this.fichiersPreuve];

        this.resultatService.saisir(periodeId, payload).pipe(
            switchMap(resultat => {
                this.savedResultatId = resultat.id;
                return this.uploaderFichiers(resultat.id, fichiers).pipe(switchMap(() => of(resultat)));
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
                this.fichiersPreuve = [];
                this.saisieUploader?.clear(false);
                this.showSaisieDialog = false;
                const msg = mode === 'soumettre' ? 'Résultat soumis à validation.'
                    : mode === 'brouillon' ? 'Brouillon enregistré.'
                    : resultat.statut === StatutResultat.A_CONFIRMER
                        ? "Résultat validé : il attend la confirmation de l'autorité de validation."
                        : 'Résultat validé.';
                this.alertService.showSuccess(msg);
                this.chargerTout();
                this.pilotageNotifications.rafraichir().pipe(takeUntil(this.destroy$)).subscribe();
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
                    this.pilotageNotifications.rafraichir().pipe(takeUntil(this.destroy$)).subscribe();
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
                    this.pilotageNotifications.rafraichir().pipe(takeUntil(this.destroy$)).subscribe();
                },
                error: (err) => {
                    this.alertService.handleHttpError(err, 'La décision a échoué.');
                    if (err?.status === 400 || err?.status === 409) {
                        this.showDecisionDialog = false;
                        this.chargerTout();
                        this.pilotageNotifications.rafraichir().pipe(takeUntil(this.destroy$)).subscribe();
                    }
                }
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
        this.rectifFichiers = [];
        this.rectifUploader?.clear(false);
        this.showRectifDialog = true;
    }

    onRectifFilesChange(items: { file: File }[]): void {
        this.rectifFichiers = (items ?? []).map(x => x.file);
    }

    get ecartRectification(): { diff: number; texte: string; tone: 'same' | 'up' | 'down' } | null {
        if (!this.rectifCible || this.rectifCible.valeur === null || this.rectifForm.valeur === null || this.rectifForm.valeur === undefined) {
            return null;
        }
        const diff = Math.round((this.rectifForm.valeur - this.rectifCible.valeur) * 100) / 100;
        const vLabel = `v${this.rectifCible.numeroVersion}`;
        if (diff === 0) return { diff, texte: `Identique à ${vLabel}`, tone: 'same' };
        const signe = diff > 0 ? '+' : '';
        return {
            diff,
            texte: `${signe}${String(diff).replace('.', ',')} vs ${vLabel}`,
            tone: diff > 0 ? 'up' : 'down'
        };
    }

    /** La demande est une nouvelle version, en brouillon ; jointe de ses preuves, elle est soumise. */
    sauvegarderRectification(soumettreApres: boolean): void {
        if (!this.rectifCible) return;
        this.savingRectif = true;
        const fichiers = [...this.rectifFichiers];
        this.resultatService.demanderRectification(this.rectifCible.id, { ...this.rectifForm }).pipe(
            switchMap(demande => this.uploaderFichiers(demande.id, fichiers).pipe(switchMap(() => of(demande)))),
            switchMap(demande => soumettreApres ? this.resultatService.soumettre(demande.id) : of(demande)),
            takeUntil(this.destroy$),
            finalize(() => this.savingRectif = false)
        ).subscribe({
            next: () => {
                this.rectifFichiers = [];
                this.rectifUploader?.clear(false);
                this.showRectifDialog = false;
                this.alertService.showSuccess(
                    soumettreApres
                        ? "Demande de rectification soumise : l'ancienne valeur compte jusqu'à la décision."
                        : 'Demande de rectification enregistrée en brouillon.',
                    'Rectification'
                );
                this.chargerTout();
                this.pilotageNotifications.rafraichir().pipe(takeUntil(this.destroy$)).subscribe();
            },
            error: (err) => this.alertService.handleHttpError(err, 'La demande de rectification a échoué.')
        });
    }

    // ─── Détail / pièces ──────────────────────────────────────────────────────

    get peutModifierPiecesDetail(): boolean {
        const etat = this.licenceService.etat$.value;
        const licenceOuverte = etat === null ? true : etat.actionsOuvertes;
        const statut = this.resultatDetail?.resultat.statut;
        return licenceOuverte && (statut === StatutResultat.BROUILLON || statut === StatutResultat.REJETE);
    }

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

    ajouterPiecesDetail(fichiers: File[]): void {
        if (!this.resultatDetail || !fichiers.length) return;
        const resultatId = this.resultatDetail.resultat.id;
        this.uploadingPiece = true;
        this.uploaderFichiers(resultatId, fichiers).pipe(
            switchMap(() => this.resultatService.getDetail(resultatId)),
            takeUntil(this.destroy$),
            finalize(() => this.uploadingPiece = false)
        ).subscribe({
            next: (d) => {
                this.resultatDetail = d;
                this.alertService.showSuccess(
                    fichiers.length > 1 ? 'Pièces jointes ajoutées.' : 'Pièce jointe ajoutée.'
                );
            },
            error: (err) => this.alertService.handleHttpError(err, "L'envoi de la pièce jointe a échoué.")
        });
    }

    telechargerPieceDetail(index: number): void {
        const piece = this.resultatDetail?.pieces[index];
        if (piece) this.telechargerPiece(piece);
    }

    visualiserPieceDetail(index: number): void {
        const piece = this.resultatDetail?.pieces[index];
        if (piece && this.resultatDetail) {
            this.visualiserPieceParIds(this.resultatDetail.resultat.id, piece);
        }
    }

    supprimerPieceDetail(index: number): void {
        const piece = this.resultatDetail?.pieces[index];
        if (piece) this.supprimerPiece(piece);
    }

    telechargerPiece(piece: PieceDto): void {
        if (!this.resultatDetail) return;
        this.telechargerPieceParIds(this.resultatDetail.resultat.id, piece);
    }

    private visualiserPieceParIds(resultatId: string, piece: PieceDto): void {
        this.resultatService.telechargerPiece(resultatId, piece.id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (blob) => this.lightbox?.openBlob(blob, piece.nom, piece.nom),
                error: (err) => this.alertService.handleHttpError(err, 'La visualisation de la pièce jointe a échoué.')
            });
    }

    private telechargerPieceParIds(resultatId: string, piece: PieceDto): void {
        this.resultatService.telechargerPiece(resultatId, piece.id)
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

    get estResponsableQualite(): boolean {
        return hasAnyPermission(['pilotage-config', 'CONFIG_GLOBAL_MANAGE']);
    }

    get peutValider(): boolean {
        return hasAnyPermission(['pilotage-validate', 'pilotage-config', 'CONFIG_GLOBAL_MANAGE']);
    }

    /** Détermine si l'utilisateur connecté peut valider ou rejeter cette ligne précise. */
    peutDeciderSur(r: ResultatDto): boolean {
        if (r.decisionQualite) {
            return this.estResponsableQualite;
        }
        return hasAnyPermission(['pilotage-validate']);
    }

    private get licenceFermee(): boolean {
        const etat = this.licenceService.etat$.value;
        return etat !== null && !etat.actionsOuvertes;
    }

    ouvrirMenuValidation(event: Event, menu: Menu, r: ResultatDto): void {
        event.stopPropagation();
        const items: MenuItem[] = [
            {
                label: 'Voir le détail',
                icon: 'pi pi-eye',
                state: { tone: 'primary' },
                command: () => this.voirDetail(r.id)
            }
        ];
        if (this.peutDeciderSur(r)) {
            items.push(
                { separator: true },
                {
                    label: 'Valider le résultat',
                    icon: 'pi pi-check',
                    disabled: this.licenceFermee,
                    state: { tone: 'success' },
                    command: () => this.ouvrirDecision(r, 'valider')
                },
                {
                    label: 'Rejeter le résultat',
                    icon: 'pi pi-times',
                    disabled: this.licenceFermee,
                    state: { tone: 'danger' },
                    command: () => this.ouvrirDecision(r, 'rejeter')
                }
            );
        }
        this.menuActions = items;
        menu.toggle(event);
    }

    ouvrirMenuValide(event: Event, menu: Menu, r: ResultatDto): void {
        event.stopPropagation();
        const items: MenuItem[] = [
            {
                label: 'Voir le détail et les versions',
                icon: 'pi pi-eye',
                state: { tone: 'primary' },
                command: () => this.voirDetail(r.id)
            }
        ];
        if (r.statut === StatutResultat.VALIDE) {
            items.push(
                { separator: true },
                {
                    label: 'Demander une rectification',
                    icon: 'pi pi-replay',
                    disabled: this.licenceFermee,
                    state: { tone: 'primary' },
                    command: () => this.ouvrirRectification(r)
                }
            );
        }
        this.menuActions = items;
        menu.toggle(event);
    }

    ouvrirMenuConfirmation(event: Event, menu: Menu, r: ResultatDto): void {
        event.stopPropagation();
        this.menuActions = [
            {
                label: 'Voir le détail',
                icon: 'pi pi-eye',
                state: { tone: 'primary' },
                command: () => this.voirDetail(r.id)
            },
            { separator: true },
            {
                label: 'Confirmer le résultat',
                icon: 'pi pi-check',
                disabled: this.licenceFermee,
                state: { tone: 'success' },
                command: () => this.ouvrirDecision(r, 'confirmer')
            },
            {
                label: 'Renvoyer au pilote',
                icon: 'pi pi-undo',
                disabled: this.licenceFermee,
                state: { tone: 'warn' },
                command: () => this.ouvrirDecision(r, 'renvoyer')
            }
        ];
        menu.toggle(event);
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
