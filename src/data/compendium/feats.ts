// D&D 5e Full Feats and Traits Compendium
// 105 Official Feats parsed from dnd.su + Core Class Traits (sourced from dnd-shared/feats-core)
import { CORE_FEATS } from 'dnd-shared/feats-core';
export * from './feat-prerequisites';

export interface CompendiumFeat {
  id: string;
  name: string;
  nameEn: string;
  category: 'Черта' | 'Классовое' | 'Расовое' | 'Прочее';
  source?: string;
  prerequisite?: string;
  abilityBonus?: string;
  summary: string;
  description: string;
  dndsuUrl?: string;
}

export const DND_COMPENDIUM_FEATS: CompendiumFeat[] = CORE_FEATS;

export function findFeatByName(query: string): CompendiumFeat | undefined {
  if (!query) return undefined;
  const q = query.trim().toLowerCase();
  return DND_COMPENDIUM_FEATS.find(f =>
    f.name.toLowerCase() === q ||
    f.nameEn.toLowerCase() === q
  );
}

export function getFeats(): CompendiumFeat[] {
  return DND_COMPENDIUM_FEATS.filter(f => f.category === 'Черта' || f.category === 'Расовое');
}

export function getTraits(): CompendiumFeat[] {
  return DND_COMPENDIUM_FEATS.filter(f => f.category !== 'Черта' && f.category !== 'Расовое');
}
