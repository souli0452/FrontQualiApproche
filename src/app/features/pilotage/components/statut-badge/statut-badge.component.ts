import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StatutDto } from '../../models/pilotage.models';

@Component({
    selector: 'app-pilotage-statut-badge',
    standalone: true,
    imports: [CommonModule],
    template: `
        <span *ngIf="statut" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold text-white"
              [style.background-color]="statut.couleur">
            {{ statut.libelle }}
        </span>
        <span *ngIf="!statut" class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-surface-200 text-surface-500">
            Non renseigné
        </span>
    `
})
export class StatutBadgeComponent {
    @Input() statut: StatutDto | null = null;
}
