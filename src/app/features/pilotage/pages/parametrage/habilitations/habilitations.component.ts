import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgPrimeModule } from '@prime-ng';
import { MenuItem } from 'primeng/api';
import { Menu } from 'primeng/menu';
import { Subject, catchError, finalize, forkJoin, of, takeUntil } from 'rxjs';

import { AuthService } from '@core/auth/auth.service';
import { TypeStructure } from '@core/enums/type-structure.enum';
import { AlertService } from '@shared/alert-message/alert-message.service';
import { FormModal } from '@shared/form-modal/form-modal';
import { HeaderPage } from '@shared/header-page/header-page';
import { KpiCardComponent } from '@shared/kpi-card/kpi-card.component';
import { LicenceService } from '@core/licence/services/licence.service';
import { SelectInputComponent } from '@shared/ui/select-input/select-input.component';
import { StructureService } from '@features/organigramme/services/structure.service';
import { Structure } from '@features/organigramme/models/structure.model';

import { HabilitationService } from '../../../services/habilitation.service';
import {
    HabilitationDto,
    NominationSaisieDto
} from '../../../models/pilotage.models';
import {
    MotifFinHabilitation,
    RoleSurLeProcessus
} from '../../../models/pilotage.enums';

interface PersonneOption {
    id: string;
    label: string;
}

interface ProcessusOption {
    id: string;
    label: string;
}

@Component({
    selector: 'app-pilotage-habilitations',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        NgPrimeModule,
        HeaderPage,
        FormModal,
        KpiCardComponent,
        SelectInputComponent
    ],
    templateUrl: './habilitations.component.html'
})
export class HabilitationsComponent implements OnInit, OnDestroy {

    private readonly destroy$ = new Subject<void>();

    breadcrumbs = [
        { label: 'Tableau de bord', routerLink: '/' },
        { label: 'Pilotage du processus', routerLink: '/pilotage' },
        { label: 'Habilitations' }
    ];

    // ─── Données & filtres ────────────────────────────────────────────────────
    habilitations: HabilitationDto[] = [];
    private habilitationsActivesGlobal: HabilitationDto[] = [];
    processusOptions: ProcessusOption[] = [];
    personnesOptions: PersonneOption[] = [];

    filtreStructureId: string | null = null;
    afficherHistorique = false;
    recherche = '';

    loading = false;
    loadingRefs = false;
    skeletonRange = [1, 2, 3, 4];

    // ─── Menu 3 points verticaux ──────────────────────────────────────────────
    menuActions: MenuItem[] = [];

    // ─── Dialog : Nommer ──────────────────────────────────────────────────────
    showNommerDialog = false;
    savingNommer = false;
    nommerForm: NominationSaisieDto = this.viergeNomination();

    // ─── Dialog : Remplacer le pilote ─────────────────────────────────────────
    showRemplacerDialog = false;
    savingRemplacer = false;
    cibleRemplacement: HabilitationDto | null = null;
    nouveauPiloteId = '';

    // ─── Dialog : Clôturer ────────────────────────────────────────────────────
    showCloturerDialog = false;
    savingCloturer = false;
    cibleCloture: HabilitationDto | null = null;
    motifCloture: MotifFinHabilitation = MotifFinHabilitation.DEPART;

    // ─── Constantes & options ─────────────────────────────────────────────────
    readonly RoleSurLeProcessus = RoleSurLeProcessus;
    readonly MotifFinHabilitation = MotifFinHabilitation;

    readonly roleOptions = [
        { label: 'Pilote', value: RoleSurLeProcessus.PILOTE },
        { label: 'Copilote', value: RoleSurLeProcessus.COPILOTE }
    ];

    readonly motifClotureOptions = [
        { label: 'Départ / changement de poste', value: MotifFinHabilitation.DEPART },
        { label: 'Erreur de saisie', value: MotifFinHabilitation.ERREUR },
        { label: 'Autre motif', value: MotifFinHabilitation.AUTRE }
    ];

    constructor(
        private habilitationService: HabilitationService,
        private structureService: StructureService,
        private authService: AuthService,
        private alertService: AlertService,
        private licenceService: LicenceService
    ) {}

    ngOnInit(): void {
        this.chargerReferentiels();
        this.chargerTout();
    }

    private chargerReferentiels(): void {
        this.loadingRefs = true;
        forkJoin({
            structures: this.structureService.getAllStructure(TypeStructure.SERVICE, undefined, 0, 500)
                .pipe(catchError(() => of(null))),
            users: this.authService.getAllUsers(0, 1000)
                .pipe(catchError(() => of(null)))
        }).pipe(
            takeUntil(this.destroy$),
            finalize(() => this.loadingRefs = false)
        ).subscribe(({ structures, users }) => {
            const listeStructures = (structures?.content ?? []) as Structure[];
            this.processusOptions = listeStructures
                .filter(s => !!s.id)
                .map(s => ({
                    id: s.id as string,
                    label: s.libelleLong || s.libelleCourt || (s.id as string)
                }))
                .sort((a, b) => a.label.localeCompare(b.label, 'fr'));

            const r = users as { data?: { content?: unknown[] } | unknown[] } | null;
            const brut = Array.isArray(r?.data)
                ? r.data
                : (r?.data as { content?: unknown[] } | undefined)?.content ?? [];
            this.personnesOptions = (brut as Array<Record<string, string>>)
                .map(u => {
                    const id = u['userId'] ?? u['id'];
                    const nom = [u['firstName'], u['lastName']].filter(Boolean).join(' ').trim();
                    const email = u['email'];
                    const label = nom && email ? `${nom} (${email})` : (nom || email || u['username'] || id);
                    return { id, label };
                })
                .filter(p => !!p.id)
                .sort((a, b) => a.label.localeCompare(b.label, 'fr'));
        });
    }

    private chargerTout(): void {
        this.chargerSyntheseActives();
        this.chargerHabilitations();
    }

    private chargerSyntheseActives(): void {
        this.habilitationService.lister({ enCours: true })
            .pipe(takeUntil(this.destroy$), catchError(() => of([] as HabilitationDto[])))
            .subscribe(actives => {
                this.habilitationsActivesGlobal = actives;
                this.completerProcessusDepuisHabilitations(actives);
            });
    }

    chargerHabilitations(): void {
        this.loading = true;
        this.habilitationService.lister({
            structureId: this.filtreStructureId ?? undefined,
            enCours: !this.afficherHistorique
        }).pipe(
            takeUntil(this.destroy$),
            finalize(() => this.loading = false)
        ).subscribe({
            next: (liste) => {
                this.habilitations = liste;
                if (!this.filtreStructureId && !this.afficherHistorique) {
                    this.habilitationsActivesGlobal = liste;
                }
                this.completerProcessusDepuisHabilitations(liste);
            },
            error: (err) => this.alertService.handleHttpError(err, 'Impossible de charger les habilitations.')
        });
    }

    private completerProcessusDepuisHabilitations(liste: HabilitationDto[]): void {
        const connus = new Set(this.processusOptions.map(p => p.id));
        const ajouts: ProcessusOption[] = [];
        for (const h of liste) {
            if (h.structureId && !connus.has(h.structureId)) {
                connus.add(h.structureId);
                ajouts.push({ id: h.structureId, label: h.structureLibelle || h.structureId });
            }
        }
        if (ajouts.length > 0) {
            this.processusOptions = [...this.processusOptions, ...ajouts]
                .sort((a, b) => a.label.localeCompare(b.label, 'fr'));
        }
    }

    onFiltreChange(): void {
        this.chargerHabilitations();
    }

    definirModeHistorique(inclure: boolean): void {
        if (this.afficherHistorique === inclure) return;
        this.afficherHistorique = inclure;
        this.chargerHabilitations();
    }

    // ─── KPI de synthèse ──────────────────────────────────────────────────────

    get nbPilotesActifs(): number {
        return this.habilitationsActivesGlobal.filter(h => h.enCours && h.role === RoleSurLeProcessus.PILOTE).length;
    }

    get nbCopilotesActifs(): number {
        return this.habilitationsActivesGlobal.filter(h => h.enCours && h.role === RoleSurLeProcessus.COPILOTE).length;
    }

    get nbTotalProcessus(): number {
        return this.processusOptions.length;
    }

    get nbProcessusCouverts(): number {
        const idsAvecPilote = new Set(
            this.habilitationsActivesGlobal
                .filter(h => h.enCours && h.role === RoleSurLeProcessus.PILOTE)
                .map(h => h.structureId)
        );
        return idsAvecPilote.size;
    }

    get nbProcessusSansPilote(): number {
        return Math.max(0, this.nbTotalProcessus - this.nbProcessusCouverts);
    }

    get couverturePilotesPct(): number {
        return this.nbTotalProcessus > 0
            ? Math.round((this.nbProcessusCouverts / this.nbTotalProcessus) * 100)
            : 0;
    }

    get meterMaxProcessus(): number {
        return Math.max(this.nbTotalProcessus, 1);
    }

    get meterPilotes(): { label: string; value: number; color: string }[] {
        return [{ label: 'Pilotes', value: this.nbPilotesActifs, color: '#0084ca' }];
    }

    get meterCopilotes(): { label: string; value: number; color: string }[] {
        return [{ label: 'Copilotes', value: this.nbCopilotesActifs, color: '#9333ea' }];
    }

    get meterCouverts(): { label: string; value: number; color: string }[] {
        return [{ label: 'Couverts', value: this.nbProcessusCouverts, color: '#10b981' }];
    }

    get meterSansPilote(): { label: string; value: number; color: string }[] {
        return [{
            label: 'Sans pilote',
            value: this.nbProcessusSansPilote > 0 ? this.nbProcessusSansPilote : this.meterMaxProcessus,
            color: this.nbProcessusSansPilote > 0 ? '#ef4444' : '#10b981'
        }];
    }

    get habilitationsFiltrees(): HabilitationDto[] {
        const q = this.recherche.trim().toLowerCase();
        if (!q) return this.habilitations;
        return this.habilitations.filter(h =>
            (h.utilisateurNom ?? '').toLowerCase().includes(q) ||
            (h.utilisateurEmail ?? '').toLowerCase().includes(q) ||
            (h.structureLibelle ?? '').toLowerCase().includes(q)
        );
    }

    get personnesPourRemplacement(): PersonneOption[] {
        const actuel = this.cibleRemplacement?.utilisateurId;
        return this.personnesOptions.filter(p => p.id !== actuel);
    }

    // ─── Menu d'actions (3 points verticaux) ──────────────────────────────────

    ouvrirMenuActions(event: Event, menu: Menu, hab: HabilitationDto): void {
        event.stopPropagation();
        const actionsOuvertes = this.licenceService.etat === null ? true : this.licenceService.etat.actionsOuvertes;
        const lectureSeule = !actionsOuvertes;
        const items: MenuItem[] = [];

        if (hab.role === RoleSurLeProcessus.PILOTE) {
            items.push({
                label: 'Remplacer le pilote',
                icon: 'pi pi-sync',
                disabled: lectureSeule,
                state: { tone: 'primary' },
                command: () => this.ouvrirRemplacer(hab)
            });
            items.push({ separator: true });
        }

        items.push({
            label: "Clôturer l'habilitation",
            icon: 'pi pi-lock',
            disabled: lectureSeule,
            state: { tone: 'warn' },
            command: () => this.ouvrirCloturer(hab)
        });

        this.menuActions = items;
        menu.toggle(event);
    }

    // ─── Nommer ───────────────────────────────────────────────────────────────

    ouvrirNommer(): void {
        this.nommerForm = this.viergeNomination();
        this.showNommerDialog = true;
    }

    confirmerNomination(): void {
        if (!this.nommerForm.structureId || !this.nommerForm.utilisateurId || !this.nommerForm.role) return;
        this.savingNommer = true;
        this.habilitationService.nommer(this.nommerForm)
            .pipe(takeUntil(this.destroy$), finalize(() => this.savingNommer = false))
            .subscribe({
                next: () => {
                    this.showNommerDialog = false;
                    this.alertService.showSuccess('Habilitation enregistrée.', 'Nomination effectuée');
                    this.chargerTout();
                },
                error: (err) => this.alertService.handleHttpError(err, 'Impossible de nommer cette personne sur ce processus.')
            });
    }

    // ─── Remplacer le pilote ──────────────────────────────────────────────────

    ouvrirRemplacer(hab: HabilitationDto): void {
        this.cibleRemplacement = hab;
        this.nouveauPiloteId = '';
        this.showRemplacerDialog = true;
    }

    confirmerRemplacement(): void {
        if (!this.cibleRemplacement || !this.nouveauPiloteId) return;
        this.savingRemplacer = true;
        this.habilitationService.remplacerPilote(this.cibleRemplacement.structureId, {
            utilisateurId: this.nouveauPiloteId
        }).pipe(takeUntil(this.destroy$), finalize(() => this.savingRemplacer = false))
            .subscribe({
                next: () => {
                    this.showRemplacerDialog = false;
                    this.cibleRemplacement = null;
                    this.alertService.showSuccess('Le pilote du processus a été remplacé.', 'Remplacement effectué');
                    this.chargerTout();
                },
                error: (err) => this.alertService.handleHttpError(err, 'Impossible de remplacer le pilote de ce processus.')
            });
    }

    // ─── Clôturer ─────────────────────────────────────────────────────────────

    ouvrirCloturer(hab: HabilitationDto): void {
        this.cibleCloture = hab;
        this.motifCloture = MotifFinHabilitation.DEPART;
        this.showCloturerDialog = true;
    }

    confirmerCloture(): void {
        if (!this.cibleCloture || !this.motifCloture) return;
        this.savingCloturer = true;
        this.habilitationService.cloturer(this.cibleCloture.id, { motif: this.motifCloture })
            .pipe(takeUntil(this.destroy$), finalize(() => this.savingCloturer = false))
            .subscribe({
                next: () => {
                    this.showCloturerDialog = false;
                    this.cibleCloture = null;
                    this.alertService.showSuccess("L'habilitation a été clôturée et archivée.", 'Habilitation clôturée');
                    this.chargerTout();
                },
                error: (err) => this.alertService.handleHttpError(err, "Impossible de clôturer cette habilitation.")
            });
    }

    // ─── Helpers d'affichage ──────────────────────────────────────────────────

    initialesDe(nom: string | null | undefined): string {
        const morceaux = (nom ?? '').trim().split(/\s+/).filter(Boolean);
        if (morceaux.length === 0) return '?';
        if (morceaux.length === 1) return morceaux[0].slice(0, 2).toUpperCase();
        return (morceaux[0][0] + morceaux[morceaux.length - 1][0]).toUpperCase();
    }

    roleLibelle(role: RoleSurLeProcessus): string {
        switch (role) {
            case RoleSurLeProcessus.PILOTE:       return 'Pilote';
            case RoleSurLeProcessus.COPILOTE:     return 'Copilote';
            case RoleSurLeProcessus.CONSULTATION: return 'Consultation';
            default: return String(role);
        }
    }

    motifLibelle(motif: MotifFinHabilitation | null): string {
        switch (motif) {
            case MotifFinHabilitation.REMPLACEMENT: return 'Remplacement';
            case MotifFinHabilitation.DEPART:       return 'Départ';
            case MotifFinHabilitation.ERREUR:       return 'Erreur de saisie';
            case MotifFinHabilitation.AUTRE:        return 'Autre';
            default: return '';
        }
    }

    private viergeNomination(): NominationSaisieDto {
        return {
            structureId: this.filtreStructureId ?? '',
            utilisateurId: '',
            role: RoleSurLeProcessus.PILOTE
        };
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
