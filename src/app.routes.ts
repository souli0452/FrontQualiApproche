import { Routes } from '@angular/router';
import { AppLayout } from '@core/layout/component/app.layout';
import { AuthGuard } from '@core/guards/auth.guard';

export const appRoutes: Routes = [
    {
        path: 'login',
        loadComponent: () => import('@features/auth/pages/login/login.component').then(m => m.LoginComponent),
        title: 'Connexion'
    },
    {
        path: 'notfound',
        loadComponent: () => import('@features/errors/pages/notfound/notfound.component').then(m => m.Notfound)
    },
    {
        path: 'verify-email',
        loadComponent: () => import('@features/auth/pages/email-verification/email-verification.component').then(m => m.EmailVerificationComponent),
        title: 'Vérification email'
    },
    {
        path: 'reset-password',
        loadComponent: () => import('@features/auth/pages/reset-password/reset-password.component').then(m => m.ResetPasswordComponent),
        title: 'Réinitialisation mot de passe'
    },
    { path: 'auth', loadChildren: () => import('./app/features/auth/auth.routes') },
    {
        path: '',
        component: AppLayout,
        canActivate: [AuthGuard],
        children: [
            {
                path: '',
                loadComponent: () => import('@features/dashboard/pages/dashboard.component').then(m => m.Dashboard),
                title: 'Tableau de bord'
            },
            { path: '', loadChildren: () => import('./app/pages/pages.routes') }
        ]
    },
    { path: '**', redirectTo: '/notfound' },
];
