import {
  AbilityName,
  CharacterData,
  calcProficiencyBonus,
  getHitDieAverage,
  getHitDieSize,
  getHitDiceNotation,
  getModifier,
  getTotalScore,
} from '@/lib/dnd-types';
import {
  getEffectiveClassId,
  hasFeat,
  resolveSubclassId,
} from '@/lib/canonical-ids';
import {
  getClassFeaturesForLevel,
  getClassSubclassLevel,
  getSubclassesForClass,
  getSpellSlotsForClassLevel,
  getNewSpellLevelUnlocked,
  isClassASILevel,
  getRacialFeaturesForLevel,
  getRacialHPBonusPerLevel,
  getMaxAvailableSpellSlotLevel,
  normalizeClassName,
  getNewCantripsGainedForLevel,
  getNewSpellsLearnedForLevel,
  type CompendiumFeat,
  type CompendiumSubclass,
} from '@/data/compendium';
import {
  getAutoGrantedSpellsForLevel,
  type AutoGrantedSpell,
} from '@/data/compendium/auto-spells-engine';
import { getThirdCasterSpellSlots } from '@/components/levelup/level-up-choices';
import { MAX_LEVEL } from '@/lib/xp-thresholds';
import type { FeatApplicationResult } from '@/lib/feat-choices-engine';

const SPELLCASTER_CLASSES = new Set([
  'Волшебник',
  'Чародей',
  'Бард',
  'Колдун',
  'Жрец',
  'Друид',
  'Паладин',
  'Следопыт',
  'Изобретатель',
]);

export interface LevelUpContext {
  newLevel: number;
  isAboveMaxLevel: boolean;
  dieSize: number;
  diceNotation: string;
  conMod: number;
  currentConScore: number;
  normClass: string;
  isWarlockChar: boolean;
  hasTough: boolean;
  racialHPBonus: number;
  classFeatures: ReturnType<typeof getClassFeaturesForLevel>;
  isASI: boolean;
  subclassReqLevel: number;
  isSubclassChoice: boolean;
  availableSubclasses: CompendiumSubclass[];
  effectiveSubclass: string;
  currentSubclassObj: CompendiumSubclass | null;
  subclassFeatures: NonNullable<CompendiumSubclass['features']>;
  isThirdCaster: boolean;
  newSpellSlots: Record<number, number> | null;
  unlockedCircle: number | null;
  profChanged: boolean;
  racialFeatures: ReturnType<typeof getRacialFeaturesForLevel>;
  autoSpells: AutoGrantedSpell[];
  charWithEffectiveSubclass: CharacterData;
  maxSlotLevelAtNewLevel: number;
  isSpellcasterClass: boolean;
  hasSpellSlots: boolean;
  isCasterAtNewLevel: boolean;
  newCantripsGained: number;
  newSpellsLearned: number;
  defaultSpellLevel: number;
  draconicHPBonus: number;
}

export function computeLevelUpContext(
  char: CharacterData,
  newLevel: number,
  chosenSubclass?: string
): LevelUpContext {
  const isAboveMaxLevel = newLevel > MAX_LEVEL;
  const dieSize = char.hitDice ? getHitDieSize(char.hitDice) : 8;
  const diceNotation = char.hitDice ? getHitDiceNotation(char.hitDice) : 'd';
  const conMod = getModifier(char, 'ТЕЛ');
  const currentConScore = getTotalScore(char, 'ТЕЛ');
  const normClass = normalizeClassName(char.className || '');
  const isWarlockChar = normClass === 'Колдун';

  // Tough feat bonus (+2 HP per level, +2*char.level retroactive if taken now)
  const hasTough = hasFeat(char, 'tough');

  // Racial HP bonus (Hill Dwarf: +1 HP per level)
  const racialHPBonus = getRacialHPBonusPerLevel(char.race, char.subrace);

  const classFeatures = getClassFeaturesForLevel(char.className, newLevel);
  const isASI = isClassASILevel(char.className, newLevel);
  const subclassReqLevel = getClassSubclassLevel(char.className);
  const isSubclassChoice = !char.subclass && newLevel >= subclassReqLevel;
  const availableSubclasses = getSubclassesForClass(char.className);

  const effectiveSubclass =
    char.subclass || (isSubclassChoice ? (chosenSubclass ?? availableSubclasses[0]?.name ?? '') : '');

  const currentSubclassObj = effectiveSubclass
    ? availableSubclasses.find(
        s =>
          s.name.toLowerCase() === effectiveSubclass.toLowerCase() ||
          s.nameEn.toLowerCase() === effectiveSubclass.toLowerCase()
      ) || null
    : null;

  const subclassFeatures = !currentSubclassObj?.features
    ? []
    : isSubclassChoice
      ? currentSubclassObj.features.filter(f => f.level <= newLevel)
      : currentSubclassObj.features.filter(f => f.level === newLevel);

  const subId =
    currentSubclassObj?.id ??
    (isSubclassChoice ? undefined : char.subclassId) ??
    resolveSubclassId(effectiveSubclass, getEffectiveClassId(char));
  const isThirdCaster = subId === 'eldritch-knight' || subId === 'arcane-trickster';

  const newSpellSlots = isThirdCaster
    ? getThirdCasterSpellSlots(newLevel)
    : getSpellSlotsForClassLevel(char.className, newLevel);

  let unlockedCircle: number | null;
  if (isThirdCaster) {
    const cur = getThirdCasterSpellSlots(newLevel);
    const prev = newLevel > 3 ? getThirdCasterSpellSlots(newLevel - 1) : null;
    const curMax = cur ? Math.max(...Object.keys(cur).map(Number)) : 0;
    const prevMax = prev ? Math.max(...Object.keys(prev).map(Number)) : 0;
    unlockedCircle = curMax > prevMax ? curMax : null;
  } else {
    unlockedCircle = getNewSpellLevelUnlocked(char.className, newLevel);
  }

  const profChanged = calcProficiencyBonus(newLevel) !== calcProficiencyBonus(char.level);
  const racialFeatures = getRacialFeaturesForLevel(char.race, char.subrace, newLevel);
  const autoSpells = getAutoGrantedSpellsForLevel(char, newLevel, effectiveSubclass);

  const charWithEffectiveSubclass: CharacterData = {
    ...char,
    subclass: effectiveSubclass,
  };

  const maxSlotLevelAtNewLevel = getMaxAvailableSpellSlotLevel(charWithEffectiveSubclass, newLevel);
  const isSpellcasterClass = SPELLCASTER_CLASSES.has(normClass) || isThirdCaster;
  const hasSpellSlots = Boolean(newSpellSlots && Object.keys(newSpellSlots).length > 0);
  const isCasterAtNewLevel =
    isSpellcasterClass || hasSpellSlots || maxSlotLevelAtNewLevel > 0;

  const newCantripsGained = getNewCantripsGainedForLevel(normClass, effectiveSubclass, newLevel);
  const newSpellsLearned = getNewSpellsLearnedForLevel(normClass, effectiveSubclass, newLevel);
  const defaultSpellLevel = Math.min(unlockedCircle || 1, Math.max(1, maxSlotLevelAtNewLevel));

  const subLower = effectiveSubclass.toLowerCase();
  const draconicHPBonus =
    normClass === 'Чародей' && (subLower.includes('дракон') || subLower.includes('draconic'))
      ? 1
      : 0;

  return {
    newLevel,
    isAboveMaxLevel,
    dieSize,
    diceNotation,
    conMod,
    currentConScore,
    normClass,
    isWarlockChar,
    hasTough,
    racialHPBonus,
    classFeatures,
    isASI,
    subclassReqLevel,
    isSubclassChoice,
    availableSubclasses,
    effectiveSubclass,
    currentSubclassObj,
    subclassFeatures,
    isThirdCaster,
    newSpellSlots,
    unlockedCircle,
    profChanged,
    racialFeatures,
    autoSpells,
    charWithEffectiveSubclass,
    maxSlotLevelAtNewLevel,
    isSpellcasterClass,
    hasSpellSlots,
    isCasterAtNewLevel,
    newCantripsGained,
    newSpellsLearned,
    defaultSpellLevel,
    draconicHPBonus,
  };
}

export interface LevelUpHpInput {
  char: CharacterData;
  ctx: LevelUpContext;
  hpMode: 'average' | 'roll';
  hpRoll: number;
  asiChoice: 'stats' | 'feat';
  asiAbility1: AbilityName;
  asiAbility2: AbilityName;
  isASIOverCap: boolean;
  selectedFeat?: CompendiumFeat;
  featApp: FeatApplicationResult | null;
}

export interface LevelUpHpSummary {
  isPickingToughNow: boolean;
  conDelta: number;
  newConMod: number;
  conModDelta: number;
  retroConHP: number;
  retroToughHP: number;
  toughBonus: number;
  avgHP: number;
  finalHP: number;
}

export function computeLevelUpHp(input: LevelUpHpInput): LevelUpHpSummary {
  const {
    char,
    ctx,
    hpMode,
    hpRoll,
    asiChoice,
    asiAbility1,
    asiAbility2,
    isASIOverCap,
    selectedFeat,
    featApp,
  } = input;

  const isPickingToughNow = Boolean(
    ctx.isASI &&
      asiChoice === 'feat' &&
      selectedFeat &&
      (selectedFeat.id === 'tough' ||
        selectedFeat.name.toLowerCase().includes('живучий') ||
        selectedFeat.nameEn.toLowerCase() === 'tough')
  );

  let conDelta = 0;
  if (ctx.isASI) {
    if (asiChoice === 'stats' && !isASIOverCap) {
      let inc = 0;
      if (asiAbility1 === 'ТЕЛ') inc += 1;
      if (asiAbility2 === 'ТЕЛ') inc += 1;
      conDelta = Math.max(0, Math.min(20 - ctx.currentConScore, inc));
    } else if (
      asiChoice === 'feat' &&
      featApp?.abilityBonus === 'ТЕЛ' &&
      ctx.currentConScore < 20
    ) {
      conDelta = 1;
    }
  }

  const newConMod = Math.floor((ctx.currentConScore + conDelta - 10) / 2);
  const conModDelta = Math.max(0, newConMod - ctx.conMod);
  const retroConHP = conModDelta * (char.level || 1);
  const retroToughHP = !ctx.hasTough && isPickingToughNow ? 2 * (char.level || 1) : 0;
  const toughBonus = ctx.hasTough || isPickingToughNow ? 2 : 0;

  const avgHP =
    Math.max(
      1,
      (char.hitDice ? getHitDieAverage(char.hitDice) : 5) +
        newConMod +
        toughBonus +
        ctx.racialHPBonus +
        ctx.draconicHPBonus
    ) +
    retroConHP +
    retroToughHP;

  const finalHP =
    hpMode === 'average'
      ? avgHP
      : Math.max(
          1,
          hpRoll + newConMod + toughBonus + ctx.racialHPBonus + ctx.draconicHPBonus
        ) +
        retroConHP +
        retroToughHP;

  return {
    isPickingToughNow,
    conDelta,
    newConMod,
    conModDelta,
    retroConHP,
    retroToughHP,
    toughBonus,
    avgHP,
    finalHP,
  };
}
