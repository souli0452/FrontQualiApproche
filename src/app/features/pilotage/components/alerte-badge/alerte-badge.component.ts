import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'app-pilotage-alerte-badge',
    standalone: true,
    imports: [CommonModule],
    template: `
        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] text-[11px] font-semibold text-white whitespace-nowrap"
              [style.background-color]="couleur">
            <i class="pi pi-bell !text-[10px]"></i>
            {{ libelle }}
        </span>
    `
})
export class AlerteBadgeComponent {
    @Input() libelle = '';
    @Input() couleur = '#64748b';
}
