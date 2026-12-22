export interface IllegalMoveExplanation {
  readonly ruleId:
    | 'BEDIENPFLICHT_TRUMPF_FARBE'
    | 'BEDIENPFLICHT_TRUMPF_GRAND'
    | 'BEDIENPFLICHT_FARBE'
    | 'UNTER_IST_TRUMPF';
  readonly title: string;
  readonly summary: string;
  readonly detail: string;
  readonly legalExamples: readonly string[];
}

export interface ScoringLineItem {
  readonly label: string;
  readonly value: string;
  readonly highlight?: 'positive' | 'negative' | 'warning' | 'neutral';
}

export interface DeclarationPreview {
  readonly gameLabel: string;
  readonly baseValue: number;
  readonly spitzenText: string | null;
  readonly minMultiplier: number;
  readonly minGameValue: number;
  readonly bidValue: number;
  readonly isOverbidRisk: boolean;
  readonly warning: string | null;
  readonly lines: readonly ScoringLineItem[];
}

export interface ScoringBreakdown {
  readonly headline: string;
  readonly formula: string;
  readonly lines: readonly ScoringLineItem[];
  readonly overbidExplanation: string | null;
}
