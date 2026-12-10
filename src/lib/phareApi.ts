/**
 * DTO back-office phare (routes /api/v1/phare/*).
 * Non utilisées par le front-office public ; modèle strict aligné sur l’API.
 */

export type PhareOffreType = 'EVENEMENT' | 'MATCH';

export type PhareNiveau = 'STANDARD' | 'A_LA_UNE' | 'PHARE';

export type PhareStatutValidation =
  | 'BROUILLON'
  | 'EN_ATTENTE'
  | 'VALIDE'
  | 'REJETE'
  | 'RETIRE';

export interface PhareConfigResponse {
  id: string;
  offreType: PhareOffreType;
  evenementId: string | null;
  matchId: string | null;
  niveau: PhareNiveau;
  statutValidation: PhareStatutValidation;
  dateDebutMiseEnAvant?: string | null;
  dateFinMiseEnAvant?: string | null;
  ordreAffichage?: number | null;
  heroTitre?: string | null;
  heroAccroche?: string | null;
  heroCtaLabel?: string | null;
  heroCtaUrl?: string | null;
  heroVisuelPath?: string | null;
  regleFileAttente?: boolean;
  reglePlafondReduit?: boolean;
  plafondMaxParCompte?: number | null;
  regleLimitationTransferts?: boolean;
  reglePrevente?: boolean;
  regleAntirobot?: boolean;
  nbImpressions?: number;
  nbClicsHero?: number;
  nbClicsCta?: number;
  nbConversions?: number;
  proposedByUserId?: string | null;
  proposedAt?: string | null;
  validatedByUserId?: string | null;
  validatedAt?: string | null;
  rejectionReason?: string | null;
  /** null si ≤ 5 éligibles ; sinon message d’avertissement (enregistrement non bloqué). */
  avertissement?: string | null;
}

export type PhareSuggestionDecision = 'EN_ATTENTE' | 'ACCEPTEE' | 'REFUSEE';

export interface PhareSuggestionResponse {
  id: string;
  evenementId: string | null;
  matchId: string | null;
  score: number;
  partRemplissage: number;
  /** Encore renvoyé par l’API mais n’entre plus dans le score. */
  partProximite: number;
  partVelocite: number;
  partFile: number;
  partEngagement: number;
  raison: string;
  decision: PhareSuggestionDecision;
  motifRefus?: string | null;
  computedAt?: string | null;
  decidedAt?: string | null;
}
