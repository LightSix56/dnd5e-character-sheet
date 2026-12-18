// Ability Scores, Saves, Skills, Initiative, Perception, Carry/Jump, HP, Spell DC/Attack, Milestones, Hit Dice

import { SKILL_MAP, type AbilityName } from '../dnd-constants';
import { hasFeat, hasTrait, isClass, isRace, isSubclass, resolveClassId } from '../canonical-ids';
import type { CarryingCapacity, CharacterData, JumpDistances } from './types';

export function calcModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function formatModifier(mod: number): string {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

export function formatAbilityBonus(bonus: number): string {
  if (bonus > 0) return `+${bonus}`;
  if (bonus < 0) return `${bonus}`;
  return '0';
}

// Universal proficiency bonus by level
export function calcProficiencyBonus(level: number): number {
  if (level <= 4) return 2;
  if (level <= 8) return 3;
  if (level <= 12) return 4;
  if (level <= 16) return 5;
  return 6;
}

// Universal ASI levels (standard 5e: 4,8,12,16,19)
export const STANDARD_ASI_LEVELS = [4, 8, 12, 16, 19];

export function isStandardASILevel(level: number, classNameOrId?: string): boolean {
  if (classNameOrId) {
    const classId = resolveClassId(classNameOrId);
    if (classId === 'fighter') {
      return [4, 6, 8, 12, 14, 16, 19].includes(level);
    }
    if (classId === 'rogue') {
      return [4, 8, 10, 12, 16, 19].includes(level);
    }
  }
  return STANDARD_ASI_LEVELS.includes(level);
}

// Universal milestones by level
export const UNIVERSAL_MILESTONES: Record<number, string[]> = {
  1:  ['Классовые особенности 1-го уровня'],
  2:  ['Классовые особенности 2-го уровня'],
  3:  ['Выбор подкласса / Архетипа'],
  4:  ['Улучшение характеристики (АСИ) или черта'],
  5:  ['Бонус мастерства +3'],
  6:  ['Классовые особенности 6-го уровня'],
  7:  ['Классовые особенности 7-го уровня'],
  8:  ['Улучшение характеристики (АСИ) или черта'],
  9:  ['Бонус мастерства +4'],
  10: ['Классовые особенности 10-го уровня'],
  11: ['Классовые особенности 11-го уровня'],
  12: ['Улучшение характеристики (АСИ) или черта'],
  13: ['Бонус мастерства +5'],
  14: ['Классовые особенности 14-го уровня'],
  15: ['Классовые особенности 15-го уровня'],
  16: ['Улучшение характеристики (АСИ) или черта'],
  17: ['Бонус мастерства +6'],
  18: ['Классовые особенности 18-го уровня'],
  19: ['Улучшение характеристики (АСИ) или черта'],
  20: ['Классовые особенности 20-го уровня (макс.)'],
};

export function getMilestonesAtLevel(level: number, classNameOrId?: string): string[] {
  const base = [...(UNIVERSAL_MILESTONES[level] || [])];
  if (classNameOrId) {
    const classId = resolveClassId(classNameOrId);
    if (classId === 'fighter' && (level === 6 || level === 14)) {
      if (!base.includes('Улучшение характеристики (АСИ) или черта')) {
        base.push('Дополнительное АСИ Воина или черта');
      }
    }
    if (classId === 'rogue' && level === 10) {
      if (!base.includes('Улучшение характеристики (АСИ) или черта')) {
        base.push('Дополнительное АСИ Плута или черта');
      }
    }
  }
  return base;
}

export function normalizeAbilityName(ability: string): AbilityName {
  const lower = (ability || '').toLowerCase().trim();
  if (lower === 'сил' || lower === 'str' || lower === 'сила' || lower === 'strength') return 'СИЛ';
  if (lower === 'лов' || lower === 'dex' || lower === 'ловкость' || lower === 'dexterity') return 'ЛОВ';
  if (lower === 'тел' || lower === 'con' || lower === 'телосложение' || lower === 'constitution') return 'ТЕЛ';
  if (lower === 'инт' || lower === 'int' || lower === 'интеллект' || lower === 'intelligence') return 'ИНТ';
  if (lower === 'мдр' || lower === 'wis' || lower === 'мудрость' || lower === 'wisdom') return 'МДР';
  if (lower === 'хар' || lower === 'cha' || lower === 'харизма' || lower === 'charisma') return 'ХАР';
  return 'СИЛ';
}

export function getTotalScore(char: CharacterData, ability: AbilityName | string): number {
  const norm = normalizeAbilityName(ability as string);
  let eqBonus = 0;
  // «Характеристика не ниже N» (Пояс силы великана и т. п.): итог не опускается ниже самого большого N.
  let eqMin = 0;
  if (char.equippedSlots) {
    for (const item of Object.values(char.equippedSlots)) {
      if (item && item.effects && Array.isArray(item.effects)) {
        for (const eff of item.effects) {
          if (eff && eff.type === 'ability' && eff.targetAbility) {
            if (normalizeAbilityName(eff.targetAbility) === norm) {
              eqBonus += Number(eff.value) || 0;
            }
          }
          if (eff && eff.type === 'abilityMin' && eff.targetAbility) {
            if (normalizeAbilityName(eff.targetAbility) === norm) {
              eqMin = Math.max(eqMin, Number(eff.value) || 0);
            }
          }
        }
      }
    }
  }
  const rawScore = (char.abilityScores as any)?.[ability] ?? (char.abilityScores as any)?.[norm] ?? 10;
  const rawBonus = (char.abilityBonuses as any)?.[ability] ?? (char.abilityBonuses as any)?.[norm] ?? 0;
  const rawAsi = (char.asiBonuses as any)?.[ability] ?? (char.asiBonuses as any)?.[norm] ?? 0;
  return Math.max(rawScore + rawBonus + rawAsi + eqBonus, eqMin);
}

export function getModifier(char: CharacterData, ability: AbilityName): number {
  return calcModifier(getTotalScore(char, ability));
}

export function getCharacterExhaustionLevel(char: CharacterData): number {
  if (!Array.isArray(char.conditions)) return 0;
  for (const c of char.conditions) {
    if (c === 'exhaustion') return 1;
    if (c.startsWith('exhaustion:')) {
      const n = parseInt(c.split(':')[1], 10);
      if (!isNaN(n) && n > 0) return Math.min(6, n);
    }
  }
  return 0;
}

function isBardJackOfAllTrades(char: CharacterData): boolean {
  if (isClass(char, 'bard') && (char.level || 1) >= 2) {
    return true;
  }
  return hasTrait(char, 'jack-of-all-trades');
}

export function getSavingThrow(char: CharacterData, ability: AbilityName): number {
  let mod = getModifier(char, ability);
  if (char.savingThrowProficiencies[ability]) {
    mod += calcProficiencyBonus(char.level);
  }
  // Паладин 6+ ур.: Аура защиты (+мод. ХАР, минимум +1)
  if (
    (isClass(char, 'paladin') && (char.level || 1) >= 6) ||
    hasTrait(char, 'aura-of-protection')
  ) {
    mod += Math.max(1, getModifier(char, 'ХАР'));
  }
  let eqSave = 0;
  if (char.equippedSlots) {
    for (const item of Object.values(char.equippedSlots)) {
      if (item && item.effects && Array.isArray(item.effects)) {
        for (const eff of item.effects) {
          if (eff && eff.type === 'savingThrows') {
            eqSave += Number(eff.value) || 0;
          }
        }
      }
    }
  }
  return mod + eqSave;
}

export function getSkillBonus(char: CharacterData, skill: string): number {
  const ability = SKILL_MAP[skill] || 'СИЛ';
  let mod = getModifier(char, ability);
  if (char.skillExpertise[skill]) {
    mod += calcProficiencyBonus(char.level) * 2;
  } else if (char.skillProficiencies[skill]) {
    mod += calcProficiencyBonus(char.level);
  } else if (isBardJackOfAllTrades(char)) {
    mod += Math.floor(calcProficiencyBonus(char.level) / 2);
  }
  return mod;
}

export function getInitiative(char: CharacterData): number {
  if (char.initiativeOverride !== null) return char.initiativeOverride;
  let init = getModifier(char, 'ЛОВ');
  // Черта «Бдительный» (Alert): +5 к инициативе
  if (hasFeat(char, 'alert')) {
    init += 5;
  }
  // Бард 2+ ур.: Мастер на все руки (инициатива — проверка Ловкости)
  if (isBardJackOfAllTrades(char)) {
    init += Math.floor(calcProficiencyBonus(char.level) / 2);
  }
  const lvl = char.level || 1;
  // Дуэлянт / Головорез (Swashbuckler) 3+ ур.: Дерзкая отвага (+ХАР)
  if (lvl >= 3 && isSubclass(char, 'swashbuckler')) {
    init += getModifier(char, 'ХАР');
  }
  // Сумрачный охотник (Gloom Stalker) 3+ ур.: Грозный засадчик (+МДР)
  if (lvl >= 3 && isSubclass(char, 'gloom-stalker')) {
    init += getModifier(char, 'МДР');
  }
  // Военная магия / Магия хронургии 2+ ур.: Тактический ум / Временная осведомлённость (+ИНТ)
  if (lvl >= 2 && (isSubclass(char, 'war-magic') || isSubclass(char, 'chronurgy'))) {
    init += getModifier(char, 'ИНТ');
  }
  return init;
}

export function getPassivePerception(char: CharacterData): number {
  let passive = 10 + getSkillBonus(char, 'Внимательность');
  // Черта «Внимательный» (Observant): +5 к пассивной Внимательности
  if (hasFeat(char, 'observant')) {
    passive += 5;
  }
  return passive;
}

/**
 * Returns the maximum number of prepared spells per D&D 5e 2014 rules,
 * or null for known casters / non-casters.
 */
export function getPreparedSpellsLimit(char: CharacterData): number | null {
  const lvl = char.level || 1;
  if (isClass(char, 'cleric') || isClass(char, 'druid')) {
    return Math.max(1, getModifier(char, 'МДР') + lvl);
  }
  if (isClass(char, 'wizard')) {
    return Math.max(1, getModifier(char, 'ИНТ') + lvl);
  }
  if (isClass(char, 'paladin')) {
    if (lvl < 2) return null;
    return Math.max(1, getModifier(char, 'ХАР') + Math.floor(lvl / 2));
  }
  if (isClass(char, 'artificer')) {
    return Math.max(1, getModifier(char, 'ИНТ') + Math.floor(lvl / 2));
  }
  return null;
}

const POWERFUL_BUILD_RACES = ['goliath', 'firbolg', 'bugbear', 'loxodon', 'centaur', 'orc'] as const;

/**
 * Checks if a character has the Powerful Build trait (counts as one size larger for carry/push/drag/lift).
 */
export function hasPowerfulBuild(char: CharacterData): boolean {
  // Чистокровный Орк имеет «Мощное телосложение», Полуорк (half-orc) — нет (PHB 2014).
  for (const raceId of POWERFUL_BUILD_RACES) {
    if (isRace(char, raceId)) {
      return true;
    }
  }
  if (hasTrait(char, 'powerful-build')) {
    return true;
  }
  if (Array.isArray(char.traitsList)) {
    const traitPattern = /мощное телосложение|powerful build/i;
    for (const t of char.traitsList) {
      if (traitPattern.test(t.description || '')) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Calculates maximum carrying capacity and push/drag/lift capacity per D&D 5e PHB p. 176.
 */
export function getCarryingCapacity(char: CharacterData): CarryingCapacity {
  const strScore = getTotalScore(char, 'СИЛ');
  const powerful = hasPowerfulBuild(char);
  const mult = powerful ? 2 : 1;
  return {
    maxCarry: strScore * 15 * mult,
    pushDragLift: strScore * 30 * mult,
    isPowerfulBuild: powerful,
  };
}

/**
 * Calculates long and high jump distances per D&D 5e PHB p. 182.
 */
export function getJumpDistances(char: CharacterData): JumpDistances {
  const strScore = getTotalScore(char, 'СИЛ');
  const strMod = calcModifier(strScore);
  return {
    longRun: strScore,
    longStanding: Math.floor(strScore / 2),
    highRun: Math.max(0, 3 + strMod),
    highStanding: Math.max(0, Math.floor((3 + strMod) / 2)),
  };
}

export function getHPMax(char: CharacterData): number {
  let eqHp = 0;
  if (char.equippedSlots) {
    for (const item of Object.values(char.equippedSlots)) {
      if (item && item.effects && Array.isArray(item.effects)) {
        for (const eff of item.effects) {
          if (eff && eff.type === 'hpMax') {
            eqHp += Number(eff.value) || 0;
          }
        }
      }
    }
  }
  if (char.hpMax !== null) return Math.max(0, char.hpMax + eqHp);
  return Math.max(0, eqHp);
}

export function getSpellSaveDC(char: CharacterData): number {
  if (!char.spellcastingAbility) return 0;
  let eqDC = 0;
  if (char.equippedSlots) {
    for (const item of Object.values(char.equippedSlots)) {
      if (item && item.effects && Array.isArray(item.effects)) {
        for (const eff of item.effects) {
          if (eff && eff.type === 'spellDC') {
            eqDC += Number(eff.value) || 0;
          }
        }
      }
    }
  }
  return 8 + calcProficiencyBonus(char.level) + getModifier(char, char.spellcastingAbility) + eqDC;
}

export function getSpellAttackBonus(char: CharacterData): number {
  if (!char.spellcastingAbility) return 0;
  let eqAtk = 0;
  if (char.equippedSlots) {
    for (const item of Object.values(char.equippedSlots)) {
      if (item && item.effects && Array.isArray(item.effects)) {
        for (const eff of item.effects) {
          if (eff && eff.type === 'spellAttack') {
            eqAtk += Number(eff.value) || 0;
          }
        }
      }
    }
  }
  return calcProficiencyBonus(char.level) + getModifier(char, char.spellcastingAbility) + eqAtk;
}

export function getSpellDamageBonus(char: CharacterData): number {
  let eqDmg = 0;
  if (char.equippedSlots) {
    for (const item of Object.values(char.equippedSlots)) {
      if (item && item.effects && Array.isArray(item.effects)) {
        for (const eff of item.effects) {
          if (eff && eff.type === 'spellDamage') {
            eqDmg += Number(eff.value) || 0;
          }
        }
      }
    }
  }
  return eqDmg;
}

export function getSpellAbilityMod(char: CharacterData): number {
  if (!char.spellcastingAbility) return 0;
  return getModifier(char, char.spellcastingAbility);
}

// ── Hit Dice helpers ──
// Supports both English (1d8) and Russian (1к8) notation
export function getHitDieSize(hitDice: string): number {
  const match = hitDice.match(/[dк](\d+)/i);
  return match ? parseInt(match[1]) : 8;
}

// Returns the dice notation letter used in the hitDice string ('d' or 'к')
export function getHitDiceNotation(hitDice: string): string {
  const match = hitDice.match(/[dк]/i);
  return match ? match[0].toLowerCase() : 'd';
}

// Average = (1 + dieSize) / 2, rounded up (e.g. d8 → (1+8)/2 = 4.5 → 5)
export function getHitDieAverage(hitDice: string): number {
  const size = getHitDieSize(hitDice);
  return Math.ceil((1 + size) / 2);
}
