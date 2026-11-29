import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgPrimeModule } from '@prime-ng';
import { MessageService } from 'primeng/api';
import { Subject } from 'rxjs';
import { takeUntil, finalize } from 'rxjs/operators';

import { ProcessusPilotageService } from '../../services/processus-pilotage.service';
import { AlerteService } from '../../services/alerte.service';
import { DeclarationNcService } from '../../services/declaration-nc.service';

import {
    ProcessusPiloteDto, AlerteDto, PropositionDeNcDto,
    DeclarationNcSaisieDto, DeclarationNcDto
} from '../../models/pilotage.models';
import { ObjetCible, StatutAlerte } from '../../models/pilotage.enums';
import { AlerteBadgeComponent } from '../../components/alerte-badge/alerte-badge.component';

@Component({
    selector: 'app-pilotage-declaration-nc',
    standalone: true,
    imports: [CommonModule, FormsModule, NgPrimeModule, AlerteBadgeComponent],
    providers: [MessageService],
    templateUrl: './declaration-nc.component.html'
})
export class DeclarationNcComponent implements OnInit, OnDestroy {

    private destroy$ = new Subject<void>();

    // ─── Données ─────────────────────────────────────────────────────────────
    processus: ProcessusPiloteDto[] = [];
    selectedProcessus: ProcessusPiloteDto | null = null;
    alertes: AlerteDto[] = [];

    // ─── États UI ─────────────────────────────────────────────────────────────
    loadingProcessus = false;
    loadingAlertes = false;

    // ─── Dialog ───────────────────────────────────────────────────────────────
    showDialog = false;
    loadingProposition = false;
    proposition: PropositionDeNcDto | null = null;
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

    constructor(
        private processusService: ProcessusPilotageService,
        private alerteService: AlerteService,
        private declarationNcService: DeclarationNcService,
        private messageService: MessageService
    ) {}

    ngOnInit(): void {
        this.loadingProcessus = true;
        this.processusService.getProcessus()
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingProcessus = false))
            .subscribe({
                next: (liste) => {
                    this.processus = liste;
                    if (liste.length > 0) {
                        this.selectedProcessus = liste[0];
                        this.chargerAlertes();
                    }
                }
            });
    }

    onProcessusChange(): void {
        this.alertes = [];
        this.declarationsRecentes = [];
        this.chargerAlertes();
    }

    private chargerAlertes(): void {
        if (!this.selectedProcessus) return;
        this.loadingAlertes = true;
        this.alerteService.getByProcessus(this.selectedProcessus.id)
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingAlertes = false))
            .subscribe({ next: (a) => this.alertes = a });
    }

    ouvrirDeclaration(alerte: AlerteDto): void {
        if (!alerte.objetId) return;
        this.currentIndicateurId = alerte.objetId;
        this.currentAlerteId = alerte.id;
        this.proposition = null;
        this.form = this.vierge();
        this.showDialog = true;
        this.loadingProposition = true;
        this.declarationNcService.getProposition(alerte.objetId)
            .pipe(takeUntil(this.destroy$), finalize(() => this.loadingProposition = false))
            .subscribe({
                next: (p) => {
                    this.proposition = p;
                    this.form = {
                        typeNonConformiteId: p.typePropose ?? '',
                        niveauNonConformiteId: p.gravitePropose ?? '',
                        description: p.description,
                        alerteId: this.currentAlerteId ?? undefined
                    };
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
                    this.messageService.add({
                        severity: 'success',
                        summary: 'NC déclarée',
                        detail: `Non-conformité ${dec.numeroNc} créée avec succès.`
                    });
                    this.chargerAlertes();
                },
                error: (err) => this.messageService.add({
                    severity: 'error', summary: 'Erreur',
                    detail: err?.error?.message ?? 'La déclaration a échoué.', life: 7000
                })
            });
    }

    // ─── Helpers ──────────────────────────────────────────────────────────────

    get alertesIndicateurs(): AlerteDto[] {
        return this.alertes.filter(a =>
            a.objetType === ObjetCible.INDICATEUR && a.statut === StatutAlerte.ACTIVE
        );
    }

    get formulaireValide(): boolean {
        return !!(this.form.typeNonConformiteId && this.form.niveauNonConformiteId && this.form.description?.trim());
    }

    private vierge(): DeclarationNcSaisieDto {
        return { typeNonConformiteId: '', niveauNonConformiteId: '', description: '' };
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
