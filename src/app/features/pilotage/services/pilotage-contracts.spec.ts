import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { UrlConfig } from '@core/services/url-config';

import { TableauDeBordService } from './tableau-de-bord.service';
import { AlerteService } from './alerte.service';
import { JournalService } from './journal.service';
import { HabilitationService } from './habilitation.service';
import { ActionJournal, MotifFinHabilitation, RoleSurLeProcessus } from '../models/pilotage.enums';
import { ProcessusSelecteurComponent } from '../components/processus-selecteur/processus-selecteur.component';

describe('Contrats API Pilotage (alignement Swagger planification-service)', () => {
    let httpMock: HttpTestingController;
    let tdbService: TableauDeBordService;
    let alerteService: AlerteService;
    let journalService: JournalService;
    let habilitationService: HabilitationService;

    const base = UrlConfig.PILOTAGE_BASE_URL;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                TableauDeBordService,
                AlerteService,
                JournalService,
                HabilitationService
            ]
        });

        httpMock = TestBed.inject(HttpTestingController);
        tdbService = TestBed.inject(TableauDeBordService);
        alerteService = TestBed.inject(AlerteService);
        journalService = TestBed.inject(JournalService);
        habilitationService = TestBed.inject(HabilitationService);
    });

    afterEach(() => {
        httpMock.verify();
    });

    it('envoie « fenetre » (et non fenetreId) ainsi que « exerciceId » sur le tableau de bord', () => {
        tdbService.getTableauDeBord('proc-1', 'MOIS:2026-10-01', 'ex-2026').subscribe();

        const req = httpMock.expectOne(r => r.url === `${base}/processus/proc-1/tableau-de-bord`);
        expect(req.request.method).toBe('GET');
        expect(req.request.params.get('fenetre')).toBe('MOIS:2026-10-01');
        expect(req.request.params.get('fenetreId')).toBeNull();
        expect(req.request.params.get('exerciceId')).toBe('ex-2026');
        req.flush({ data: {} });
    });

    it('transmet « fenetre » et « exerciceId » au détail de l\'indice', () => {
        tdbService.getDetailIndice('proc-1', 'TRIMESTRE:2026-07-01', 'ex-2026').subscribe();

        const req = httpMock.expectOne(r => r.url === `${base}/processus/proc-1/tableau-de-bord/indice`);
        expect(req.request.params.get('fenetre')).toBe('TRIMESTRE:2026-07-01');
        expect(req.request.params.get('exerciceId')).toBe('ex-2026');
        req.flush({ data: {} });
    });

    it('transmet « exerciceId » lors du chargement des fenêtres', () => {
        tdbService.getFenetres('proc-1', 'ex-2026').subscribe();

        const req = httpMock.expectOne(r => r.url === `${base}/processus/proc-1/fenetres`);
        expect(req.request.params.get('exerciceId')).toBe('ex-2026');
        req.flush({ data: [] });
    });

    it('envoie « toutes=true » uniquement lorsque toutes les alertes sont demandées', () => {
        alerteService.getByProcessus('proc-1').subscribe();
        const reqActives = httpMock.expectOne(r => r.url === `${base}/processus/proc-1/alertes`);
        expect(reqActives.request.params.has('toutes')).toBeFalse();
        reqActives.flush({ data: [] });

        alerteService.getByProcessus('proc-1', true).subscribe();
        const reqToutes = httpMock.expectOne(r => r.url === `${base}/processus/proc-1/alertes`);
        expect(reqToutes.request.params.get('toutes')).toBe('true');
        reqToutes.flush({ data: [] });
    });

    it('déballe le journal qu\'il soit enveloppé dans ApiResponse ou renvoyé en Page brute', () => {
        let wrappedResult: { content: unknown[]; totalElements: number } | undefined;
        journalService.getByProcessus('proc-1', { type: 'Objectif', page: 0, size: 20 })
            .subscribe(res => wrappedResult = res);

        const req1 = httpMock.expectOne(r => r.url === `${base}/processus/proc-1/journal`);
        expect(req1.request.params.get('type')).toBe('Objectif');
        req1.flush({ data: { content: [{ id: '1', action: ActionJournal.AUTO_VALIDATION }], totalElements: 1 } });
        expect(wrappedResult?.content.length).toBe(1);
        expect(wrappedResult?.totalElements).toBe(1);

        let rawResult: { content: unknown[]; totalElements: number } | undefined;
        journalService.getByProcessus('proc-1', { page: 0, size: 20 })
            .subscribe(res => rawResult = res);

        const req2 = httpMock.expectOne(r => r.url === `${base}/processus/proc-1/journal`);
        req2.flush({ content: [{ id: '2', action: ActionJournal.CONFIRMATION }], totalElements: 1 });
        expect(rawResult?.content.length).toBe(1);
        expect(rawResult?.totalElements).toBe(1);
    });

    it('expose les 10 actions de journal alignées sur le Swagger', () => {
        expect(Object.values(ActionJournal)).toEqual(jasmine.arrayWithExactContents([
            'CREATION',
            'MODIFICATION',
            'DESACTIVATION',
            'SOUMISSION',
            'VALIDATION',
            'REJET',
            'AUTO_VALIDATION',
            'RECTIFICATION',
            'CONFIRMATION',
            'RENVOI'
        ]));
    });

    it('appelle les 4 endpoints Habilitations conformément au Swagger', () => {
        habilitationService.lister({ structureId: 'struct-1', enCours: false }).subscribe();
        const reqList = httpMock.expectOne(r => r.url === `${base}/habilitations`);
        expect(reqList.request.method).toBe('GET');
        expect(reqList.request.params.get('structureId')).toBe('struct-1');
        expect(reqList.request.params.get('enCours')).toBe('false');
        reqList.flush({ data: [] });

        habilitationService.nommer({
            utilisateurId: 'kc-1',
            structureId: 'struct-1',
            role: RoleSurLeProcessus.COPILOTE
        }).subscribe();
        const reqNommer = httpMock.expectOne(`${base}/habilitations`);
        expect(reqNommer.request.method).toBe('POST');
        expect(reqNommer.request.body).toEqual({
            utilisateurId: 'kc-1',
            structureId: 'struct-1',
            role: 'COPILOTE'
        });
        reqNommer.flush({ data: { id: 'hab-1' } });

        habilitationService.remplacerPilote('struct-1', { utilisateurId: 'kc-2' }).subscribe();
        const reqRemplacer = httpMock.expectOne(`${base}/habilitations/processus/struct-1/remplacer-pilote`);
        expect(reqRemplacer.request.method).toBe('POST');
        expect(reqRemplacer.request.body).toEqual({ utilisateurId: 'kc-2' });
        reqRemplacer.flush({ data: { id: 'hab-2' } });

        habilitationService.cloturer('hab-1', { motif: MotifFinHabilitation.DEPART }).subscribe();
        const reqCloturer = httpMock.expectOne(`${base}/habilitations/hab-1/cloturer`);
        expect(reqCloturer.request.method).toBe('POST');
        expect(reqCloturer.request.body).toEqual({ motif: 'DEPART' });
        reqCloturer.flush({ data: { id: 'hab-1', enCours: false } });
    });
});

describe('ProcessusSelecteurComponent', () => {
    const p1 = {
        id: 'p1',
        libelleCourt: 'SI',
        libelleLong: 'Gestion des systèmes d\'information',
        typeProcessusLibelle: 'Support',
        monRole: RoleSurLeProcessus.PILOTE
    };
    const p2 = {
        id: 'p2',
        libelleCourt: 'RH',
        libelleLong: 'Ressources humaines',
        typeProcessusLibelle: 'Support',
        monRole: RoleSurLeProcessus.COPILOTE
    };

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ProcessusSelecteurComponent]
        }).compileComponents();
    });

    it('n\'affiche rien quand l\'utilisateur n\'a aucun processus', () => {
        const fixture = TestBed.createComponent(ProcessusSelecteurComponent);
        fixture.componentInstance.processus = [];
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelector('app-select-input')).toBeNull();
        expect(fixture.nativeElement.textContent.trim()).toBe('');
    });

    it('affiche un badge fixe (sans liste déroulante) quand l\'utilisateur n\'a qu\'un seul processus', () => {
        const fixture = TestBed.createComponent(ProcessusSelecteurComponent);
        fixture.componentInstance.processus = [p1];
        fixture.componentInstance.selected = p1;
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelector('app-select-input')).toBeNull();
        expect(fixture.nativeElement.textContent).toContain('Gestion des systèmes d\'information');
        expect(fixture.nativeElement.textContent).toContain('Pilote');
    });

    it('affiche la liste déroulante quand l\'utilisateur a plusieurs processus', () => {
        const fixture = TestBed.createComponent(ProcessusSelecteurComponent);
        fixture.componentInstance.processus = [p1, p2];
        fixture.componentInstance.selected = p1;
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelector('app-select-input')).not.toBeNull();
    });
});
