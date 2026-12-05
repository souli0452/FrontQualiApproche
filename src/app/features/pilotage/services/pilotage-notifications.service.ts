import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, forkJoin, of } from 'rxjs';
import { catchError, map, switchMap, tap } from 'rxjs/operators';
import { AppNotificationService } from '@core/notifications/app-notification.service';
import { hasAnyPermission } from '@core/auth/auth-utils';
import { AlerteService } from './alerte.service';
import { ProcessusPilotageService } from './processus-pilotage.service';
import { ResultatService } from './resultat.service';
import {
    AlerteDto,
    PeriodeASaisirDto,
    ProcessusPiloteDto,
    ResultatDto
} from '../models/pilotage.models';
import { RoleSurLeProcessus, StatutAlerte } from '../models/pilotage.enums';

export interface PilotageNotificationCloche {
    title: string;
    detail: string;
    count: number;
    module: 'Pilotage';
    urgent: boolean;
    tone: 'rose' | 'amber' | 'sky';
    time: string;
    icon: string;
    colorClass: string;
    read: boolean;
    route: string;
    queryParams?: Record<string, string>;
}

export interface EtatNotificationsPilotage {
    items: PilotageNotificationCloche[];
    total: number;
}

interface AlerteContextualisee {
    processusId: string;
    processusNom: string;
    alerte: AlerteDto;
}

const PERMISSIONS_PILOTAGE = [
    'pilotage-read',
    'pilotage-write',
    'pilotage-validate',
    'CONFIG_GLOBAL_MANAGE'
];

const MAX_PROCESSUS_ALERTES = 12;

/**
 * Agrège les actions et alertes Pilotage destinées à l'utilisateur connecté
 * pour alimenter la cloche de la barre supérieure et la pastille du menu latéral.
 *
 * <p>S'appuie sur les endpoints existants de {@code planification-service} :
 * {@code /mes-saisies}, {@code /mes-confirmations}, et {@code /processus/{id}/alertes}
 * (uniquement sur les processus où l'utilisateur est pilote ou copilote).</p>
 */
@Injectable({ providedIn: 'root' })
export class PilotageNotificationsService {

    private readonly etatSubject = new BehaviorSubject<EtatNotificationsPilotage>({
        items: [],
        total: 0
    });

    readonly etat$ = this.etatSubject.asObservable();

    constructor(
        private readonly processusService: ProcessusPilotageService,
        private readonly alerteService: AlerteService,
        private readonly resultatService: ResultatService,
        private readonly appNotificationService: AppNotificationService
    ) {}

    /** Indique si l'utilisateur courant a accès au module Pilotage. */
    peutConsulter(): boolean {
        return hasAnyPermission(PERMISSIONS_PILOTAGE);
    }

    /**
     * Recharge les saisies, confirmations et alertes actives de l'utilisateur,
     * met à jour le flux partagé et la pastille du menu latéral.
     */
    rafraichir(): Observable<EtatNotificationsPilotage> {
        if (!this.peutConsulter()) {
            const vide: EtatNotificationsPilotage = { items: [], total: 0 };
            this.publier(vide);
            return of(vide);
        }

        return forkJoin({
            saisies: this.resultatService.getMesSaisies().pipe(catchError(() => of([] as PeriodeASaisirDto[]))),
            confirmations: this.resultatService.getMesConfirmations().pipe(catchError(() => of([] as ResultatDto[]))),
            processus: this.processusService.getProcessus().pipe(catchError(() => of([] as ProcessusPiloteDto[])))
        }).pipe(
            switchMap(({ saisies, confirmations, processus }) => {
                const processusPilotes = processus
                    .filter(p => p.monRole === RoleSurLeProcessus.PILOTE || p.monRole === RoleSurLeProcessus.COPILOTE)
                    .slice(0, MAX_PROCESSUS_ALERTES);

                if (processusPilotes.length === 0) {
                    return of({ saisies, confirmations, alertes: [] as AlerteContextualisee[] });
                }

                const appelsAlertes = processusPilotes.map(proc =>
                    this.alerteService.getByProcessus(proc.id, false).pipe(
                        map(liste =>
                            liste
                                .filter(a => !a.statut || a.statut === StatutAlerte.ACTIVE)
                                .map(alerte => ({
                                    processusId: proc.id,
                                    processusNom: proc.libelleCourt || proc.libelleLong || 'Processus',
                                    alerte
                                }))
                        ),
                        catchError(() => of([] as AlerteContextualisee[]))
                    )
                );

                return forkJoin(appelsAlertes).pipe(
                    map(groupes => ({
                        saisies,
                        confirmations,
                        alertes: groupes.reduce((acc, g) => acc.concat(g), [] as AlerteContextualisee[])
                    }))
                );
            }),
            map(({ saisies, confirmations, alertes }) => this.construireEtat(saisies, confirmations, alertes)),
            tap(etat => this.publier(etat))
        );
    }

    /** Réinitialise l'état (ex. à la déconnexion). */
    reinitialiser(): void {
        this.publier({ items: [], total: 0 });
    }

    private publier(etat: EtatNotificationsPilotage): void {
        this.etatSubject.next(etat);
        this.appNotificationService.setModuleBadge('PILOTAGE', etat.total);
    }

    private construireEtat(
        saisies: PeriodeASaisirDto[],
        confirmations: ResultatDto[],
        alertes: AlerteContextualisee[]
    ): EtatNotificationsPilotage {
        const items: PilotageNotificationCloche[] = [];

        const critiques = alertes.filter(a => this.estCritique(a.alerte));
        const vigilances = alertes.filter(a => !this.estCritique(a.alerte));

        if (critiques.length > 0) {
            const premiere = critiques[0];
            items.push({
                title: critiques.length === 1 ? 'Alerte critique Pilotage' : 'Alertes critiques Pilotage',
                detail: critiques.length === 1
                    ? `${premiere.processusNom} — ${premiere.alerte.message}`
                    : `${critiques.length} alertes critiques actives, dont : ${premiere.alerte.message}`,
                count: critiques.length,
                module: 'Pilotage',
                urgent: true,
                tone: 'rose',
                time: 'Critique',
                icon: 'pi pi-exclamation-triangle',
                colorClass: 'bg-red-100 text-red-600 dark:bg-rose-500/20 dark:text-rose-300',
                read: false,
                route: '/pilotage/historique',
                queryParams: { onglet: 'alertes', processusId: premiere.processusId }
            });
        }

        if (vigilances.length > 0) {
            const premiere = vigilances[0];
            items.push({
                title: vigilances.length === 1 ? 'Alerte Pilotage active' : 'Alertes Pilotage actives',
                detail: vigilances.length === 1
                    ? `${premiere.processusNom} — ${premiere.alerte.message}`
                    : `${vigilances.length} alertes actives à examiner sur vos processus.`,
                count: vigilances.length,
                module: 'Pilotage',
                urgent: false,
                tone: 'amber',
                time: 'À traiter',
                icon: 'pi pi-bell',
                colorClass: 'bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300',
                read: false,
                route: '/pilotage/historique',
                queryParams: { onglet: 'alertes', processusId: premiere.processusId }
            });
        }

        if (saisies.length > 0) {
            const enRetard = saisies.filter(s => s.enRetard).length;
            const urgent = enRetard > 0;
            items.push({
                title: urgent ? 'Saisies Pilotage en retard' : 'Saisies Pilotage attendues',
                detail: urgent
                    ? `${enRetard} saisie(s) en retard sur ${saisies.length} période(s) à renseigner.`
                    : `${saisies.length} période(s) d'indicateur attendent votre saisie.`,
                count: saisies.length,
                module: 'Pilotage',
                urgent,
                tone: urgent ? 'rose' : 'amber',
                time: urgent ? 'Urgent' : 'À saisir',
                icon: urgent ? 'pi pi-clock' : 'pi pi-pencil',
                colorClass: urgent
                    ? 'bg-red-100 text-red-600 dark:bg-rose-500/20 dark:text-rose-300'
                    : 'bg-orange-100 text-orange-600 dark:bg-orange-500/20 dark:text-orange-300',
                read: false,
                route: '/pilotage/saisie',
                queryParams: { onglet: 'saisir' }
            });
        }

        if (confirmations.length > 0) {
            items.push({
                title: 'Résultats Pilotage à confirmer',
                detail: `${confirmations.length} résultat(s) d'indicateur attendent votre confirmation.`,
                count: confirmations.length,
                module: 'Pilotage',
                urgent: false,
                tone: 'sky',
                time: 'À confirmer',
                icon: 'pi pi-verified',
                colorClass: 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
                read: false,
                route: '/pilotage/saisie',
                queryParams: { onglet: 'confirmer' }
            });
        }

        const total = critiques.length + vigilances.length + saisies.length + confirmations.length;
        return { items, total };
    }

    private estCritique(alerte: AlerteDto): boolean {
        const niv = (alerte.niveau ?? '').toUpperCase();
        const lib = (alerte.niveauLibelle ?? '').toUpperCase();
        if (niv.includes('CRIT') || lib.includes('CRIT') || niv.includes('URG')) {
            return true;
        }
        if (typeof alerte.niveauRang === 'number' && alerte.niveauRang >= 3) {
            return true;
        }
        return false;
    }
}
