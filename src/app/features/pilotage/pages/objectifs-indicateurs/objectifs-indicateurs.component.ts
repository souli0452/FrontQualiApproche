import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NgPrimeModule } from '@prime-ng';
import { MenuItem } from 'primeng/api';
import { Menu } from 'primeng/menu';
import { Subject, forkJoin, of } from 'rxjs';
import { catchError, takeUntil, finalize } from 'rxjs/operators';

import { AlertService } from '@shared/alert-message/alert-message.service';
import { AiAssistButtonComponent } from '@shared/ia/ai-assist-button.component';
import { FormModal } from '@shared/form-modal/form-modal';
import { LicenceOuverteDirective } from '@shared/licence/licence-ouverte.directive';
import { LicenceService } from '@core/licence/services/licence.service';
import { SelectInputComponent } from '@shared/ui/select-input/select-input.component';

import { ProcessusPilotageService } from '../../services/processus-pilotage.service';
import { ObjectifService } from '../../services/objectif.service';
import { IndicateurService } from '../../services/indicateur.service';
import { ParametragePilotageService } from '../../services/parametrage-pilotage.service';

import {
    ProcessusPiloteDto,
    ObjectifDto, ObjectifSaisieDto,
    IndicateurDto, IndicateurDetailDto, IndicateurSaisieDto, DesactivationSaisieDto,
    PeriodeMesureDto, ExerciceDto, TypeObjectifDto, UniteMesureDto, ListesPilotageDto
} from '../../models/pilotage.models';
import { FrequenceMesure, OrigineDonnee, SensPerformance, StatutExercice } from '../../models/pilotage.enums';
import { AuthService } from '@core/auth/auth.service';
import { currentUserState } from '@core/auth/auth.state';
import { ProcessusSelecteurComponent } from '../../components/processus-selecteur/processus-selecteur.component';

/** Une personne de l'annuaire, pour choisir le responsable de la mesure ou l'autorité de validation. */
interface PersonneChoix {
    id: string;
    nom: string;
}

@Component({
    selector: 'app-pilotage-objectifs-indicateurs',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        NgPrimeModule,
        SelectInputComponent,
        ProcessusSelecteurComponent,
        FormModal,
        LicenceOuverteDirective,
        AiAssistButtonComponent
    ],
    templateUrl: './objectifs-indicateurs.component.html'
})
export class ObjectifsIndicateursComponent implements OnInit, OnDestroy {

    private destroy$ = new Subject<void>();

    // ─── Listes de référence ─────────────────────────────────────────────────
    processus: ProcessusPiloteDto[] = [];
    exercices: ExerciceDto[] = [];
    typesObjectif: TypeObjectifDto[] = [];
    unitesMesure: UniteMesureDto[] = [];
    listes: ListesPilotageDto | null = null;

    // ─── Sélections ──────────────────────────────────────────────────────────
    selectedProcessus: ProcessusPiloteDto | null = null;
    selectedExerciceId: string | null = null;

    // ─── Données ─────────────────────────────────────────────────────────────
    objectifs: ObjectifDto[] = [];
    indicateurs: IndicateurDto[] = [];
    expandedObjectifs = new Set<string>();

    // ─── États UI ────────────────────────────────────────────────────────────
    loadingData = false;
    loadingObjInd = false;

    // ─── Dialog — Objectif ───────────────────────────────────────────────────
    showObjDialog = false;
    savingObj = false;
    editingObjId: string | null = null;
    objForm: ObjectifSaisieDto = this.viergeObj();
    objDateDebut: Date | null = null;
    objDateFin: Date | null = null;

    // ─── Dialog — Indicateur ─────────────────────────────────────────────────
    showIndDialog = false;
    savingInd = false;
    editingIndId: string | null = null;
    indForm: IndicateurSaisieDto = this.viergeInd();
    indDateActivation: Date | null = null;
    personnes: PersonneChoix[] = [];
    membresProcessus: PersonneChoix[] = [];
    private pilotePrincipalId: string | null = null;
    private copilotePrincipalId: string | null = null;
    etendreAnnuaireObj = false;
    etendreAnnuaireInd = false;

    // ─── Dialog — Désactivation ──────────────────────────────────────────────
    showDesactDialog = false;
    savingDesact = false;
    desactIndId: string | null = null;
    desactForm: DesactivationSaisieDto = { dateArret: '', motif: '' };
    desactDate: Date | null = null;

    // ─── Menu contextuel 3 points ────────────────────────────────────────────
    menuActions: MenuItem[] = [];

    // ─── Dialog — Fiche & périodes de l'indicateur ───────────────────────────
    showDetailIndDialog = false;
    loadingDetailInd = false;
    detailIndicateur: IndicateurDetailDto | null = null;

    constructor(
        private processusService: ProcessusPilotageService,
        private objectifService: ObjectifService,
        private indicateurService: IndicateurService,
        private parametrageService: ParametragePilotageService,
        private alertService: AlertService,
        private authService: AuthService,
        private licenceService: LicenceService,
        private router: Router,
        private route: ActivatedRoute
    ) {}

    readonly sourceObjDescription = (): string => this.objForm.description ?? '';
    readonly sourceIndDefinition = (): string => this.indForm.definition ?? '';

    get unitesMesureOptions(): { label: string; value: string }[] {
        return this.unitesMesure.map(u => ({
            label: u.symbole ? `${u.libelle} (${u.symbole})` : u.libelle,
            value: u.id ?? ''
        }));
    }

    ngOnInit(): void {
        this.chargerPersonnes();
        this.loadingData = true;
        forkJoin({
            processus: this.processusService.getProcessus(),
            exercices: this.parametrageService.getExercices(),
            typesObjectif: this.parametrageService.getTypesObjectif(),
            unitesMesure: this.parametrageService.getUnitesMesure(),
            listes: this.indicateurService.getListes()
        }).pipe(
            takeUntil(this.destroy$),
            finalize(() => this.loadingData = false)
        ).subscribe({
            next: (res) => {
                this.processus = res.processus;
                this.exercices = res.exercices;
                this.typesObjectif = res.typesObjectif;
                this.unitesMesure = res.unitesMesure;
                this.listes = res.listes;
                if (res.processus.length > 0) {
                    this.selectedProcessus = res.processus[0];
                    const ouvert = res.exercices.find(e => e.statut === StatutExercice.OUVERT);
                    this.selectedExerciceId = ouvert?.id ?? res.exercices[0]?.id ?? null;
                    this.chargerMembresProcessus(this.selectedProcessus.id);
                    this.chargerObjectifsEtIndicateurs();
                }
            },
            error: (err) => this.alertService.handleHttpError(err, 'Impossible de charger les données de pilotage.')
        });
    }

    onProcessusChange(): void {
        this.objectifs = [];
        this.indicateurs = [];
        this.membresProcessus = [];
        this.pilotePrincipalId = null;
        this.copilotePrincipalId = null;
        this.expandedObjectifs.clear();
        if (this.selectedProcessus) {
            this.chargerMembresProcessus(this.selectedProcessus.id);
        }
        this.chargerObjectifsEtIndicateurs();
    }

    onExerciceChange(): void {
        this.chargerObjectifsEtIndicateurs();
    }

    private chargerObjectifsEtIndicateurs(): void {
        if (!this.selectedProcessus) return;
        this.loadingObjInd = true;
        const filters = this.selectedExerciceId ? { exerciceId: this.selectedExerciceId } : undefined;
        forkJoin({
            objectifs: this.objectifService.getByProcessus(this.selectedProcessus.id, filters),
            indicateurs: this.indicateurService.getByProcessus(this.selectedProcessus.id, filters)
        }).pipe(
            takeUntil(this.destroy$),
            finalize(() => this.loadingObjInd = false)
        ).subscribe({
            next: (res) => {
                this.objectifs = res.objectifs;
                this.indicateurs = res.indicateurs;
                this.appliquerActionQueryParams();
            }
        });
    }

    private appliquerActionQueryParams(): void {
        const qp = this.route.snapshot.queryParamMap;
        const editObj = qp.get('editObj');
        const addIndFor = qp.get('addIndFor');
        const editInd = qp.get('editInd');
        if (!editObj && !addIndFor && !editInd) return;

        if (editObj) {
            const obj = this.objectifs.find(o => o.id === editObj);
            if (obj) this.ouvrirEditerObjectif(obj);
        } else if (addIndFor) {
            if (this.objectifs.some(o => o.id === addIndFor)) {
                this.expandedObjectifs.add(addIndFor);
                this.ouvrirCreerIndicateur(addIndFor);
            }
        } else if (editInd) {
            const ind = this.indicateurs.find(i => i.id === editInd);
            if (ind) {
                this.expandedObjectifs.add(ind.objectifId);
                this.ouvrirEditerIndicateur(ind);
            }
        }
        this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
    }

    ouvrirFicheObjectif(obj: ObjectifDto): void {
        this.router.navigate(['/pilotage/objectifs', obj.id]);
    }

    ouvrirFicheIndicateur(ind: IndicateurDto): void {
        this.router.navigate(['/pilotage/indicateurs', ind.id]);
    }

    ouvrirMenuObjectif(event: Event, menu: Menu, obj: ObjectifDto): void {
        event.stopPropagation();
        const etat = this.licenceService.etat$.value;
        const lectureSeule = !(etat === null ? true : etat.actionsOuvertes);
        this.menuActions = [
            {
                label: "Voir la fiche de l'objectif",
                icon: 'pi pi-eye',
                state: { tone: 'primary' },
                command: () => this.ouvrirFicheObjectif(obj)
            },
            {
                label: 'Ajouter un indicateur',
                icon: 'pi pi-plus',
                disabled: lectureSeule,
                state: { tone: 'primary' },
                command: () => this.ouvrirCreerIndicateur(obj.id)
            },
            { separator: true },
            {
                label: "Modifier l'objectif",
                icon: 'pi pi-pencil',
                disabled: lectureSeule,
                state: { tone: 'neutral' },
                command: () => this.ouvrirEditerObjectif(obj)
            }
        ];
        menu.toggle(event);
    }

    ouvrirMenuIndicateur(event: Event, menu: Menu, ind: IndicateurDto): void {
        event.stopPropagation();
        const etat = this.licenceService.etat$.value;
        const lectureSeule = !(etat === null ? true : etat.actionsOuvertes);
        const items: MenuItem[] = [
            {
                label: 'Ouvrir la fiche',
                icon: 'pi pi-eye',
                state: { tone: 'primary' },
                command: () => this.ouvrirFicheIndicateur(ind)
            }
        ];
        if (ind.actif) {
            items.push(
                {
                    label: 'Modifier',
                    icon: 'pi pi-pencil',
                    disabled: lectureSeule,
                    state: { tone: 'neutral' },
                    command: () => this.ouvrirEditerIndicateur(ind)
                },
                { separator: true },
                {
                    label: 'Désactiver',
                    icon: 'pi pi-ban',
                    disabled: lectureSeule,
                    state: { tone: 'warn' },
                    command: () => this.ouvrirDesactiver(ind)
                }
            );
        }
        this.menuActions = items;
        menu.toggle(event);
    }

    // ─── Expandable ──────────────────────────────────────────────────────────

    toggleObjectif(id: string): void {
        if (this.expandedObjectifs.has(id)) this.expandedObjectifs.delete(id);
        else this.expandedObjectifs.add(id);
    }

    indicateursParObjectif(objectifId: string): IndicateurDto[] {
        return this.indicateurs.filter(i => i.objectifId === objectifId);
    }

    // ─── Dialogs — Objectif ──────────────────────────────────────────────────

    ouvrirCreerObjectif(): void {
        this.editingObjId = null;
        this.etendreAnnuaireObj = false;
        if (this.selectedProcessus) this.chargerMembresProcessus(this.selectedProcessus.id);
        this.chargerPersonnes();
        this.objForm = this.viergeObj();
        this.objDateDebut = null;
        this.objDateFin = null;
        this.showObjDialog = true;
    }

    ouvrirEditerObjectif(obj: ObjectifDto): void {
        this.editingObjId = obj.id;
        if (this.selectedProcessus) this.chargerMembresProcessus(this.selectedProcessus.id);
        this.chargerPersonnes();
        this.etendreAnnuaireObj = Boolean(
            obj.responsableId && !this.membresProcessus.some(m => m.id === obj.responsableId)
        );
        this.objForm = {
            intitule: obj.intitule,
            description: obj.description ?? '',
            typeObjectifId: obj.typeObjectifId,
            exerciceId: obj.exerciceId,
            objectifParentId: obj.objectifParentId ?? null,
            responsableId: obj.responsableId ?? null,
            dateDebut: null,
            dateFin: null
        };
        this.objDateDebut = obj.dateDebut ? new Date(obj.dateDebut) : null;
        this.objDateFin = obj.dateFin ? new Date(obj.dateFin) : null;
        this.showObjDialog = true;
    }

    get responsablesObjectifOptions(): PersonneChoix[] {
        return this.optionsPersonnes(this.etendreAnnuaireObj);
    }

    get responsablesMesureOptions(): PersonneChoix[] {
        return this.optionsPersonnes(this.etendreAnnuaireInd);
    }

    get autoritesValidationOptions(): PersonneChoix[] {
        return this.optionsPersonnes(true).filter(p => p.id !== this.pilotePrincipalId);
    }

    private optionsPersonnes(inclureAnnuaire: boolean): PersonneChoix[] {
        if (!inclureAnnuaire && this.membresProcessus.length > 0) {
            return this.membresProcessus;
        }
        const parId = new Map<string, PersonneChoix>();
        for (const m of this.membresProcessus) parId.set(m.id, m);
        for (const p of this.personnes) {
            if (!parId.has(p.id)) parId.set(p.id, p);
        }
        return Array.from(parId.values());
    }

    get peutEtendreAnnuaireObj(): boolean {
        return this.membresProcessus.length > 0 && this.personnes.length > this.membresProcessus.length;
    }

    sauvegarderObjectif(): void {
        if (!this.selectedProcessus) return;
        this.savingObj = true;
        const payload: ObjectifSaisieDto = {
            ...this.objForm,
            dateDebut: this.toISO(this.objDateDebut),
            dateFin: this.toISO(this.objDateFin)
        };
        const req$ = this.editingObjId
            ? this.objectifService.modifier(this.editingObjId, payload)
            : this.objectifService.creer(this.selectedProcessus.id, payload);

        req$.pipe(takeUntil(this.destroy$), finalize(() => this.savingObj = false))
            .subscribe({
                next: () => {
                    this.showObjDialog = false;
                    this.alertService.showSuccess(this.editingObjId ? 'Objectif mis à jour.' : 'Objectif créé.');
                    this.chargerObjectifsEtIndicateurs();
                },
                error: (err) => this.alertService.handleHttpError(err, "L'enregistrement a échoué.")
            });
    }

    // ─── Dialogs — Indicateur ─────────────────────────────────────────────────

    ouvrirCreerIndicateur(objectifId: string): void {
        this.editingIndId = null;
        this.etendreAnnuaireInd = false;
        if (this.selectedProcessus) this.chargerMembresProcessus(this.selectedProcessus.id);
        this.chargerPersonnes();
        this.indForm = { ...this.viergeInd(), objectifId };
        this.indDateActivation = null;
        this.showIndDialog = true;
    }

    ouvrirEditerIndicateur(ind: IndicateurDto): void {
        this.editingIndId = ind.id;
        if (this.selectedProcessus) this.chargerMembresProcessus(this.selectedProcessus.id);
        this.chargerPersonnes();
        this.etendreAnnuaireInd = Boolean(
            ind.responsableMesureId && !this.membresProcessus.some(m => m.id === ind.responsableMesureId)
        );
        this.indForm = {
            objectifId: ind.objectifId,
            intitule: ind.intitule,
            definition: ind.definition ?? '',
            modeCalcul: ind.modeCalcul ?? '',
            sourceDonnees: ind.sourceDonnees ?? '',
            uniteMesureId: ind.uniteMesureId,
            sens: ind.sens,
            frequence: ind.frequence,
            poids: ind.poids,
            origine: ind.origine,
            cible: ind.cible,
            seuilCritique: ind.seuilCritique,
            delaiSaisieJours: ind.delaiSaisieJours ?? null,
            preuveObligatoire: ind.preuveObligatoire,
            responsableMesureId: ind.responsableMesureId ?? null,
            dateActivation: null,
            doubleValidation: ind.doubleValidation ?? false,
            autoriteValidationId: ind.autoriteValidationId ?? null
        };
        this.indDateActivation = ind.dateActivation ? new Date(ind.dateActivation) : null;
        this.showIndDialog = true;
    }

    sauvegarderIndicateur(): void {
        this.savingInd = true;
        const payload: IndicateurSaisieDto = {
            ...this.indForm,
            dateActivation: this.toISO(this.indDateActivation),
            autoriteValidationId: this.indForm.doubleValidation ? this.indForm.autoriteValidationId ?? null : null
        };
        const req$ = this.editingIndId
            ? this.indicateurService.modifier(this.editingIndId, payload)
            : this.indicateurService.creer(this.indForm.objectifId, payload);

        req$.pipe(takeUntil(this.destroy$), finalize(() => this.savingInd = false))
            .subscribe({
                next: () => {
                    this.showIndDialog = false;
                    this.alertService.showSuccess(this.editingIndId ? 'Indicateur mis à jour.' : 'Indicateur créé.');
                    this.chargerObjectifsEtIndicateurs();
                },
                error: (err) => this.alertService.handleHttpError(err, "L'enregistrement a échoué.")
            });
    }

    // ─── Dialog — Fiche & périodes de l'indicateur ───────────────────────────

    voirDetailIndicateur(ind: IndicateurDto): void {
        this.detailIndicateur = { indicateur: ind, periodes: [] };
        this.loadingDetailInd = true;
        this.showDetailIndDialog = true;
        this.indicateurService.getDetail(ind.id)
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingDetailInd = false))
            .subscribe({
                next: (detail) => this.detailIndicateur = detail,
                error: (err) => this.alertService.handleHttpError(err, 'Impossible de charger les périodes de cet indicateur.')
            });
    }

    etatPeriode(p: PeriodeMesureDto): 'echue' | 'en_cours' | 'a_venir' {
        const auj = this.toISO(new Date()) ?? '';
        if (p.dateFin < auj) return 'echue';
        if (p.dateDebut <= auj && auj <= p.dateFin) return 'en_cours';
        return 'a_venir';
    }

    libelleFrequence(f: FrequenceMesure): string {
        return this.listes?.frequences?.find(o => o.code === f)?.libelle ?? f;
    }

    libelleOrigine(o: OrigineDonnee): string {
        return this.listes?.origines?.find(opt => opt.code === o)?.libelle ?? o;
    }

    // ─── Dialogs — Désactivation ──────────────────────────────────────────────

    ouvrirDesactiver(ind: IndicateurDto): void {
        this.desactIndId = ind.id;
        this.desactForm = { dateArret: '', motif: '' };
        this.desactDate = null;
        this.showDesactDialog = true;
    }

    confirmerDesactivation(): void {
        if (!this.desactIndId || !this.desactDate) return;
        this.savingDesact = true;
        const payload: DesactivationSaisieDto = {
            dateArret: this.toISO(this.desactDate) ?? '',
            motif: this.desactForm.motif
        };
        this.indicateurService.desactiver(this.desactIndId, payload)
            .pipe(takeUntil(this.destroy$), finalize(() => this.savingDesact = false))
            .subscribe({
                next: () => {
                    this.showDesactDialog = false;
                    this.alertService.showWarning("L'indicateur a été désactivé.", 'Désactivé');
                    this.chargerObjectifsEtIndicateurs();
                },
                error: (err) => this.alertService.handleHttpError(err, 'La désactivation a échoué.')
            });
    }

    // ─── Computed helpers ────────────────────────────────────────────────────

    get ponderationsOptions(): { label: string; value: number }[] {
        return (this.listes?.ponderations ?? []).map(p => ({ label: String(p), value: p }));
    }

    get objectifsParents(): ObjectifDto[] {
        return this.objectifs.filter(o =>
            o.id !== this.editingObjId &&
            o.exerciceId === this.objForm.exerciceId
        );
    }

    get exerciceSelectionne(): ExerciceDto | undefined {
        return this.exercices.find(e => e.id === this.selectedExerciceId);
    }

    get objDialogTitre(): string {
        return this.editingObjId ? 'Modifier l\'objectif' : 'Nouvel objectif';
    }

    get indDialogTitre(): string {
        return this.editingIndId ? 'Modifier l\'indicateur' : 'Nouvel indicateur';
    }

    get exercicesPourObjectif(): ExerciceDto[] {
        if (this.editingObjId) return this.exercices;
        const ouverts = this.exercices.filter(e => e.statut === StatutExercice.OUVERT);
        return ouverts.length > 0 ? ouverts : this.exercices;
    }

    // ─── Utilitaires ────────────────────────────────────────────────────────
    private toISO(d: Date | null): string | null {
        if (!d) return null;
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
    }

    private viergeObj(): ObjectifSaisieDto {
        const membres = this.membresProcessus ?? [];
        const annuaire = this.personnes ?? [];
        const idConnecte = currentUserState.value?.user?.userId ?? sessionStorage.getItem('userId');
        const source = membres.length > 0 ? membres : annuaire;
        const responsableDefaut = this.pilotePrincipalId
            ?? (idConnecte && source.some(p => p.id === idConnecte) ? idConnecte : null)
            ?? membres[0]?.id
            ?? null;
        return {
            intitule: '',
            description: '',
            typeObjectifId: this.typesObjectif?.[0]?.id ?? '',
            exerciceId: this.selectedExerciceId ?? '',
            objectifParentId: null,
            responsableId: responsableDefaut,
            dateDebut: null,
            dateFin: null
        };
    }

    private viergeInd(): IndicateurSaisieDto {
        const membres = this.membresProcessus ?? [];
        const responsableDefaut = this.copilotePrincipalId ?? this.pilotePrincipalId ?? membres[0]?.id ?? null;
        return {
            objectifId: '',
            intitule: '',
            definition: '',
            modeCalcul: '',
            sourceDonnees: '',
            uniteMesureId: this.unitesMesure?.[0]?.id ?? '',
            sens: SensPerformance.MAXIMISER,
            frequence: FrequenceMesure.MENSUELLE,
            poids: this.listes?.ponderations[0] ?? 1,
            origine: OrigineDonnee.MANUELLE,
            cible: 0,
            seuilCritique: 0,
            preuveObligatoire: false,
            delaiSaisieJours: null,
            responsableMesureId: responsableDefaut,
            dateActivation: null,
            doubleValidation: false,
            autoriteValidationId: null
        };
    }

    /** Pilotes, copilotes et agents rattachés au processus sélectionné. */
    private chargerMembresProcessus(processusId: string): void {
        forkJoin({
            equipe: this.processusService.getEquipe(processusId).pipe(catchError(() => of(null))),
            agents: this.authService.loadAgentPublicByService(processusId).pipe(catchError(() => of(null)))
        }).pipe(takeUntil(this.destroy$))
            .subscribe(({ equipe, agents }) => {
                const parId = new Map<string, PersonneChoix>();
                this.pilotePrincipalId = equipe?.pilotes?.[0]?.userId ?? null;
                this.copilotePrincipalId = equipe?.copilotes?.[0]?.userId ?? null;

                for (const p of equipe?.pilotes ?? []) {
                    if (p.userId) {
                        parId.set(p.userId, {
                            id: p.userId,
                            nom: `${p.nomComplet || p.email} (Pilote)`
                        });
                    }
                }
                for (const c of equipe?.copilotes ?? []) {
                    if (c.userId && !parId.has(c.userId)) {
                        parId.set(c.userId, {
                            id: c.userId,
                            nom: `${c.nomComplet || c.email} (Copilote)`
                        });
                    }
                }

                const r = agents as { data?: { content?: unknown[] } | unknown[] } | null;
                const brut = Array.isArray(r?.data)
                    ? r.data
                    : (r?.data as { content?: unknown[] } | undefined)?.content ?? [];
                for (const u of brut as Array<Record<string, string>>) {
                    const id = u['userId'] ?? u['id'];
                    if (id && !parId.has(id)) {
                        const nom = [u['firstName'], u['lastName']].filter(Boolean).join(' ') || u['email'] || u['username'];
                        parId.set(id, { id, nom });
                    }
                }

                this.membresProcessus = Array.from(parId.values());
            });
    }

    /** L'annuaire, pour les choix de personnes ; son échec n'empêche pas d'ouvrir la page. */
    private chargerPersonnes(): void {
        this.authService.getAllUsers(0, 1000)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (res: unknown) => {
                    const r = res as { data?: { content?: unknown[] } | unknown[] };
                    const brut = Array.isArray(r?.data) ? r.data : (r?.data as { content?: unknown[] })?.content ?? [];
                    this.personnes = (brut as Array<Record<string, string>>).map(u => ({
                        id: u['userId'] ?? u['id'],
                        nom: [u['firstName'], u['lastName']].filter(Boolean).join(' ') || u['email'] || u['username']
                    })).filter(p => !!p.id);
                },
                error: () => this.personnes = []
            });
    }

    /** Le nom d'une personne choisie, pour l'afficher dans la liste des objectifs et indicateurs. */
    nomDe(id: string | null): string {
        if (!id) return '—';
        const membre = this.membresProcessus.find(p => p.id === id);
        if (membre) return membre.nom.replace(/\s+\((Pilote|Copilote)\)$/, '');
        return this.personnes.find(p => p.id === id)?.nom ?? id;
    }

    skeletonRange = [1, 2, 3];

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
