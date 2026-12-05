import { Routes } from '@angular/router';
import { PilotageLayoutComponent } from './layout/pilotage-layout.component';

export const PILOTAGE_ROUTES: Routes = [
    {
        path: '',
        component: PilotageLayoutComponent,
        children: [
            { path: '', redirectTo: 'vue-ensemble', pathMatch: 'full' },
            {
                path: 'vue-ensemble',
                loadComponent: () => import('./pages/vue-ensemble/vue-ensemble.component').then(m => m.VueEnsembleComponent),
                title: "Vue d'ensemble — Pilotage"
            },
            {
                path: 'objectifs-indicateurs',
                loadComponent: () => import('./pages/objectifs-indicateurs/objectifs-indicateurs.component').then(m => m.ObjectifsIndicateursComponent),
                title: 'Objectifs & indicateurs'
            },
            {
                path: 'objectifs/:id',
                loadComponent: () => import('./pages/objectif-detail/objectif-detail.component').then(m => m.ObjectifDetailComponent),
                title: 'Fiche objectif — Pilotage'
            },
            {
                path: 'indicateurs/:id',
                loadComponent: () => import('./pages/indicateur-detail/indicateur-detail.component').then(m => m.IndicateurDetailComponent),
                title: 'Fiche indicateur — Pilotage'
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
