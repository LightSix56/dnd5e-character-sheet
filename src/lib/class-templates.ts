// Level-1 class templates derived from dnd-shared (via DND_COMPENDIUM_CLASSES)
// Single source of truth: hit dice, saves, proficiencies, features, equipment, scores,
// and level-1 spells come directly from dnd-shared/classes-core + dnd-shared/homebrew.

import { DND_COMPENDIUM_CLASSES, type CompendiumClass } from '../data/compendium/classes';
import { ALL_SKILLS, type AbilityName } from './dnd-constants';
import { calcModifier } from './character/stats';
import { createDefaultCharacter } from './character/lifecycle';
import type {
  Attack,
  CharacterData,
  SpellEntry,
  SpellSlotInfo,
} from './character/types';

export interface ClassTemplate {
  id: string;
  name: string;
  emoji: string;
  description: string;
  role: string;
  hitDieSize: number;
  primaryAbility: string;
  savingThrowProfs: AbilityName[];
  skillChoices: number;
  skillOptions: string[];
  recommendedSkills: string[];
  armorWeaponProfs: string;
  features: string;
  equipment: string;
  startingGold: string;
  spellcasting: {
    ability: AbilityName | '';
    isCaster: boolean;
    isPactMagic: boolean;
    cantripsKnown: number;
    spellsKnownAt1?: number;
    spellSlotsAt1?: Record<number, number>;
    cantripList?: string[];
    spellListAt1?: string[];
  };
  recommendedScores: Record<AbilityName, number>;
  typicalAC: number;
  typicalAttacks: Attack[];
}

interface ClassTemplateMeta {
  skillChoices: number;
  skillOptions: string[];
  recommendedSkills: string[];
  startingGold: string;
  typicalAC: number;
  typicalAttacks: Attack[];
  spellsKnownAt1?: number;
  spellSlotsAt1?: Record<number, number>;
  /** Half-casters (Paladin/Ranger) gain spellcasting at level 2; kept for TemplateModal "Гибриды" filter */
  halfCasterAbility?: AbilityName;
}

const CLASS_TEMPLATE_META: Record<string, ClassTemplateMeta> = {
  barbarian: {
    skillChoices: 2,
    skillOptions: ['Атлетика', 'Выживание', 'Запугивание', 'Природа', 'Проницательность', 'Внимательность', 'Уход за животными'],
    recommendedSkills: ['Атлетика', 'Внимательность'],
    startingGold: '2d4 × 10 зм',
    typicalAC: 14,
    typicalAttacks: [{ name: 'Секира', attackBonus: '+5', damageAndType: '1d12+3 рубящий' }],
  },
  'alt-barbarian': {
    skillChoices: 2,
    skillOptions: ['Атлетика', 'Выживание', 'Запугивание', 'Природа', 'Проницательность', 'Внимательность', 'Уход за животными'],
    recommendedSkills: ['Атлетика', 'Внимательность'],
    startingGold: '2d4 × 10 зм',
    typicalAC: 14,
    typicalAttacks: [{ name: 'Секира', attackBonus: '+5', damageAndType: '1d12+3 рубящий' }],
  },
  bard: {
    skillChoices: 3,
    skillOptions: ALL_SKILLS.slice(),
    recommendedSkills: ['Убеждение', 'Обман', 'Выступление'],
    startingGold: '5d4 × 10 зм',
    typicalAC: 13,
    typicalAttacks: [{ name: 'Рапира', attackBonus: '+4', damageAndType: '1d8+2 колющий' }],
    spellsKnownAt1: 4,
    spellSlotsAt1: { 1: 2 },
  },
  cleric: {
    skillChoices: 2,
    skillOptions: ['История', 'Медицина', 'Проницательность', 'Религия', 'Убеждение'],
    recommendedSkills: ['Медицина', 'Проницательность'],
    startingGold: '5d4 × 10 зм',
    typicalAC: 16,
    typicalAttacks: [{ name: 'Булава', attackBonus: '+4', damageAndType: '1d6+2 дробящий' }],
    spellsKnownAt1: 0,
    spellSlotsAt1: { 1: 2 },
  },
  druid: {
    skillChoices: 2,
    skillOptions: ['Анализ', 'Природа', 'Внимательность', 'Медицина', 'Проницательность', 'Выживание', 'Уход за животными'],
    recommendedSkills: ['Выживание', 'Внимательность'],
    startingGold: '2d4 × 10 зм',
    typicalAC: 15,
    typicalAttacks: [{ name: 'Скимитар', attackBonus: '+4', damageAndType: '1d6+2 рубящий' }],
    spellsKnownAt1: 0,
    spellSlotsAt1: { 1: 2 },
  },
  fighter: {
    skillChoices: 2,
    skillOptions: ['Акробатика', 'Атлетика', 'Внимательность', 'Выживание', 'Запугивание', 'История', 'Проницательность', 'Уход за животными'],
    recommendedSkills: ['Атлетика', 'Внимательность'],
    startingGold: '5d4 × 10 зм',
    typicalAC: 18,
    typicalAttacks: [{ name: 'Длинный меч', attackBonus: '+5', damageAndType: '1d8+3 рубящий (1d10 двуручн.)' }],
  },
  monk: {
    skillChoices: 2,
    skillOptions: ['Акробатика', 'Атлетика', 'История', 'Проницательность', 'Религия', 'Скрытность'],
    recommendedSkills: ['Акробатика', 'Проницательность'],
    startingGold: '5d4 зм',
    typicalAC: 15,
    typicalAttacks: [
      { name: 'Без оружия', attackBonus: '+4', damageAndType: '1d4+2 дробящий' },
      { name: 'Короткий меч', attackBonus: '+4', damageAndType: '1d6+2 колющий' },
    ],
  },
  paladin: {
    skillChoices: 2,
    skillOptions: ['Атлетика', 'Проницательность', 'Запугивание', 'Медицина', 'Убеждение', 'Религия'],
    recommendedSkills: ['Убеждение', 'Атлетика'],
    startingGold: '5d4 × 10 зм',
    typicalAC: 18,
    typicalAttacks: [{ name: 'Длинный меч', attackBonus: '+5', damageAndType: '1d8+3 рубящий' }],
    spellsKnownAt1: 0,
    spellSlotsAt1: {},
    halfCasterAbility: 'ХАР',
  },
  ranger: {
    skillChoices: 3,
    skillOptions: ['Анализ', 'Атлетика', 'Внимательность', 'Выживание', 'Природа', 'Проницательность', 'Скрытность', 'Уход за животными'],
    recommendedSkills: ['Выживание', 'Внимательность', 'Скрытность'],
    startingGold: '5d4 × 10 зм',
    typicalAC: 16,
    typicalAttacks: [
      { name: 'Длинный лук', attackBonus: '+4', damageAndType: '1d8+2 колющий' },
      { name: 'Короткий меч', attackBonus: '+4', damageAndType: '1d6+2 колющий' },
    ],
    spellsKnownAt1: 0,
    spellSlotsAt1: {},
    halfCasterAbility: 'МДР',
  },
  rogue: {
    skillChoices: 4,
    skillOptions: ['Акробатика', 'Анализ', 'Атлетика', 'Внимательность', 'Выступление', 'Запугивание', 'Ловкость рук', 'Обман', 'Проницательность', 'Скрытность', 'Убеждение'],
    recommendedSkills: ['Скрытность', 'Ловкость рук', 'Проницательность', 'Обман'],
    startingGold: '4d4 × 10 зм',
    typicalAC: 13,
    typicalAttacks: [{ name: 'Рапира', attackBonus: '+4', damageAndType: '1d8+2 колющий + 1d6 скрыт.' }],
  },
  sorcerer: {
    skillChoices: 2,
    skillOptions: ['Анализ', 'Магия', 'Обман', 'Запугивание', 'Убеждение', 'Проницательность'],
    recommendedSkills: ['Убеждение', 'Магия'],
    startingGold: '3d4 × 10 зм',
    typicalAC: 12,
    typicalAttacks: [{ name: 'Огненный снаряд', attackBonus: '+4', damageAndType: '1d10 огонь (120 фт.)' }],
    spellsKnownAt1: 2,
    spellSlotsAt1: { 1: 2 },
  },
  warlock: {
    skillChoices: 2,
    skillOptions: ['Анализ', 'Обман', 'История', 'Запугивание', 'Магия', 'Природа', 'Религия'],
    recommendedSkills: ['Запугивание', 'Обман'],
    startingGold: '4d4 × 10 зм',
    typicalAC: 13,
    typicalAttacks: [{ name: 'Лёгкий арбалет', attackBonus: '+4', damageAndType: '1d8+2 колющий' }],
    spellsKnownAt1: 2,
    spellSlotsAt1: { 1: 1 },
  },
  wizard: {
    skillChoices: 2,
    skillOptions: ['Анализ', 'История', 'Магия', 'Медицина', 'Природа', 'Проницательность', 'Религия'],
    recommendedSkills: ['Магия', 'Анализ'],
    startingGold: '4d4 × 10 зм',
    typicalAC: 12,
    typicalAttacks: [{ name: 'Огненный снаряд', attackBonus: '+4', damageAndType: '1d10 огонь (120 фт.)' }],
    spellsKnownAt1: 0,
    spellSlotsAt1: { 1: 2 },
  },
  artificer: {
    skillChoices: 2,
    skillOptions: ['Магия', 'История', 'Анализ', 'Медицина', 'Природа', 'Внимательность', 'Ловкость рук'],
    recommendedSkills: ['Анализ', 'Магия'],
    startingGold: '5d4 × 10 зм',
    typicalAC: 13,
    typicalAttacks: [{ name: 'Булава', attackBonus: '+2', damageAndType: '1d6 дробящий' }],
    spellsKnownAt1: 0,
    spellSlotsAt1: { 1: 2 },
  },
};

function buildClassTemplate(cls: CompendiumClass): ClassTemplate {
  const meta = CLASS_TEMPLATE_META[cls.id];
  const sc = cls.spellcasting;
  const isCaster = Boolean(sc?.isCaster || meta?.halfCasterAbility);

  return {
    id: cls.id,
    name: cls.name,
    emoji: cls.emoji,
    description: cls.description,
    role: cls.role,
    hitDieSize: cls.hitDieSize,
    primaryAbility: cls.primaryAbility,
    savingThrowProfs: [...cls.savingThrowProfs],
    skillChoices: meta?.skillChoices ?? 2,
    skillOptions: meta ? [...meta.skillOptions] : ALL_SKILLS.slice(),
    recommendedSkills: meta ? [...meta.recommendedSkills] : [],
    armorWeaponProfs: cls.armorWeaponProfs,
    features: cls.featuresAt1,
    equipment: cls.equipmentDefault,
    startingGold: meta?.startingGold ?? '4d4 × 10 зм',
    spellcasting: isCaster
      ? {
          ability: sc?.ability || meta?.halfCasterAbility || '',
          isCaster: true,
          isPactMagic: Boolean(sc?.isPactMagic),
          cantripsKnown: sc?.cantripsKnown ?? 0,
          ...(meta?.spellsKnownAt1 !== undefined ? { spellsKnownAt1: meta.spellsKnownAt1 } : {}),
          ...(meta?.spellSlotsAt1 !== undefined ? { spellSlotsAt1: { ...meta.spellSlotsAt1 } } : {}),
          cantripList: sc?.cantrips ? [...sc.cantrips] : [],
          spellListAt1: sc?.spellsAt1 ? [...sc.spellsAt1] : [],
        }
      : {
          ability: '',
          isCaster: false,
          isPactMagic: false,
          cantripsKnown: 0,
        },
    recommendedScores: { ...cls.recommendedScores },
    typicalAC: meta?.typicalAC ?? 12,
    typicalAttacks: meta ? meta.typicalAttacks.map(a => ({ ...a })) : [],
  };
}

export const CLASS_TEMPLATES: ClassTemplate[] = DND_COMPENDIUM_CLASSES.map(buildClassTemplate);

/** Apply a class template to a fresh character at level 1 */
export function applyClassTemplate(templateId: string): CharacterData {
  const template = CLASS_TEMPLATES.find(t => t.id === templateId);
  if (!template) return createDefaultCharacter();

  const char = createDefaultCharacter();
  char.className = template.name;
  char.classId = template.id;
  char.hitDice = `1d${template.hitDieSize}`;

  // Ability scores from standard array
  char.abilityScores = { ...template.recommendedScores };

  // Saving throw proficiencies
  for (const ab of template.savingThrowProfs) {
    char.savingThrowProficiencies[ab] = true;
  }

  // Skill proficiencies (recommended)
  for (const skill of template.recommendedSkills) {
    if (skill in char.skillProficiencies) {
      char.skillProficiencies[skill] = true;
    }
  }
  // Rogue expertise at level 1
  if (templateId === 'rogue') {
    for (const skill of template.recommendedSkills.slice(0, 2)) {
      if (skill in char.skillExpertise) {
        char.skillExpertise[skill] = true;
      }
    }
  }

  // Features
  char.featuresTraits = template.features;

  // Equipment
  char.equipment = template.equipment;

  // Proficiencies & languages
  char.otherProficienciesLanguages = template.armorWeaponProfs;

  // Leave armorClass null so dynamic AC calculation works automatically
  char.armorClass = null;

  // HP: max hit die + CON mod at level 1
  const conMod = calcModifier(char.abilityScores['ТЕЛ']);
  char.hpMax = template.hitDieSize + conMod;
  char.hpCurrent = char.hpMax;

  // Attacks
  char.attacks =
    template.typicalAttacks.length > 0
      ? template.typicalAttacks.map(a => ({ ...a }))
      : [{ name: '', attackBonus: '', damageAndType: '' }];

  // Spellcasting
  if (template.spellcasting.isCaster) {
    char.spellcastingClass = template.name;
    char.spellcastingAbility = template.spellcasting.ability;

    if (template.spellcasting.spellSlotsAt1) {
      const slots: Record<number, SpellSlotInfo> = {};
      for (const [lvl, count] of Object.entries(template.spellcasting.spellSlotsAt1)) {
        slots[Number(lvl)] = { totalSlots: count, expendedSlots: 0 };
      }
      char.spellSlots = slots;
    }

    if (template.spellcasting.cantripList && template.spellcasting.cantripList.length > 0) {
      char.cantrips = [...template.spellcasting.cantripList];
    }

    if (template.spellcasting.spellListAt1 && template.spellcasting.spellListAt1.length > 0) {
      const spells: SpellEntry[] = template.spellcasting.spellListAt1.map(name => ({ name, prepared: true }));
      char.spellsByLevel = { 1: spells };
    }
  }

  // Auto-equip starting armor, shield, and weapons into equippedSlots
  const slots: Record<string, any> = {};
  const eqLower = template.equipment.toLowerCase();

  if (eqLower.includes('кольчуга') || eqLower.includes('кольчугу')) {
    slots.armor = { id: 'tpl-armor', name: 'Кольчуга', slot: 'armor' };
    char.equippedArmor = 'Кольчуга';
  } else if (eqLower.includes('чешуйчатый доспех')) {
    slots.armor = { id: 'tpl-armor', name: 'Чешуйчатый доспех', slot: 'armor' };
    char.equippedArmor = 'Чешуйчатый доспех';
  } else if (eqLower.includes('кожаный доспех')) {
    slots.armor = { id: 'tpl-armor', name: 'Кожаный доспех', slot: 'armor' };
    char.equippedArmor = 'Кожаный доспех';
  } else if (eqLower.includes('кольчужная рубаха')) {
    slots.armor = { id: 'tpl-armor', name: 'Кольчужная рубаха', slot: 'armor' };
    char.equippedArmor = 'Кольчужная рубаха';
  }

  if (eqLower.includes('щит')) {
    slots.offHand = { id: 'tpl-shield', name: 'Щит', slot: 'offHand', isShield: true, bonusAC: 2 };
    char.equippedShield = true;
  }

  if (templateId === 'barbarian' || templateId === 'alt-barbarian') {
    slots.mainHand = { id: 'tpl-main', name: 'Секира', slot: 'mainHand', twoHanded: true };
  } else if (templateId === 'fighter') {
    slots.mainHand = { id: 'tpl-main', name: 'Длинный меч', slot: 'mainHand' };
  } else if (templateId === 'paladin') {
    slots.mainHand = { id: 'tpl-main', name: 'Длинный меч', slot: 'mainHand' };
  } else if (templateId === 'ranger') {
    slots.mainHand = { id: 'tpl-main', name: 'Короткий меч', slot: 'mainHand' };
    slots.offHand = { id: 'tpl-off', name: 'Короткий меч', slot: 'offHand' };
  } else if (templateId === 'rogue') {
    slots.mainHand = { id: 'tpl-main', name: 'Рапира', slot: 'mainHand' };
  } else if (templateId === 'monk') {
    slots.mainHand = { id: 'tpl-main', name: 'Короткий меч', slot: 'mainHand' };
  } else if (templateId === 'cleric') {
    slots.mainHand = { id: 'tpl-main', name: 'Булава', slot: 'mainHand' };
  } else if (templateId === 'druid') {
    slots.mainHand = { id: 'tpl-main', name: 'Скимитар', slot: 'mainHand' };
  } else if (templateId === 'bard') {
    slots.mainHand = { id: 'tpl-main', name: 'Рапира', slot: 'mainHand' };
  } else if (templateId === 'artificer') {
    slots.mainHand = { id: 'tpl-main', name: 'Булава', slot: 'mainHand' };
  } else if (templateId === 'wizard') {
    slots.mainHand = { id: 'tpl-main', name: 'Боевой посох', slot: 'mainHand' };
  } else if (templateId === 'warlock') {
    slots.mainHand = { id: 'tpl-main', name: 'Кинжал', slot: 'mainHand' };
  } else if (templateId === 'sorcerer') {
    slots.mainHand = { id: 'tpl-main', name: 'Кинжал', slot: 'mainHand' };
  }

  char.equippedSlots = slots;

  return char;
}
