import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { NgPrimeModule } from '@prime-ng';
import { MenuItem } from 'primeng/api';
import { HeaderPage } from '@shared/header-page/header-page';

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

    private routerSubscription: any;

    breadcrumbs = [
        { label: 'Tableau de bord', routerLink: '/' },
        { label: 'Pilotage du processus', routerLink: '/pilotage' }
    ];

    constructor(private router: Router) {
        this.routerSubscription = this.router.events.subscribe(event => {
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
                label: 'Tableau de bord',
                icon: 'pi pi-chart-bar',
                routerLink: '/pilotage/tableau-de-bord'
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
        const prefix = this.items.find(
            i => i.routerLink && clean.startsWith((i.routerLink as string) + '/')
        );
        if (prefix) return prefix.routerLink as string;
        return clean;
    }

    onTabChange(url: any): void {
        if (url && typeof url === 'string') {
            this.router.navigate([url]);
        }
    }

    trackByRouterLink(_index: number, item: MenuItem): string {
        return (item.routerLink as string) || item.label || '';
    }

    ngOnDestroy(): void {
        if (this.routerSubscription) {
            this.routerSubscription.unsubscribe();
        }
    }
}
