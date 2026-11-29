import { CommonModule } from '@angular/common';
import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { NgPrimeModule } from '@prime-ng';
import { MenuItem } from 'primeng/api';
import { Subject } from 'rxjs';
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
    currentUrl = '';

    private destroy$ = new Subject<void>();
    private routerSubscription: any;

    breadcrumbs = [
        { label: 'Tableau de bord', routerLink: '/' },
        { label: 'Pilotage & performance', routerLink: '/pilotage' }
    ];

    constructor(private router: Router) {
        this.routerSubscription = this.router.events.subscribe(event => {
            if (event instanceof NavigationEnd) {
                this.currentUrl = event.urlAfterRedirects.split('?')[0];
            }
        });
    }

    ngOnInit(): void {
        this.currentUrl = this.router.url.split('?')[0];
        this.buildMenu();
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

    onTabChange(url: any): void {
        if (url && typeof url === 'string') {
            this.router.navigate([url]);
        }
    }

    onTabClick(url: any): void {
        if (url && typeof url === 'string' && url === this.activeTab && this.currentUrl !== url) {
            this.router.navigate([url]);
        }
    }

    get activeTab(): string {
        const match = this.items.find(i => typeof i.routerLink === 'string' && this.currentUrl.startsWith(i.routerLink));
        return (match?.routerLink as string) ?? this.currentUrl;
    }

    trackByRouterLink(_index: number, item: MenuItem): string {
        return (item.routerLink as string) || item.label || '';
    }

    ngOnDestroy(): void {
        if (this.routerSubscription) {
            this.routerSubscription.unsubscribe();
        }
        this.destroy$.next();
        this.destroy$.complete();
    }
}
