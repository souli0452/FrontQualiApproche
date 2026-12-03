import { UrlConfig } from '@core/services/url-config';
import { FormGroupColumn, TableColumn } from '../../../../../models/generique.model';
import { UniteSeuil } from '../../../models/pilotage.enums';

export interface OptionPilotage {
    label: string;
    value: any;
}

export type CleListeParametragePilotage =
    | 'types-objectif'
    | 'unites-mesure'
    | 'niveaux-qualification'
    | 'types-alerte'
    | 'niveaux-alerte';

export interface ListeParametragePilotage {
    cle: CleListeParametragePilotage;
    titre: string;
    sousTitre: string;
    boutonNouveau: string;
    formHeader: string;
    formLongDescription: string;
    url: string;
    champLibelle: string;
    formCols: FormGroupColumn[];
    tableCols: TableColumn[];
    detailCols: FormGroupColumn[];
    valeursParDefaut: Record<string, any>;
    /** Listes déroulantes du formulaire : champ → clé des options. */
    listes?: Record<string, string>;
    /** Enrichissement d'une ligne pour l'affichage tableau / détail. */
    enrichir?: (ligne: any, options: Record<string, OptionPilotage[]>) => any;
}

const PARAM_BASE = `${UrlConfig.PILOTAGE_BASE_URL}/parametrage`;

const CHAMP_ID: FormGroupColumn = {
    field: 'id',
    label: '',
    header: 'Id',
    type: 'string',
    visible: false,
    required: false
};

const CHAMPS_COMMUNS_DEBUT: FormGroupColumn[] = [
    CHAMP_ID,
    {
        field: 'code',
        header: 'Code',
        placeholder: 'Ex : CODE',
        type: 'string',
        visible: true,
        required: true,
        class: 'md:col-6'
    },
    {
        field: 'ordre',
        header: 'Ordre',
        type: 'number',
        min: 0,
        visible: true,
        required: false,
        class: 'md:col-6'
    },
    {
        field: 'libelle',
        header: 'Libellé',
        placeholder: "Libellé de l'élément",
        type: 'string',
        visible: true,
        required: true
    },
    {
        field: 'description',
        header: 'Description',
        placeholder: 'Description optionnelle…',
        type: 'text',
        visible: true,
        required: false
    }
];

const CHAMP_ACTIF: FormGroupColumn = {
    field: 'actif',
    header: 'Actif',
    type: 'boolean',
    visible: true,
    required: false
};

export const UNITES_SEUIL_OPTIONS: OptionPilotage[] = [
    { label: 'Périodes', value: UniteSeuil.PERIODES },
    { label: 'Jours', value: UniteSeuil.JOURS }
];

const libelleDe = (options: OptionPilotage[] | undefined, valeur: any): string =>
    options?.find(o => o.value === valeur)?.label ?? (valeur ? String(valeur) : '—');

export const LISTES_PARAMETRAGE_PILOTAGE: ListeParametragePilotage[] = [
    {
        cle: 'types-objectif',
        titre: "Types d'objectif",
        sousTitre: "Catégories d'objectifs de pilotage proposées lors de la définition des objectifs processus.",
        boutonNouveau: "Nouveau type d'objectif",
        formHeader: "Création et mise à jour d'un type d'objectif",
        formLongDescription: "Définissez les catégories permettant de classer les objectifs de pilotage (stratégique, opérationnel, conformité…).",
        url: `${PARAM_BASE}/types-objectif`,
        champLibelle: 'libelle',
        formCols: [...CHAMPS_COMMUNS_DEBUT, CHAMP_ACTIF],
        tableCols: [
            { field: 'code', header: 'Code', type: 'badge', width: '9rem', filter: true },
            { field: 'libelle', header: 'Libellé', type: 'string', filter: true },
            { field: 'description', header: 'Description', type: 'string' },
            { field: 'ordre', header: 'Ordre', type: 'number', width: '7rem', align: 'center' },
            { field: 'actif', header: 'Statut', type: 'boolean', labelTrue: 'Actif', labelFalse: 'Inactif', width: '8rem' }
        ],
        detailCols: [
            { field: 'code', header: 'Code' },
            { field: 'libelle', header: 'Libellé' },
            { field: 'description', header: 'Description' },
            { field: 'ordre', header: 'Ordre' },
            { field: 'actif', header: 'Actif', type: 'boolean' },
            { field: 'systeme', header: 'Élément système', type: 'boolean' }
        ],
        valeursParDefaut: { ordre: 0, actif: true }
    },
    {
        cle: 'unites-mesure',
        titre: 'Unités de mesure',
        sousTitre: 'Unités utilisées pour exprimer les valeurs, cibles et seuils des indicateurs.',
        boutonNouveau: 'Nouvelle unité',
        formHeader: "Création et mise à jour d'une unité de mesure",
        formLongDescription: "Configurez le symbole, le nombre de décimales et les bornes optionnelles de chaque unité de mesure.",
        url: `${PARAM_BASE}/unites-mesure`,
        champLibelle: 'libelle',
        formCols: [
            ...CHAMPS_COMMUNS_DEBUT,
            {
                field: 'symbole',
                header: 'Symbole',
                placeholder: '%, kg, h, j…',
                type: 'string',
                visible: true,
                required: true,
                class: 'md:col-6'
            },
            {
                field: 'nbDecimales',
                header: 'Décimales',
                type: 'number',
                min: 0,
                max: 6,
                visible: true,
                required: false,
                class: 'md:col-6'
            },
            {
                field: 'valeurMin',
                header: 'Valeur min',
                type: 'number',
                min: -999999999,
                visible: true,
                required: false,
                class: 'md:col-6'
            },
            {
                field: 'valeurMax',
                header: 'Valeur max',
                type: 'number',
                min: -999999999,
                visible: true,
                required: false,
                class: 'md:col-6'
            },
            CHAMP_ACTIF
        ],
        tableCols: [
            { field: 'code', header: 'Code', type: 'badge', width: '8rem', filter: true },
            { field: 'libelle', header: 'Libellé', type: 'string', filter: true },
            { field: 'symbole', header: 'Symbole', type: 'string', width: '8rem', align: 'center' },
            { field: 'nbDecimales', header: 'Décimales', type: 'number', width: '8rem', align: 'center' },
            { field: 'ordre', header: 'Ordre', type: 'number', width: '6rem', align: 'center' },
            { field: 'actif', header: 'Statut', type: 'boolean', labelTrue: 'Actif', labelFalse: 'Inactif', width: '8rem' }
        ],
        detailCols: [
            { field: 'code', header: 'Code' },
            { field: 'libelle', header: 'Libellé' },
            { field: 'symbole', header: 'Symbole' },
            { field: 'nbDecimales', header: 'Décimales' },
            { field: 'valeurMin', header: 'Valeur min' },
            { field: 'valeurMax', header: 'Valeur max' },
            { field: 'description', header: 'Description' },
            { field: 'ordre', header: 'Ordre' },
            { field: 'actif', header: 'Actif', type: 'boolean' }
        ],
        valeursParDefaut: { ordre: 0, actif: true, nbDecimales: 2 }
    },
    {
        cle: 'niveaux-qualification',
        titre: 'Niveaux de qualification',
        sousTitre: "Niveaux de performance utilisés pour qualifier les indicateurs et calculer l'indice du processus.",
        boutonNouveau: 'Nouveau niveau',
        formHeader: "Création et mise à jour d'un niveau de qualification",
        formLongDescription: "Chaque niveau porte une couleur, un nombre de points et un rang de gravité utilisés dans le calcul de l'indice global.",
        url: `${PARAM_BASE}/niveaux-qualification`,
        champLibelle: 'libelle',
        formCols: [
            ...CHAMPS_COMMUNS_DEBUT,
            {
                field: 'couleur',
                header: 'Couleur',
                type: 'color',
                visible: true,
                required: true,
                class: 'md:col-6'
            },
            {
                field: 'points',
                header: 'Points',
                type: 'number',
                min: 0,
                visible: true,
                required: false,
                class: 'md:col-6'
            },
            {
                field: 'rangGravite',
                header: 'Rang de gravité',
                type: 'number',
                min: 1,
                visible: true,
                required: false,
                class: 'md:col-6'
            },
            {
                field: 'inclusDansIndice',
                header: "Inclus dans le calcul de l'indice",
                type: 'boolean',
                visible: true,
                required: false,
                class: 'md:col-6'
            },
            CHAMP_ACTIF
        ],
        tableCols: [
            { field: 'code', header: 'Code', type: 'badge', width: '9rem', filter: true },
            { field: 'couleur', header: 'Couleur', type: 'color', width: '6rem' },
            { field: 'libelle', header: 'Libellé', type: 'string', filter: true },
            { field: 'points', header: 'Points', type: 'number', width: '7rem', align: 'center' },
            { field: 'rangGravite', header: 'Gravité', type: 'number', width: '7rem', align: 'center' },
            { field: 'inclusDansIndice', header: 'Indice', type: 'boolean', labelTrue: 'Inclus', labelFalse: 'Exclu', width: '8rem' },
            { field: 'actif', header: 'Statut', type: 'boolean', labelTrue: 'Actif', labelFalse: 'Inactif', width: '8rem' }
        ],
        detailCols: [
            { field: 'code', header: 'Code' },
            { field: 'libelle', header: 'Libellé' },
            { field: 'couleur', header: 'Couleur', type: 'color' },
            { field: 'points', header: 'Points' },
            { field: 'rangGravite', header: 'Rang de gravité' },
            { field: 'inclusDansIndice', header: "Inclus dans l'indice", type: 'boolean' },
            { field: 'description', header: 'Description' },
            { field: 'ordre', header: 'Ordre' },
            { field: 'actif', header: 'Actif', type: 'boolean' }
        ],
        valeursParDefaut: { ordre: 0, actif: true, couleur: '#6b7280', points: 0, rangGravite: 1, inclusDansIndice: true }
    },
    {
        cle: 'types-alerte',
        titre: "Types d'alerte",
        sousTitre: 'Règles de déclenchement automatique des alertes de pilotage et actions recommandées.',
        boutonNouveau: "Nouveau type d'alerte",
        formHeader: "Création et mise à jour d'un type d'alerte",
        formLongDescription: "Associez un niveau de criticité, un seuil de déclenchement et une action recommandée à chaque type d'alerte.",
        url: `${PARAM_BASE}/types-alerte`,
        champLibelle: 'libelle',
        formCols: [
            ...CHAMPS_COMMUNS_DEBUT,
            {
                field: 'niveauAlerteId',
                header: "Niveau d'alerte",
                placeholder: 'Sélectionner un niveau',
                type: 'dropdown',
                visible: true,
                required: true,
                class: 'md:col-6'
            },
            {
                field: 'seuil',
                header: 'Seuil',
                type: 'number',
                min: 1,
                visible: true,
                required: false,
                class: 'md:col-6'
            },
            {
                field: 'uniteSeuil',
                header: 'Unité du seuil',
                placeholder: 'Sélectionner une unité',
                type: 'dropdown',
                visible: true,
                required: false,
                class: 'md:col-6'
            },
            {
                field: 'actionRecommandee',
                header: 'Action recommandée',
                placeholder: "Action à entreprendre lorsque l'alerte se déclenche",
                type: 'string',
                visible: true,
                required: false
            },
            CHAMP_ACTIF
        ],
        tableCols: [
            { field: 'code', header: 'Code', type: 'badge', width: '8rem', filter: true },
            { field: 'libelle', header: 'Libellé', type: 'string', filter: true },
            { field: 'niveauAlerteLibelle', header: 'Niveau', type: 'string', width: '11rem' },
            { field: 'seuilAffiche', header: 'Seuil', type: 'string', width: '10rem' },
            { field: 'actif', header: 'Statut', type: 'boolean', labelTrue: 'Actif', labelFalse: 'Inactif', width: '8rem' }
        ],
        detailCols: [
            { field: 'code', header: 'Code' },
            { field: 'libelle', header: 'Libellé' },
            { field: 'niveauAlerteLibelle', header: "Niveau d'alerte" },
            { field: 'seuilAffiche', header: 'Seuil' },
            { field: 'actionRecommandee', header: 'Action recommandée' },
            { field: 'description', header: 'Description' },
            { field: 'ordre', header: 'Ordre' },
            { field: 'actif', header: 'Actif', type: 'boolean' }
        ],
        valeursParDefaut: { ordre: 0, actif: true, seuil: 1, uniteSeuil: UniteSeuil.PERIODES },
        listes: { niveauAlerteId: 'niveauxAlerte', uniteSeuil: 'unitesSeuil' },
        enrichir: (l, opts) => ({
            ...l,
            niveauAlerteLibelle: l.niveauAlerteLibelle || libelleDe(opts['niveauxAlerte'], l.niveauAlerteId),
            seuilAffiche: l.seuil != null
                ? `${l.seuil} ${l.uniteSeuil === UniteSeuil.JOURS ? 'jour(s)' : 'période(s)'}`
                : '—'
        })
    },
    {
        cle: 'niveaux-alerte',
        titre: "Niveaux d'alerte",
        sousTitre: 'Niveaux de criticité des alertes et canaux de notification (cloche, e-mail).',
        boutonNouveau: "Nouveau niveau d'alerte",
        formHeader: "Création et mise à jour d'un niveau d'alerte",
        formLongDescription: "Définissez la couleur, le rang de criticité et les canaux de notification activés pour chaque niveau d'alerte.",
        url: `${PARAM_BASE}/niveaux-alerte`,
        champLibelle: 'libelle',
        formCols: [
            ...CHAMPS_COMMUNS_DEBUT,
            {
                field: 'couleur',
                header: 'Couleur',
                type: 'color',
                visible: true,
                required: true,
                class: 'md:col-6'
            },
            {
                field: 'rang',
                header: 'Rang',
                type: 'number',
                min: 1,
                visible: true,
                required: false,
                class: 'md:col-6'
            },
            {
                field: 'notifierCloche',
                header: 'Notification cloche',
                type: 'boolean',
                visible: true,
                required: false,
                class: 'md:col-6'
            },
            {
                field: 'notifierEmail',
                header: 'Notification e-mail',
                type: 'boolean',
                visible: true,
                required: false,
                class: 'md:col-6'
            },
            CHAMP_ACTIF
        ],
        tableCols: [
            { field: 'code', header: 'Code', type: 'badge', width: '9rem', filter: true },
            { field: 'couleur', header: 'Couleur', type: 'color', width: '6rem' },
            { field: 'libelle', header: 'Libellé', type: 'string', filter: true },
            { field: 'rang', header: 'Rang', type: 'number', width: '6rem', align: 'center' },
            { field: 'notifierCloche', header: 'Cloche', type: 'boolean', labelTrue: 'Oui', labelFalse: 'Non', width: '7rem' },
            { field: 'notifierEmail', header: 'E-mail', type: 'boolean', labelTrue: 'Oui', labelFalse: 'Non', width: '7rem' },
            { field: 'actif', header: 'Statut', type: 'boolean', labelTrue: 'Actif', labelFalse: 'Inactif', width: '8rem' }
        ],
        detailCols: [
            { field: 'code', header: 'Code' },
            { field: 'libelle', header: 'Libellé' },
            { field: 'couleur', header: 'Couleur', type: 'color' },
            { field: 'rang', header: 'Rang' },
            { field: 'notifierCloche', header: 'Notification cloche', type: 'boolean' },
            { field: 'notifierEmail', header: 'Notification e-mail', type: 'boolean' },
            { field: 'description', header: 'Description' },
            { field: 'ordre', header: 'Ordre' },
            { field: 'actif', header: 'Actif', type: 'boolean' }
        ],
        valeursParDefaut: { ordre: 0, actif: true, couleur: '#6b7280', rang: 1, notifierCloche: true, notifierEmail: false }
    }
];
