import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Tendance } from '../../models/pilotage.enums';

@Component({
    selector: 'app-pilotage-tendance-arrow',
    standalone: true,
    imports: [CommonModule],
    template: `
        <span [ngClass]="cssClass" [title]="label" class="font-bold text-sm">
            {{ symbole }}
        </span>
    `
})
export class TendanceArrowComponent {
    @Input() tendance: Tendance | null = null;
    @Input() progression: boolean | null = null;

    get symbole(): string {
        switch (this.tendance) {
            case Tendance.HAUSSE: return '↑';
            case Tendance.BAISSE: return '↓';
            default: return '→';
        }
    }

    get label(): string {
        switch (this.tendance) {
            case Tendance.HAUSSE: return 'En hausse';
            case Tendance.BAISSE: return 'En baisse';
            default: return 'Stable';
        }
    }

    get cssClass(): string {
        if (this.progression === true) return 'text-emerald-600 dark:text-emerald-400';
        if (this.progression === false) return 'text-rose-600 dark:text-rose-400';
        return 'text-[var(--text-color-secondary)]';
    }
}
