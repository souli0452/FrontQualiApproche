# Analyse — Module Pilotage par processus (Phase 0)

## 1. Back-end : service et préfixe gateway

| Élément | Valeur |
|---|---|
| Service Java | `planification-service` |
| Préfixe gateway | `/planification-service` |
| Racine API pilotage | `/planification-service/api/v1/pilotage` |
| Permissions | `pilotage-read`, `pilotage-write`, `pilotage-validate`, `pilotage-config` |
| Module abonnement | `PILOTAGE` (absent de l'enum front → écart E-01) |

---

## 2. Tableau endpoint ↔ UC ↔ écran

| UC | Intitulé | Méthode | Endpoint (après préfixe gateway) | DTO entrée | DTO sortie | Permission | Écran |
|---|---|---|---|---|---|---|---|
| UC-01 | Choisir un processus | GET | `/api/v1/pilotage/processus` | — | `List<ProcessusPiloteDto>` | `pilotage-read` | Sélecteur processus |
| UC-01 | Équipe d'un processus | GET | `/api/v1/pilotage/processus/{id}/equipe` | — | `EquipeDuProcessusDto` | `pilotage-read` | Z1 Identification |
| UC-02 | Tableau de bord | GET | `/api/v1/pilotage/processus/{id}/tableau-de-bord` | `fenetreId?` | `TableauDeBordDto` | `pilotage-read` | Z1 à Z6 |
| UC-01/02 | Fenêtres de suivi | GET | `/api/v1/pilotage/processus/{id}/fenetres` | — | `List<FenetreDto>` | `pilotage-read` | Sélecteur période |
| UC-02 | Évaluations indicateur | GET | `/api/v1/pilotage/indicateurs/{id}/evaluations` | — | `List<EvaluationDto>` | `pilotage-read` | Z6 graphique |
| UC-03 | Détail calcul indice | GET | `/api/v1/pilotage/processus/{id}/tableau-de-bord/indice` | — | `DetailIndiceDto` | `pilotage-read` | Panneau latéral |
| UC-04 | Fiche objectif | GET | `/api/v1/pilotage/objectifs/{id}` | — | `ObjectifDetailDto` | `pilotage-read` | Fiche objectif |
| UC-04 | Liste objectifs | GET | `/api/v1/pilotage/processus/{id}/objectifs` | `exerciceId?`, `inactifs?` | `List<ObjectifDto>` | `pilotage-read` | Onglet Objectifs |
| UC-05 | Fiche indicateur | GET | `/api/v1/pilotage/indicateurs/{id}` | — | `IndicateurDetailDto` | `pilotage-read` | Fiche indicateur |
| UC-05 | Liste indicateurs | GET | `/api/v1/pilotage/processus/{id}/indicateurs` | `exerciceId?`, `inactifs?` | `List<IndicateurDto>` | `pilotage-read` | Onglet Indicateurs |
| UC-05 | Résultats d'un indicateur | GET | `/api/v1/pilotage/indicateurs/{id}/resultats` | — | `List<ResultatDto>` | `pilotage-read` | Onglet Résultats |
| UC-06 | Actions et maîtrise (Z7) | GET | `/api/v1/pilotage/processus/{id}/maitrise` | — | `MaitriseDto` | `pilotage-read` | Z7 |
| UC-07 | Générer export | POST | `/api/v1/pilotage/processus/{id}/exports` | `ExportSaisie` | `ExportDto` | `pilotage-read` | Modale export |
| UC-07 | Statut exports | GET | `/api/v1/pilotage/processus/{id}/exports` | — | `List<ExportDto>` | `pilotage-read` | Modale export |
| UC-07 | Relancer export | POST | `/api/v1/pilotage/exports/{id}/relancer` | — | `ExportDto` | `pilotage-read` | Modale export |
| UC-07 | Télécharger export | GET | `/api/v1/pilotage/exports/{id}/fichier` | — | fichier binaire | `pilotage-read` | Modale export |
| UC-08 | Historique journal | GET | `/api/v1/pilotage/processus/{id}/journal` | `type?` | `Page<JournalDto>` | `pilotage-read` | Page Historique |
| UC-09 | Créer objectif | POST | `/api/v1/pilotage/processus/{id}/objectifs` | `ObjectifSaisie` | `ObjectifDto` | `pilotage-validate` | Formulaire objectif |
| UC-09 | Modifier objectif | PUT | `/api/v1/pilotage/objectifs/{id}` | `ObjectifSaisie` | `ObjectifDto` | `pilotage-validate` | Formulaire objectif |
| UC-10 | Créer indicateur | POST | `/api/v1/pilotage/objectifs/{id}/indicateurs` | `IndicateurSaisie` | `IndicateurDto` | `pilotage-validate` | Formulaire indicateur |
| UC-10 | Modifier indicateur | PUT | `/api/v1/pilotage/indicateurs/{id}` | `IndicateurSaisie` | `IndicateurDto` | `pilotage-validate` | Formulaire indicateur |
| UC-11 | Désactiver indicateur | POST | `/api/v1/pilotage/indicateurs/{id}/desactiver` | `DesactivationSaisie` | `IndicateurDto` | `pilotage-validate` | Fiche indicateur |
| UC-12 | Aperçu saisie (instantané) | GET | `/api/v1/pilotage/periodes/{id}/apercu?valeur=` | — | `ApercuDto` | `pilotage-write` | Formulaire saisie |
| UC-12/13 | Saisir / brouillon | PUT | `/api/v1/pilotage/periodes/{id}/resultat` | `ResultatSaisie` | `ResultatDto` | `pilotage-write` | Formulaire saisie |
| UC-13 | Soumettre résultat | POST | `/api/v1/pilotage/resultats/{id}/soumettre` | — | `ResultatDto` | `pilotage-write` | Formulaire saisie |
| UC-14 | Valider résultat | POST | `/api/v1/pilotage/resultats/{id}/valider` | `DecisionSaisie?` | `ResultatDto` | `pilotage-validate` | Page validation |
| UC-14 | Rejeter résultat | POST | `/api/v1/pilotage/resultats/{id}/rejeter` | `DecisionSaisie` | `ResultatDto` | `pilotage-validate` | Page validation |
| UC-14 | Détail résultat | GET | `/api/v1/pilotage/resultats/{id}` | — | `ResultatDetailDto` | `pilotage-read` | Page validation |
| UC-12/14 | Upload pièce | POST | `/api/v1/pilotage/resultats/{id}/pieces` | `MultipartFile` | `PieceDto` | `pilotage-write` | Formulaire saisie |
| UC-12/14 | Télécharger pièce | GET | `/api/v1/pilotage/resultats/{id}/pieces/{pieceId}` | — | fichier binaire | `pilotage-read` | — |
| UC-12/14 | Supprimer pièce | DELETE | `/api/v1/pilotage/resultats/{id}/pieces/{pieceId}` | — | — | `pilotage-write` | — |
| UC-12 | Mes saisies | GET | `/api/v1/pilotage/mes-saisies` | — | `List<PeriodeASaisirDto>` | `pilotage-write` | Onglet À saisir |
| UC-12 | À saisir par processus | GET | `/api/v1/pilotage/processus/{id}/a-saisir` | — | `List<PeriodeASaisirDto>` | `pilotage-read` | Onglet À saisir |
| UC-14 | Résultats par processus | GET | `/api/v1/pilotage/processus/{id}/resultats` | `statut[]?` | `List<ResultatDto>` | `pilotage-read` | Onglet À valider |
| UC-15 | Résultats rejetés | (même endpoint que UC-12/14, filtre `statut=REJETE`) | — | — | — | Onglet À saisir |
| UC-16 | Alertes du processus | GET | `/api/v1/pilotage/processus/{id}/alertes` | — | `List<AlerteDto>` | `pilotage-read` | Z3 + cloche |
| UC-16 | Traiter une alerte | POST | `/api/v1/pilotage/alertes/{id}/traiter` | — | `AlerteDto` | `pilotage-write` | Z3 |
| UC-17 | Proposition NC | GET | `/api/v1/pilotage/indicateurs/{id}/declaration-nc` | — | `PropositionDeNcDto` | `pilotage-write` | Formulaire NC |
| UC-17 | Déclarer NC | POST | `/api/v1/pilotage/indicateurs/{id}/declaration-nc` | `DeclarationNcSaisie` | `DeclarationNcDto` | `pilotage-write` | Formulaire NC |
| UC-18 | Lire réglages | GET | `/api/v1/pilotage/reglages` | — | `ReglagesPilotageDto` | `pilotage-read` | Page Paramétrage |
| UC-18 | Modifier réglages | PUT | `/api/v1/pilotage/reglages` | `ReglagesPilotageDto` | `ReglagesPilotageDto` | `pilotage-config` | Page Paramétrage |
| UC-19 | Exercices (liste) | GET | `/api/v1/pilotage/exercices` | — | `List<ExerciceDto>` | `pilotage-read` | Config › Exercices |
| UC-19/21 | Exercice (détail) | GET | `/api/v1/pilotage/exercices/{id}` | — | `ExerciceDto` | `pilotage-read` | Config › Exercices |
| UC-21 | Créer exercice | POST | `/api/v1/pilotage/exercices` | `ExerciceDto` | `ExerciceDto` | `pilotage-config` | Config › Exercices |
| UC-21 | Modifier exercice | PUT | `/api/v1/pilotage/exercices/{id}` | `ExerciceDto` | `ExerciceDto` | `pilotage-config` | Config › Exercices |
| UC-21 | Clôturer exercice | POST | `/api/v1/pilotage/exercices/{id}/cloturer?confirme=` | — | `ExerciceDto` | `pilotage-config` | Config › Exercices |
| UC-19 | Types objectif | CRUD | `/api/v1/pilotage/parametrage/types-objectif` | `ParametreBaseDto` | `TypeObjectifDto` | `pilotage-config` | Config |
| UC-19 | Unités de mesure | CRUD | `/api/v1/pilotage/parametrage/unites-mesure` | `UniteMesureDto` | `UniteMesureDto` | `pilotage-config` | Config |
| UC-19 | Niveaux qualification | CRUD | `/api/v1/pilotage/parametrage/niveaux-qualification` | `NiveauQualificationDto` | `NiveauQualificationDto` | `pilotage-config` | Config |
| UC-19 | Types alerte | CRUD | `/api/v1/pilotage/parametrage/types-alerte` | `TypeAlerteDto` | `TypeAlerteDto` | `pilotage-config` | Config |
| UC-19 | Niveaux alerte | CRUD | `/api/v1/pilotage/parametrage/niveaux-alerte` | `NiveauAlerteDto` | `NiveauAlerteDto` | `pilotage-config` | Config |
| UC-19 | Listes enum (sens, fréq, orig, poids) | GET | `/api/v1/pilotage/listes` | — | `Listes` | `pilotage-read` | Formulaires |
| UC-20 | Habilitations | — | *Non trouvé dans le back-end* | — | — | — | → voir ECARTS E-05 |
| UC-22–25 | Traitements serveur | — | *Côté back-end, effets visibles via tableau de bord* | — | — | — | — |

---

## 3. DTOs et énumérations (noms exacts du back-end)

### 3.1 Énumérations Java

| Enum | Valeurs |
|---|---|
| `StatutExercice` | `OUVERT`, `CLOTURE` |
| `StatutResultat` | `BROUILLON`, `SOUMIS`, `VALIDE`, `REJETE` |
| `StatutAlerte` | `ACTIVE`, `TRAITEE`, `LEVEE_AUTO` |
| `StatutExport` | `EN_COURS`, `PRET`, `ECHEC` |
| `SensPerformance` | `MAXIMISER`, `MINIMISER` |
| `FrequenceMesure` | `MENSUELLE`, `TRIMESTRIELLE`, `SEMESTRIELLE`, `ANNUELLE` |
| `OrigineDonnee` | `MANUELLE`, `AUTOMATIQUE` |
| `Tendance` | `HAUSSE`, `BAISSE`, `STABLE` |
| `TypeFenetre` | `MOIS`, `TRIMESTRE`, `SEMESTRE`, `EXERCICE` |
| `ObjetCible` | `INDICATEUR`, `PERIODE_MESURE`, `RESULTAT_MESURE`, `NON_CONFORMITE`, `PLAN_ACTION`, `AUDIT`, `DEMANDE_DOCUMENT` |
| `ActionJournal` | `CREATION`, `MODIFICATION`, `DESACTIVATION`, `SOUMISSION`, `VALIDATION`, `REJET` |
| `RoleSurLeProcessus` | `PILOTE`, `COPILOTE`, `CONSULTATION` |
| `UniteSeuil` | `PERIODES`, `JOURS` |
| `ModeleRapport` | `COMPLET`, `SYNTHESE`, `INDICATEURS` |
| `RenduDocument.Format` | `PDF`, `WORD` |
| `DecisionValidation` | (rendu implicite par les endpoints `/valider` et `/rejeter`) |

### 3.2 DTOs principaux (champs exacts)

**ProcessusPiloteDto** : `id`, `libelleCourt`, `libelleLong`, `typeProcessusLibelle`, `monRole`

**FenetreDto** : `cle`, `type` (TypeFenetre), `libelle`, `debut`, `fin`

**TableauDeBordDto** : `processus`, `exerciceId`, `exerciceLibelle`, `fenetre`, `indice`, `couleurIndice`, `couverturePct`, `couvertureMinimalePct`, `mesurePartielle`, `synthese`, `alertes`, `objectifs`, `indicateurs`, `courbeIndice`, `series`

**Synthese** (inner) : `nbObjectifs`, `nbObjectifsAtteints`, `nbIndicateurs`, `nbIndicateursAtteints`, `nbMesuresEnRetard`

**ObjectifSituation** (inner) : `id`, `code`, `intitule`, `statut` (StatutDto), `score`, `mesurePartielle`, `nbIndicateurs`, `nbIndicateursMesures`

**IndicateurSituation** (inner) : `id`, `code`, `intitule`, `objectifCode`, `uniteSymbole`, `sens`, `poids`, `cible`, `seuilCritique`, `periodeLibelle`, `periodeFin`, `valeur`, `ecart`, `tauxAtteinte`, `tendance`, `progression`, `statut`

**StatutDto** : `code`, `libelle`, `couleur`

**DetailIndiceDto** : `fenetre`, `indice`, `couverturePct`, `couvertureMinimalePct`, `formule`, `lignes` (Ligne: `indicateurId`, `code`, `intitule`, `poids`, `statut`, `points`, `exclu`)

**ObjectifDto** : `id`, `code`, `intitule`, `description`, `structureId`, `exerciceId`, `exerciceLibelle`, `typeObjectifId`, `typeObjectifLibelle`, `objectifParentId`, `objectifParentCode`, `responsableId`, `dateDebut`, `dateFin`, `actif`, `nbIndicateurs`

**ObjectifSaisie** : `intitule` (@NotNull, min 5), `description`, `typeObjectifId`, `exerciceId`, `objectifParentId`, `responsableId`, `dateDebut`, `dateFin`

**ObjectifDetailDto** : `objectif`, `indicateurs`

**IndicateurDto** : `id`, `code`, `intitule`, `definition`, `modeCalcul`, `sourceDonnees`, `objectifId`, `objectifCode`, `structureId`, `uniteMesureId`, `uniteSymbole`, `sens`, `frequence`, `poids` (1–3), `origine`, `cible`, `seuilCritique`, `delaiSaisieJours`, `preuveObligatoire`, `responsableMesureId`, `actif`, `dateActivation`, `dateDesactivation`, `motifDesactivation`

**IndicateurSaisie** : `intitule` (@NotNull), `definition`, `modeCalcul`, `sourceDonnees`, `objectifId` (@NotNull), `uniteMesureId` (@NotNull), `sens` (@NotNull), `frequence` (@NotNull), `poids` (@NotNull, 1–3), `origine` (@NotNull), `cible` (@NotNull), `seuilCritique` (@NotNull), `delaiSaisieJours`, `preuveObligatoire`, `responsableMesureId`, `dateActivation`

**IndicateurDetailDto** : `indicateur`, `periodes`

**DesactivationSaisie** : `dateArret`, `motif` (@NotNull)

**PeriodeMesureDto** : `id`, `libelle`, `dateDebut`, `dateFin`, `dateEcheance`

**PeriodeASaisirDto** : `periodeId`, `libelle`, `dateDebut`, `dateFin`, `dateEcheance`, `enRetard`, `indicateurId`, `indicateurCode`, `indicateurIntitule`, `cible`, `seuilCritique`, `uniteSymbole`, `preuveObligatoire`, `valeurPrecedente`, `resultatId`, `statut`, `motifRejet`

**ResultatDto** : `id`, `periodeMesureId`, `periodeLibelle`, `indicateurId`, `indicateurCode`, `indicateurIntitule`, `structureId`, `valeur`, `commentaire`, `facteursContribution`, `statut`, `saisiParId`, `saisiParNom`, `dateSaisie`, `dateSoumission`, `valideParId`, `valideParNom`, `dateValidation`, `motifRejet`, `apercu`, `nbPieces`

**ResultatSaisie** : `valeur` (@NotNull), `commentaire`, `facteursContribution`

**ResultatDetailDto** : `resultat`, `pieces`, `historique`

**ApercuDto** : `ecart`, `tauxAtteinte`, `statut` (ATTEINT / VIGILANCE / NON_ATTEINT)

**DecisionSaisie** : `commentaire` (@NotNull si rejet)

**PieceDto** : `id`, `nom`, `type` (MIME), `dateDepot`, `deposeePar`

**AlerteDto** : `id`, `regle` (AL-01…AL-09), `regleLibelle`, `niveau`, `niveauLibelle`, `niveauCouleur`, `niveauRang`, `objetType`, `objetId`, `message`, `actionRecommandee`, `dateDetection`, `statut`, `traiteeParNom`, `ncLieeId`, `ncLieeNumero`

**ExportSaisie** : `exerciceId`, `fenetre` (string "MOIS:2026-10-01"), `modele` (ModeleRapport), `format` (RenduDocument.Format)

**ExportDto** : `id`, `processusId`, `fenetre`, `dateDebut`, `dateFin`, `modele`, `modeleLibelle`, `format`, `statut`, `nomFichier`, `tailleOctets`, `erreur`, `demandeParNom`, `demandeLe`, `genereLe`

**DeclarationNcSaisie** : `typeNonConformiteId` (@NotNull), `niveauNonConformiteId` (@NotNull), `description` (@NotNull), `alerteId`

**PropositionDeNcDto** : `indicateurId`, `indicateurCode`, `processusId`, `processusLibelle`, `periodeLibelle`, `description`, `types` (ChoixDto[]), `typePropose`, `gravites` (ChoixDto[]), `gravitePropose`, `dejaDeclaree`

**ReglagesPilotageDto** : `seuilIndiceVert` (75), `seuilIndiceOrange` (50), `couvertureMinimalePct` (50), `delaiSaisieDefautJours` (5), `seuilTendancePct` (0.5), `nbAlertesMax` (6)

**ExerciceDto** : `id` (read-only), `annee`, `libelle`, `dateDebut`, `dateFin`, `statut` (read-only)

**ParametreBaseDto** (héritage des tables paramétrage) : `id`, `code`, `libelle`, `description`, `ordre`, `actif`, `systeme`

**TypeObjectifDto** : hérite ParametreBaseDto

**UniteMesureDto** : hérite ParametreBaseDto + `symbole`, `nbDecimales`, `valeurMin`, `valeurMax`

**NiveauQualificationDto** : hérite ParametreBaseDto + `couleur`, `points`, `inclusDansIndice`, `rangGravite`

**TypeAlerteDto** : hérite ParametreBaseDto + `niveauAlerteId`, `seuil`, `uniteSeuil`, `actionRecommandee`

**NiveauAlerteDto** : hérite ParametreBaseDto + `couleur`, `rang`, `notifierCloche`, `notifierEmail`

**JournalDto** : `id`, `date`, `auteurId`, `auteurNom`, `entiteType`, `entiteId`, `entiteCode`, `action`, `champ`, `ancienneValeur`, `nouvelleValeur`

**MaitriseDto** : `processusId`, `plansAction` (OngletDto), `nonConformites` (OngletDto), `audits` (OngletDto), `documents` (OngletDto), `risquesEtOpportunites` (OngletDto)

**OngletDto\<T\>** : `disponible`, `message`, `enCours`, `elements`

---

## 4. Architecture front-end actuelle

| Élément | Valeur |
|---|---|
| Angular | 19.0.0, standalone components |
| UI | PrimeNG 19.1.3 + Tailwind CSS 3.4.17 |
| Graphiques | ApexCharts 7.2.0 (ng-apexcharts), Chart.js 4.4.2 |
| Permissions | `ngx-permissions 19.0.0` + directive `*appHasPermission` + guard fonctionnel `permissionGuard` |
| Auth | Keycloak (cookies, `withCredentials: true`) via `AuthInterceptor` |
| Service HTTP | `BaseCrudService<T, ID>` abstrait dans `src/app/core/services/base-crud.service.ts` |
| URLs | `UrlConfig` dans `src/app/core/services/url-config.ts` |
| Toasts | PrimeNG `MessageService` + `ToastModule` global |
| i18n | Aucun (tout en français, libellés codés en dur dans les composants) |
| Menu | `src/app/core/layout/component/app.menu.ts` → `MenuItem[]` PrimeNG |
| Routes racine | `src/app.routes.ts` → `AppLayout` → `pages.routes.ts` |
| Module PILOTAGE | **Absent** du front → à créer entièrement |

---

## 5. Module modèle : gestion-audit

Arborescence de référence (`src/app/features/gestion-audit/`) :

```
gestion-audit/
├── audit.routes.ts
├── layout/
│   └── audit-layout.component.ts       (layout avec onglets PrimeNG MenuItem[])
├── pages/
│   ├── vue-ensemble/
│   ├── programme-audit/
│   ├── audit-detail/
│   ├── audit-form/
│   ├── plan-audit/
│   ├── rapport/
│   ├── signatures/
│   ├── constatations/
│   ├── checklists/
│   ├── auditeurs/
│   ├── evaluation-auditeurs/
│   ├── evaluation-rqapbf/
│   ├── resultats-rqapbf/
│   ├── referentiel-rqapbf/
│   └── suivi/
├── models/
│   ├── audit.model.ts
│   └── audit-enums.ts
├── services/
│   ├── audit.service.ts                 (extends BaseCrudService)
│   └── audit-referentiel.service.ts
├── components/
│   ├── libelle-aide.component.ts
│   ├── mention-rqapbf.component.ts
│   └── page-formulaire.component.ts
├── parametrage/
│   ├── parametrage-audit-liste.component.ts
│   └── parametrage-audit.config.ts
└── index.ts
```

Pattern de route :
```typescript
// pages.routes.ts
{
    path: 'gestion-audit',
    loadChildren: () => import('../features/gestion-audit/audit.routes').then(m => m.AUDIT_ROUTES),
    canActivate: [permissionGuard],
    data: { permissions: ['audit-read', 'audit-write', 'AUDITE_READ'], module: ModuleAbonnement.AUDIT }
}
```

---

## 6. Arborescence cible du module pilotage

```
src/app/features/pilotage/
├── pilotage.routes.ts
├── layout/
│   └── pilotage-layout.component.ts        (layout avec onglets, badges notifications)
├── pages/
│   ├── tableau-de-bord/
│   │   └── tableau-de-bord.component.ts    (Z1 à Z6 + sélecteur processus + période)
│   ├── objectifs-indicateurs/
│   │   ├── objectifs-indicateurs.component.ts   (onglets Objectifs / Indicateurs)
│   │   ├── objectif-detail.component.ts
│   │   ├── objectif-form.component.ts
│   │   ├── indicateur-detail.component.ts
│   │   └── indicateur-form.component.ts
│   ├── saisie/
│   │   ├── saisie.component.ts             (onglets À saisir / À valider / Historique)
│   │   ├── saisie-form.component.ts        (UC-12/13/15)
│   │   └── validation-detail.component.ts  (UC-14)
│   ├── historique/
│   │   └── historique.component.ts         (UC-08, journal paginé)
│   └── declaration-nc/
│       └── declaration-nc.component.ts     (UC-17)
├── parametrage/
│   ├── reglages/
│   │   └── reglages.component.ts           (UC-18)
│   └── listes/
│       └── parametrage-pilotage-liste.component.ts   (UC-19/21, calqué sur parametrage-audit-liste)
├── models/
│   ├── pilotage.models.ts                  (tous les DTOs)
│   └── pilotage.enums.ts                   (toutes les énumérations)
├── services/
│   ├── processus-pilotage.service.ts
│   ├── objectif.service.ts
│   ├── indicateur.service.ts
│   ├── resultat.service.ts
│   ├── tableau-de-bord.service.ts
│   ├── alerte.service.ts
│   ├── export.service.ts
│   ├── declaration-nc.service.ts
│   ├── journal.service.ts
│   └── parametrage-pilotage.service.ts
├── components/
│   ├── statut-badge/
│   │   └── statut-badge.component.ts       (couleur depuis NiveauQualificationDto)
│   ├── alerte-badge/
│   │   └── alerte-badge.component.ts       (couleur depuis NiveauAlerteDto)
│   ├── tendance-arrow/
│   │   └── tendance-arrow.component.ts     (HAUSSE ↑ / BAISSE ↓ / STABLE →)
│   ├── valeur-unite/
│   │   └── valeur-unite.component.ts       (valeur + symbole unité)
│   └── indice-gauge/
│       └── indice-gauge.component.ts       (jauge Z1, couleur via couleurIndice)
└── index.ts
```

---

## 7. Composants partagés réutilisés

| Composant partagé | Usage dans pilotage |
|---|---|
| `header-page/` | Toutes les pages (titre, breadcrumb, bouton action) |
| `kpi-card/` | Z2 Synthèse (5 cartes KPI) |
| `chart-evolution/` | Z6 courbe d'évolution (ApexCharts) |
| `chart-doughnut/` | Z2 barre empilée par statut (ou chart-donut) |
| `form-modal/` | Modales de confirmation (désactivation, clôture exercice, export) |
| `pagination/` | Historique journal paginé |
| `app-crud-generic/` | Écrans paramétrage UC-19 (si compatible) |
| `ui/select-input/` | Tous les sélecteurs de formulaire |
| `ia/ai-assist-button/` | Optionnel sur les formulaires |
| `has-permission.directive` | Masquage conditionnel des boutons selon les droits |

**Graphiques** : ApexCharts (`ng-apexcharts`) déjà présent — utilisé pour l'évolution indicateur et la courbe d'indice. Aucune nouvelle dépendance.

**Upload** : L'endpoint multipart est géré nativement par `HttpClient`, pas de composant spécifique détecté dans le shared ; les autres modules (documentaire, audit) utilisent `<input type="file">` avec `FormData`. Même pattern à reproduire.

---

## 8. Fichiers hors module à toucher (détail dans ECARTS.md)

| Fichier | Modification minimale |
|---|---|
| `src/app/core/enums/module-abonnement.enum.ts` | Ajouter `PILOTAGE = 'PILOTAGE'` |
| `src/app/core/services/url-config.ts` | Ajouter `PLANIFICATION_SERVICE` et constantes URL pilotage |
| `src/app/pages/pages.routes.ts` | Ajouter route lazy `pilotage` |
| `src/app/core/layout/component/app.menu.ts` | Ajouter section « Pilotage & performance » + Config › Pilotage |

---

## 9. Points d'attention pour l'implémentation

1. **Aperçu instantané (UC-12)** : Le back-end expose `/periodes/{id}/apercu?valeur=` → le front **appellera cet endpoint** (GET avec `valeur` en query param) au lieu de recalculer côté client. Pas d'écart.

2. **Z7 Maîtrise** : Le back-end agrège tout dans un seul endpoint `/processus/{id}/maitrise` via `OngletDto.disponible`. Quand `disponible = false`, afficher le `message` de l'onglet → résilience intégrée.

3. **Zone Risques et opportunités** : `risquesEtOpportunites` est typé `OngletDto<Object>` et retourne `disponible: false` côté serveur. Afficher la note « Module Risques non disponible » sans appel supplémentaire.

4. **Export** : Polling manuel (pas de WebSocket). Appeler `GET /exports` toutes les 3 s tant que statut = `EN_COURS`, arrêter à `PRET` ou `ECHEC`.

5. **Cloche alertes (UC-16)** : Pas d'endpoint de notification global distinct des alertes processus. La cloche sera alimentée par les alertes du processus courant (`GET /processus/{id}/alertes`). Si le layout global l'exige, noter l'écart E-06.

6. **Habilitations (UC-20)** : Aucun endpoint trouvé côté back-end → voir ECARTS E-05.

7. **Formats export** : Le back-end expose `PDF` et `WORD` ; la spec mentionne Excel et PowerPoint → voir ECARTS E-02.

8. **SensPerformance, FrequenceMesure, OrigineDonnee** : Pas de tables CRUD → exposées via `/api/v1/pilotage/listes`. Pas d'écrans CRUD pour ces tables (UC-19 réduit).
