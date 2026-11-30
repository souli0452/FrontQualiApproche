import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'app-pilotage-indice-gauge',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="relative w-full h-2 rounded-full bg-surface-200 dark:bg-surface-700 overflow-hidden cursor-pointer"
             [title]="indice !== null ? (indice | number: '1.0-1') + ' / 100' : 'Indice non calculé'"
             (click)="onGaugeClick()">
            <div class="h-full rounded-full transition-all duration-500"
                 [style.width.%]="indice ?? 0"
                 [style.background-color]="couleur">
            </div>
        </div>
        <div class="flex justify-between items-baseline mt-1">
            <span *ngIf="indice !== null" class="font-bold text-sm tabular-nums" [style.color]="couleur">
                {{ indice | number: '1.0-1' }}
            </span>
            <span *ngIf="indice === null" class="text-[var(--text-color-secondary)] text-xs italic">partiel</span>
            <span *ngIf="indice !== null" class="text-[var(--text-color-secondary)] text-[11px] tabular-nums">/ 100</span>
        </div>
    `
})
export class IndiceGaugeComponent {
    @Input() indice: number | null = null;
    @Input() couleur = '#0084ca';
    @Output() gaugeClick = new EventEmitter<void>();

    onGaugeClick(): void {
        this.gaugeClick.emit();
    }
}
