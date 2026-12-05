import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { NgPrimeModule } from '@prime-ng';
import { MenuItem } from 'primeng/api';
import { HeaderPage } from '@shared/header-page/header-page';
import { hasAnyPermission } from '@core/auth/auth-utils';

@Component({
    selector: 'app-pilotage-layout',
    standalone: true,
    imports: [CommonModule, FormsModule, NgPrimeModule, RouterModule, HeaderPage],
    templateUrl: './pilotage-layout.component.html',
    styleUrl: './pilotage-layout.component.scss'
})
export class PilotageLayoutComponent implements OnInit, OnDestroy {
    items: MenuItem[] = [];
    activeTab: string = '';

    private destroy$ = new Subject<void>();

    breadcrumbs = [
        { label: 'Tableau de bord', routerLink: '/' },
        { label: 'Pilotage du processus', routerLink: '/pilotage' }
    ];

    get peutSaisir(): boolean {
        return hasAnyPermission(['pilotage-write', 'CONFIG_GLOBAL_MANAGE']);
    }

    constructor(private router: Router) {
        this.router.events.pipe(takeUntil(this.destroy$)).subscribe(event => {
            if (event instanceof NavigationEnd) {
                this.activeTab = this.resolveActiveTab(event.urlAfterRedirects);
            }
        });
    }

    ngOnInit(): void {
        this.buildMenu();
        this.activeTab = this.resolveActiveTab(this.router.url);
    }

    buildMenu(): void {
        this.items = [
            {
                label: "Vue d'ensemble",
                icon: 'pi pi-chart-bar',
                routerLink: '/pilotage/vue-ensemble'
            },
            {
                label: 'Objectifs & indicateurs',
                icon: 'pi pi-bullseye',
                routerLink: '/pilotage/objectifs-indicateurs'
            },
            {
                label: 'Saisie des résultats',
                icon: 'pi pi-pencil',
                routerLink: '/pilotage/saisie'
            },
            {
                label: 'Historique',
                icon: 'pi pi-history',
                routerLink: '/pilotage/historique'
            },
            {
                label: 'Déclaration NC',
                icon: 'pi pi-exclamation-circle',
                routerLink: '/pilotage/declaration-nc'
            }
        ];
    }

    private resolveActiveTab(url: string): string {
        const clean = (url || '').split('?')[0];
        const exact = this.items.find(i => i.routerLink === clean);
        if (exact) return exact.routerLink as string;
        if (clean.startsWith('/pilotage/objectifs/') || clean.startsWith('/pilotage/indicateurs/')) {
            return '/pilotage/objectifs-indicateurs';
        }
        const prefix = this.items.find(
            i => i.routerLink && clean.startsWith((i.routerLink as string) + '/')
        );
        if (prefix) return prefix.routerLink as string;
        return clean;
    }

    onTabChange(value: string | number): void {
        if (typeof value === 'string') {
            this.router.navigate([value]);
        }
    }

    trackByRouterLink(_index: number, item: MenuItem): string {
        return (item.routerLink as string) || item.label || '';
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
