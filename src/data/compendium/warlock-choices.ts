// D&D 5e Warlock Choices Compendium
// Thin adapter over dnd-shared/classes-core

import {
  WARLOCK_INVOCATIONS,
  WARLOCK_PACT_BOONS,
  GENIE_KINDS,
  WARLOCK_MYSTIC_ARCANUM_SPELLS,
  type PactBoonType,
  type InvocationDefinition,
  type PactBoonDefinition,
  type GenieKindId,
  type GenieKindDefinition,
} from 'dnd-shared/classes-core';

export type {
  PactBoonType,
  InvocationDefinition,
  PactBoonDefinition,
  GenieKindId,
  GenieKindDefinition,
};

export {
  WARLOCK_INVOCATIONS,
  WARLOCK_PACT_BOONS,
  GENIE_KINDS,
  WARLOCK_MYSTIC_ARCANUM_SPELLS,
};

export const WARLOCK_PACT_BOONS_LIST: PactBoonDefinition[] = Object.values(WARLOCK_PACT_BOONS);
export const GENIE_KINDS_LIST: GenieKindDefinition[] = Object.values(GENIE_KINDS);

/**
 * Checks if a specific Eldritch Invocation is available for a Warlock
 * given their class level, pact boon, and known cantrips.
 */
export function isInvocationAvailable(
  inv: InvocationDefinition,
  level: number,
  pactBoon?: string,
  knownCantrips: string[] = []
): boolean {
  if (level < (inv.levelReq || 0)) {
    return false;
  }
  if (inv.pactReq && pactBoon !== inv.pactReq) {
    return false;
  }
  if (inv.cantripReq) {
    const reqLower = inv.cantripReq.trim().toLowerCase();
    const hasCantrip = knownCantrips.some(c => c.trim().toLowerCase() === reqLower);
    if (!hasCantrip) {
      return false;
    }
  }
  return true;
}
