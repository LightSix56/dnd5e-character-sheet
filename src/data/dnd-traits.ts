export * from './compendium/feats';
import { DND_COMPENDIUM_FEATS } from './compendium/feats';
import { BARBARIAN_EXPLOITS } from './compendium/barbarian-exploits';
import { ALTERNATE_BARBARIAN_TRAITS as SHARED_ALTERNATE_BARBARIAN_TRAITS } from 'dnd-shared/homebrew';

export interface DndTrait {
  name: string;
  source: string;
  category: 'Классовое' | 'Расовое' | 'Черта' | 'Прочее';
  summary: string;
  description: string;
}

// ── Alternate Barbarian Class & Path of the Berserker Subclass Features (sourced from dnd-shared/homebrew) ──
export const ALTERNATE_BARBARIAN_TRAITS: DndTrait[] = SHARED_ALTERNATE_BARBARIAN_TRAITS;

// ── Savage Exploits as Class Traits ──
export const BARBARIAN_EXPLOIT_TRAITS: DndTrait[] = BARBARIAN_EXPLOITS.flatMap(e => {
  const prereqStr = e.prerequisite ? ` (Требование: ${e.prerequisite})` : '';
  const item: DndTrait = {
    name: e.name,
    source: `Альтернативный варвар (Боевой приём ${e.degree} ступени)`,
    category: 'Классовое',
    summary: `${e.degree} ступень${prereqStr}. ${e.description.slice(0, 100)}...`,
    description: `${e.name} [${e.degree} ступень]${prereqStr}\n\n${e.description}`,
  };
  const prefixed: DndTrait = {
    name: `Боевой приём: ${e.name}`,
    source: `Альтернативный варвар (Боевой приём ${e.degree} ступени)`,
    category: 'Классовое',
    summary: `${e.degree} ступень${prereqStr}. ${e.description.slice(0, 100)}...`,
    description: `${e.name} [${e.degree} ступень]${prereqStr}\n\n${e.description}`,
  };
  return [item, prefixed];
});

export const DND_TRAITS: DndTrait[] = [
  ...ALTERNATE_BARBARIAN_TRAITS,
  ...BARBARIAN_EXPLOIT_TRAITS,
  ...DND_COMPENDIUM_FEATS.map(f => ({
    name: f.name,
    source: f.source || (f.category === 'Черта' ? 'Черта (Feat)' : 'Способность'),
    category: f.category,
    summary: f.summary,
    description: f.description
  }))
];

export function findTraitByName(name: string): DndTrait | undefined {
  if (!name) return undefined;
  const clean = name.trim().toLowerCase();

  // 1. Exact match (case-insensitive) - MUST always take precedence over partial/prefix matches!
  const exact = DND_TRAITS.find(t => t.name.toLowerCase() === clean);
  if (exact) return exact;

  // 2. If name starts with "Боевой приём: ...", strip prefix and check exact match
  if (clean.startsWith('боевой приём:')) {
    const stripped = clean.replace(/^боевой приём:\s*/, '');
    const foundStripped = DND_TRAITS.find(t => t.name.toLowerCase() === stripped);
    if (foundStripped) return foundStripped;
  }

  // 3. User input starts with trait name (e.g. "Ярость (2/отдых)" -> "Ярость")
  const prefixTrait = DND_TRAITS.find(t => clean.startsWith(t.name.toLowerCase()));
  if (prefixTrait) return prefixTrait;

  // 4. Trait name starts with user input (fallback for autocomplete typing, e.g. "Неистов" -> "Неистовство")
  const startsWithClean = DND_TRAITS.find(t => t.name.toLowerCase().startsWith(clean));
  if (startsWithClean) return startsWithClean;

  return undefined;
}
