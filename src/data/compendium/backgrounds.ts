// D&D 5e Official Backgrounds Compendium (sourced from dnd-shared/backgrounds-core)
import { CORE_BACKGROUNDS } from 'dnd-shared/backgrounds-core';

export interface CompendiumBackground {
  id: string;
  name: string;
  nameEn: string;
  source?: string;
  description: string;
  skillProficiencies: string[];
  toolProficiencies: string[];
  languages: string[];
  equipment: string;
  startingGold: number;
  feature: {
    name: string;
    description: string;
  };
  suggestedCharacteristics?: {
    personalityTraits: string[];
    ideals: string[];
    bonds: string[];
    flaws: string[];
  };
  skillChoices?: {
    choose: number;
    options: string[];
    description?: string;
  };
}

export const DND_COMPENDIUM_BACKGROUNDS: CompendiumBackground[] = CORE_BACKGROUNDS;

export function findBackgroundById(id: string): CompendiumBackground | undefined {
  return DND_COMPENDIUM_BACKGROUNDS.find(b => b.id.toLowerCase() === id.toLowerCase());
}

export function findBackgroundByName(name: string): CompendiumBackground | undefined {
  const q = name.toLowerCase().trim();
  return DND_COMPENDIUM_BACKGROUNDS.find(b =>
    b.name.toLowerCase() === q ||
    b.nameEn.toLowerCase() === q ||
    b.id.toLowerCase() === q
  );
}
