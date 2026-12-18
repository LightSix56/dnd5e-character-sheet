// Weapon Attack Ability Resolution & Auto-Scaling Engine

import { findWeaponByName } from '@/data/dnd-weapons';
import { ABILITY_NAMES, type AbilityName } from '../dnd-constants';
import { calcModifier, formatModifier, getTotalScore } from './stats';
import type { Attack, CharacterData } from './types';

/**
 * Resolves the primary ability (СИЛ, ЛОВ, etc.) governing an attack roll and damage.
 */
export function resolveAttackAbility(
  atk: Attack,
  char?: Partial<Pick<CharacterData, 'abilityScores' | 'abilityBonuses' | 'asiBonuses' | 'equippedSlots' | 'level'>>
): AbilityName {
  if (atk.ability && (ABILITY_NAMES as readonly string[]).includes(atk.ability)) {
    return atk.ability;
  }

  const strScore = char ? getTotalScore(char as CharacterData, 'СИЛ') : 10;
  const dexScore = char ? getTotalScore(char as CharacterData, 'ЛОВ') : 10;
  const strMod = calcModifier(strScore);
  const dexMod = calcModifier(dexScore);

  const weapon = findWeaponByName(atk.name);
  if (weapon) {
    if (weapon.category.includes('дальнобойное')) {
      return 'ЛОВ';
    }
    if (weapon.finesse) {
      return dexMod >= strMod ? 'ЛОВ' : 'СИЛ';
    }
    return 'СИЛ';
  }

  // Fallback heuristics based on common weapon keywords in Russian and English
  const cleanName = (atk.name || '').toLowerCase();
  if (/(дальнобойн|лук|арбалет|дротик|пращ|трубк|blowgun|bow|crossbow|dart|sling)/i.test(cleanName)) {
    return 'ЛОВ';
  }
  if (/(рапир|кинжал|короткий меч|с[кк]имитар|кнут|rapier|dagger|shortsword|scimitar|whip)/i.test(cleanName)) {
    return dexMod >= strMod ? 'ЛОВ' : 'СИЛ';
  }
  if (/(меч|топор|молот|булав|копь|палиц|алебард|глеф|пик|дубинк|кирка|трезубец|sword|axe|hammer|mace|spear|halberd|glaive|pike|club)/i.test(cleanName)) {
    return 'СИЛ';
  }

  // If damage string matches dexMod or strMod specifically
  const dmgMatch = (atk.damageAndType || '').match(/[+-]\d+/);
  if (dmgMatch) {
    const val = parseInt(dmgMatch[0], 10);
    if (val === dexMod && val !== strMod) return 'ЛОВ';
    if (val === strMod && val !== dexMod) return 'СИЛ';
  }

  return 'СИЛ';
}

/**
 * Recalculates attack bonus and damage bonus for a single attack based on stat/BM delta.
 * Follows D&D 5e rules:
 * - Attack Roll = Mod + BM + MagicBonus
 * - Damage Roll = Dice + Mod + MagicBonus (Proficiency bonus NEVER applies to weapon damage)
 */
export function recalculateSingleAttack(
  atk: Attack,
  oldMods: Record<AbilityName, number>,
  newMods: Record<AbilityName, number>,
  oldProf: number,
  newProf: number,
  char?: Partial<Pick<CharacterData, 'abilityScores' | 'abilityBonuses' | 'asiBonuses' | 'level'>>
): Attack {
  const ability = atk.ability || resolveAttackAbility(atk, char);
  const deltaMod = (newMods[ability] ?? 0) - (oldMods[ability] ?? 0);
  const isProf = atk.proficient !== false && atk.isProficient !== false;
  const deltaProf = isProf ? (newProf - oldProf) : 0;

  if (deltaMod === 0 && deltaProf === 0) {
    return { ...atk, ability };
  }

  let newAttackBonus = atk.attackBonus;
  if (atk.attackBonus && atk.attackBonus.trim()) {
    const bonusMatch = atk.attackBonus.trim().match(/^([+-]?\d+)$/);
    if (bonusMatch) {
      const currentBonus = parseInt(bonusMatch[1], 10);
      const updatedBonus = currentBonus + deltaMod + deltaProf;
      newAttackBonus = formatModifier(updatedBonus);
    }
  }

  let newDamage = atk.damageAndType;
  if (deltaMod !== 0 && atk.damageAndType && atk.damageAndType.trim()) {
    const hasExistingMod = /[+-]\d+/.test(atk.damageAndType);
    if (hasExistingMod) {
      newDamage = atk.damageAndType.replace(/([+-])(\d+)/g, (_, sign, digits) => {
        const currentMod = parseInt(`${sign}${digits}`, 10);
        const nextMod = currentMod + deltaMod;
        if (nextMod === 0) return '';
        return nextMod > 0 ? `+${nextMod}` : `${nextMod}`;
      });
      newDamage = newDamage.replace(/\s{2,}/g, ' ').trim();
    } else {
      if (deltaMod !== 0) {
        const modStr = deltaMod > 0 ? `+${deltaMod}` : `${deltaMod}`;
        newDamage = atk.damageAndType.replace(/(\d+[dк]\d+)/gi, `$1${modStr}`);
      }
    }
  }

  return {
    ...atk,
    ability,
    attackBonus: newAttackBonus,
    damageAndType: newDamage
  };
}

/**
 * Toggles or sets weapon proficiency on an attack and recalculates the attack bonus accordingly.
 */
export function setAttackProficiency(atk: Attack, proficient: boolean, prof: number): Attack {
  const currentProficient = atk.proficient !== false && atk.isProficient !== false;
  if (currentProficient === proficient) {
    return { ...atk, proficient, isProficient: proficient };
  }

  let newAttackBonus = atk.attackBonus;
  if (atk.attackBonus && atk.attackBonus.trim()) {
    const bonusMatch = atk.attackBonus.trim().match(/^([+-]?\d+)$/);
    if (bonusMatch) {
      const currentBonus = parseInt(bonusMatch[1], 10);
      const updatedBonus = proficient ? currentBonus + prof : currentBonus - prof;
      newAttackBonus = formatModifier(updatedBonus);
    }
  }

  return {
    ...atk,
    proficient,
    isProficient: proficient,
    attackBonus: newAttackBonus,
  };
}

/**
 * Batch recalculates all attacks when ability modifiers or proficiency bonus change.
 */
export function recalculateAttacksOnStatsChange(
  attacks: Attack[],
  oldMods: Record<AbilityName, number>,
  newMods: Record<AbilityName, number>,
  oldProf: number,
  newProf: number,
  char?: Partial<Pick<CharacterData, 'abilityScores' | 'abilityBonuses' | 'asiBonuses' | 'level'>>
): Attack[] {
  if (!Array.isArray(attacks) || attacks.length === 0) return [];
  return attacks.map(atk => recalculateSingleAttack(atk, oldMods, newMods, oldProf, newProf, char));
}
