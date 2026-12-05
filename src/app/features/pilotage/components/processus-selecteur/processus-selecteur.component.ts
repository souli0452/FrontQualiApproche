import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SelectInputComponent } from '@shared/ui/select-input/select-input.component';
import { ProcessusPiloteDto } from '../../models/pilotage.models';
import { RoleSurLeProcessus } from '../../models/pilotage.enums';

/**
 * Sélecteur de processus adaptatif (aligné sur GET /api/v1/pilotage/processus) :
 * - 0 processus : masqué (laisse la place à l'état vide) ;
 * - 1 processus : badge lecture seule (le tableau de bord s'ouvre directement dessus) ;
 * - > 1 processus : liste déroulante de sélection (RQ, Admin, ou multi-processus).
 */
@Component({
    selector: 'app-pilotage-processus-selecteur',
    standalone: true,
    imports: [CommonModule, FormsModule, SelectInputComponent],
    template: `
        <ng-container *ngIf="processus.length === 1">
            <span class="inline-flex items-center gap-2 px-3 py-1.5 rounded-[5px] text-[12px] font-semibold bg-surface-50 dark:bg-surface-800 text-[var(--heading-color)] border border-[#dddddd] dark:border-surface-700"
                  [title]="processusUnique.libelleLong">
                <i class="pi pi-sitemap text-[#0084ca] dark:text-sky-400 !text-[12px]"></i>
                <span class="truncate max-w-[260px]">{{ processusUnique.libelleLong }}</span>
                <span *ngIf="roleLibelle(processusUnique.monRole)"
                      class="px-2 py-0.5 rounded-full text-[12px] font-semibold bg-[#0ea5e9]/10 text-[#0084ca] dark:text-sky-300">
                    {{ roleLibelle(processusUnique.monRole) }}
                </span>
            </span>
        </ng-container>

        <app-select-input
            *ngIf="processus.length > 1"
            class="min-w-[240px]"
            ariaLabel="Sélectionner un processus"
            [options]="processus"
            [ngModel]="selected"
            (ngModelChange)="onSelect($event)"
            optionLabel="libelleLong"
            [showClear]="false"
            [filter]="processus.length > 5"
            [disabled]="loading"
            placeholder="Sélectionner un processus…" />
    `
})
export class ProcessusSelecteurComponent {
    @Input() processus: ProcessusPiloteDto[] = [];
    @Input() selected: ProcessusPiloteDto | null = null;
    @Input() loading = false;
    @Output() selectedChange = new EventEmitter<ProcessusPiloteDto | null>();

    get processusUnique(): ProcessusPiloteDto {
        return this.selected ?? this.processus[0];
    }

    onSelect(value: ProcessusPiloteDto | null): void {
        this.selected = value;
        this.selectedChange.emit(value);
    }

    roleLibelle(role: RoleSurLeProcessus | null | undefined): string {
        switch (role) {
            case RoleSurLeProcessus.PILOTE:       return 'Pilote';
            case RoleSurLeProcessus.COPILOTE:     return 'Copilote';
            case RoleSurLeProcessus.CONSULTATION: return 'Consultation';
            default: return '';
        }
    }
}
