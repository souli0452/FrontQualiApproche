import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AppNotificationService } from '@core/notifications/app-notification.service';
import { AlerteService } from './alerte.service';
import { ProcessusPilotageService } from './processus-pilotage.service';
import { ResultatService } from './resultat.service';
import { PilotageNotificationsService } from './pilotage-notifications.service';
import { RoleSurLeProcessus, StatutAlerte, StatutResultat } from '../models/pilotage.enums';
import { AlerteDto, PeriodeASaisirDto, ProcessusPiloteDto, ResultatDto } from '../models/pilotage.models';

describe('PilotageNotificationsService', () => {
    let service: PilotageNotificationsService;
    let processusSpy: jasmine.SpyObj<ProcessusPilotageService>;
    let alerteSpy: jasmine.SpyObj<AlerteService>;
    let resultatSpy: jasmine.SpyObj<ResultatService>;
    let appNotifService: AppNotificationService;

    beforeEach(() => {
        processusSpy = jasmine.createSpyObj<ProcessusPilotageService>('ProcessusPilotageService', ['getProcessus']);
        alerteSpy = jasmine.createSpyObj<AlerteService>('AlerteService', ['getByProcessus']);
        resultatSpy = jasmine.createSpyObj<ResultatService>(
            'ResultatService',
            ['getMesSaisies', 'getMesConfirmations', 'getByProcessus']
        );

        TestBed.configureTestingModule({
            providers: [
                PilotageNotificationsService,
                AppNotificationService,
                { provide: ProcessusPilotageService, useValue: processusSpy },
                { provide: AlerteService, useValue: alerteSpy },
                { provide: ResultatService, useValue: resultatSpy }
            ]
        });

        service = TestBed.inject(PilotageNotificationsService);
        appNotifService = TestBed.inject(AppNotificationService);
    });

    it('retourne un état vide sans appeler le backend si accès Pilotage refusé', (done) => {
        spyOn(service, 'peutConsulter').and.returnValue(false);

        service.rafraichir().subscribe(etat => {
            expect(etat.total).toBe(0);
            expect(etat.items).toEqual([]);
            expect(processusSpy.getProcessus).not.toHaveBeenCalled();
            expect(resultatSpy.getMesSaisies).not.toHaveBeenCalled();
            expect(resultatSpy.getMesConfirmations).not.toHaveBeenCalled();
            done();
        });
    });

    it('agrège alertes critiques, vigilance, saisies en retard et confirmations et met à jour le badge PILOTAGE', (done) => {
        spyOn(service, 'peutConsulter').and.returnValue(true);
        spyOn(service, 'estResponsableQualite').and.returnValue(false);
        spyOn(service, 'peutValiderProcessus').and.returnValue(false);

        const procs: ProcessusPiloteDto[] = [
            { id: 'proc-1', libelleCourt: 'GSI', libelleLong: "Gérer les Systèmes d'Information", typeProcessusLibelle: 'Support', monRole: RoleSurLeProcessus.PILOTE },
            { id: 'proc-2', libelleCourt: 'GRH', libelleLong: 'Gérer les RH', typeProcessusLibelle: 'Support', monRole: RoleSurLeProcessus.CONSULTATION }
        ];
        const alertesProc1: AlerteDto[] = [
            {
                id: 'al-1', regle: 'AL-06', regleLibelle: 'Audit en retard',
                niveau: 'CRITIQUE', niveauLibelle: 'Critique', niveauCouleur: '#dc2626', niveauRang: 3,
                objetType: 'AUDIT' as any, objetId: 'aud-1',
                message: 'Audit QS-2026-012 en retard de 1 jour.',
                actionRecommandee: "Ouvrir l'audit.",
                dateDetection: '2026-12-05', statut: StatutAlerte.ACTIVE,
                traiteeParNom: null, ncLieeId: null, ncLieeNumero: null
            },
            {
                id: 'al-2', regle: 'AL-01', regleLibelle: 'Seuil franchi',
                niveau: 'VIGILANCE', niveauLibelle: 'Vigilance', niveauCouleur: '#d97706', niveauRang: 2,
                objetType: 'INDICATEUR' as any, objetId: 'ind-1',
                message: 'Taux de disponibilité en baisse.',
                actionRecommandee: 'Analyser la tendance.',
                dateDetection: '2026-12-05', statut: StatutAlerte.ACTIVE,
                traiteeParNom: null, ncLieeId: null, ncLieeNumero: null
            },
            {
                id: 'al-3', regle: 'AL-02', regleLibelle: 'Déjà traitée',
                niveau: 'CRITIQUE', niveauLibelle: 'Critique', niveauCouleur: '#dc2626', niveauRang: 3,
                objetType: 'INDICATEUR' as any, objetId: 'ind-2',
                message: 'Ancienne alerte.',
                actionRecommandee: '',
                dateDetection: '2026-11-01', statut: StatutAlerte.TRAITEE,
                traiteeParNom: 'Admin', ncLieeId: null, ncLieeNumero: null
            }
        ];
        const saisies: PeriodeASaisirDto[] = [
            { periodeId: 'p-1', libelle: 'Nov. 2026', enRetard: true } as PeriodeASaisirDto,
            { periodeId: 'p-2', libelle: 'Déc. 2026', enRetard: false } as PeriodeASaisirDto
        ];
        const confirmations: ResultatDto[] = [
            { id: 'res-1' } as ResultatDto
        ];

        processusSpy.getProcessus.and.returnValue(of(procs));
        alerteSpy.getByProcessus.and.returnValue(of(alertesProc1));
        resultatSpy.getMesSaisies.and.returnValue(of(saisies));
        resultatSpy.getMesConfirmations.and.returnValue(of(confirmations));

        let badgePilotage = -1;
        appNotifService.getBadgeCount('PILOTAGE').subscribe(c => badgePilotage = c);

        service.rafraichir().subscribe(etat => {
            expect(alerteSpy.getByProcessus).toHaveBeenCalledTimes(1);
            expect(alerteSpy.getByProcessus).toHaveBeenCalledWith('proc-1', false);

            expect(etat.total).toBe(5);
            expect(badgePilotage).toBe(5);
            expect(etat.items.length).toBe(4);

            const critique = etat.items[0];
            expect(critique.urgent).toBeTrue();
            expect(critique.count).toBe(1);
            expect(critique.detail).toContain('Audit QS-2026-012');
            expect(critique.route).toBe('/pilotage/historique');
            expect(critique.queryParams).toEqual({ onglet: 'alertes', processusId: 'proc-1' });
            done();
        });
    });

    it('remonte les rectifications en attente de décision qualité au Responsable Qualité', (done) => {
        spyOn(service, 'peutConsulter').and.returnValue(true);
        spyOn(service, 'estResponsableQualite').and.returnValue(true);
        spyOn(service, 'peutValiderProcessus').and.returnValue(false);

        const procs: ProcessusPiloteDto[] = [
            { id: 'proc-1', libelleCourt: 'GSI', libelleLong: "Gérer les Systèmes d'Information", typeProcessusLibelle: 'Support', monRole: RoleSurLeProcessus.CONSULTATION }
        ];
        const soumis: ResultatDto[] = [
            {
                id: 'r-rectif',
                indicateurCode: 'IND-GSI-03',
                periodeLibelle: 'Oct. 2026',
                statut: StatutResultat.SOUMIS,
                decisionQualite: true
            } as ResultatDto,
            {
                id: 'r-pilote',
                indicateurCode: 'IND-GSI-02',
                periodeLibelle: 'Oct. 2026',
                statut: StatutResultat.SOUMIS,
                decisionQualite: false
            } as ResultatDto
        ];

        processusSpy.getProcessus.and.returnValue(of(procs));
        resultatSpy.getMesSaisies.and.returnValue(of([]));
        resultatSpy.getMesConfirmations.and.returnValue(of([]));
        resultatSpy.getByProcessus.and.returnValue(of(soumis));

        service.rafraichir().subscribe(etat => {
            expect(etat.total).toBe(1);
            expect(etat.items.length).toBe(1);
            expect(etat.items[0].title).toContain('décision qualité');
            expect(etat.items[0].route).toBe('/pilotage/saisie');
            expect(etat.items[0].queryParams).toEqual({ onglet: 'valider', processusId: 'proc-1' });
            done();
        });
    });

    it('reste résilient si un endpoint échoue et publie quand même les autres sources', (done) => {
        spyOn(service, 'peutConsulter').and.returnValue(true);
        spyOn(service, 'estResponsableQualite').and.returnValue(false);
        spyOn(service, 'peutValiderProcessus').and.returnValue(false);

        processusSpy.getProcessus.and.returnValue(throwError(() => new Error('503')));
        resultatSpy.getMesSaisies.and.returnValue(of([{ periodeId: 'p-1', enRetard: false } as PeriodeASaisirDto]));
        resultatSpy.getMesConfirmations.and.returnValue(throwError(() => new Error('500')));

        service.rafraichir().subscribe(etat => {
            expect(etat.total).toBe(1);
            expect(etat.items.length).toBe(1);
            expect(etat.items[0].urgent).toBeFalse();
            expect(etat.items[0].title).toBe('Saisies Pilotage attendues');
            done();
        });
    });
});
