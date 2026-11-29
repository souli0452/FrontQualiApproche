import { environment } from '../../../environments/environment';

export const SERVICE_PREFIX = environment.apiUrl;
export const PLANIFICATION_SERVICE = `${SERVICE_PREFIX}/planification-service/api/v1`;

export const AMELIORATION_SERVICE = `${SERVICE_PREFIX}/amelioration-service/api/v1`;
export const REFERENTIEL_SERVICE = `${SERVICE_PREFIX}/referentiel-service/api/v1`;
export const USER_SERVICE = `${SERVICE_PREFIX}/user-service/api/v1`;
export const EVALUATION_SERVICE = `${SERVICE_PREFIX}/evaluation-service/api/v1`;
export const SUPPORT_SERVICE = `${SERVICE_PREFIX}/support-service/api/v1`;
export const WORKFLOW_SERVICE = `${SERVICE_PREFIX}/workflow-service/api/v1`;
export const IA_SERVICE = `${SERVICE_PREFIX}/ia-service/api/v1`;

export class UrlConfig {
    // Amelioration Service
    static readonly RECLAMATION_ROOT_URL = `${AMELIORATION_SERVICE}/reclamation`;
    static readonly ACTION_CORRECTIVE_PREVENTIVE_ROOT_URL = `${AMELIORATION_SERVICE}/action-corrective`;
    static readonly NON_CONFORMITE_ROOT_URL = `${AMELIORATION_SERVICE}/non-conformite`;
    static readonly PLAN_ACTION_ROOT_URL = `${AMELIORATION_SERVICE}/plan-action`;
    static readonly RISQUE_ROOT_URL = `${AMELIORATION_SERVICE}/risque`;
    static readonly TYPE_NON_CONFORMITE_ROOT_URL = `${AMELIORATION_SERVICE}/type-non-conformite`;
    static readonly NIVEAU_NON_CONFORMITE_ROOT_URL = `${AMELIORATION_SERVICE}/niveau/non-conformite`;
    static readonly ACTION_NON_CONFORMITE_ROOT_URL = `${AMELIORATION_SERVICE}/actions`;

    // Demandes de modification et de suppression de document (support-service).
    static readonly DEMANDE_DOCUMENT_ROOT_URL = `${SUPPORT_SERVICE}/demandes-document`;

    // Referentiel Service
    static readonly PRESTATAIRE_ROOT_URL = `${REFERENTIEL_SERVICE}/prestataire`;
    static readonly FOURNISSEUR_ROOT_URL = `${REFERENTIEL_SERVICE}/fournisseur`;
    static readonly DEPARTEMENT_ROOT_URL = `${REFERENTIEL_SERVICE}/departement`;
    static readonly TYPE_PROCESSUS_ROOT_URL = `${REFERENTIEL_SERVICE}/type-processus`;
    static readonly PRODUIT_ROOT_URL = `${REFERENTIEL_SERVICE}/produit`;
    static readonly Exigence_ROOT_URL = `${REFERENTIEL_SERVICE}/exigence`;
    static readonly FORMATION_ROOT_URL = `${REFERENTIEL_SERVICE}/formation`;
    // Réglages clé/valeur de l'organisation : ils ont remplacé la configuration globale, dont les
    // trois champs étaient figés dans le code.
    static readonly PARAMETRE_ROOT_URL = `${REFERENTIEL_SERVICE}/parametres`;
    // Référentiels du module documentaire : priorité et niveau de confidentialité d'un document.
    static readonly DOMAINE_APPLICATION_ROOT_URL = `${REFERENTIEL_SERVICE}/domaines-application`;
    static readonly PRIORITE_DOCUMENT_ROOT_URL = `${REFERENTIEL_SERVICE}/priorites-document`;
    static readonly NIVEAU_CONFIDENTIALITE_ROOT_URL = `${REFERENTIEL_SERVICE}/niveaux-confidentialite`;
    static readonly REGLEMENTATION_ROOT_URL = `${REFERENTIEL_SERVICE}/reglementation`;

    // Evaluation Service
    static readonly CRITERE_EVALUATION_ROOT_URL = `${EVALUATION_SERVICE}/critere-evaluation`;
    static readonly AUDIT_ROOT_URL = `${EVALUATION_SERVICE}/audits`;
    static readonly AUDIT_AUDITEURS_URL = `${EVALUATION_SERVICE}/auditeurs`;
    static readonly AUDIT_CONSTATS_URL = `${EVALUATION_SERVICE}/constats`;
    static readonly AUDIT_CHECKLISTS_URL = `${EVALUATION_SERVICE}/checklists-audit`;
    static readonly AUDIT_TYPES_AUDIT_URL = `${EVALUATION_SERVICE}/types-audit`;
    static readonly AUDIT_TYPES_CONSTAT_URL = `${EVALUATION_SERVICE}/types-constat`;
    // Paramétrage partagé de l'audit, dans referentiel-service (borné à la direction)
    static readonly AUDIT_SITES_URL = `${REFERENTIEL_SERVICE}/sites`;
    static readonly AUDIT_CRITERES_EVAL_AUDITEUR_URL = `${REFERENTIEL_SERVICE}/criteres-evaluation-auditeur`;
    static readonly AUDIT_NIVEAUX_EVAL_AUDITEUR_URL = `${REFERENTIEL_SERVICE}/niveaux-evaluation-auditeur`;
    static readonly AUDIT_REGLES_NOTIF_URL = `${EVALUATION_SERVICE}/regles-notification-audit`;
    static readonly AUDIT_CODIFICATIONS_URL = `${EVALUATION_SERVICE}/codifications-document`;
    static readonly AUDIT_REGLES_ECARTS_RQAPBF_URL = `${EVALUATION_SERVICE}/regles-ecarts-rqapbf`;
    static readonly AUDIT_TRANCHES_SCORE_RQAPBF_URL = `${EVALUATION_SERVICE}/tranches-score-rqapbf`;
    static readonly AUDIT_EVALUATIONS_RQAPBF_URL = `${EVALUATION_SERVICE}/evaluations-rqapbf`;
    static readonly AUDIT_EVALUATIONS_AUDITEUR_URL = `${EVALUATION_SERVICE}/evaluations-auditeur`;
    static readonly AUDIT_REFERENTIEL_RQAPBF_URL = `${EVALUATION_SERVICE}/referentiel-rqapbf`;

    // Support Service (Gestion Documentaire QMS)
    static readonly QMS_DOCUMENT_ROOT_URL = `${SUPPORT_SERVICE}/qms/documents`;
    static readonly QMS_DOCUMENT_TYPE_ROOT_URL = `${SUPPORT_SERVICE}/qms/document-types`;
    static readonly WORKFLOW_ROOT_URL = `${WORKFLOW_SERVICE}/workflows`;
    static readonly WORKFLOW_STEP_TEMPLATE_ROOT_URL = `${SUPPORT_SERVICE}/workflow-step-templates`;

    /**
     * Foire aux questions — un référentiel de l'application, servi par referentiel-service.
     * L'assistant IA en est un lecteur parmi d'autres, il ne la détient pas.
     */
    static readonly FAQ_ROOT_URL = `${REFERENTIEL_SERVICE}/faq`;

    // IA Service (Assistant rédactionnel)
    static readonly IA_ASSISTANCE_URL = `${IA_SERVICE}/ia/assistance`;
    static IA_SUGGESTION_VERDICT_URL(id: string): string {
        return `${IA_SERVICE}/ia/suggestions/${id}/verdict`;
    }
    static readonly IA_CONVERSATION_URL = `${IA_SERVICE}/ia/conversation`;
    static readonly IA_CONVERSATIONS_URL = `${IA_SERVICE}/ia/conversations`;
    static IA_CONVERSATION_PAR_ID_URL(id: string): string {
        return `${IA_SERVICE}/ia/conversations/${id}`;
    }
    static readonly IA_QUESTIONS_URL = `${IA_SERVICE}/ia/questions`;
    static IA_QUESTION_URL(code: string): string {
        return `${IA_SERVICE}/ia/questions/${code}`;
    }

    // Planification Service — Module Pilotage par processus (M15)
    static readonly PILOTAGE_BASE_URL = `${PLANIFICATION_SERVICE}/pilotage`;

    // Workflow Service
    static readonly WORKFLOW_DEFINITION_URL = `${WORKFLOW_SERVICE}/workflows`;
    static readonly EMAIL_TEMPLATE_URL = `${WORKFLOW_SERVICE}/email-templates`;

    // User Service (Authentification et Utilisateurs)
    static readonly LOGIN_URL = `${USER_SERVICE}/login`;
    static readonly LOGOUT_URL = `${USER_SERVICE}/logout`;
    static readonly REFRESH_TOKEN_URL = `${USER_SERVICE}/refresh`;
    static readonly USERS_URL = `${USER_SERVICE}/users`;
    static readonly ROLE_URL = `${USER_SERVICE}/roles`;
    static readonly APP_ROLE_URL = `${USER_SERVICE}/app-roles`;
    static readonly USERS_BY_ID_URL = `${USER_SERVICE}/user-by-id`;
    static readonly USER = `${USER_SERVICE}/me`;
    static readonly USERS_BY_STRUCTURE_URL = `${USER_SERVICE}/users/{structureId}`;
    static readonly RESET_PASSWORD_URL = `${USER_SERVICE}/users/reset-password`;
    static readonly INITIATE_RESET_PASSWORD_URL = `${USER_SERVICE}/initiate-reset-pwd`;
    static readonly CHANGE_STATUS_URL = `${USER_SERVICE}/users/change-status`;
    static readonly VERIFY_EMAIL_URL = `${USER_SERVICE}/verify-email`;
    static readonly IS_EMAIL_VERIFIED_URL = `${USER_SERVICE}/is-email-verified`;
    static readonly REINITIALIZE_PASSWORD_URL = `${USER_SERVICE}/reinitialize-pwd`;
    static readonly UPDATE_PASSWORD_URL = `${USER_SERVICE}/update-pwd`;
}

export { UrlConfig as QualiUrlConfig };
