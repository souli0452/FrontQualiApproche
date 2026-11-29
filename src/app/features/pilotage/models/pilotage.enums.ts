export enum StatutExercice {
    OUVERT = 'OUVERT',
    CLOTURE = 'CLOTURE'
}

export enum StatutResultat {
    BROUILLON = 'BROUILLON',
    SOUMIS = 'SOUMIS',
    VALIDE = 'VALIDE',
    REJETE = 'REJETE'
}

export enum StatutAlerte {
    ACTIVE = 'ACTIVE',
    TRAITEE = 'TRAITEE',
    LEVEE_AUTO = 'LEVEE_AUTO'
}

export enum StatutExport {
    EN_COURS = 'EN_COURS',
    PRET = 'PRET',
    ECHEC = 'ECHEC'
}

export enum SensPerformance {
    MAXIMISER = 'MAXIMISER',
    MINIMISER = 'MINIMISER'
}

export enum FrequenceMesure {
    MENSUELLE = 'MENSUELLE',
    TRIMESTRIELLE = 'TRIMESTRIELLE',
    SEMESTRIELLE = 'SEMESTRIELLE',
    ANNUELLE = 'ANNUELLE'
}

export enum OrigineDonnee {
    MANUELLE = 'MANUELLE',
    AUTOMATIQUE = 'AUTOMATIQUE'
}

export enum Tendance {
    HAUSSE = 'HAUSSE',
    BAISSE = 'BAISSE',
    STABLE = 'STABLE'
}

export enum TypeFenetre {
    MOIS = 'MOIS',
    TRIMESTRE = 'TRIMESTRE',
    SEMESTRE = 'SEMESTRE',
    EXERCICE = 'EXERCICE'
}

export enum ObjetCible {
    INDICATEUR = 'INDICATEUR',
    PERIODE_MESURE = 'PERIODE_MESURE',
    RESULTAT_MESURE = 'RESULTAT_MESURE',
    NON_CONFORMITE = 'NON_CONFORMITE',
    PLAN_ACTION = 'PLAN_ACTION',
    AUDIT = 'AUDIT',
    DEMANDE_DOCUMENT = 'DEMANDE_DOCUMENT'
}

export enum ActionJournal {
    CREATION = 'CREATION',
    MODIFICATION = 'MODIFICATION',
    DESACTIVATION = 'DESACTIVATION',
    SOUMISSION = 'SOUMISSION',
    VALIDATION = 'VALIDATION',
    REJET = 'REJET'
}

export enum RoleSurLeProcessus {
    PILOTE = 'PILOTE',
    COPILOTE = 'COPILOTE',
    CONSULTATION = 'CONSULTATION'
}

export enum UniteSeuil {
    PERIODES = 'PERIODES',
    JOURS = 'JOURS'
}

export enum ModeleRapport {
    COMPLET = 'COMPLET',
    SYNTHESE = 'SYNTHESE',
    INDICATEURS = 'INDICATEURS'
}

export enum FormatExport {
    PDF = 'PDF',
    WORD = 'WORD'
}
