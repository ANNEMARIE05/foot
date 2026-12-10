/**
 * Gestion centralisée et sécurisée des messages d'erreurs.
 * Empêche l'affichage brut d'erreurs techniques backend (Hibernate, SQL, traces Java, codes 404/500, etc.)
 * sur les interfaces utilisateur, et fournit des messages propres et compréhensibles.
 */

const TECHNICAL_ERROR_PATTERNS: RegExp[] = [
  // Hibernate / JPA / Base de données
  /hibernate/i,
  /org\.hibernate/i,
  /ConstraintViolationException/i,
  /DataIntegrityViolationException/i,
  /EntityNotFoundException/i,
  /LazyInitializationException/i,
  /TransactionSystemException/i,
  /could not execute statement/i,
  /sql[_\s]?exception/i,
  /jdbc/i,
  /psql/i,
  /mysql/i,
  /postgres/i,
  /deadlock/i,
  /unique constraint/i,
  /foreign key/i,
  /duplicate key/i,
  /bad sql grammar/i,
  /syntax error at or near/i,
  /relation .* does not exist/i,
  /column .* does not exist/i,

  // Spring & Runtime Java
  /org\.springframework/i,
  /java\.lang\./i,
  /NullPointerException/i,
  /IllegalArgumentException/i,
  /ClassCastException/i,
  /IndexOutOfBoundsException/i,
  /NoSuchMethod/i,
  /ClassNotFound/i,
  /nested exception is/i,
  /stack\s?trace/i,
  /\bat (?:com|org|java|io|net)\.[a-zA-Z0-9_.]+\(/i,
  /whitelabel error page/i,
  /this application has no explicit mapping for \/error/i,
  /cannot deserialize/i,
  /json parse error/i,

  // Balises HTML (pages d'erreur Spring/Nginx par défaut)
  /<!doctype\s+html/i,
  /<html[\s>]/i,
  /<body[\s>]/i,

  // Codes HTTP bruts ou génériques
  /\b500\s+(?:internal\s+server\s+error|erreur\s+interne)\b/i,
  /\binternal\s+server\s+error\b/i,
  /\bbad\s+gateway\b/i,
  /\bgateway\s+timeout\b/i,
  /\bservice\s+unavailable\b/i,
  /\berreur(?:\s+http)?\s+[45]\d\d\b/i,
  /\bstatus\s+code\s+[45]\d\d\b/i,
  /\b404\s+not\s+found\b/i,
  /^not\s+found$/i,

  // Erreurs réseau et connectivité brutes
  /failed to fetch/i,
  /networkerror/i,
  /network request failed/i,
  /fetch failed/i,
  /econnrefused/i,
  /econnreset/i,
  /etimedout/i,
  /err_connection/i,
  /socket hang up/i,
];

/**
 * Vérifie si un message d'erreur contient des détails techniques ou sensibles
 * qui ne doivent jamais être présentés à l'utilisateur final.
 */
export function isTechnicalError(message: unknown): boolean {
  if (typeof message !== 'string') return false;
  const trimmed = message.trim();
  if (!trimmed) return false;
  return TECHNICAL_ERROR_PATTERNS.some((pattern) => pattern.test(trimmed));
}

/**
 * Vérifie si l'erreur correspond à un problème de connectivité réseau / hors-ligne.
 */
export function isNetworkError(message: unknown, status?: number): boolean {
  if (status === 0) return true;
  if (typeof message !== 'string') return false;
  return (
    /failed to fetch/i.test(message) ||
    /networkerror/i.test(message) ||
    /fetch failed/i.test(message) ||
    /econnrefused/i.test(message) ||
    /connexion/i.test(message) && /impossible|erreur/i.test(message)
  );
}

/**
 * Messages propres et sécurisés par code de statut HTTP.
 */
export const USER_FRIENDLY_HTTP_MESSAGES: Record<number, string> = {
  0: 'Erreur de connexion. Veuillez vérifier votre connexion internet et réessayer plus tard.',
  400: 'Les informations fournies sont invalides. Veuillez vérifier votre saisie.',
  401: 'Votre session a expiré ou vous n’êtes pas connecté. Veuillez vous reconnecter.',
  403: 'Accès refusé. Vous n’avez pas l’autorisation d’effectuer cette action.',
  404: 'La ressource demandée est introuvable ou n’est plus disponible.',
  408: 'Le serveur met trop de temps à répondre. Veuillez réessayer plus tard.',
  409: 'Une opération concurrente a modifié ces données. Veuillez actualiser la page et réessayer.',
  422: 'Certaines informations renseignées sont incorrectes. Veuillez vérifier votre formulaire.',
  429: 'Trop de requêtes effectuées. Veuillez patienter un instant avant de réessayer.',
  500: 'Une erreur est survenue sur nos serveurs. Veuillez réessayer plus tard.',
  502: 'Le service est temporairement indisponible. Veuillez réessayer dans quelques instants.',
  503: 'Le service est momentanément en maintenance. Veuillez réessayer plus tard.',
  504: 'Le serveur met trop de temps à répondre. Veuillez réessayer plus tard.',
};

const DEFAULT_SERVER_ERROR = 'Une erreur est survenue sur nos serveurs. Veuillez réessayer plus tard.';
const DEFAULT_CLIENT_ERROR = 'Une erreur est survenue lors du traitement de votre demande. Veuillez vérifier vos informations et réessayer.';
const DEFAULT_NETWORK_ERROR = 'Erreur de connexion. Veuillez vérifier votre connexion internet et réessayer plus tard.';
const DEFAULT_GENERIC_ERROR = 'Une erreur inattendue est survenue. Veuillez réessayer plus tard.';

/**
 * Nettoie et transforme un message d'erreur brut en message clair pour l'utilisateur.
 * Si le message d'origine est un message métier légitime (ex: "Mot de passe incorrect"),
 * il est conservé. S'il contient des détails techniques (Hibernate, SQL, etc.), il est masqué.
 */
export function sanitizeErrorMessage(rawMessage: unknown, status?: number): string {
  // Statut réseau / timeout explicite
  if (status === 0) {
    return DEFAULT_NETWORK_ERROR;
  }

  // Erreurs serveurs 5xx : toujours un message propre, jamais de fuite interne
  if (typeof status === 'number' && status >= 500) {
    return USER_FRIENDLY_HTTP_MESSAGES[status] || DEFAULT_SERVER_ERROR;
  }

  // 404 : message propre
  if (status === 404) {
    return USER_FRIENDLY_HTTP_MESSAGES[404];
  }

  // Si on a un texte brut
  if (typeof rawMessage === 'string') {
    const trimmed = rawMessage.trim();

    // Détecter un message technique
    if (isTechnicalError(trimmed)) {
      if (typeof status === 'number' && USER_FRIENDLY_HTTP_MESSAGES[status]) {
        return USER_FRIENDLY_HTTP_MESSAGES[status];
      }
      if (typeof status === 'number' && status >= 400 && status < 500) {
        return DEFAULT_CLIENT_ERROR;
      }
      return DEFAULT_SERVER_ERROR;
    }

    // Détecter un message réseau brut
    if (isNetworkError(trimmed)) {
      return DEFAULT_NETWORK_ERROR;
    }

    // Message métier valide et propre
    if (trimmed && !/^erreur(?:\s+http)?\s+\d+$/i.test(trimmed)) {
      return trimmed;
    }
  }

  // Si aucun message propre n'est trouvé, se rabattre sur le statut HTTP
  if (typeof status === 'number' && USER_FRIENDLY_HTTP_MESSAGES[status]) {
    return USER_FRIENDLY_HTTP_MESSAGES[status];
  }

  return DEFAULT_GENERIC_ERROR;
}

/**
 * Extrait et assainit le message d'une erreur quelconque (Error, ApiError, string, objet, etc.).
 */
export function getFriendlyErrorMessage(error: unknown, fallback?: string): string {
  if (!error) {
    return fallback || DEFAULT_GENERIC_ERROR;
  }

  let status: number | undefined;
  let candidate: string | undefined;

  if (typeof error === 'object' && error !== null) {
    const errorObj = error as { status?: number; message?: string; name?: string };
    if (typeof errorObj.status === 'number') {
      status = errorObj.status;
    }
    if (typeof errorObj.message === 'string') {
      candidate = errorObj.message;
    }
  } else if (typeof error === 'string') {
    candidate = error;
  }

  // Traiter les erreurs d'abandon / timeout JS
  if (error instanceof Error) {
    if (error.name === 'AbortError' || error.name === 'TimeoutError' || /timed out|timeout/i.test(error.message)) {
      return 'Le serveur met trop de temps à répondre. Veuillez réessayer plus tard.';
    }
  }

  const sanitized = sanitizeErrorMessage(candidate, status);
  if (sanitized === DEFAULT_GENERIC_ERROR && fallback) {
    return fallback;
  }
  return sanitized;
}
