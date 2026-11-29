import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'app-pilotage-indice-gauge',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="relative w-full h-3 rounded-full bg-surface-100 overflow-hidden cursor-pointer"
             [title]="indice !== null ? (indice | number: '1.0-1') + ' / 100' : 'Indice non calculé'"
             (click)="onGaugeClick()">
            <div class="h-full rounded-full transition-all duration-500"
                 [style.width.%]="indice ?? 0"
                 [style.background-color]="couleur">
            </div>
        </div>
        <div class="flex justify-between items-center mt-1">
            <span *ngIf="indice !== null" class="font-bold text-lg" [style.color]="couleur">
                {{ indice | number: '1.0-1' }}
            </span>
            <span *ngIf="indice === null" class="text-surface-400 text-sm italic">mesure partielle</span>
            <span *ngIf="indice !== null" class="text-surface-400 text-xs">/ 100</span>
        </div>
    `
})
export class IndiceGaugeComponent {
    @Input() indice: number | null = null;
    @Input() couleur = '#6B7280';
    @Output() gaugeClick = new EventEmitter<void>();

    onGaugeClick(): void {
        this.gaugeClick.emit();
    }
}
