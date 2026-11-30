import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StatutDto } from '../../models/pilotage.models';

@Component({
    selector: 'app-pilotage-statut-badge',
    standalone: true,
    imports: [CommonModule],
    template: `
        <span *ngIf="statut"
              class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] text-[11px] font-semibold text-white whitespace-nowrap"
              [style.background-color]="statut.couleur">
            {{ statut.libelle }}
        </span>
        <span *ngIf="!statut"
              class="inline-flex items-center px-2 py-0.5 rounded-[4px] text-[11px] font-semibold bg-surface-100 dark:bg-surface-800 text-[var(--text-color-secondary)] border border-[#dddddd] dark:border-surface-700 whitespace-nowrap">
            Non renseigné
        </span>
    `
})
export class StatutBadgeComponent {
    @Input() statut: StatutDto | null = null;
}
