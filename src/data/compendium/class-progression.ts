// D&D 5e Class Progression Database (Levels 1-20)
// Complete level-by-level features, exact ASI levels, archetype milestones, and spell slots.

import { CLASS_PROGRESSION } from 'dnd-shared/classes-core';
import { HOMEBREW_CLASS_PROGRESSION } from 'dnd-shared/homebrew';

export interface ClassFeatureEntry {
  name: string;
  description: string;
  isSubclassFeature?: boolean;
  optional?: boolean;
  source?: string;
}

export interface ClassLevelProgression {
  hitDie: number;
  asiLevels: number[];
  subclassLevel: number;
  subclassFeatureLevels: number[];
  featuresByLevel: Record<string, ClassFeatureEntry[]>;
}

const MISSING_UPGRADE_FEATURES: Record<string, Record<string, ClassFeatureEntry[]>> = {
  Плут: {
    '6': [
      {
        name: 'Компетентность (улучшение)',
        description:
          'На 6-м уровне вы выбираете ещё два владения (навыки или воровские инструменты). Ваш бонус мастерства удваивается для всех проверок характеристик, которые вы совершаете с их использованием.',
      },
    ],
  },
  Следопыт: {
    '6': [
      {
        name: 'Избранный враг и исследователь природы (улучшение)',
        description:
          'На 6-м уровне вы выбираете дополнительный вид избранного врага и связанный с ним язык, а также дополнительную избранную природную местность.',
      },
      {
        name: 'Искусный исследователь: Бродяга',
        description:
          'Ваша скорость ходьбы увеличивается на 5 футов, и вы получаете скорость лазания и плавания, равную вашей скорости ходьбы.',
        optional: true,
        source: 'TCE',
      },
      {
        name: 'Предпочтительный противник (улучшение)',
        description:
          'Дополнительный урон умения «Предпочтительный противник» увеличивается с 1к4 до 1к6.',
        optional: true,
        source: 'TCE',
      },
    ],
  },
  Монах: {
    '9': [
      {
        name: 'Движение без доспехов (улучшение)',
        description:
          'На 9-м уровне вы получаете возможность в свой ход перемещаться по вертикальным поверхностям и по поверхности жидкости, не падая во время движения.',
      },
    ],
  },
  Чародей: {
    '10': [
      {
        name: 'Метамагия (дополнительный вариант)',
        description:
          'На 10-м уровне вы получаете ещё один вариант метамагии на ваш выбор из списка чародея.',
      },
    ],
  },
};

function mergeProgressionFallbacks(
  base: Record<string, ClassLevelProgression>
): Record<string, ClassLevelProgression> {
  const result: Record<string, ClassLevelProgression> = { ...base };
  for (const [clsName, levels] of Object.entries(MISSING_UPGRADE_FEATURES)) {
    const existing = result[clsName];
    if (!existing) continue;
    const nextFeaturesByLevel = { ...existing.featuresByLevel };
    for (const [lvl, entries] of Object.entries(levels)) {
      const cur = nextFeaturesByLevel[lvl] || [];
      if (cur.length === 0) {
        nextFeaturesByLevel[lvl] = entries;
      }
    }
    result[clsName] = {
      ...existing,
      featuresByLevel: nextFeaturesByLevel,
    };
  }
  return result;
}

export const DND_CLASS_PROGRESSION: Record<string, ClassLevelProgression> = mergeProgressionFallbacks({
  ...HOMEBREW_CLASS_PROGRESSION,
  ...CLASS_PROGRESSION,
});

export const FULL_CASTER_SPELL_SLOTS: Record<number, Record<number, number>> = {
  "1": { "1": 2 },
  "2": { "1": 3 },
  "3": { "1": 4, "2": 2 },
  "4": { "1": 4, "2": 3 },
  "5": { "1": 4, "2": 3, "3": 2 },
  "6": { "1": 4, "2": 3, "3": 3 },
  "7": { "1": 4, "2": 3, "3": 3, "4": 1 },
  "8": { "1": 4, "2": 3, "3": 3, "4": 2 },
  "9": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 1 },
  "10": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 2 },
  "11": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 2, "6": 1 },
  "12": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 2, "6": 1 },
  "13": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 2, "6": 1, "7": 1 },
  "14": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 2, "6": 1, "7": 1 },
  "15": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 2, "6": 1, "7": 1, "8": 1 },
  "16": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 2, "6": 1, "7": 1, "8": 1 },
  "17": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 2, "6": 1, "7": 1, "8": 1, "9": 1 },
  "18": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 3, "6": 1, "7": 1, "8": 1, "9": 1 },
  "19": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 3, "6": 2, "7": 1, "8": 1, "9": 1 },
  "20": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 3, "6": 2, "7": 2, "8": 1, "9": 1 }
};

export const HALF_CASTER_SPELL_SLOTS: Record<number, Record<number, number>> = {
  "1": {},
  "2": { "1": 2 },
  "3": { "1": 3 },
  "4": { "1": 3 },
  "5": { "1": 4, "2": 2 },
  "6": { "1": 4, "2": 2 },
  "7": { "1": 4, "2": 3 },
  "8": { "1": 4, "2": 3 },
  "9": { "1": 4, "2": 3, "3": 2 },
  "10": { "1": 4, "2": 3, "3": 2 },
  "11": { "1": 4, "2": 3, "3": 3 },
  "12": { "1": 4, "2": 3, "3": 3 },
  "13": { "1": 4, "2": 3, "3": 3, "4": 1 },
  "14": { "1": 4, "2": 3, "3": 3, "4": 1 },
  "15": { "1": 4, "2": 3, "3": 3, "4": 2 },
  "16": { "1": 4, "2": 3, "3": 3, "4": 2 },
  "17": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 1 },
  "18": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 1 },
  "19": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 2 },
  "20": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 2 }
};

export const ARTIFICER_SPELL_SLOTS: Record<number, Record<number, number>> = {
  "1": { "1": 2 },
  "2": { "1": 2 },
  "3": { "1": 3 },
  "4": { "1": 3 },
  "5": { "1": 4, "2": 2 },
  "6": { "1": 4, "2": 2 },
  "7": { "1": 4, "2": 3 },
  "8": { "1": 4, "2": 3 },
  "9": { "1": 4, "2": 3, "3": 2 },
  "10": { "1": 4, "2": 3, "3": 2 },
  "11": { "1": 4, "2": 3, "3": 3 },
  "12": { "1": 4, "2": 3, "3": 3 },
  "13": { "1": 4, "2": 3, "3": 3, "4": 1 },
  "14": { "1": 4, "2": 3, "3": 3, "4": 1 },
  "15": { "1": 4, "2": 3, "3": 3, "4": 2 },
  "16": { "1": 4, "2": 3, "3": 3, "4": 2 },
  "17": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 1 },
  "18": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 1 },
  "19": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 2 },
  "20": { "1": 4, "2": 3, "3": 3, "4": 3, "5": 2 }
};

export const WARLOCK_PACT_SPELL_SLOTS: Record<number, Record<number, number>> = {
  "1": { "1": 1 },
  "2": { "1": 2 },
  "3": { "2": 2 },
  "4": { "2": 2 },
  "5": { "3": 2 },
  "6": { "3": 2 },
  "7": { "4": 2 },
  "8": { "4": 2 },
  "9": { "5": 2 },
  "10": { "5": 2 },
  "11": { "5": 3 },
  "12": { "5": 3 },
  "13": { "5": 3 },
  "14": { "5": 3 },
  "15": { "5": 3 },
  "16": { "5": 3 },
  "17": { "5": 4 },
  "18": { "5": 4 },
  "19": { "5": 4 },
  "20": { "5": 4 }
};

const CLASS_NAME_MAP: Record<string, string> = {
  'альтернативный варвар': 'Альтернативный варвар', 'alternate barbarian': 'Альтернативный варвар', 'alt-barbarian': 'Альтернативный варвар',
  'варвар': 'Варвар', 'barbarian': 'Варвар',
  'воин': 'Воин', 'fighter': 'Воин',
  'плут': 'Плут', 'rogue': 'Плут',
  'паладин': 'Паладин', 'paladin': 'Паладин',
  'волшебник': 'Волшебник', 'wizard': 'Волшебник',
  'жрец': 'Жрец', 'cleric': 'Жрец',
  'друид': 'Друид', 'druid': 'Друид',
  'бард': 'Бард', 'bard': 'Бард',
  'монах': 'Монах', 'monk': 'Монах',
  'следопыт': 'Следопыт', 'ranger': 'Следопыт',
  'чародей': 'Чародей', 'sorcerer': 'Чародей',
  'колдун': 'Колдун', 'warlock': 'Колдун',
  'изобретатель': 'Изобретатель', 'artificer': 'Изобретатель'
};

export function normalizeClassName(name: string): string {
  if (!name) return 'Воин';
  const clean = name.trim().toLowerCase();
  for (const [k, v] of Object.entries(CLASS_NAME_MAP)) {
    if (clean.includes(k)) return v;
  }
  return 'Воин';
}

export function isClassASILevel(className: string, level: number): boolean {
  const norm = normalizeClassName(className);
  const prog = DND_CLASS_PROGRESSION[norm];
  if (prog && prog.asiLevels) {
    return prog.asiLevels.includes(level);
  }
  return [4, 8, 12, 16, 19].includes(level);
}

export function getClassSubclassLevel(className: string): number {
  const norm = normalizeClassName(className);
  const prog = DND_CLASS_PROGRESSION[norm];
  return prog?.subclassLevel ?? 3;
}

export function isClassSubclassMilestone(className: string, level: number): boolean {
  const norm = normalizeClassName(className);
  const prog = DND_CLASS_PROGRESSION[norm];
  return prog?.subclassFeatureLevels?.includes(level) ?? false;
}

export function getClassFeaturesForLevel(className: string, level: number): ClassFeatureEntry[] {
  const norm = normalizeClassName(className);
  const prog = DND_CLASS_PROGRESSION[norm];
  if (!prog) return [];
  return prog.featuresByLevel[String(level)] || [];
}

export const THIRD_CASTER_SPELL_SLOTS: Record<number, Record<number, number>> = {
  3: { 1: 2 },
  4: { 1: 3 },
  5: { 1: 3 },
  6: { 1: 3 },
  7: { 1: 4, 2: 2 },
  8: { 1: 4, 2: 2 },
  9: { 1: 4, 2: 2 },
  10: { 1: 4, 2: 3 },
  11: { 1: 4, 2: 3 },
  12: { 1: 4, 2: 3 },
  13: { 1: 4, 2: 3, 3: 2 },
  14: { 1: 4, 2: 3, 3: 2 },
  15: { 1: 4, 2: 3, 3: 2 },
  16: { 1: 4, 2: 3, 3: 3 },
  17: { 1: 4, 2: 3, 3: 3 },
  18: { 1: 4, 2: 3, 3: 3 },
  19: { 1: 4, 2: 3, 3: 3, 4: 1 },
  20: { 1: 4, 2: 3, 3: 3, 4: 1 },
};

function isEldritchKnight(subclass?: string): boolean {
  if (!subclass) return false;
  const s = subclass.toLowerCase();
  return s.includes('мистический рыцарь') || s.includes('eldritch knight');
}

function isArcaneTrickster(subclass?: string): boolean {
  if (!subclass) return false;
  const s = subclass.toLowerCase();
  return s.includes('мистический ловкач') || s.includes('arcane trickster');
}

export function getSpellSlotsForClassLevel(
  className: string,
  level: number,
  subclass?: string
): Record<number, number> | null {
  const norm = normalizeClassName(className);
  if (['Волшебник', 'Жрец', 'Друид', 'Бард', 'Чародей'].includes(norm)) {
    return FULL_CASTER_SPELL_SLOTS[level] || null;
  }
  if (['Паладин', 'Следопыт'].includes(norm)) {
    return HALF_CASTER_SPELL_SLOTS[level] || null;
  }
  if (norm === 'Изобретатель') {
    return ARTIFICER_SPELL_SLOTS[level] || null;
  }
  if (norm === 'Колдун') {
    return WARLOCK_PACT_SPELL_SLOTS[level] || null;
  }
  if (norm === 'Воин' && isEldritchKnight(subclass)) {
    return THIRD_CASTER_SPELL_SLOTS[level] || null;
  }
  if (norm === 'Плут' && isArcaneTrickster(subclass)) {
    return THIRD_CASTER_SPELL_SLOTS[level] || null;
  }
  return null;
}

export function getNewSpellLevelUnlocked(
  className: string,
  level: number,
  subclass?: string
): number | null {
  const currentSlots = getSpellSlotsForClassLevel(className, level, subclass);
  const prevSlots = level > 1 ? getSpellSlotsForClassLevel(className, level - 1, subclass) : null;
  if (!currentSlots) return null;

  const currentMaxCircle = Math.max(...Object.keys(currentSlots).map(Number), 0);
  const prevMaxCircle = prevSlots ? Math.max(...Object.keys(prevSlots).map(Number), 0) : 0;

  if (currentMaxCircle > prevMaxCircle && currentMaxCircle > 0) {
    return currentMaxCircle;
  }
  return null;
}

// ── Cantrips Known & Spells Known Progression (per dnd.su / SRD 5.1) ──

export const CLASS_CANTRIPS_PROGRESSION: Record<string, (level: number) => number> = {
  'Колдун': lvl => (lvl >= 10 ? 4 : lvl >= 4 ? 3 : lvl >= 1 ? 2 : 0),
  'Бард': lvl => (lvl >= 10 ? 4 : lvl >= 4 ? 3 : lvl >= 1 ? 2 : 0),
  'Друид': lvl => (lvl >= 10 ? 4 : lvl >= 4 ? 3 : lvl >= 1 ? 2 : 0),
  'Жрец': lvl => (lvl >= 10 ? 5 : lvl >= 4 ? 4 : lvl >= 1 ? 3 : 0),
  'Волшебник': lvl => (lvl >= 10 ? 5 : lvl >= 4 ? 4 : lvl >= 1 ? 3 : 0),
  'Чародей': lvl => (lvl >= 10 ? 6 : lvl >= 4 ? 5 : lvl >= 1 ? 4 : 0),
  'Изобретатель': lvl => (lvl >= 14 ? 4 : lvl >= 10 ? 3 : lvl >= 1 ? 2 : 0),
};

export function getCantripsKnownForLevel(className: string, subclass: string | undefined, level: number): number {
  if (level < 1) return 0;
  const norm = normalizeClassName(className);
  if (norm === 'Воин' && isEldritchKnight(subclass)) {
    return level >= 10 ? 3 : level >= 3 ? 2 : 0;
  }
  if (norm === 'Плут' && isArcaneTrickster(subclass)) {
    return level >= 10 ? 4 : level >= 3 ? 3 : 0;
  }
  const fn = CLASS_CANTRIPS_PROGRESSION[norm];
  if (fn) return fn(level);
  return 0;
}

export function getNewCantripsGainedForLevel(className: string, subclass: string | undefined, newLevel: number): number {
  if (newLevel <= 1) {
    return getCantripsKnownForLevel(className, subclass, 1);
  }
  const current = getCantripsKnownForLevel(className, subclass, newLevel);
  const previous = getCantripsKnownForLevel(className, subclass, newLevel - 1);
  return Math.max(0, current - previous);
}

// Spells Known tables for Known Casters (dnd.su)
export const WARLOCK_SPELLS_KNOWN: Record<number, number> = {
  1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7, 7: 8, 8: 9, 9: 10, 10: 10,
  11: 11, 12: 11, 13: 12, 14: 12, 15: 13, 16: 13, 17: 14, 18: 14, 19: 15, 20: 15,
};

export const SORCERER_SPELLS_KNOWN: Record<number, number> = {
  1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7, 7: 8, 8: 9, 9: 10, 10: 11,
  11: 12, 12: 12, 13: 13, 14: 13, 15: 14, 16: 14, 17: 15, 18: 15, 19: 15, 20: 15,
};

export const BARD_SPELLS_KNOWN: Record<number, number> = {
  1: 4, 2: 5, 3: 6, 4: 7, 5: 8, 6: 9, 7: 10, 8: 11, 9: 12, 10: 14,
  11: 15, 12: 15, 13: 16, 14: 18, 15: 19, 16: 19, 17: 20, 18: 22, 19: 22, 20: 22,
};

export const RANGER_SPELLS_KNOWN: Record<number, number> = {
  1: 0, 2: 2, 3: 3, 4: 3, 5: 4, 6: 4, 7: 5, 8: 5, 9: 6, 10: 6,
  11: 7, 12: 7, 13: 8, 14: 8, 15: 9, 16: 9, 17: 10, 18: 10, 19: 11, 20: 11,
};

export const THIRD_CASTER_SPELLS_KNOWN: Record<number, number> = {
  1: 0, 2: 0, 3: 3, 4: 4, 5: 4, 6: 4, 7: 5, 8: 6, 9: 6, 10: 7,
  11: 8, 12: 8, 13: 9, 14: 10, 15: 10, 16: 11, 17: 11, 18: 11, 19: 12, 20: 13,
};

const CLASS_SPELLS_KNOWN_TABLES: Record<string, Record<number, number>> = {
  'Колдун': WARLOCK_SPELLS_KNOWN,
  'Чародей': SORCERER_SPELLS_KNOWN,
  'Бард': BARD_SPELLS_KNOWN,
  'Следопыт': RANGER_SPELLS_KNOWN,
};

export function getNewSpellsLearnedForLevel(className: string, subclass: string | undefined, newLevel: number): number {
  if (newLevel <= 1) return 0;
  const norm = normalizeClassName(className);

  // Wizard gets exactly 2 free spells in spellbook on every level 2-20
  if (norm === 'Волшебник') {
    return 2;
  }

  // 1/3 casters (Eldritch Knight, Arcane Trickster)
  if (norm === 'Воин' && isEldritchKnight(subclass)) {
    const prev = THIRD_CASTER_SPELLS_KNOWN[newLevel - 1] || 0;
    const curr = THIRD_CASTER_SPELLS_KNOWN[newLevel] || 0;
    return Math.max(0, curr - prev);
  }

  if (norm === 'Плут' && isArcaneTrickster(subclass)) {
    const prev = THIRD_CASTER_SPELLS_KNOWN[newLevel - 1] || 0;
    const curr = THIRD_CASTER_SPELLS_KNOWN[newLevel] || 0;
    return Math.max(0, curr - prev);
  }

  // Known casters (Warlock, Sorcerer, Bard, Ranger)
  const table = CLASS_SPELLS_KNOWN_TABLES[norm];
  if (table) {
    const prev = table[newLevel - 1] || 0;
    const curr = table[newLevel] || 0;
    return Math.max(0, curr - prev);
  }

  // Prepared divine casters (Cleric, Druid, Paladin, Artificer) & non-casters do not learn individual spells
  return 0;
}
