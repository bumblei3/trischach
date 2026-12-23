/** Playing styles of the engine and the weights behind them. */

import type {
  PersonalityWeights,
  PersonalityConfig,
  AIPersonality,
} from "./types.ts";

// ─── AI Personalities ────────────────────────────────────────────

export const AI_PERSONALITIES: Record<AIPersonality, PersonalityConfig> = {
  balanced: {
    name: "Ausgewogen",
    description: "Standard-Spielweise, ausgewogene Bewertung",
    weights: {
      material: 1.0,
      positional: 1.0,
      kingSafety: 1.0,
      kingThreats: 1.0,
      pawnStructure: 1.0,
      endgame: 1.0,
      mobility: 1.0,
      oppAware: 1.0,
    },
    aggression: 0.0,
  },
  aggressive: {
    name: "Aggressiv",
    description:
      "Angreifend, sucht taktische Komplikationen, opfert Material für Initiative",
    weights: {
      material: 0.8,
      positional: 1.3,
      kingSafety: 0.7,
      kingThreats: 1.5,
      pawnStructure: 0.7,
      endgame: 1.2,
      mobility: 1.4,
      oppAware: 1.0,
    },
    aggression: 0.3,
  },
  defensive: {
    name: "Defensiv",
    description: "Solid, minimiert Risiken, wartet auf Fehler des Gegners",
    weights: {
      material: 1.2,
      positional: 0.8,
      kingSafety: 1.5,
      kingThreats: 0.7,
      pawnStructure: 1.3,
      endgame: 0.9,
      mobility: 0.8,
      oppAware: 1.0,
    },
    aggression: -0.3,
  },
  tactical: {
    name: "Taktisch",
    description: "Fokus auf Taktik, Opfersuchend, scharfes Spiel",
    weights: {
      material: 0.7,
      positional: 1.4,
      kingSafety: 0.6,
      kingThreats: 1.6,
      pawnStructure: 0.5,
      endgame: 1.1,
      mobility: 1.5,
      oppAware: 1.0,
    },
    aggression: 0.5,
  },
};

let _currentPersonality: AIPersonality = "balanced";

export function getPersonalityWeights(): PersonalityWeights {
  return (
    AI_PERSONALITIES[_currentPersonality]?.weights ??
    AI_PERSONALITIES.balanced.weights
  );
}

export function getPersonalityAggression(): number {
  return AI_PERSONALITIES[_currentPersonality]?.aggression ?? 0;
}

export function setPersonality(personality: AIPersonality): boolean {
  if (AI_PERSONALITIES[personality]) {
    _currentPersonality = personality;
    return true;
  }
  return false;
}

export function getPersonality(): AIPersonality {
  return _currentPersonality;
}

export function getPersonalities(): Array<{
  key: AIPersonality;
  name: string;
  description: string;
}> {
  return Object.keys(AI_PERSONALITIES).map((key) => ({
    key: key as AIPersonality,
    name: AI_PERSONALITIES[key as AIPersonality].name,
    description: AI_PERSONALITIES[key as AIPersonality].description,
  }));
}

export function setAIPersonality(personality: AIPersonality): boolean {
  return setPersonality(personality);
}
