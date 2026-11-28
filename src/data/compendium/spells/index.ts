import { CORE_SPELLS, findCoreSpell } from 'dnd-shared/core';
import type { DndSpell } from './types';

export * from './types';

/**
 * Unified Official D&D 5e Spells Compendium sourced from dnd-shared/core
 */
export const DND_COMPENDIUM_SPELLS: DndSpell[] = CORE_SPELLS as unknown as DndSpell[];

export const CANTRIPS: DndSpell[] = DND_COMPENDIUM_SPELLS.filter(s => s.level === 0);
export const LEVEL_1_SPELLS: DndSpell[] = DND_COMPENDIUM_SPELLS.filter(s => s.level === 1);
export const LEVEL_2_SPELLS: DndSpell[] = DND_COMPENDIUM_SPELLS.filter(s => s.level === 2);
export const LEVEL_3_SPELLS: DndSpell[] = DND_COMPENDIUM_SPELLS.filter(s => s.level === 3);
export const LEVEL_4_SPELLS: DndSpell[] = DND_COMPENDIUM_SPELLS.filter(s => s.level === 4);
export const LEVEL_5_SPELLS: DndSpell[] = DND_COMPENDIUM_SPELLS.filter(s => s.level === 5);
export const LEVEL_6_SPELLS: DndSpell[] = DND_COMPENDIUM_SPELLS.filter(s => s.level === 6);
export const LEVEL_7_SPELLS: DndSpell[] = DND_COMPENDIUM_SPELLS.filter(s => s.level === 7);
export const LEVEL_8_SPELLS: DndSpell[] = DND_COMPENDIUM_SPELLS.filter(s => s.level === 8);
export const LEVEL_9_SPELLS: DndSpell[] = DND_COMPENDIUM_SPELLS.filter(s => s.level === 9);

/**
 * Searches for a spell by Russian name, English name, ID, or alias via dnd-shared/core.
 */
export function findSpellByName(query: string): DndSpell | undefined {
  if (!query) return undefined;
  return findCoreSpell(query, { fuzzy: true }) as unknown as DndSpell | undefined;
}
