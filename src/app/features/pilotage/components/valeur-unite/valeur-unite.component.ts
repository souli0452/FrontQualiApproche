import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'app-pilotage-valeur-unite',
    standalone: true,
    imports: [CommonModule],
    template: `
        <span *ngIf="valeur !== null && valeur !== undefined; else nonRenseigne"
              class="font-medium text-xs text-[var(--heading-color)] tabular-nums">
            {{ valeur | number: format }}
            <span *ngIf="symbole" class="text-[var(--text-color-secondary)] text-[11px] ml-0.5">{{ symbole }}</span>
        </span>
        <ng-template #nonRenseigne>
            <span class="text-[var(--text-color-secondary)] text-xs italic">—</span>
        </ng-template>
    `
})
export class ValeurUniteComponent {
    @Input() valeur: number | null = null;
    @Input() symbole = '';
    @Input() nbDecimales = 2;

    get format(): string {
        return `1.0-${this.nbDecimales}`;
    }
}
