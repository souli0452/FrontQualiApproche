import {
    ActionJournal, FormatExport, FrequenceMesure, ModeleRapport, MotifFinHabilitation,
    ObjetCible, OrigineDonnee, RoleSurLeProcessus, SensPerformance, StatutAlerte,
    StatutExercice, StatutExport, StatutResultat, Tendance, TypeFenetre, UniteSeuil
} from './pilotage.enums';

// ─── Commun ───────────────────────────────────────────────────────────────────

export interface StatutDto {
    code: string;
    libelle: string;
    couleur: string;
}

export interface DestinataireDto {
    userId: string;
    email: string;
    nomComplet: string;
}

export interface ChoixDto {
    id: string;
    libelle: string;
    couleur: string | null;
}

export interface ChoixEnumDto {
    code: string;
    libelle: string;
}

export interface ListesPilotageDto {
    sens: ChoixEnumDto[];
    frequences: ChoixEnumDto[];
    origines: ChoixEnumDto[];
    ponderations: number[];
}

// ─── Processus ────────────────────────────────────────────────────────────────

export interface ProcessusPiloteDto {
    id: string;
    libelleCourt: string;
    libelleLong: string;
    typeProcessusLibelle: string;
    monRole: RoleSurLeProcessus;
}

export interface EquipeDuProcessusDto {
    processusId: string;
    pilotes: DestinataireDto[];
    copilotes: DestinataireDto[];
}

// ─── Fenêtre / Période de suivi ───────────────────────────────────────────────

export interface FenetreDto {
    cle: string;
    type: TypeFenetre;
    libelle: string;
    debut: string;
    fin: string;
}

// ─── Tableau de bord ──────────────────────────────────────────────────────────

export interface SyntheseDto {
    nbObjectifs: number;
    nbObjectifsAtteints: number;
    nbIndicateurs: number;
    nbIndicateursAtteints: number;
    nbMesuresEnRetard: number;
}

export interface ObjectifSituationDto {
    id: string;
    code: string;
    intitule: string;
    statut: StatutDto;
    score: number | null;
    mesurePartielle: boolean;
    nbIndicateurs: number;
    nbIndicateursMesures: number;
}

export interface IndicateurSituationDto {
    id: string;
    code: string;
    intitule: string;
    objectifCode: string;
    uniteSymbole: string;
    sens: SensPerformance;
    poids: number;
    cible: number | null;
    seuilCritique: number | null;
    periodeLibelle: string;
    periodeFin: string;
    valeur: number | null;
    ecart: number | null;
    tauxAtteinte: number | null;
    tendance: Tendance | null;
    progression: boolean | null;
    statut: StatutDto;
}

export interface PointDIndiceDto {
    libelle: string;
    fin: string;
    indice: number | null;
    couverturePct: number | null;
}

export interface PointDeSerieDto {
    debut: string;
    fin: string;
    valeur: number | null;
    statut: string;
}

export interface SerieDto {
    indicateurId: string;
    code: string;
    points: PointDeSerieDto[];
}

export interface TableauDeBordDto {
    processus: ProcessusPiloteDto;
    exerciceId: string;
    exerciceLibelle: string;
    fenetre: FenetreDto;
    indice: number | null;
    couleurIndice: string;
    couverturePct: number;
    couvertureMinimalePct: number;
    mesurePartielle: boolean;
    synthese: SyntheseDto;
    alertes: AlerteDto[];
    objectifs: ObjectifSituationDto[];
    indicateurs: IndicateurSituationDto[];
    courbeIndice: PointDIndiceDto[];
    series: SerieDto[];
}

// ─── Détail calcul de l'indice ────────────────────────────────────────────────

export interface LigneIndiceDto {
    indicateurId: string;
    code: string;
    intitule: string;
    poids: number;
    statut: StatutDto;
    points: number | null;
    exclu: boolean;
}

export interface DetailIndiceDto {
    fenetre: FenetreDto;
    indice: number | null;
    couverturePct: number;
    couvertureMinimalePct: number;
    formule: string;
    lignes: LigneIndiceDto[];
}

// ─── Évaluation ───────────────────────────────────────────────────────────────

export interface EvaluationDto {
    periodeId: string;
    debut: string;
    fin: string;
    valeur: number | null;
    ecart: number | null;
    tauxAtteinte: number | null;
    tendance: Tendance | null;
    progression: boolean | null;
    statut: StatutDto;
    periodesSousSeuil: number;
    degradationsConsecutives: number;
}

// ─── Objectif ─────────────────────────────────────────────────────────────────

export interface ObjectifDto {
    id: string;
    code: string;
    intitule: string;
    description: string | null;
    structureId: string;
    exerciceId: string;
    exerciceLibelle: string;
    typeObjectifId: string;
    typeObjectifLibelle: string;
    objectifParentId: string | null;
    objectifParentCode: string | null;
    responsableId: string | null;
    dateDebut: string | null;
    dateFin: string | null;
    actif: boolean;
    nbIndicateurs: number;
}

export interface ObjectifSaisieDto {
    intitule: string;
    description?: string;
    typeObjectifId: string;
    exerciceId: string;
    objectifParentId?: string | null;
    responsableId?: string | null;
    dateDebut?: string | null;
    dateFin?: string | null;
}

export interface ObjectifDetailDto {
    objectif: ObjectifDto;
    indicateurs: IndicateurDto[];
}

// ─── Indicateur ───────────────────────────────────────────────────────────────

export interface IndicateurDto {
    id: string;
    code: string;
    intitule: string;
    definition: string | null;
    modeCalcul: string | null;
    sourceDonnees: string | null;
    objectifId: string;
    objectifCode: string;
    structureId: string;
    uniteMesureId: string;
    uniteSymbole: string;
    sens: SensPerformance;
    frequence: FrequenceMesure;
    poids: number;
    origine: OrigineDonnee;
    cible: number;
    seuilCritique: number;
    delaiSaisieJours: number | null;
    preuveObligatoire: boolean;
    responsableMesureId: string | null;
    actif: boolean;
    dateActivation: string | null;
    dateDesactivation: string | null;
    motifDesactivation: string | null;
    /** Après le pilote, une autorité (SG, DG…) confirme les résultats. */
    doubleValidation: boolean;
    autoriteValidationId: string | null;
}

export interface IndicateurSaisieDto {
    intitule: string;
    definition?: string;
    modeCalcul?: string;
    sourceDonnees?: string;
    objectifId: string;
    uniteMesureId: string;
    sens: SensPerformance;
    frequence: FrequenceMesure;
    poids: number;
    origine: OrigineDonnee;
    cible: number;
    seuilCritique: number;
    delaiSaisieJours?: number | null;
    preuveObligatoire: boolean;
    responsableMesureId?: string | null;
    dateActivation?: string | null;
    doubleValidation?: boolean;
    /** Obligatoire si double validation ; ne peut pas être le pilote. */
    autoriteValidationId?: string | null;
}

export interface IndicateurDetailDto {
    indicateur: IndicateurDto;
    periodes: PeriodeMesureDto[];
}

export interface DesactivationSaisieDto {
    dateArret: string;
    motif: string;
}

// ─── Période de mesure ────────────────────────────────────────────────────────

export interface PeriodeMesureDto {
    id: string;
    libelle: string;
    dateDebut: string;
    dateFin: string;
    dateEcheance: string;
}

export interface PeriodeASaisirDto {
    periodeId: string;
    libelle: string;
    dateDebut: string;
    dateFin: string;
    dateEcheance: string;
    enRetard: boolean;
    indicateurId: string;
    indicateurCode: string;
    indicateurIntitule: string;
    cible: number;
    seuilCritique: number;
    uniteSymbole: string;
    preuveObligatoire: boolean;
    valeurPrecedente: number | null;
    resultatId: string | null;
    statut: StatutResultat | null;
    motifRejet: string | null;
}

// ─── Résultat de mesure ───────────────────────────────────────────────────────

export interface ApercuDto {
    ecart: number | null;
    tauxAtteinte: number | null;
    statut: string;
}

export interface PieceDto {
    id: string;
    nom: string;
    type: string;
    dateDepot: string;
    deposeePar: string;
}

export interface ResultatDto {
    id: string;
    periodeMesureId: string;
    periodeLibelle: string;
    indicateurId: string;
    indicateurCode: string;
    indicateurIntitule: string;
    structureId: string;
    valeur: number | null;
    commentaire: string | null;
    facteursContribution: string | null;
    statut: StatutResultat;
    saisiParId: string;
    saisiParNom: string;
    dateSaisie: string;
    dateSoumission: string | null;
    valideParId: string | null;
    valideParNom: string | null;
    dateValidation: string | null;
    motifRejet: string | null;
    apercu: ApercuDto | null;
    nbPieces: number;
    numeroVersion: number;
    /** La version que cette demande de rectification remplace. */
    rectifieId: string | null;
    motifRectification: string | null;
    autoValide: boolean;
    /** Rectification demandée par le pilote : le responsable qualité décide. */
    decisionQualite: boolean;
    confirmeParNom: string | null;
    dateConfirmation: string | null;
}

export interface RectificationSaisieDto {
    valeur: number;
    motif: string;
    commentaire?: string;
    facteursContribution?: string;
}

export interface ResultatSaisieDto {
    valeur: number;
    commentaire?: string;
    facteursContribution?: string;
}

export interface ResultatDetailDto {
    resultat: ResultatDto;
    pieces: PieceDto[];
    historique: JournalDto[];
    /** Toutes les versions du résultat de la période, de la plus ancienne à la plus récente. */
    versions: ResultatDto[];
}

export interface DecisionSaisieDto {
    commentaire?: string;
}

// ─── Alerte ───────────────────────────────────────────────────────────────────

export interface AlerteDto {
    id: string;
    regle: string;
    regleLibelle: string;
    niveau: string;
    niveauLibelle: string;
    niveauCouleur: string;
    niveauRang: number;
    objetType: ObjetCible;
    objetId: string | null;
    message: string;
    actionRecommandee: string;
    dateDetection: string;
    statut: StatutAlerte;
    traiteeParNom: string | null;
    ncLieeId: string | null;
    ncLieeNumero: string | null;
}

// ─── Export ───────────────────────────────────────────────────────────────────

export interface ExportSaisieDto {
    exerciceId: string;
    fenetre: string;
    modele: ModeleRapport;
    format: FormatExport;
}

export interface ExportDto {
    id: string;
    processusId: string;
    fenetre: string;
    dateDebut: string;
    dateFin: string;
    modele: ModeleRapport;
    modeleLibelle: string;
    format: FormatExport;
    statut: StatutExport;
    nomFichier: string | null;
    tailleOctets: number | null;
    erreur: string | null;
    demandeParNom: string;
    demandeLe: string;
    genereLe: string | null;
}

// ─── Déclaration NC ───────────────────────────────────────────────────────────

export interface DeclarationNcDto {
    nonConformiteId: string;
    numeroNc: string;
    periodeLibelle: string;
    declareePar: string;
    dateDeclaration: string;
}

export interface PropositionDeNcDto {
    indicateurId: string;
    indicateurCode: string;
    processusId: string;
    processusLibelle: string;
    periodeLibelle: string;
    description: string;
    types: ChoixDto[];
    typePropose: string | null;
    gravites: ChoixDto[];
    gravitePropose: string | null;
    dejaDeclaree: DeclarationNcDto | null;
}

export interface DeclarationNcSaisieDto {
    typeNonConformiteId: string;
    niveauNonConformiteId: string;
    description: string;
    alerteId?: string;
}

// ─── Journal ──────────────────────────────────────────────────────────────────

export interface JournalDto {
    id: string;
    date: string;
    auteurId: string;
    auteurNom: string;
    entiteType: string;
    entiteId: string;
    entiteCode: string;
    action: ActionJournal;
    champ: string | null;
    ancienneValeur: string | null;
    nouvelleValeur: string | null;
}

// ─── Réglages ─────────────────────────────────────────────────────────────────

export interface ReglagesPilotageDto {
    seuilIndiceVert: number;
    seuilIndiceOrange: number;
    couvertureMinimalePct: number;
    delaiSaisieDefautJours: number;
    seuilTendancePct: number;
    nbAlertesMax: number;
}

// ─── Exercice ─────────────────────────────────────────────────────────────────

export interface ExerciceDto {
    id?: string;
    annee: number;
    libelle: string;
    dateDebut: string;
    dateFin: string;
    statut?: StatutExercice;
}

// ─── Tables de paramétrage (ParametreBaseDto + extensions) ───────────────────

export interface ParametreBaseDto {
    id?: string;
    code: string;
    libelle: string;
    description?: string;
    ordre: number;
    actif: boolean;
    systeme?: boolean;
}

export interface TypeObjectifDto extends ParametreBaseDto { [key: string]: unknown }

export interface UniteMesureDto extends ParametreBaseDto {
    symbole: string;
    nbDecimales: number;
    valeurMin: number | null;
    valeurMax: number | null;
}

export interface NiveauQualificationDto extends ParametreBaseDto {
    couleur: string;
    points: number;
    inclusDansIndice: boolean;
    rangGravite: number;
}

export interface TypeAlerteDto extends ParametreBaseDto {
    niveauAlerteId: string;
    seuil: number;
    uniteSeuil: UniteSeuil;
    actionRecommandee: string;
}

export interface NiveauAlerteDto extends ParametreBaseDto {
    couleur: string;
    rang: number;
    notifierCloche: boolean;
    notifierEmail: boolean;
}

// ─── Zone Z7 — Maîtrise du processus ─────────────────────────────────────────

export interface OngletDto<T> {
    disponible: boolean;
    message: string;
    enCours: number;
    elements: T[];
}

export interface NcDuProcessusDto {
    id: string;
    numeroReference: string;
    resume: string;
    niveauLibelle: string;
    typeLibelle: string;
    etatTraitement: string;
    statut: string;
    etape: string;
    dateDeclaration: string;
    derniereEvolution: string;
    close: boolean;
}

export interface PlanActionDuProcessusDto {
    id: string;
    nonConformiteId: string;
    numeroNc: string;
    action: string;
    responsableNom: string;
    dateEcheance: string;
    statut: string;
    soldee: boolean;
}

export interface AuditDuProcessusDto {
    id: string;
    reference: string;
    typeLibelle: string;
    dateDebutPrevue: string;
    dateFinPrevue: string;
    statut: string;
    enRetard: boolean;
    joursDeRetard: number | null;
}

export interface DemandeDocumentDuProcessusDto {
    id: string;
    type: string;
    etat: string;
    documentNumero: string;
    documentTitre: string;
    objectif: string;
    demandeurNom: string;
    dateDemande: string;
}

export interface MaitriseDto {
    processusId: string;
    plansAction: OngletDto<PlanActionDuProcessusDto>;
    nonConformites: OngletDto<NcDuProcessusDto>;
    audits: OngletDto<AuditDuProcessusDto>;
    documents: OngletDto<DemandeDocumentDuProcessusDto>;
    risquesEtOpportunites: OngletDto<unknown>;
}

// ─── Résumé notifications (badges menu + onglets) ────────────────────────────

export interface NotificationsPilotageResume {
    total: number;
    saisiesEnRetard: number;
    aValider: number;
}

// ─── Habilitations (pilotes & copilotes multi-processus) ─────────────────────

export interface HabilitationDto {
    id: string;
    utilisateurId: string;
    utilisateurNom: string;
    utilisateurEmail: string | null;
    structureId: string;
    structureLibelle: string;
    role: RoleSurLeProcessus;
    dateDebut: string;
    dateFin: string | null;
    motifFin: MotifFinHabilitation | null;
    enCours: boolean;
}

export interface NominationSaisieDto {
    utilisateurId: string;
    structureId: string;
    role: RoleSurLeProcessus;
}

export interface RemplacementSaisieDto {
    utilisateurId: string;
}

export interface ClotureSaisieDto {
    motif: MotifFinHabilitation;
}
