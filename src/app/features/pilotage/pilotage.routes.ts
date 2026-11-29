import { Routes } from '@angular/router';
import { PilotageLayoutComponent } from './layout/pilotage-layout.component';

export const PILOTAGE_ROUTES: Routes = [
    {
        path: '',
        component: PilotageLayoutComponent,
        children: [
            { path: '', redirectTo: 'tableau-de-bord', pathMatch: 'full' },
            {
                path: 'tableau-de-bord',
                loadComponent: () => import('./pages/tableau-de-bord/tableau-de-bord.component').then(m => m.TableauDeBordComponent),
                title: 'Tableau de bord — Pilotage'
            },
            {
                path: 'objectifs-indicateurs',
                loadComponent: () => import('./pages/objectifs-indicateurs/objectifs-indicateurs.component').then(m => m.ObjectifsIndicateursComponent),
                title: 'Objectifs & indicateurs'
            },
            {
                path: 'saisie',
                loadComponent: () => import('./pages/saisie/saisie.component').then(m => m.SaisieComponent),
                title: 'Saisie des résultats'
            },
            {
                path: 'historique',
                loadComponent: () => import('./pages/historique/historique.component').then(m => m.HistoriqueComponent),
                title: 'Historique'
            },
            {
                path: 'declaration-nc',
                loadComponent: () => import('./pages/declaration-nc/declaration-nc.component').then(m => m.DeclarationNcComponent),
                title: 'Déclaration NC'
            }
        ]
    }
];
