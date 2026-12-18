// Short & Long Rest Mechanics (D&D 5e PHB p. 186)

import { isClass } from '../canonical-ids';
import type { CharacterData, ShortRestOptions, SpellSlotInfo } from './types';

/**
 * Applies the effects of a Short Rest per D&D 5e PHB p. 186.
 */
export function applyShortRest(char: CharacterData, options: ShortRestOptions): CharacterData {
  const maxHP = char.hpMax ?? 10;
  const newHpCurrent = Math.min(maxHP, char.hpCurrent + Math.max(0, options.hpHealed));
  const newDiceSpent = Math.max(0, (char.hitDiceSpent || 0) + options.diceSpent);

  let updatedSpellSlots = char.spellSlots;
  if (options.resetWarlockSlots && char.spellSlots) {
    if (isClass(char, 'warlock')) {
      updatedSpellSlots = { ...char.spellSlots };
      for (const [lvl, slot] of Object.entries(updatedSpellSlots)) {
        if (slot && slot.expendedSlots > 0) {
          updatedSpellSlots[Number(lvl)] = { ...slot, expendedSlots: 0 };
        }
      }
    }
  }

  return {
    ...char,
    hpCurrent: newHpCurrent,
    hitDiceSpent: newDiceSpent,
    spellSlots: updatedSpellSlots,
  };
}

/**
 * Applies the effects of a Long Rest per D&D 5e PHB p. 186:
 * - Regains all hit points up to hpMax.
 * - Resets temporary hit points to 0.
 * - Resets death saves.
 * - Regains expended spell slots.
 * - Regains spent hit dice up to floor(level / 2), minimum 1.
 */
export function applyLongRest(char: CharacterData): CharacterData {
  const maxHP = char.hpMax ?? 10;
  const totalHitDice = char.level || 1;
  const diceToRecover = Math.max(1, Math.floor(totalHitDice / 2));
  const newDiceSpent = Math.max(0, (char.hitDiceSpent || 0) - diceToRecover);

  const updatedSpellSlots: Record<number, SpellSlotInfo> = {};
  if (char.spellSlots) {
    for (const [lvl, slot] of Object.entries(char.spellSlots)) {
      if (slot) {
        updatedSpellSlots[Number(lvl)] = { ...slot, expendedSlots: 0 };
      }
    }
  }

  // PHB 2014 p. 291: Finishing a long rest reduces exhaustion level by 1.
  let updatedConditions = char.conditions;
  if (Array.isArray(char.conditions) && char.conditions.some(c => c === 'exhaustion' || c.startsWith('exhaustion:'))) {
    updatedConditions = char.conditions.flatMap(c => {
      if (c === 'exhaustion') return [];
      if (c.startsWith('exhaustion:')) {
        const lvl = parseInt(c.split(':')[1], 10);
        if (isNaN(lvl) || lvl <= 1) return [];
        return [`exhaustion:${lvl - 1}`];
      }
      return [c];
    });
  }

  return {
    ...char,
    hpCurrent: maxHP,
    hpTemp: 0,
    deathSaveSuccesses: 0,
    deathSaveFailures: 0,
    hitDiceSpent: newDiceSpent,
    spellSlots: updatedSpellSlots,
    conditions: updatedConditions,
  };
}
