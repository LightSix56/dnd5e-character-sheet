// Character Lifecycle: Creation, Normalization, Export, Race Application, Gender & Examples

import { ALL_SKILLS, type AbilityName } from '../dnd-constants';
import {
  backfillCanonicalIds,
  resolveRaceId,
  resolveSubraceId,
  resolveTraitCanonicalId,
} from '../canonical-ids';
import { getAC, getCalculatedAC } from './armor';
import type { BaseGenderChoice, CharacterData, LevelUpEntry, TraitItem } from './types';

export function applyRaceTemplate(
  char: CharacterData,
  race: {
    id?: string;
    name: string;
    speed: number;
    languages?: string[];
    abilityBonuses?: Partial<Record<AbilityName, number>>;
    traits?: { name: string; description: string }[];
  },
  subrace?: {
    id?: string;
    name: string;
    speed?: number;
    abilityBonuses?: Partial<Record<AbilityName, number>>;
    traits?: { name: string; description: string }[];
  }
): CharacterData {
  const updated = { ...char };
  updated.race = subrace ? `${race.name} (${subrace.name})` : race.name;
  updated.raceId = race.id ?? resolveRaceId(race.name);
  updated.subrace = subrace?.name || '';
  updated.subraceId = subrace ? (subrace.id ?? resolveSubraceId(subrace.name)) : undefined;
  updated.speed = subrace?.speed || race.speed || 30;

  const newBonuses: Record<AbilityName, number> = { 'СИЛ': 0, 'ЛОВ': 0, 'ТЕЛ': 0, 'ИНТ': 0, 'МДР': 0, 'ХАР': 0 };
  if (race.abilityBonuses) {
    for (const [ab, val] of Object.entries(race.abilityBonuses)) {
      if (ab in newBonuses) newBonuses[ab as AbilityName] += (val as number);
    }
  }
  if (subrace?.abilityBonuses) {
    for (const [ab, val] of Object.entries(subrace.abilityBonuses)) {
      if (ab in newBonuses) newBonuses[ab as AbilityName] += (val as number);
    }
  }
  updated.abilityBonuses = newBonuses;

  const allTraits = [...(race.traits || []), ...(subrace?.traits || [])];
  if (allTraits.length > 0) {
    const existingNames = new Set((updated.traitsList || []).map(t => t.name.toLowerCase()));
    const newItems: TraitItem[] = allTraits
      .filter(t => !existingNames.has(t.name.toLowerCase()))
      .map(t => {
        const canonicalId = resolveTraitCanonicalId(t.name);
        return {
          id: `race-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          ...(canonicalId ? { canonicalId } : {}),
          kind: 'racial-trait',
          name: t.name,
          source: `Раса: ${race.name}`,
          summary: t.name,
          description: t.description
        };
      });
    updated.traitsList = [...(updated.traitsList || []), ...newItems];
  }

  return updated;
}

// ── Create empty level-up entry ──
export function createEmptyLevelUpEntry(level: number): LevelUpEntry {
  return {
    level,
    hpGained: 0,
    asiAbilities: null,
    notes: '',
    newCantrips: [],
    newSpells: [],
    newSavingThrowProfs: [],
    newSkillProfs: [],
    newSkillExpertise: [],
    newAttacks: [],
    newProficienciesText: '',
    newEquipmentText: '',
  };
}

// ── Gender resolution helpers ──

export function resolveCharacterGender(baseChoice: BaseGenderChoice, customText?: string): string {
  if (baseChoice === 'Мужской') return 'Мужской';
  if (baseChoice === 'Женский') return 'Женский';
  const trimmed = (customText || '').trim();
  return trimmed || 'Другой';
}

export function parseCharacterGender(gender?: string): { baseChoice: BaseGenderChoice; customText: string } {
  if (!gender) return { baseChoice: 'Мужской', customText: '' };
  const trimmed = gender.trim();
  if (trimmed === 'Мужской') return { baseChoice: 'Мужской', customText: '' };
  if (trimmed === 'Женский') return { baseChoice: 'Женский', customText: '' };
  if (trimmed === 'Другой') return { baseChoice: 'Другой', customText: '' };
  return { baseChoice: 'Другой', customText: trimmed };
}

// ── Default Character ──

export function createDefaultCharacter(): CharacterData {
  const abilityScores: Record<AbilityName, number> = { 'СИЛ': 10, 'ЛОВ': 10, 'ТЕЛ': 10, 'ИНТ': 10, 'МДР': 10, 'ХАР': 10 };
  const abilityBonuses: Record<AbilityName, number> = { 'СИЛ': 0, 'ЛОВ': 0, 'ТЕЛ': 0, 'ИНТ': 0, 'МДР': 0, 'ХАР': 0 };
  const asiBonuses: Record<AbilityName, number> = { 'СИЛ': 0, 'ЛОВ': 0, 'ТЕЛ': 0, 'ИНТ': 0, 'МДР': 0, 'ХАР': 0 };
  const savingThrowProficiencies: Record<AbilityName, boolean> = { 'СИЛ': false, 'ЛОВ': false, 'ТЕЛ': false, 'ИНТ': false, 'МДР': false, 'ХАР': false };
  const skillProficiencies: Record<string, boolean> = {};
  const skillExpertise: Record<string, boolean> = {};
  for (const skill of ALL_SKILLS) {
    skillProficiencies[skill] = false;
    skillExpertise[skill] = false;
  }

  return {
    name: '',
    className: '',
    level: 1,
    background: '',
    playerName: '',
    race: '',
    subrace: '',
    subclass: '',
    alignment: '',
    experiencePoints: 0,
    inspiration: false,
    abilityScores,
    abilityBonuses,
    asiBonuses,
    savingThrowProficiencies,
    skillProficiencies,
    skillExpertise,
    armorClass: null,
    equippedArmor: '',
    equippedShield: false,
    equippedSlots: {},
    customItems: [],
    initiativeOverride: null,
    speed: 30,
    hpMax: null,
    hpCurrent: 0,
    hpTemp: 0,
    hitDice: '',
    deathSaveSuccesses: 0,
    deathSaveFailures: 0,
    attacks: [{ name: '', attackBonus: '', damageAndType: '' }],
    cp: 0, sp: 0, ep: 0, gp: 0, pp: 0,
    personalityTraits: '',
    ideals: '',
    bonds: '',
    flaws: '',
    otherProficienciesLanguages: '',
    featuresTraits: '',
    traitsList: [],
    equipment: '',
    potions: [],
    inventoryGear: [],
    gender: 'Мужской',
    age: '',
    height: '',
    weight: '',
    eyes: '',
    skin: '',
    hair: '',
    appearance: '',
    alliesOrganizations: '',
    additionalFeaturesTraits: '',
    backstory: '',
    treasure: '',
    spellcastingClass: '',
    spellcastingAbility: '',
    spellSlots: {},
    cantrips: [],
    spellsByLevel: {},
    levelHistory: [],
    conditions: [],
    concentration: null,
  };
}

/**
 * Universal character normalizer ensuring all required fields, sub-objects, and arrays exist.
 * If armorClass was serialized as the calculatedAC, it preserves armorClass as null so that
 * live stat, trait, and equipment changes continue to recalculate AC dynamically on the sheet.
 */
export function normalizeCharacterData(raw: Partial<CharacterData> | null | undefined): CharacterData {
  const defaults = createDefaultCharacter();
  if (!raw) return defaults;

  // Defensive unwrap: if raw is wrapped inside a room/combat snapshot ({ id, name, ..., data: { ... } })
  const source = (raw && typeof (raw as any).data === 'object' && (raw as any).data !== null && ((raw as any).data.abilityScores || (raw as any).data.className))
    ? { ...raw, ...(raw as any).data }
    : raw;

  const rawAC = source.armorClass;
  const rawCalcAC = (source as Record<string, unknown>).calculatedAC;
  const isAutoAC = typeof rawCalcAC === 'number' && rawAC === rawCalcAC;
  const normalizedArmorClass = isAutoAC ? null : (rawAC ?? null);

  return backfillCanonicalIds({
    ...defaults,
    ...source,
    armorClass: normalizedArmorClass,
    abilityScores: { ...defaults.abilityScores, ...(source.abilityScores || {}) },
    abilityBonuses: { ...defaults.abilityBonuses, ...(source.abilityBonuses || {}) },
    asiBonuses: { ...defaults.asiBonuses, ...(source.asiBonuses || {}) },
    savingThrowProficiencies: { ...defaults.savingThrowProficiencies, ...(source.savingThrowProficiencies || {}) },
    skillProficiencies: { ...defaults.skillProficiencies, ...(source.skillProficiencies || {}) },
    skillExpertise: { ...defaults.skillExpertise, ...(source.skillExpertise || {}) },
    spellSlots: { ...defaults.spellSlots, ...(source.spellSlots || {}) },
    spellsByLevel: { ...defaults.spellsByLevel, ...(source.spellsByLevel || {}) },
    attacks: Array.isArray(source.attacks) ? source.attacks : defaults.attacks,
    cantrips: Array.isArray(source.cantrips) ? source.cantrips : defaults.cantrips,
    levelHistory: Array.isArray(source.levelHistory) ? source.levelHistory : defaults.levelHistory,
    conditions: Array.isArray(source.conditions) ? source.conditions : defaults.conditions,
    concentration: source.concentration !== undefined ? source.concentration : defaults.concentration,
    potions: Array.isArray(source.potions) ? source.potions : (defaults.potions || []),
    inventoryGear: Array.isArray(source.inventoryGear) ? source.inventoryGear : (defaults.inventoryGear || []),
  });
}

/**
 * Prepares character object for export (JSON, cloud sync, public share, combat engine).
 * Evaluates getCalculatedAC and getAC so downstream consumers (combat engine, AI DM)
 * receive the exact calculated AC without needing to duplicate complex D&D 5e unarmored logic.
 */
export function serializeCharacterForExport(char: CharacterData): CharacterData & { calculatedAC: number } {
  return {
    ...char,
    calculatedAC: getCalculatedAC(char),
    armorClass: getAC(char),
  };
}

// ── Example Characters ──

export function createExampleWarrior(): CharacterData {
  const char = createDefaultCharacter();
  char.name = 'Торин Каменный Щит';
  char.className = 'Воин';
  char.classId = 'fighter';
  char.level = 5;
  char.background = 'Солдат';
  char.playerName = 'Алексей';
  char.race = 'Дворф (Горный)';
  char.raceId = 'dwarf';
  char.subraceId = 'mountain-dwarf';
  char.alignment = 'Законно-добрый';
  char.experiencePoints = 6500;
  char.inspiration = true;
  char.abilityScores = { 'СИЛ': 16, 'ЛОВ': 10, 'ТЕЛ': 14, 'ИНТ': 8, 'МДР': 12, 'ХАР': 10 };
  char.abilityBonuses = { 'СИЛ': 2, 'ЛОВ': 0, 'ТЕЛ': 2, 'ИНТ': 0, 'МДР': 0, 'ХАР': 0 };
  char.asiBonuses = { 'СИЛ': 2, 'ЛОВ': 0, 'ТЕЛ': 0, 'ИНТ': 0, 'МДР': 0, 'ХАР': 0 };
  char.savingThrowProficiencies = { 'СИЛ': true, 'ЛОВ': false, 'ТЕЛ': true, 'ИНТ': false, 'МДР': false, 'ХАР': false };
  char.skillProficiencies = {
    'Акробатика': false, 'Анализ': false, 'Атлетика': true,
    'Внимательность': true, 'Выживание': false, 'Выступление': false,
    'Запугивание': true, 'История': false, 'Ловкость рук': false,
    'Магия': false, 'Медицина': false, 'Обман': false,
    'Природа': false, 'Проницательность': false, 'Религия': false,
    'Скрытность': false, 'Убеждение': false, 'Уход за животными': false,
  };
  char.armorClass = 18;
  char.speed = 25;
  char.hpMax = 49;
  char.hpCurrent = 49;
  char.hitDice = '5d10';
  char.attacks = [
    { name: 'Боевой топор +1', attackBonus: '+7', damageAndType: '1d8+4 рубящий' },
    { name: 'Ручной арбалет', attackBonus: '+5', damageAndType: '1d6 колющий' },
  ];
  char.cp = 47; char.sp = 12; char.gp = 85; char.pp = 2;
  char.personalityTraits = 'Я всегда планирую заранее, даже в самых простых ситуациях.';
  char.ideals = 'Честь — превыше всего. Моё слово — закон.';
  char.bonds = 'Я сражаюсь за тех, кто не может постоять за себя.';
  char.flaws = 'Я слишком упрям и редко меняю своё решение.';
  char.otherProficienciesLanguages = 'Владение: Все доспехи, щиты, простое и воинское оружие\nИнструменты: Набор кузнеца\nЯзыки: Общий, Дворфийский';
  char.featuresTraits = 'Боевой стиль (Оборона)\nВторое дыхание\nДейственный удар\nУлучшение характеристики: СИЛ +2\nДополнительная атака\nДворфья выносливость\nЗнание камня';
  char.equipment = 'Кольчуга, Щит, Боевой топор +1, Ручной арбалет (20 болтов), Набор путешественника';
  char.equippedArmor = 'Кольчуга';
  char.equippedShield = true;
  char.equippedSlots = {
    armor: { id: 'war-armor', name: 'Кольчуга', slot: 'armor' },
    mainHand: { id: 'war-weapon', name: 'Боевой топор', slot: 'mainHand', bonusAttack: 1, bonusDamage: 1 },
    offHand: { id: 'war-shield', name: 'Щит', slot: 'offHand', isShield: true, bonusAC: 2 },
  };
  char.age = '62'; char.height = '135 см'; char.weight = '77 кг';
  char.eyes = 'Карие'; char.skin = 'Загорелая'; char.hair = 'Рыжая';
  char.appearance = 'Коренастый дворф с широкой грудью и мощными руками кузнеца. Рыжая борода заплетена в косы.';
  char.backstory = 'Торин родился в Цитадели Адбар в клане кузнецов. Вместо кузницы выбрал путь воина.';
  char.levelHistory = [
    { level: 2, hpGained: 7, asiAbilities: null, notes: 'Действенный удар', newCantrips: [], newSpells: [], newSavingThrowProfs: [], newSkillProfs: [], newSkillExpertise: [], newAttacks: [], newProficienciesText: '', newEquipmentText: '' },
    { level: 3, hpGained: 7, asiAbilities: null, notes: 'Архетип воина: Мастер боевых искусств', newCantrips: [], newSpells: [], newSavingThrowProfs: [], newSkillProfs: [], newSkillExpertise: [], newAttacks: [], newProficienciesText: '', newEquipmentText: '' },
    { level: 4, hpGained: 7, asiAbilities: ['СИЛ', 'СИЛ'], notes: 'Улучшение характеристики', newCantrips: [], newSpells: [], newSavingThrowProfs: [], newSkillProfs: [], newSkillExpertise: [], newAttacks: [], newProficienciesText: '', newEquipmentText: '' },
    { level: 5, hpGained: 9, asiAbilities: null, notes: 'Дополнительная атака', newCantrips: [], newSpells: [], newSavingThrowProfs: [], newSkillProfs: [], newSkillExpertise: [], newAttacks: [], newProficienciesText: '', newEquipmentText: '' },
  ];
  return char;
}

export function createExampleWizard(): CharacterData {
  const char = createDefaultCharacter();
  char.name = 'Элара Звёздный Ветер';
  char.className = 'Волшебник';
  char.classId = 'wizard';
  char.level = 5;
  char.background = 'Мудрец';
  char.playerName = 'Мария';
  char.race = 'Высший эльф';
  char.raceId = 'elf';
  char.subraceId = 'elf-high';
  char.alignment = 'Хаотично-добрый';
  char.abilityScores = { 'СИЛ': 8, 'ЛОВ': 14, 'ТЕЛ': 12, 'ИНТ': 17, 'МДР': 12, 'ХАР': 10 };
  char.abilityBonuses = { 'СИЛ': 0, 'ЛОВ': 2, 'ТЕЛ': 0, 'ИНТ': 1, 'МДР': 0, 'ХАР': 0 };
  char.asiBonuses = { 'СИЛ': 0, 'ЛОВ': 0, 'ТЕЛ': 0, 'ИНТ': 2, 'МДР': 0, 'ХАР': 0 };
  char.savingThrowProficiencies = { 'СИЛ': false, 'ЛОВ': false, 'ТЕЛ': false, 'ИНТ': true, 'МДР': true, 'ХАР': false };
  char.skillProficiencies = {
    'Акробатика': false, 'Анализ': true, 'Атлетика': false,
    'Внимательность': false, 'Выживание': false, 'Выступление': false,
    'Запугивание': false, 'История': true, 'Ловкость рук': false,
    'Магия': true, 'Медицина': false, 'Обман': false,
    'Природа': false, 'Проницательность': true, 'Религия': true,
    'Скрытность': false, 'Убеждение': false, 'Уход за животными': false,
  };
  char.armorClass = 12;
  char.speed = 30;
  char.hpMax = 28;
  char.hpCurrent = 28;
  char.hitDice = '5d6';
  char.attacks = [{ name: 'Огненный снаряд', attackBonus: '+7', damageAndType: '1d10+4 огонь' }];
  char.equippedSlots = {
    mainHand: { id: 'wiz-staff', name: 'Боевой посох', slot: 'mainHand' },
  };
  char.sp = 8; char.gp = 42;
  char.personalityTraits = 'Я одержима знаниями и всегда ищу новые заклинания.';
  char.ideals = 'Знание должно быть свободным.';
  char.bonds = 'Древний гримуар моей наставницы — моя самая ценная вещь.';
  char.flaws = 'Я легко отвлекаюсь на интересные магические феномены.';
  char.otherProficienciesLanguages = 'Кинжалы, дротики, пращи, посохи\nЯзыки: Общий, Эльфийский, Драконий';
  char.featuresTraits = 'Восстановление дуги\nЗачарование\nТрадиция: Школа Воплощения\nУлучшение характеристики: ИНТ +2';
  char.equipment = 'Посох, Компонентная сумка, Книга заклинаний, Набор учёного';
  char.age = '125'; char.height = '170 см'; char.weight = '59 кг';
  char.eyes = 'Серебристые'; char.skin = 'Бледная'; char.hair = 'Чёрная с серебром';
  char.spellcastingClass = 'Волшебник';
  char.spellcastingAbility = 'ИНТ';
  char.spellSlots = { 1: { totalSlots: 4, expendedSlots: 0 }, 2: { totalSlots: 3, expendedSlots: 0 }, 3: { totalSlots: 2, expendedSlots: 0 } };
  char.cantrips = ['Огненный снаряд', 'Маленькая иллюзия', 'Престидижитация', 'Луч мороза'];
  char.spellsByLevel = {
    1: [{ name: 'Опознание', prepared: true }, { name: 'Магический снаряд', prepared: true }, { name: 'Щит', prepared: true }, { name: 'Доспех мага', prepared: true }, { name: 'Обнаружение магии', prepared: true }, { name: 'Волна грома', prepared: false }],
    2: [{ name: 'Невидимость', prepared: true }, { name: 'Паутина', prepared: true }, { name: 'Туманный шаг', prepared: true }],
    3: [{ name: 'Огненный шар', prepared: true }, { name: 'Молния', prepared: true }],
  };
  char.levelHistory = [
    { level: 2, hpGained: 5, asiAbilities: null, notes: 'Традиция волшебства: Школа Воплощения', newCantrips: [], newSpells: [], newSavingThrowProfs: [], newSkillProfs: [], newSkillExpertise: [], newAttacks: [], newProficienciesText: '', newEquipmentText: '' },
    { level: 3, hpGained: 5, asiAbilities: null, notes: 'Заклинания 2 уровня', newCantrips: [], newSpells: [{ level: 2, name: 'Невидимость', prepared: true }, { level: 2, name: 'Паутина', prepared: true }, { level: 2, name: 'Туманный шаг', prepared: true }], newSavingThrowProfs: [], newSkillProfs: [], newSkillExpertise: [], newAttacks: [], newProficienciesText: '', newEquipmentText: '' },
    { level: 4, hpGained: 5, asiAbilities: ['ИНТ', 'ИНТ'], notes: 'Улучшение характеристики', newCantrips: [], newSpells: [], newSavingThrowProfs: [], newSkillProfs: [], newSkillExpertise: [], newAttacks: [], newProficienciesText: '', newEquipmentText: '' },
    { level: 5, hpGained: 5, asiAbilities: null, notes: 'Заклинания 3 уровня', newCantrips: [], newSpells: [{ level: 3, name: 'Огненный шар', prepared: true }, { level: 3, name: 'Молния', prepared: true }], newSavingThrowProfs: [], newSkillProfs: [], newSkillExpertise: [], newAttacks: [], newProficienciesText: '', newEquipmentText: '' },
  ];
  return char;
}
