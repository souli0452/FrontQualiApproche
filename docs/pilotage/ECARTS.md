# Écarts — module Pilotage par processus (front-end)

## Écarts fonctionnels

| # | Phase | UC / écran | Attendu (doc ou maquette) | Constat dans le back-end (fichier) | Décision prise | À valider par |
|---|---|---|---|---|---|---|
| E-01 | 0 | Toutes | `ModuleAbonnement.PILOTAGE` utilisé dans le guard | Absent de `src/app/core/enums/module-abonnement.enum.ts` ; présent comme constante dans la gateway | Ajouter `PILOTAGE = 'PILOTAGE'` à l'enum front (fichier hors module) | Responsable back-end (confirmer la valeur exacte de la constante gateway) |
| E-02 | 0 | UC-07 Export | Formats : PDF, Excel, PowerPoint (spec annexe A3) | `RenduDocument.Format` expose uniquement `PDF` et `WORD` (`planification-service/.../export/ExportController.java`) | Proposer uniquement PDF et Word dans la modale d'export | À valider |
| E-03 | 0 | UC-19 Config | Écrans CRUD pour SensPerformance, FrequenceMesure, OrigineDonnee, NiveauPonderation (spec annexe A3) | Ces entités sont des enums Java fixes, exposées en lecture seule via `GET /api/v1/pilotage/listes` ; pas de contrôleur CRUD | Pas d'écrans de paramétrage pour ces listes ; elles sont utilisées telles quelles dans les formulaires | À valider |
| E-04 | 0 | UC-19 Config | Écrans CRUD pour RoleProcessus, ModeleRapport, FormatExport (spec annexe A3) | Non trouvés comme tables CRUD côté back-end (vérifier si RoleProcessus a un contrôleur parametrage) | Pas d'écrans créés tant que les endpoints ne sont pas confirmés | À confirmer avec le back-end |
| E-05 | 0 | UC-20 Habilitations | Écran de gestion des habilitations aux processus (HabilitationProcessus) | Aucun endpoint HabilitationController trouvé dans `planification-service/` | Écran non créé en Phase 1–6 ; à créer dès confirmation de l'endpoint | À confirmer avec le back-end |
| E-06 | 0 | UC-16 Cloche | Cloche de notifications pilotage dans le header global (layout AppLayout) | Pas d'endpoint de notifications global pilotage distinct des alertes processus ; modifier AppLayout touche tous les modules | Si le layout ne permet pas de brancher un badge pilotage sans modifier AppLayout, la cloche sera uniquement dans la Z3 du tableau de bord | À valider |
| E-07 | 0 | UC-01 | Sélecteur portée « toutes structures » pour RQ / Direction | Le back-end renvoie tous les processus habilités dans `GET /api/v1/pilotage/processus` selon les droits de l'utilisateur ; pas de paramètre `portee` | La portée est gérée par le back-end (filtrage serveur selon permissions) ; le front affiche simplement la liste retournée | — |

## Contradictions tranchées

| # | Source A | Source B | Choix retenu | Raison |
|---|---|---|---|---|
| C-01 | Spec annexe A3 (FormatExport : PDF, Excel, PowerPoint) | Back-end `RenduDocument.Format` (PDF, WORD) | Back-end | Règle 5 : le back-end prime |
| C-02 | Spec annexe A1 (`pilotage-config` nommé `parametrage-pilotage-write`) | Back-end `PermissionsPilotage.PARAMETRAGE = "pilotage-config"` | Back-end | Règle 5 : noms exacts du back-end |
| C-03 | Maquette (sélecteur DÉMO / Réel, bandeau demo, données fictives) | Règle 7 | Ignoré | Règle 7 interdit de reproduire les artefacts de la maquette |

## Fichiers hors module modifiés

| Fichier | Modification | Raison |
|---|---|---|
| `src/app/core/enums/module-abonnement.enum.ts` | Ajouter `PILOTAGE = 'PILOTAGE'` | Requis par `permissionGuard` pour vérifier la licence du module |
| `src/app/core/services/url-config.ts` | Ajouter `PLANIFICATION_SERVICE` et constantes URL (`PILOTAGE_ROOT_URL`, etc.) | Pattern du projet : toutes les URLs passent par `UrlConfig` |
| `src/app/pages/pages.routes.ts` | Ajouter route lazy `pilotage` avec `permissionGuard` et `ModuleAbonnement.PILOTAGE` | Branchement du module au routing de l'application |
| `src/app/core/layout/component/app.menu.ts` | Ajouter section « Pilotage & performance » (5 entrées) et sous-groupe « Configurations › Pilotage » | Accès au module depuis le menu latéral |

## Dépendances ajoutées

Aucune — ApexCharts (`ng-apexcharts`) et PrimeNG sont déjà présents dans `package.json`.
