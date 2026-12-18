'use client';

import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  CharacterData,
  AbilityName,
  ABILITY_NAMES,
  ABILITY_FULL,
  formatModifier,
  calcProficiencyBonus,
  getTotalScore,
  getModifier,
  LevelUpEntry,
  TraitItem,
  getHitDieSize,
  getHitDieAverage,
  getHitDiceNotation,
} from '@/lib/dnd-types';
import {
  getEffectiveClassId,
  hasFeat,
  resolveFightingStyleId,
  resolveSubclassId,
} from '@/lib/canonical-ids';
import {
  getClassFeaturesForLevel,
  getClassSubclassLevel,
  getSubclassesForClass,
  getSpellSlotsForClassLevel,
  getNewSpellLevelUnlocked,
  isClassASILevel,
  DND_COMPENDIUM_FEATS,
  getFeats,
  checkFeatPrerequisites,
  getRacialFeaturesForLevel,
  getRacialHPBonusPerLevel,
  getAvailableSpellsForCharacter,
  getMaxAvailableSpellSlotLevel,
  normalizeClassName,
  getNewCantripsGainedForLevel,
  getNewSpellsLearnedForLevel,
} from '@/data/compendium';
import {
  getAutoGrantedSpellsForLevel,
  type AutoGrantedSpell,
} from '@/data/compendium/auto-spells-engine';
import {
  getLevelUpChoicesConfig,
  getThirdCasterSpellSlots,
  METAMAGIC_OPTIONS,
  DRACONIC_ANCESTRY_OPTIONS,
  DIVINE_AFFINITY_OPTIONS,
  BLADESINGING_WEAPONS,
  BATTLE_MASTER_MANEUVERS,
  ARTIFICER_INFUSIONS,
  FIGHTER_RUNES,
  FIGHTER_ARCANE_SHOTS,
  MONK_ELEMENTAL_DISCIPLINES,
  getKnownSpellNames,
  filterAvailableSpells,
  normalizeSpellName,
} from './level-up-choices';
import { MAX_LEVEL } from '@/lib/xp-thresholds';
import { BARBARIAN_EXPLOITS } from '@/data/compendium/barbarian-exploits';
import { DND_COMPENDIUM_SPELLS } from '@/data/compendium/spells';
import {
  WARLOCK_INVOCATIONS,
  WARLOCK_PACT_BOONS,
  WARLOCK_PACT_BOONS_LIST,
  GENIE_KINDS,
  GENIE_KINDS_LIST,
  WARLOCK_MYSTIC_ARCANUM_SPELLS,
} from '@/data/compendium/warlock-choices';
import {
  getFeatChoicesConfig,
  createInitialFeatSelections,
  validateFeatChoices,
  buildFeatApplicationResult,
  type FeatChoiceSelections,
} from '@/lib/feat-choices-engine';
import { FeatChoicesPanel } from '@/components/shared/FeatChoicesPanel';
import { FIGHTING_STYLES } from '@/components/wizard/wizard-helpers';
import {
  AutocompleteInput,
  type AutocompleteItem,
} from '@/components/compendium/AutocompleteInput';
import {
  D20Icon,
  CrossedSwordsIcon,
  SparklesDndIcon,
  ScrollIcon,
  SpellbookIcon,
  GoldSealCheckIcon,
  CrystalBallDndIcon,
  HourglassIcon,
  EngravedShieldIcon,
  WarningSignIcon,
} from '@/components/dnd-icons';
import { useEscapeKey } from '@/hooks/useEscapeKey';

export interface LevelUpModalProps {
  char: CharacterData;
  onConfirm: (entry: LevelUpEntry) => void;
  onCancel: () => void;
}

export const LevelUpModal = React.memo(function LevelUpModal({
  char,
  onConfirm,
  onCancel,
}: LevelUpModalProps) {
  useEscapeKey(onCancel);
  const newLevel = char.level + 1;
  const isAboveMaxLevel = newLevel > MAX_LEVEL;
  const dieSize = char.hitDice ? getHitDieSize(char.hitDice) : 8;
  const diceNotation = char.hitDice ? getHitDiceNotation(char.hitDice) : 'd';
  const conMod = getModifier(char, 'ТЕЛ');
  const currentConScore = getTotalScore(char, 'ТЕЛ');
  const normClass = useMemo(
    () => normalizeClassName(char.className || ''),
    [char.className]
  );

  // Tough feat bonus (+2 HP per level, +2*char.level retroactive if taken now)
  const hasTough = hasFeat(char, 'tough');

  // Racial HP bonus (Hill Dwarf: +1 HP per level)
  const racialHPBonus = getRacialHPBonusPerLevel(char.race, char.subrace);

  // Class progression data
  const classFeatures = useMemo(
    () => getClassFeaturesForLevel(char.className, newLevel),
    [char.className, newLevel]
  );
  const isASI = useMemo(
    () => isClassASILevel(char.className, newLevel),
    [char.className, newLevel]
  );
  const subclassReqLevel = useMemo(
    () => getClassSubclassLevel(char.className),
    [char.className]
  );
  const isSubclassChoice = !char.subclass && newLevel >= subclassReqLevel;
  const availableSubclasses = useMemo(
    () => getSubclassesForClass(char.className),
    [char.className]
  );

  // Subclass choice
  const [chosenSubclass, setChosenSubclass] = useState<string>(
    availableSubclasses[0]?.name || ''
  );
  const effectiveSubclass =
    char.subclass || (isSubclassChoice ? chosenSubclass : '');

  // Subclass object
  const currentSubclassObj = useMemo(() => {
    if (!effectiveSubclass) return null;
    return (
      availableSubclasses.find(
        s =>
          s.name.toLowerCase() === effectiveSubclass.toLowerCase() ||
          s.nameEn.toLowerCase() === effectiveSubclass.toLowerCase()
      ) || null
    );
  }, [effectiveSubclass, availableSubclasses]);

  // Subclass features for this level
  const subclassFeatures = useMemo(() => {
    if (!currentSubclassObj?.features) return [];
    if (isSubclassChoice) {
      return currentSubclassObj.features.filter(f => f.level <= newLevel);
    }
    return currentSubclassObj.features.filter(f => f.level === newLevel);
  }, [currentSubclassObj, isSubclassChoice, newLevel]);

  // Third-caster check
  const isThirdCaster = useMemo(() => {
    const subId =
      currentSubclassObj?.id ??
      (isSubclassChoice ? undefined : char.subclassId) ??
      resolveSubclassId(effectiveSubclass, getEffectiveClassId(char));
    return subId === 'eldritch-knight' || subId === 'arcane-trickster';
  }, [currentSubclassObj, isSubclassChoice, char, effectiveSubclass]);

  const newSpellSlots = useMemo(() => {
    if (isThirdCaster) {
      return getThirdCasterSpellSlots(newLevel);
    }
    return getSpellSlotsForClassLevel(char.className, newLevel);
  }, [isThirdCaster, char.className, newLevel]);

  const unlockedCircle = useMemo(() => {
    if (isThirdCaster) {
      const cur = getThirdCasterSpellSlots(newLevel);
      const prev = newLevel > 3 ? getThirdCasterSpellSlots(newLevel - 1) : null;
      const curMax = cur ? Math.max(...Object.keys(cur).map(Number)) : 0;
      const prevMax = prev ? Math.max(...Object.keys(prev).map(Number)) : 0;
      return curMax > prevMax ? curMax : null;
    }
    return getNewSpellLevelUnlocked(char.className, newLevel);
  }, [isThirdCaster, char.className, newLevel]);

  const profChanged =
    calcProficiencyBonus(newLevel) !== calcProficiencyBonus(char.level);

  // Racial progression features
  const racialFeatures = useMemo(
    () => getRacialFeaturesForLevel(char.race, char.subrace, newLevel),
    [char.race, char.subrace, newLevel]
  );

  // Auto-granted spells engine
  const autoSpells: AutoGrantedSpell[] = useMemo(() => {
    return getAutoGrantedSpellsForLevel(char, newLevel, effectiveSubclass);
  }, [char, newLevel, effectiveSubclass]);

  // States
  const [hpMode, setHpMode] = useState<'average' | 'roll'>('average');
  const [hpRoll, setHpRoll] = useState(dieSize);

  const rollHpDie = useCallback(() => {
    const rolled = Math.floor(Math.random() * dieSize) + 1;
    setHpRoll(rolled);
  }, [dieSize]);

  // Selected features (class & subclass)
  const [selectedFeatures, setSelectedFeatures] = useState<
    Record<string, boolean>
  >(() => {
    const init: Record<string, boolean> = {};
    for (const f of classFeatures) init[f.name] = true;
    for (const sf of subclassFeatures) init[sf.name] = true;
    return init;
  });

  useEffect(() => {
    setSelectedFeatures(prev => {
      const next: Record<string, boolean> = {};
      for (const f of classFeatures) {
        next[f.name] = prev[f.name] !== undefined ? prev[f.name] : true;
      }
      for (const sf of subclassFeatures) {
        next[sf.name] = true;
      }
      return next;
    });
  }, [classFeatures, subclassFeatures]);

  // Selected racial features
  const [selectedRacialFeatures, setSelectedRacialFeatures] = useState<
    Record<string, boolean>
  >(() => {
    const init: Record<string, boolean> = {};
    for (const rf of racialFeatures) init[rf.name] = true;
    return init;
  });

  const activeAutoSpells: AutoGrantedSpell[] = useMemo(() => {
    return autoSpells.filter(as => {
      if (!as.isRacial) return true;
      const matchingRf = racialFeatures.find(
        rf => rf.spell && normalizeSpellName(rf.spell.name) === normalizeSpellName(as.name)
      );
      return matchingRf ? Boolean(selectedRacialFeatures[matchingRf.name]) : true;
    });
  }, [autoSpells, racialFeatures, selectedRacialFeatures]);

  // Interactive choices states (declared before choicesConfig so runtime Warlock choices flow in)
  const [selectedPactBoon, setSelectedPactBoon] = useState<string>('blade');
  const [selectedTomeCantrips, setSelectedTomeCantrips] = useState<string[]>([]);

  const charWithEffectiveSubclass = useMemo(() => {
    return { ...char, subclass: effectiveSubclass };
  }, [char, effectiveSubclass]);

  const maxSlotLevelAtNewLevel = useMemo(() => {
    return getMaxAvailableSpellSlotLevel(charWithEffectiveSubclass, newLevel);
  }, [charWithEffectiveSubclass, newLevel]);

  const isSpellcasterClass = useMemo(() => {
    const casters = [
      'Волшебник',
      'Чародей',
      'Бард',
      'Колдун',
      'Жрец',
      'Друид',
      'Паладин',
      'Следопыт',
      'Изобретатель',
    ];
    return casters.includes(normClass) || isThirdCaster;
  }, [normClass, isThirdCaster]);

  const hasSpellSlots = Boolean(
    newSpellSlots && Object.keys(newSpellSlots).length > 0
  );
  const isCasterAtNewLevel =
    isSpellcasterClass || hasSpellSlots || maxSlotLevelAtNewLevel > 0;

  const newCantripsGained = useMemo(() => {
    return getNewCantripsGainedForLevel(normClass, effectiveSubclass, newLevel);
  }, [normClass, effectiveSubclass, newLevel]);

  const newSpellsLearned = useMemo(() => {
    return getNewSpellsLearnedForLevel(normClass, effectiveSubclass, newLevel);
  }, [normClass, effectiveSubclass, newLevel]);

  const autoCantripsCount = useMemo(() => {
    return activeAutoSpells.filter(s => s.level === 0 && !s.isRacial).length;
  }, [activeAutoSpells]);

  const selectableCantripsGained = useMemo(() => {
    return Math.max(0, newCantripsGained - autoCantripsCount);
  }, [newCantripsGained, autoCantripsCount]);

  const defaultSpellLevel = Math.min(
    unlockedCircle || 1,
    Math.max(1, maxSlotLevelAtNewLevel)
  );

  const [newCantrips, setNewCantrips] = useState<string[]>(() => {
    return selectableCantripsGained > 0 ? Array(selectableCantripsGained).fill('') : [];
  });
  const [customCantrips, setCustomCantrips] = useState<Record<number, boolean>>({});

  const [newSpells, setNewSpells] = useState<
    { level: number; name: string; prepared: boolean; isCustom?: boolean }[]
  >(() => {
    if (newSpellsLearned > 0 && maxSlotLevelAtNewLevel > 0) {
      return Array.from({ length: newSpellsLearned }, () => ({
        level: defaultSpellLevel,
        name: '',
        prepared: true,
        isCustom: false,
      }));
    }
    return [];
  });

  const runtimeExtraCantrips = useMemo(
    () => [
      ...newCantrips.filter(c => c.trim()),
      ...(normClass === 'Колдун' && newLevel === 3 && selectedPactBoon === 'tome'
        ? selectedTomeCantrips
        : []),
    ],
    [normClass, newLevel, selectedPactBoon, newCantrips, selectedTomeCantrips]
  );

  // Interactive choices config
  const choicesConfig = useMemo(() => {
    return getLevelUpChoicesConfig(char, newLevel, effectiveSubclass, {
      pactBoonOverride:
        normClass === 'Колдун' && newLevel === 3 ? selectedPactBoon : undefined,
      extraCantrips: runtimeExtraCantrips,
    });
  }, [char, newLevel, effectiveSubclass, normClass, selectedPactBoon, runtimeExtraCantrips]);

  // Remaining interactive choices states
  const [selectedFightingStyle, setSelectedFightingStyle] = useState<string>(
    () => choicesConfig.fightingStyleOptions?.[0]?.id || ''
  );
  const [selectedExpertise, setSelectedExpertise] = useState<string[]>([]);
  const [selectedMetamagic, setSelectedMetamagic] = useState<string[]>([]);
  const [selectedInvocations, setSelectedInvocations] = useState<string[]>([]);
  const [selectedHunterChoice, setSelectedHunterChoice] = useState<string>(
    () => choicesConfig.hunterOptions?.[0]?.id || ''
  );
  const [selectedTotemChoice, setSelectedTotemChoice] = useState<string>(
    () => choicesConfig.totemOptions?.[0]?.id || ''
  );
  const [selectedManeuvers, setSelectedManeuvers] = useState<string[]>([]);
  const [selectedExploits, setSelectedExploits] = useState<string[]>([]);
  const [exploitDegreeFilter, setExploitDegreeFilter] = useState<number | 'all'>('all');
  const [exploitSearchQuery, setExploitSearchQuery] = useState<string>('');

  // Artificer Infusions, Rune Knight Runes, Arcane Archer Shots, Monk Elemental Disciplines
  const [selectedInfusions, setSelectedInfusions] = useState<string[]>([]);
  const [swappedOutInfusion, setSwappedOutInfusion] = useState<string>('');
  const [swappedInInfusion, setSwappedInInfusion] = useState<string>('');
  const [selectedRunes, setSelectedRunes] = useState<string[]>([]);
  const [swappedOutRune, setSwappedOutRune] = useState<string>('');
  const [swappedInRune, setSwappedInRune] = useState<string>('');
  const [selectedArcaneShots, setSelectedArcaneShots] = useState<string[]>([]);
  const [selectedArcaneArcherSkill, setSelectedArcaneArcherSkill] = useState<string>(
    () => choicesConfig.arcaneArcherSkillOptions?.[0] || 'Магия'
  );
  const [selectedArcaneArcherCantrip, setSelectedArcaneArcherCantrip] = useState<string>(
    () => choicesConfig.arcaneArcherCantripOptions?.[0] || 'Фокусы'
  );
  const [selectedElementalDisciplines, setSelectedElementalDisciplines] = useState<string[]>([]);
  const [swappedOutDiscipline, setSwappedOutDiscipline] = useState<string>('');
  const [swappedInDiscipline, setSwappedInDiscipline] = useState<string>('');

  // Warlock specific choices states
  const [swappedOutInvocation, setSwappedOutInvocation] = useState<string>('');
  const [swappedInInvocation, setSwappedInInvocation] = useState<string>('');
  const [selectedArcanumSpell, setSelectedArcanumSpell] = useState<string>(
    () => choicesConfig.arcanumOptions?.[0] || ''
  );
  const [selectedFiendResilience, setSelectedFiendResilience] = useState<string>(
    () => choicesConfig.fiendResilienceOptions?.[0] || 'огонь'
  );
  const [selectedGenieKind, setSelectedGenieKind] = useState<string>(
    () => choicesConfig.genieKindOptions?.[0]?.id || 'dao'
  );

  // Saving throw choice (e.g. Gloom Stalker Iron Mind)
  const [selectedSavingThrow, setSelectedSavingThrow] = useState<AbilityName>(
    () => choicesConfig.savingThrowOptions?.[0] || 'МДР'
  );
  // Skill choice (e.g. Fey Wanderer Otherworldly Glamour)
  const [selectedFeyWandererSkill, setSelectedFeyWandererSkill] = useState<string>(
    () => choicesConfig.feyWandererSkillOptions?.[0] || 'Обман'
  );

  // Barbarian Totem Tiger skills (lvl 6)
  const [selectedTotemTigerSkills, setSelectedTotemTigerSkills] = useState<string[]>([]);

  // Barbarian Path of the Giant: Cantrip and Language (lvl 3)
  const [selectedGiantCantrip, setSelectedGiantCantrip] = useState<string>(
    () => choicesConfig.giantCantripOptions?.[0] || 'Искусство друидов'
  );
  const [selectedGiantLanguage, setSelectedGiantLanguage] = useState<string>('Великаний');

  // Barbarian Primal Knowledge: optional skill (lvl 3 & 10)
  const [selectedPrimalKnowledgeSkill, setSelectedPrimalKnowledgeSkill] = useState<string>('');

  useEffect(() => {
    if (choicesConfig.savingThrowOptions?.length) {
      setSelectedSavingThrow(choicesConfig.savingThrowOptions[0]);
    }
  }, [choicesConfig.savingThrowOptions]);

  useEffect(() => {
    if (choicesConfig.feyWandererSkillOptions?.length) {
      setSelectedFeyWandererSkill(choicesConfig.feyWandererSkillOptions[0]);
    }
  }, [choicesConfig.feyWandererSkillOptions]);

  useEffect(() => {
    if (choicesConfig.giantCantripOptions?.length) {
      setSelectedGiantCantrip(choicesConfig.giantCantripOptions[0]);
    }
  }, [choicesConfig.giantCantripOptions]);

  // Sorcerer specific choices states
  const [selectedDraconicAncestry, setSelectedDraconicAncestry] = useState<string>(
    () => choicesConfig.draconicAncestryOptions?.[0]?.id || 'red'
  );
  const [selectedDivineAffinity, setSelectedDivineAffinity] = useState<string>(
    () => choicesConfig.divineAffinityOptions?.[0]?.id || 'good'
  );

  useEffect(() => {
    if (choicesConfig.draconicAncestryOptions?.length) {
      setSelectedDraconicAncestry(choicesConfig.draconicAncestryOptions[0].id);
    }
  }, [choicesConfig.draconicAncestryOptions]);

  useEffect(() => {
    if (choicesConfig.divineAffinityOptions?.length) {
      setSelectedDivineAffinity(choicesConfig.divineAffinityOptions[0].id);
    }
  }, [choicesConfig.divineAffinityOptions]);

  // Wizard specific choices states
  const [selectedBladesingingWeapon, setSelectedBladesingingWeapon] = useState<string>(
    () => choicesConfig.bladesingingWeaponOptions?.[0] || 'Рапира'
  );
  const [selectedSpellMastery1, setSelectedSpellMastery1] = useState<string>('');
  const [selectedSpellMastery2, setSelectedSpellMastery2] = useState<string>('');
  const [selectedSignatureSpell1, setSelectedSignatureSpell1] = useState<string>('');
  const [selectedSignatureSpell2, setSelectedSignatureSpell2] = useState<string>('');

  useEffect(() => {
    if (choicesConfig.bladesingingWeaponOptions?.length) {
      setSelectedBladesingingWeapon(choicesConfig.bladesingingWeaponOptions[0]);
    }
  }, [choicesConfig.bladesingingWeaponOptions]);


  // ASI / Feat choice
  const [asiChoice, setAsiChoice] = useState<'stats' | 'feat'>('stats');
  const [asiAbility1, setAsiAbility1] = useState<AbilityName>('СИЛ');
  const [asiAbility2, setAsiAbility2] = useState<AbilityName>('ЛОВ');
  const [featSearch, setFeatSearch] = useState<string>('');
  const allFeats = useMemo(
    () => getFeats().sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    []
  );
  const filteredFeats = useMemo(() => {
    const q = featSearch.trim().toLowerCase();
    if (!q) return allFeats;
    return allFeats.filter(f =>
      f.name.toLowerCase().includes(q) ||
      f.nameEn.toLowerCase().includes(q) ||
      (f.prerequisite && f.prerequisite.toLowerCase().includes(q)) ||
      (f.summary && f.summary.toLowerCase().includes(q)) ||
      (f.abilityBonus && f.abilityBonus.toLowerCase().includes(q))
    );
  }, [allFeats, featSearch]);
  const existingProficientSkills = useMemo(
    () =>
      Object.entries(char.skillProficiencies || {})
        .filter(([, v]) => Boolean(v))
        .map(([k]) => k),
    [char.skillProficiencies]
  );
  const existingExpertiseSkills = useMemo(
    () =>
      Object.entries(char.skillExpertise || {})
        .filter(([, v]) => Boolean(v))
        .map(([k]) => k),
    [char.skillExpertise]
  );

  const [selectedFeatId, setSelectedFeatId] = useState<string>(
    allFeats[0]?.id || 'alert'
  );
  const selectedFeat = allFeats.find(f => f.id === selectedFeatId);
  const featChoicesRef = useRef<HTMLDivElement | null>(null);

  const isWarlockChar = normalizeClassName(char.className || '') === 'Колдун';

  const selectedFeatChoicesConfig = useMemo(() => {
    return getFeatChoicesConfig(selectedFeat, {
      level: newLevel,
      isWarlock: isWarlockChar,
    });
  }, [selectedFeat, newLevel, isWarlockChar]);

  const [featSelections, setFeatSelections] = useState<FeatChoiceSelections>(() =>
    createInitialFeatSelections(
      getFeatChoicesConfig(allFeats[0], {
        level: newLevel,
        isWarlock: normalizeClassName(char.className || '') === 'Колдун',
      })
    )
  );

  const featApp = useMemo(() => {
    if (!isASI || asiChoice !== 'feat' || !selectedFeat || !selectedFeatChoicesConfig) {
      return null;
    }
    return buildFeatApplicationResult(selectedFeat, selectedFeatChoicesConfig, featSelections);
  }, [isASI, asiChoice, selectedFeat, selectedFeatChoicesConfig, featSelections]);

  const selectedFeatPrereq = useMemo(() => {
    if (!selectedFeat) return { satisfied: true };
    return checkFeatPrerequisites(selectedFeat, {
      stats: {
        'СИЛ': getTotalScore(char, 'СИЛ'),
        'ЛОВ': getTotalScore(char, 'ЛОВ'),
        'ТЕЛ': getTotalScore(char, 'ТЕЛ'),
        'ИНТ': getTotalScore(char, 'ИНТ'),
        'МДР': getTotalScore(char, 'МДР'),
        'ХАР': getTotalScore(char, 'ХАР'),
      },
      level: newLevel,
      race: char.race,
      raceId: char.raceId,
      subrace: char.subrace,
      subraceId: char.subraceId,
      className: char.className,
      classId: char.classId,
      armorProficiencies: [char.otherProficienciesLanguages || ''],
      existingFeatNames: (char.traitsList || []).map(t => t.name),
      existingFeatIds: (char.traitsList || []).map(t => t.canonicalId).filter((id): id is string => Boolean(id)),
      background: char.background,
      backgroundId: char.backgroundId,
      canCastSpells: isCasterAtNewLevel,
    });
  }, [char, selectedFeat, newLevel, isCasterAtNewLevel]);

  const isHalfFeatOverCap = useMemo(() => {
    if (!isASI || asiChoice !== 'feat' || !featApp?.abilityBonus) return false;
    return getTotalScore(char, featApp.abilityBonus) >= 20;
  }, [isASI, asiChoice, featApp, char]);

  const canChooseLowerHalfFeatAbility = useMemo(() => {
    if (!isHalfFeatOverCap) return false;
    return Boolean(
      selectedFeatChoicesConfig?.abilityBonus?.options?.some(ab => getTotalScore(char, ab) < 20)
    );
  }, [isHalfFeatOverCap, selectedFeatChoicesConfig, char]);

  // ASI Cap calculation (max 20 per 5e rules)
  const score1 = getTotalScore(char, asiAbility1);
  const score2 = getTotalScore(char, asiAbility2);
  const isSameAbility = asiAbility1 === asiAbility2;
  const nextScore1 = score1 + (isSameAbility ? 2 : 1);
  const nextScore2 = isSameAbility ? nextScore1 : score2 + 1;
  const isScore1OverCap = nextScore1 > 20;
  const isScore2OverCap = nextScore2 > 20;
  const isASIOverCap =
    isASI && asiChoice === 'stats' && (isScore1OverCap || isScore2OverCap);

  const [notes, setNotes] = useState('');

  const draconicHPBonus = useMemo(() => {
    const isSorcerer = normClass === 'Чародей';
    const sub = effectiveSubclass.toLowerCase();
    return isSorcerer && (sub.includes('дракон') || sub.includes('draconic')) ? 1 : 0;
  }, [normClass, effectiveSubclass]);

  const isPickingToughNow = useMemo(() => {
    if (!isASI || asiChoice !== 'feat' || !selectedFeat) return false;
    return (
      selectedFeat.id === 'tough' ||
      selectedFeat.name.toLowerCase().includes('живучий') ||
      selectedFeat.nameEn.toLowerCase() === 'tough'
    );
  }, [isASI, asiChoice, selectedFeat]);

  const conDelta = useMemo(() => {
    if (!isASI) return 0;
    if (asiChoice === 'stats' && !isASIOverCap) {
      let inc = 0;
      if (asiAbility1 === 'ТЕЛ') inc += 1;
      if (asiAbility2 === 'ТЕЛ') inc += 1;
      return Math.max(0, Math.min(20 - currentConScore, inc));
    }
    if (asiChoice === 'feat' && featApp?.abilityBonus === 'ТЕЛ' && currentConScore < 20) {
      return 1;
    }
    return 0;
  }, [isASI, asiChoice, isASIOverCap, asiAbility1, asiAbility2, featApp, currentConScore]);

  const newConMod = Math.floor((currentConScore + conDelta - 10) / 2);
  const conModDelta = Math.max(0, newConMod - conMod);
  const retroConHP = conModDelta * (char.level || 1);
  const retroToughHP = !hasTough && isPickingToughNow ? 2 * (char.level || 1) : 0;
  const toughBonus = hasTough || isPickingToughNow ? 2 : 0;

  const avgHP =
    Math.max(
      1,
      (char.hitDice ? getHitDieAverage(char.hitDice) : 5) +
        newConMod +
        toughBonus +
        racialHPBonus +
        draconicHPBonus
    ) +
    retroConHP +
    retroToughHP;

  const finalHP =
    hpMode === 'average'
      ? avgHP
      : Math.max(
          1,
          hpRoll + newConMod + toughBonus + racialHPBonus + draconicHPBonus
        ) +
        retroConHP +
        retroToughHP;

  const toggleFeature = (name: string) => {
    setSelectedFeatures(prev => ({ ...prev, [name]: !prev[name] }));
  };

  const toggleRacialFeature = (name: string) => {
    setSelectedRacialFeatures(prev => ({ ...prev, [name]: !prev[name] }));
  };

  const availableClassSpells = useMemo(() => {
    if (!isCasterAtNewLevel) return [];
    return getAvailableSpellsForCharacter(charWithEffectiveSubclass);
  }, [isCasterAtNewLevel, charWithEffectiveSubclass]);

  const availableCantrips = useMemo(() => {
    const list = availableClassSpells.filter(s => s.level === 0);
    const effectiveList = list.length > 0 ? list : DND_COMPENDIUM_SPELLS.filter(s => s.level === 0);
    return [...effectiveList].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }, [availableClassSpells]);

  const getAvailableSpellsForLevel = useCallback(
    (lvl: number) => {
      const list = availableClassSpells.filter(s => s.level === lvl);
      const effectiveList = list.length > 0 ? list : DND_COMPENDIUM_SPELLS.filter(s => s.level === lvl);
      return [...effectiveList].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
    },
    [availableClassSpells]
  );

  // Set of normalized spell names already known by the character or auto-granted at this level
  const baseKnownSpells = useMemo(() => {
    const additional = [
      ...activeAutoSpells.map(s => s.name),
      ...racialFeatures
        .filter(rf => selectedRacialFeatures[rf.name] && rf.spell)
        .map(rf => rf.spell!.name),
    ];
    return getKnownSpellNames(char, additional);
  }, [char, activeAutoSpells, racialFeatures, selectedRacialFeatures]);

  // Reset subclass-dependent selections when user switches subclass choice
  const prevSubclassRef = useRef<string>(effectiveSubclass);
  useEffect(() => {
    if (prevSubclassRef.current === effectiveSubclass) return;
    prevSubclassRef.current = effectiveSubclass;
    setSelectedFightingStyle(choicesConfig.fightingStyleOptions?.[0]?.id || '');
    setSelectedHunterChoice(choicesConfig.hunterOptions?.[0]?.id || '');
    setSelectedTotemChoice(choicesConfig.totemOptions?.[0]?.id || '');
    setSelectedTotemTigerSkills([]);
    setSelectedGiantCantrip(choicesConfig.giantCantripOptions?.[0] || 'Искусство друидов');
    setSelectedManeuvers([]);
    setSelectedDraconicAncestry(choicesConfig.draconicAncestryOptions?.[0]?.id || 'red');
    setSelectedDivineAffinity(choicesConfig.divineAffinityOptions?.[0]?.id || 'good');
    setSelectedBladesingingWeapon(choicesConfig.bladesingingWeaponOptions?.[0] || 'Рапира');
    setSelectedGenieKind(choicesConfig.genieKindOptions?.[0]?.id || 'dao');
    setSelectedRunes([]);
    setSwappedOutRune('');
    setSwappedInRune('');
    setSelectedArcaneShots([]);
    setSelectedArcaneArcherSkill(choicesConfig.arcaneArcherSkillOptions?.[0] || 'Магия');
    setSelectedArcaneArcherCantrip(choicesConfig.arcaneArcherCantripOptions?.[0] || 'Фокусы');
    setSelectedElementalDisciplines([]);
    setSwappedOutDiscipline('');
    setSwappedInDiscipline('');
    setSelectedInvocations([]);
    setSwappedInInvocation('');
  }, [effectiveSubclass, choicesConfig]);

  // Keep selected Warlock invocations valid if Pact Boon, cantrips, or options change
  useEffect(() => {
    const validIds = new Set((choicesConfig.invocationsOptions || []).map(o => o.id));
    setSelectedInvocations(prev => {
      const next = prev.filter(id => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
    if (swappedInInvocation && !validIds.has(swappedInInvocation)) {
      setSwappedInInvocation('');
    }
  }, [choicesConfig.invocationsOptions, swappedInInvocation]);

  useEffect(() => {
    if (choicesConfig.arcaneArcherSkillOptions?.length) {
      setSelectedArcaneArcherSkill(prev =>
        choicesConfig.arcaneArcherSkillOptions!.includes(prev)
          ? prev
          : choicesConfig.arcaneArcherSkillOptions![0]
      );
    }
    if (choicesConfig.arcaneArcherCantripOptions?.length) {
      setSelectedArcaneArcherCantrip(prev =>
        choicesConfig.arcaneArcherCantripOptions!.includes(prev)
          ? prev
          : choicesConfig.arcaneArcherCantripOptions![0]
      );
    }
  }, [choicesConfig.arcaneArcherSkillOptions, choicesConfig.arcaneArcherCantripOptions]);

  // Synchronize cantrip slots when subclass or selectable cantrips change
  useEffect(() => {
    if (selectableCantripsGained > 0) {
      setNewCantrips(prev => {
        if (prev.length === 0) {
          return Array(selectableCantripsGained).fill('');
        }
        return prev;
      });
    } else if (newCantripsGained === 0) {
      setNewCantrips([]);
    }
  }, [selectableCantripsGained, newCantripsGained]);

  // Synchronize spell slots when subclass or spells learned change
  useEffect(() => {
    if (newSpellsLearned > 0 && maxSlotLevelAtNewLevel > 0) {
      setNewSpells(prev => {
        if (prev.length === 0) {
          return Array.from({ length: newSpellsLearned }, () => ({
            level: defaultSpellLevel,
            name: '',
            prepared: true,
            isCustom: false,
          }));
        }
        return prev;
      });
    } else if (newSpellsLearned === 0 || maxSlotLevelAtNewLevel === 0) {
      setNewSpells([]);
    }
  }, [newSpellsLearned, maxSlotLevelAtNewLevel, defaultSpellLevel]);

  const addCantripRow = () => setNewCantrips(prev => [...prev, '']);
  const removeCantripRow = (i: number) => {
    setNewCantrips(prev => prev.filter((_, j) => j !== i));
    setCustomCantrips(prev => {
      const next: Record<number, boolean> = {};
      for (const [kStr, val] of Object.entries(prev)) {
        const k = Number(kStr);
        if (k < i) next[k] = val;
        else if (k > i) next[k - 1] = val;
      }
      return next;
    });
  };
  const updateCantripRow = (i: number, v: string) =>
    setNewCantrips(prev => {
      const a = [...prev];
      a[i] = v;
      return a;
    });
  const toggleCustomCantrip = (i: number, isCustom: boolean) =>
    setCustomCantrips(prev => ({ ...prev, [i]: isCustom }));

  const addSpellRow = () =>
    setNewSpells(prev => [
      ...prev,
      {
        level: defaultSpellLevel,
        name: '',
        prepared: true,
        isCustom: false,
      },
    ]);
  const removeSpellRow = (i: number) =>
    setNewSpells(prev => prev.filter((_, j) => j !== i));
  const updateSpellRow = (
    i: number,
    field: 'level' | 'name' | 'prepared' | 'isCustom',
    value: string | number | boolean
  ) =>
    setNewSpells(prev => {
      const a = [...prev];
      a[i] = { ...a[i], [field]: value };
      return a;
    });

  const getSelectableCantripsForIndex = useCallback(
    (index: number, currentName?: string) => {
      const otherSelected = newCantrips
        .filter((c, idx) => idx !== index && c.trim())
        .map(normalizeSpellName);
      const otherTome =
        choicesConfig.needsPactBoon && selectedPactBoon === 'tome'
          ? selectedTomeCantrips.map(normalizeSpellName)
          : [];
      const otherArcher =
        choicesConfig.needsArcaneArcherSkill && selectedArcaneArcherCantrip
          ? [normalizeSpellName(selectedArcaneArcherCantrip)]
          : [];
      const excludeSet = new Set([...baseKnownSpells, ...otherSelected, ...otherTome, ...otherArcher]);
      return filterAvailableSpells(availableCantrips, excludeSet, currentName);
    },
    [
      baseKnownSpells,
      newCantrips,
      choicesConfig.needsPactBoon,
      selectedPactBoon,
      selectedTomeCantrips,
      choicesConfig.needsArcaneArcherSkill,
      selectedArcaneArcherCantrip,
      availableCantrips,
    ]
  );

  const getSelectableSpellsForIndex = useCallback(
    (index: number, lvl: number, currentName?: string) => {
      const otherSelected = newSpells
        .filter((s, idx) => idx !== index && s.name.trim())
        .map(s => normalizeSpellName(s.name));
      const excludeSet = new Set([...baseKnownSpells, ...otherSelected]);
      const classSpells = getAvailableSpellsForLevel(lvl);
      return filterAvailableSpells(classSpells, excludeSet, currentName);
    },
    [baseKnownSpells, newSpells, getAvailableSpellsForLevel]
  );

  // Validation
  const requiredExpertiseCount = Math.min(
    choicesConfig.expertiseCount || 0,
    choicesConfig.eligibleSkills?.length || 0
  );
  const requiredMetamagicCount = Math.min(
    choicesConfig.metamagicCount || 0,
    choicesConfig.metamagicOptions?.length || 0
  );
  const requiredInvocationsCount = Math.min(
    choicesConfig.invocationsCount || 0,
    choicesConfig.invocationsOptions?.length || 0
  );
  const requiredManeuversCount = Math.min(
    choicesConfig.maneuverCount || 0,
    choicesConfig.maneuverOptions?.length || 0
  );
  const requiredExploitsCount = Math.min(
    choicesConfig.barbarianExploitCount || 0,
    choicesConfig.barbarianExploitOptions?.length || 0
  );
  const requiredInfusionsCount = Math.min(
    choicesConfig.infusionCount || 0,
    choicesConfig.infusionOptions?.length || 0
  );
  const requiredRunesCount = Math.min(
    choicesConfig.runeCount || 0,
    choicesConfig.runeOptions?.length || 0
  );
  const requiredArcaneShotsCount = Math.min(
    choicesConfig.arcaneShotCount || 0,
    choicesConfig.arcaneShotOptions?.length || 0
  );
  const requiredDisciplinesCount = Math.min(
    choicesConfig.elementalDisciplineCount || 0,
    choicesConfig.elementalDisciplineOptions?.length || 0
  );

  const validationErrors: string[] = useMemo(() => {
    const errs: string[] = [];
    if (isAboveMaxLevel) {
      errs.push(`Максимальный уровень персонажа в текущем этапе развития — ${MAX_LEVEL}.`);
    }
    if (isASIOverCap) {
      errs.push(
        'Значение характеристики не может превышать 20 при стандартном ASI.'
      );
    }
    if (
      isSubclassChoice &&
      availableSubclasses.length > 0 &&
      !chosenSubclass.trim()
    ) {
      errs.push('Необходимо выбрать архетип / специализацию.');
    }
    if (choicesConfig.needsFightingStyle && !selectedFightingStyle) {
      errs.push('Необходимо выбрать боевой стиль.');
    }
    if (
      choicesConfig.needsExpertise &&
      selectedExpertise.length < requiredExpertiseCount
    ) {
      errs.push(
        `Выберите ${requiredExpertiseCount} навыка для Компетентности (выбрано: ${selectedExpertise.length}).`
      );
    }
    if (
      choicesConfig.needsMetamagic &&
      selectedMetamagic.length < requiredMetamagicCount
    ) {
      errs.push(
        `Выберите ${requiredMetamagicCount} варианта Метамагии (выбрано: ${selectedMetamagic.length}).`
      );
    }
    if (
      choicesConfig.needsInvocations &&
      selectedInvocations.length < requiredInvocationsCount
    ) {
      errs.push(
        `Выберите ${requiredInvocationsCount} воззвания (выбрано: ${selectedInvocations.length}).`
      );
    }
    if (
      choicesConfig.needsInfusions &&
      selectedInfusions.length < requiredInfusionsCount
    ) {
      errs.push(
        `Выберите ${requiredInfusionsCount} инфузии (выбрано: ${selectedInfusions.length}).`
      );
    }
    if (choicesConfig.canSwapInfusion && swappedOutInfusion && !swappedInInfusion) {
      errs.push(`Выберите новую инфузию взамен «${swappedOutInfusion}».`);
    }
    if (
      choicesConfig.needsRunes &&
      selectedRunes.length < requiredRunesCount
    ) {
      errs.push(
        `Выберите ${requiredRunesCount} руны (выбрано: ${selectedRunes.length}).`
      );
    }
    if (choicesConfig.canSwapRune && swappedOutRune && !swappedInRune) {
      errs.push(`Выберите новую руну взамен «${swappedOutRune}».`);
    }
    if (
      choicesConfig.needsArcaneShots &&
      selectedArcaneShots.length < requiredArcaneShotsCount
    ) {
      errs.push(
        `Выберите ${requiredArcaneShotsCount} магических выстрела (выбрано: ${selectedArcaneShots.length}).`
      );
    }
    if (choicesConfig.needsArcaneArcherSkill && (!selectedArcaneArcherSkill || !selectedArcaneArcherCantrip)) {
      errs.push('Выберите навык и заговор Мистического лучника.');
    }
    if (
      choicesConfig.needsElementalDisciplines &&
      selectedElementalDisciplines.length < requiredDisciplinesCount
    ) {
      errs.push(
        `Выберите ${requiredDisciplinesCount} стихийную практику (выбрано: ${selectedElementalDisciplines.length}).`
      );
    }
    if (choicesConfig.canSwapElementalDiscipline && swappedOutDiscipline && !swappedInDiscipline) {
      errs.push(`Выберите новую стихийную практику взамен «${swappedOutDiscipline}».`);
    }
    if (choicesConfig.needsHunterChoice && !selectedHunterChoice) {
      errs.push(
        `Выберите опцию: ${choicesConfig.hunterChoiceTitle || 'Охотник'}.`
      );
    }
    if (choicesConfig.needsTotemChoice && !selectedTotemChoice) {
      errs.push(
        `Выберите дух тотема: ${choicesConfig.totemChoiceTitle || 'Тотем'}.`
      );
    }
    if (
      choicesConfig.needsTotemChoice &&
      selectedTotemChoice === 'tiger' &&
      choicesConfig.tigerSkillsOptions &&
      selectedTotemTigerSkills.length < 2
    ) {
      errs.push(`Выберите 2 навыка для духа Тигра (выбрано: ${selectedTotemTigerSkills.length}).`);
    }
    if (choicesConfig.needsGiantChoice && !selectedGiantCantrip) {
      errs.push('Необходимо выбрать заговор для Силы великана (Искусство друидов или Чудотворство).');
    }
    if (
      choicesConfig.needsManeuvers &&
      selectedManeuvers.length < requiredManeuversCount
    ) {
      errs.push(
        `Выберите ${requiredManeuversCount} маневра (выбрано: ${selectedManeuvers.length}).`
      );
    }
    if (
      choicesConfig.needsBarbarianExploits &&
      selectedExploits.length < requiredExploitsCount
    ) {
      errs.push(
        `Выберите ${requiredExploitsCount} боевых приёма (выбрано: ${selectedExploits.length}).`
      );
    }
    if (choicesConfig.needsPactBoon && !selectedPactBoon) {
      errs.push('Необходимо выбрать Предмет договора (Клинок, Гримуар, Цепь или Талисман).');
    }
    if (choicesConfig.needsPactBoon && selectedPactBoon === 'tome' && selectedTomeCantrips.length < 3) {
      errs.push(`Выберите 3 заговора для Книги Теней (выбрано: ${selectedTomeCantrips.length}).`);
    }
    if (choicesConfig.needsMysticArcanum && !selectedArcanumSpell) {
      errs.push(`Необходимо выбрать заклинание для Таинственного арканума (${choicesConfig.arcanumCircle || 6} круг).`);
    }
    if (choicesConfig.needsFiendResilience && !selectedFiendResilience) {
      errs.push('Необходимо выбрать тип урона для Стойкости исчадия.');
    }
    if (choicesConfig.needsGenieKind && !selectedGenieKind) {
      errs.push('Необходимо выбрать вид джинна-покровителя.');
    }
    if (choicesConfig.canSwapInvocation && swappedOutInvocation && !swappedInInvocation) {
      errs.push(`Выберите новое воззвание взамен «${swappedOutInvocation}».`);
    }
    if (choicesConfig.needsDraconicAncestry && !selectedDraconicAncestry) {
      errs.push('Необходимо выбрать вид драконьего предка.');
    }
    if (choicesConfig.needsDivineAffinity && !selectedDivineAffinity) {
      errs.push('Необходимо выбрать мировоззренческий источник силы (Божественное проявление).');
    }

    // Spells and cantrips duplication validation
    for (let i = 0; i < newSpells.length; i++) {
      const s = newSpells[i];
      if (s.name.trim()) {
        const norm = normalizeSpellName(s.name);
        if (baseKnownSpells.has(norm)) {
          errs.push(`Заклинание «${s.name}» уже известно персонажу.`);
        }
        for (let j = i + 1; j < newSpells.length; j++) {
          if (normalizeSpellName(newSpells[j].name) === norm) {
            errs.push(`Заклинание «${s.name}» выбрано более одного раза.`);
            break;
          }
        }
      }
    }

    const tomeCantripSet = new Set(
      (choicesConfig.needsPactBoon && selectedPactBoon === 'tome' ? selectedTomeCantrips : [])
        .filter(Boolean)
        .map(normalizeSpellName)
    );
    const archerCantripNorm =
      choicesConfig.needsArcaneArcherSkill && selectedArcaneArcherCantrip
        ? normalizeSpellName(selectedArcaneArcherCantrip)
        : '';

    for (let i = 0; i < newCantrips.length; i++) {
      const c = newCantrips[i];
      if (c.trim()) {
        const norm = normalizeSpellName(c);
        if (baseKnownSpells.has(norm)) {
          errs.push(`Заговор «${c}» уже известен персонажу.`);
        } else if (tomeCantripSet.has(norm)) {
          errs.push(`Заговор «${c}» уже выбран для Книги Теней.`);
        } else if (archerCantripNorm && norm === archerCantripNorm) {
          errs.push(`Заговор «${c}» уже выбран для Мистического лучника.`);
        }
        for (let j = i + 1; j < newCantrips.length; j++) {
          if (normalizeSpellName(newCantrips[j]) === norm) {
            errs.push(`Заговор «${c}» выбран более одного раза.`);
            break;
          }
        }
      }
    }

    if (choicesConfig.needsPactBoon && selectedPactBoon === 'tome') {
      for (const tc of selectedTomeCantrips) {
        if (baseKnownSpells.has(normalizeSpellName(tc))) {
          errs.push(`Заговор «${tc}» для Книги Теней уже известен персонажу.`);
        }
      }
    }

    if (isASI && asiChoice === 'feat') {
      if (!selectedFeat) {
        errs.push('Необходимо выбрать черту.');
      } else {
        if (!selectedFeatPrereq.satisfied) {
          errs.push(
            `Черта «${selectedFeat.name}»: ${selectedFeatPrereq.unmetReason || 'требования не выполнены'}.`
          );
        }
        if (canChooseLowerHalfFeatAbility && featApp?.abilityBonus) {
          errs.push(
            `Характеристика ${ABILITY_FULL[featApp.abilityBonus]} уже достигла 20 — выберите другую характеристику для бонуса черты.`
          );
        }
        const featValidation = validateFeatChoices(
          selectedFeat,
          selectedFeatChoicesConfig,
          featSelections,
          {
            proficientSkills: existingProficientSkills,
            expertiseSkills: existingExpertiseSkills,
          }
        );
        for (const msg of featValidation.missing) {
          errs.push(msg);
        }
      }
    }

    return errs;
  }, [
    isAboveMaxLevel,
    isASIOverCap,
    isASI,
    asiChoice,
    selectedFeat,
    selectedFeatPrereq,
    canChooseLowerHalfFeatAbility,
    featApp,
    selectedFeatChoicesConfig,
    featSelections,
    existingProficientSkills,
    existingExpertiseSkills,
    isSubclassChoice,
    availableSubclasses,
    chosenSubclass,
    choicesConfig,
    selectedFightingStyle,
    selectedExpertise,
    requiredExpertiseCount,
    selectedMetamagic,
    requiredMetamagicCount,
    selectedInvocations,
    requiredInvocationsCount,
    selectedInfusions,
    requiredInfusionsCount,
    swappedOutInfusion,
    swappedInInfusion,
    selectedRunes,
    requiredRunesCount,
    swappedOutRune,
    swappedInRune,
    selectedArcaneShots,
    requiredArcaneShotsCount,
    selectedArcaneArcherSkill,
    selectedArcaneArcherCantrip,
    selectedElementalDisciplines,
    requiredDisciplinesCount,
    swappedOutDiscipline,
    swappedInDiscipline,
    selectedHunterChoice,
    selectedTotemChoice,
    selectedTotemTigerSkills,
    selectedGiantCantrip,
    selectedManeuvers,
    requiredManeuversCount,
    selectedExploits,
    requiredExploitsCount,
    selectedPactBoon,
    selectedTomeCantrips,
    selectedArcanumSpell,
    selectedFiendResilience,
    selectedGenieKind,
    selectedDraconicAncestry,
    selectedDivineAffinity,
    swappedOutInvocation,
    swappedInInvocation,
    newSpells,
    newCantrips,
    baseKnownSpells,
  ]);

  // Serialization
  const buildEntry = (): LevelUpEntry => {
    const addedTraits: TraitItem[] = [];
    const swappedOutTraits: TraitItem[] = [];

    // Class features
    for (const f of classFeatures) {
      if (selectedFeatures[f.name]) {
        addedTraits.push({
          id: `feat-${newLevel}-${Math.random().toString(36).slice(2, 8)}`,
          name: f.name,
          source: `${char.className || 'Класс'} (${newLevel} ур.)`,
          summary: f.name,
          description: f.description,
        });
      }
    }

    // Subclass features
    for (const sf of subclassFeatures) {
      if (isSubclassChoice || selectedFeatures[sf.name] !== false) {
        addedTraits.push({
          id: `subfeat-${newLevel}-${Math.random().toString(36).slice(2, 8)}`,
          name: sf.name,
          source: `${effectiveSubclass} (${sf.level || newLevel} ур.)`,
          summary: sf.name,
          description: sf.description,
        });
      }
    }

    // Racial features
    for (const rf of racialFeatures) {
      if (selectedRacialFeatures[rf.name]) {
        addedTraits.push({
          id: `racefeat-${newLevel}-${Math.random().toString(36).slice(2, 8)}`,
          name: rf.name,
          source: `${char.subrace || char.race || 'Раса'} (${newLevel} ур.)`,
          summary: rf.name,
          description: rf.description,
        });
      }
    }

    // Fighting style trait
    if (choicesConfig.needsFightingStyle && selectedFightingStyle) {
      const fs = (choicesConfig.fightingStyleOptions || FIGHTING_STYLES).find(
        f => f.id === selectedFightingStyle
      );
      if (fs) {
        const canonicalStyleId = resolveFightingStyleId(fs.id) ?? resolveFightingStyleId(fs.name) ?? `fighting-style-${fs.id}`;
        addedTraits.push({
          id: `fighting-style-${fs.id}`,
          canonicalId: canonicalStyleId,
          kind: 'fighting-style',
          name: `Боевой стиль: ${fs.name}`,
          source: `${char.className || 'Класс'} (${newLevel} ур.)`,
          summary: fs.description,
          description: `${fs.name} (${fs.nameEn}): ${fs.description}`,
        });
      }
    }

    // Metamagic traits
    if (choicesConfig.needsMetamagic && selectedMetamagic.length > 0) {
      for (const mId of selectedMetamagic) {
        const m = METAMAGIC_OPTIONS.find(opt => opt.id === mId);
        if (m) {
          addedTraits.push({
            id: `metamagic-${m.id}`,
            name: `Метамагия: ${m.name}`,
            source: `Чародей (${newLevel} ур.)`,
            summary: `${m.cost}: ${m.description}`,
            description: `${m.name} [${m.cost}]: ${m.description}`,
          });
        }
      }
    }

    // Draconic Ancestry trait (Level 1, Draconic Bloodline)
    if (choicesConfig.needsDraconicAncestry && selectedDraconicAncestry) {
      const opt = (choicesConfig.draconicAncestryOptions || DRACONIC_ANCESTRY_OPTIONS).find(o => o.id === selectedDraconicAncestry);
      if (opt) {
        addedTraits.push({
          id: `draconic-ancestry-${opt.id}`,
          name: `Драконий предок: ${opt.name}`,
          source: `Чародей (${newLevel} ур.)`,
          summary: `Тип урона: ${opt.damageType}. Язык: Драконий. Удвоенное мастерство при проверках Харизмы с драконами.`,
          description: `Драконий предок (${opt.name}): тип урона: ${opt.damageType}. ${opt.description}`,
        });
      }
    }

    // Divine Affinity trait (Level 1, Divine Soul)
    if (choicesConfig.needsDivineAffinity && selectedDivineAffinity) {
      const opt = (choicesConfig.divineAffinityOptions || DIVINE_AFFINITY_OPTIONS).find(o => o.id === selectedDivineAffinity);
      if (opt) {
        addedTraits.push({
          id: `divine-affinity-${opt.id}`,
          name: `Божественное проявление: ${opt.name}`,
          source: `Чародей (${newLevel} ур.)`,
          summary: `Мировоззрение: ${opt.name}. Заклинание: ${opt.spell}.`,
          description: `Божественное проявление (${opt.name}): ${opt.description}`,
        });
      }
    }

    // Wizard Bladesinging Weapon and Training (Level 2)
    if (choicesConfig.needsBladesingingWeapon && selectedBladesingingWeapon) {
      addedTraits.push({
        id: `bladesinging-weapon-${selectedBladesingingWeapon.toLowerCase()}`,
        name: `Песнь клинка: ${selectedBladesingingWeapon}`,
        source: `Волшебник: Песнь клинка (${newLevel} ур.)`,
        summary: `Владение: Лёгкие доспехи, ${selectedBladesingingWeapon}, навык «Выступление».`,
        description: `Тренировка войны и песни: вы получаете владение лёгкими доспехами, одноручным рукопашным оружием (${selectedBladesingingWeapon}) и навыком Выступление.`,
      });
    }

    // Wizard Spell Mastery (Level 18)
    if (choicesConfig.needsSpellMastery) {
      const sp1 = selectedSpellMastery1.trim();
      const sp2 = selectedSpellMastery2.trim();
      addedTraits.push({
        id: 'wizard-spell-mastery',
        name: 'Мастерство заклинаний',
        source: `Волшебник (${newLevel} ур.)`,
        summary: sp1 || sp2 ? `1 круг: ${sp1 || '—'}, 2 круг: ${sp2 || '—'}` : 'Сотворение 1 заклинания 1-го круга и 1 заклинания 2-го круга без траты ячеек.',
        description: `Мастерство заклинаний: вы можете накладывать выбранное заклинание 1-го круга (${sp1 || 'не выбрано'}) и 2-го круга (${sp2 || 'не выбрано'}) наименьшим кругом без траты ячейки заклинания.`,
      });
    }

    // Wizard Signature Spells (Level 20)
    if (choicesConfig.needsSignatureSpells) {
      const sig1 = selectedSignatureSpell1.trim();
      const sig2 = selectedSignatureSpell2.trim();
      addedTraits.push({
        id: 'wizard-signature-spells',
        name: 'Превосходство заклинаний',
        source: `Волшебник (${newLevel} ур.)`,
        summary: sig1 || sig2 ? `3 круг: ${sig1 || '—'}, ${sig2 || '—'}` : 'Два заклинания 3-го круга всегда подготовлены и творятся 1/отдых бесплатно.',
        description: `Превосходство заклинаний: выберите два заклинания 3-го круга (${sig1 || '—'}, ${sig2 || '—'}). Они всегда подготовлены, не учитываются в лимите подготовленных, и каждое можно наложить 3-м кругом 1 раз без траты ячейки заклинания за короткий или длинный отдых.`,
      });
    }

    // Warlock Pact Boon trait (Level 3)
    if (choicesConfig.needsPactBoon && selectedPactBoon) {
      const pb = (choicesConfig.pactBoonOptions || WARLOCK_PACT_BOONS_LIST).find(b => b.id === selectedPactBoon);
      if (pb) {
        addedTraits.push({
          id: `pact-boon-${pb.id}`,
          name: pb.name,
          source: `Колдун (${newLevel} ур.)`,
          summary: pb.description,
          description: `${pb.name} (${pb.nameEn}): ${pb.description}\n${pb.features.map(f => `• ${f}`).join('\n')}${selectedPactBoon === 'tome' && selectedTomeCantrips.length > 0 ? `\n\nВыбранные заговоры Книги Теней: ${selectedTomeCantrips.join(', ')}` : ''}`,
        });
      }
    }

    // Invocations traits
    if (choicesConfig.needsInvocations && selectedInvocations.length > 0) {
      for (const invId of selectedInvocations) {
        const inv = WARLOCK_INVOCATIONS.find(opt => opt.id === invId);
        if (inv) {
          const prereq = inv.prerequisiteDescription ? ` [${inv.prerequisiteDescription}]` : '';
          addedTraits.push({
            id: `invocation-${inv.id}`,
            name: `Таинственное воззвание: ${inv.name}`,
            source: `Колдун (${newLevel} ур.)`,
            summary: inv.description,
            description: `${inv.name}${prereq}: ${inv.description}`,
          });
        }
      }
    }

    // Swapped Invocation
    if (choicesConfig.canSwapInvocation && swappedOutInvocation && swappedInInvocation) {
      const inv = WARLOCK_INVOCATIONS.find(opt => opt.id === swappedInInvocation || opt.name === swappedInInvocation);
      if (inv) {
        const prereq = 'prerequisiteDescription' in inv && inv.prerequisiteDescription ? ` [${inv.prerequisiteDescription}]` : '';
        addedTraits.push({
          id: `invocation-${inv.id}`,
          name: `Таинственное воззвание: ${inv.name}`,
          source: `Колдун (${newLevel} ур., замена: ${swappedOutInvocation})`,
          summary: inv.description,
          description: `${inv.name}${prereq}: ${inv.description} (заменено вместо «${swappedOutInvocation}»)`,
        });
      }
    }

    // Mystic Arcanum trait (Levels 11, 13, 15, 17)
    if (choicesConfig.needsMysticArcanum && selectedArcanumSpell) {
      const circle = choicesConfig.arcanumCircle || (newLevel === 11 ? 6 : newLevel === 13 ? 7 : newLevel === 15 ? 8 : 9);
      addedTraits.push({
        id: `mystic-arcanum-${circle}`,
        name: `Таинственный арканум (${circle} круг): ${selectedArcanumSpell}`,
        source: `Колдун (${newLevel} ур.)`,
        summary: `1 раз в день без ячейки заклинаний сотворяет «${selectedArcanumSpell}».`,
        description: `Вы можете сотворить это заклинание арканума один раз без траты ячейки заклинаний. Вы должны окончить продолжительный отдых, чтобы сделать это снова.`,
      });
    }

    // Fiend Resilience (Level 10 Fiend)
    if (choicesConfig.needsFiendResilience && selectedFiendResilience) {
      addedTraits.push({
        id: 'fiendish-resilience',
        name: `Стойкость исчадия (Сопротивление: ${selectedFiendResilience})`,
        source: `Колдун: Исчадие (${newLevel} ур.)`,
        summary: `Сопротивление урону типа «${selectedFiendResilience}».`,
        description: `Вы выбираете один тип урона при окончании короткого или продолжительного отдыха. Вы получаете сопротивление этому типу урона.`,
      });
    }

    // Genie Kind (Level 1 or missing)
    if (choicesConfig.needsGenieKind && selectedGenieKind) {
      const g = (choicesConfig.genieKindOptions || GENIE_KINDS_LIST).find(k => k.id === selectedGenieKind);
      if (g) {
        addedTraits.push({
          id: 'warlock-genie-kind',
          name: `Покровитель: Джинн (${g.name})`,
          source: `Колдун: Джинн (${newLevel} ур.)`,
          summary: `Стихия: ${g.element}. Урон: ${g.damageType}. Сосуд: ${g.vesselType}.`,
          description: `Вид джинна: ${g.name}. Стихия: ${g.element}. Дополнительный урон от «Гнева джинна»: ${g.damageType}. Сосуд джинна: ${g.vesselType}.`,
        });
      }
    }

    // Hunter archetype trait
    if (choicesConfig.needsHunterChoice && selectedHunterChoice) {
      const hOpt = choicesConfig.hunterOptions?.find(
        o => o.id === selectedHunterChoice
      );
      if (hOpt) {
        addedTraits.push({
          id: `hunter-${hOpt.id}`,
          name: `${choicesConfig.hunterChoiceTitle || 'Охотник'}: ${hOpt.name}`,
          source: `Следопыт: Охотник (${newLevel} ур.)`,
          summary: hOpt.description,
          description: `${hOpt.name}: ${hOpt.description}`,
        });
      }
    }

    // Totem archetype trait
    if (choicesConfig.needsTotemChoice && selectedTotemChoice) {
      const tOpt = choicesConfig.totemOptions?.find(
        o => o.id === selectedTotemChoice
      );
      if (tOpt) {
        addedTraits.push({
          id: `totem-${tOpt.id}`,
          name: `${choicesConfig.totemChoiceTitle || 'Тотем'}: ${tOpt.name}`,
          source: `Варвар: Тотемный воин (${newLevel} ур.)`,
          summary: tOpt.description,
          description: `${tOpt.name}: ${tOpt.description}`,
        });
      }
    }

    // Maneuvers traits
    if (choicesConfig.needsManeuvers && selectedManeuvers.length > 0) {
      for (const mId of selectedManeuvers) {
        const m = BATTLE_MASTER_MANEUVERS.find(opt => opt.id === mId);
        if (m) {
          addedTraits.push({
            id: `maneuver-${m.id}`,
            name: `Маневр: ${m.name}`,
            source: `Воин: Мастер боевых искусств (${newLevel} ур.)`,
            summary: m.description,
            description: `${m.name}: ${m.description}`,
          });
        }
      }
    }

    // Savage Exploits traits (Alternate Barbarian)
    if (choicesConfig.needsBarbarianExploits && selectedExploits.length > 0) {
      for (const expId of selectedExploits) {
        const exp = BARBARIAN_EXPLOITS.find(opt => opt.id === expId);
        if (exp) {
          const prereqStr = exp.prerequisite ? ` (Требование: ${exp.prerequisite})` : '';
          addedTraits.push({
            id: `exploit-${exp.id}`,
            name: `Боевой приём: ${exp.name}`,
            source: `Альтернативный варвар (${newLevel} ур.)`,
            summary: `${exp.degree} ступень${prereqStr}. ${exp.description.slice(0, 100)}...`,
            description: `${exp.name} [${exp.degree} ступень]${prereqStr}\n\n${exp.description}`,
          });
        }
      }
    }

    // Artificer Infusions traits & optional swap
    if (choicesConfig.needsInfusions && selectedInfusions.length > 0) {
      for (const infId of selectedInfusions) {
        const inf = ARTIFICER_INFUSIONS.find(opt => opt.id === infId);
        if (inf) {
          addedTraits.push({
            id:
              inf.id === 'kopiya-magicheskogo-predmeta'
                ? `infusion-${inf.id}-${newLevel}`
                : `infusion-${inf.id}`,
            name: `Инфузия: ${inf.name}`,
            source: `Изобретатель (${newLevel} ур.)`,
            summary: inf.description,
            description: `${inf.name}: ${inf.description}`,
          });
        }
      }
    }
    if (choicesConfig.canSwapInfusion && swappedOutInfusion && swappedInInfusion) {
      const oldTrait = (char.traitsList || []).find(
        t =>
          t.name.replace(/^Инфузия:\s*/i, '').trim().toLowerCase() ===
          swappedOutInfusion.trim().toLowerCase()
      );
      if (oldTrait) swappedOutTraits.push(oldTrait);
      const inf = ARTIFICER_INFUSIONS.find(opt => opt.id === swappedInInfusion);
      if (inf) {
        addedTraits.push({
          id:
            inf.id === 'kopiya-magicheskogo-predmeta'
              ? `infusion-${inf.id}-${newLevel}-swap`
              : `infusion-${inf.id}`,
          name: `Инфузия: ${inf.name}`,
          source: `Изобретатель (${newLevel} ур., замена: ${swappedOutInfusion})`,
          summary: inf.description,
          description: `${inf.name}: ${inf.description} (заменено вместо «${swappedOutInfusion}»)`,
        });
      }
    }

    // Fighter Rune Knight Runes traits & optional swap
    if (choicesConfig.needsRunes && selectedRunes.length > 0) {
      for (const runeId of selectedRunes) {
        const rune = FIGHTER_RUNES.find(opt => opt.id === runeId);
        if (rune) {
          addedTraits.push({
            id: `rune-${rune.id}`,
            name: `Руна: ${rune.name}`,
            source: `Воин: Рунный рыцарь (${newLevel} ур.)`,
            summary: rune.description,
            description: `${rune.name}: ${rune.description}`,
          });
        }
      }
    }
    if (choicesConfig.canSwapRune && swappedOutRune && swappedInRune) {
      const oldTrait = (char.traitsList || []).find(
        t =>
          t.name.replace(/^Руна:\s*/i, '').trim().toLowerCase() ===
          swappedOutRune.trim().toLowerCase()
      );
      if (oldTrait) swappedOutTraits.push(oldTrait);
      const rune = FIGHTER_RUNES.find(opt => opt.id === swappedInRune);
      if (rune) {
        addedTraits.push({
          id: `rune-${rune.id}`,
          name: `Руна: ${rune.name}`,
          source: `Воин: Рунный рыцарь (${newLevel} ур., замена: ${swappedOutRune})`,
          summary: rune.description,
          description: `${rune.name}: ${rune.description} (заменено вместо «${swappedOutRune}»)`,
        });
      }
    }

    // Fighter Arcane Archer Shots traits
    if (choicesConfig.needsArcaneShots && selectedArcaneShots.length > 0) {
      for (const shotId of selectedArcaneShots) {
        const shot = FIGHTER_ARCANE_SHOTS.find(opt => opt.id === shotId);
        if (shot) {
          addedTraits.push({
            id: `arcane-shot-${shot.id}`,
            name: `Магический выстрел: ${shot.name}`,
            source: `Воин: Мистический лучник (${newLevel} ур.)`,
            summary: shot.description,
            description: `${shot.name}: ${shot.description}`,
          });
        }
      }
    }

    // Monk Way of the Four Elements Disciplines traits (auto Elemental Attunement at L3 + picks + L6 swap)
    if (
      normClass === 'Монах' &&
      newLevel === 3 &&
      (effectiveSubclass.toLowerCase().includes('четырёх стихий') ||
        effectiveSubclass.toLowerCase().includes('четырех стихий') ||
        effectiveSubclass.toLowerCase().includes('four elements'))
    ) {
      const attunement = MONK_ELEMENTAL_DISCIPLINES.find(d => d.id === 'rodstvo-so-stihiey');
      if (
        attunement &&
        !(char.traitsList || []).some(
          t =>
            t.id === 'discipline-rodstvo-so-stihiey' ||
            t.name.toLowerCase().includes('родство со стихией')
        )
      ) {
        addedTraits.push({
          id: 'discipline-rodstvo-so-stihiey',
          name: `Стихийная практика: ${attunement.name}`,
          source: `Монах: Путь четырёх стихий (${newLevel} ур.)`,
          summary: attunement.description,
          description: `${attunement.name}: ${attunement.description}`,
        });
      }
    }
    if (choicesConfig.needsElementalDisciplines && selectedElementalDisciplines.length > 0) {
      for (const dId of selectedElementalDisciplines) {
        const d = MONK_ELEMENTAL_DISCIPLINES.find(opt => opt.id === dId);
        if (d) {
          addedTraits.push({
            id: `discipline-${d.id}`,
            name: `Стихийная практика: ${d.name}`,
            source: `Монах: Путь четырёх стихий (${newLevel} ур.)`,
            summary: d.description,
            description: `${d.name}: ${d.description}`,
          });
        }
      }
    }
    if (choicesConfig.canSwapElementalDiscipline && swappedOutDiscipline && swappedInDiscipline) {
      const oldTrait = (char.traitsList || []).find(
        t =>
          t.name.replace(/^Стихийная практика:\s*/i, '').trim().toLowerCase() ===
          swappedOutDiscipline.trim().toLowerCase()
      );
      if (oldTrait) swappedOutTraits.push(oldTrait);
      const d = MONK_ELEMENTAL_DISCIPLINES.find(opt => opt.id === swappedInDiscipline);
      if (d) {
        addedTraits.push({
          id: `discipline-${d.id}`,
          name: `Стихийная практика: ${d.name}`,
          source: `Монах: Путь четырёх стихий (${newLevel} ур., замена: ${swappedOutDiscipline})`,
          summary: d.description,
          description: `${d.name}: ${d.description} (заменено вместо «${swappedOutDiscipline}»)`,
        });
      }
    }

    // Feat trait & choices (cap half-feat stat bonus at 20)
    let featName: string | undefined = undefined;
    let featBonusStat: AbilityName | undefined = undefined;
    if (isASI && asiChoice === 'feat' && selectedFeat && featApp) {
      if (featApp.abilityBonus && getTotalScore(char, featApp.abilityBonus) < 20) {
        featBonusStat = featApp.abilityBonus;
      }
      featName = `${selectedFeat.name}${featApp.traitTitleSuffix}`;
      addedTraits.push({
        id: `feat-${newLevel}-${Math.random().toString(36).slice(2, 8)}`,
        canonicalId: selectedFeat.id,
        kind: 'feat',
        name: featName,
        source: `Черта (${newLevel} ур.)`,
        summary: selectedFeat.summary,
        description: selectedFeat.description + featApp.detailsAppendix,
      });
      addedTraits.push(...featApp.extraTraits);
    }

    // Spells & Cantrips: Auto-granted + Racial + User learned (deduplicated; level 0 ALWAYS routes to cantrips)
    const combinedSpells: { level: number; name: string; prepared: boolean }[] = [];
    const extraGrantedCantrips: string[] = [];
    const seenSpellNames = new Set<string>();
    const pushLeveledOrCantrip = (name: string, level: number, prepared: boolean) => {
      const clean = name.trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seenSpellNames.has(key)) return;
      seenSpellNames.add(key);
      if (level === 0) {
        extraGrantedCantrips.push(clean);
      } else {
        combinedSpells.push({ name: clean, level, prepared });
      }
    };

    for (const as of activeAutoSpells) {
      if (as.isRacial) continue;
      pushLeveledOrCantrip(as.name, as.level, as.prepared);
    }

    if (choicesConfig.needsDivineAffinity && selectedDivineAffinity) {
      const opt = (choicesConfig.divineAffinityOptions || DIVINE_AFFINITY_OPTIONS).find(
        o => o.id === selectedDivineAffinity
      );
      if (opt && opt.spell) {
        pushLeveledOrCantrip(opt.spell, 1, true);
      }
    }

    for (const rf of racialFeatures) {
      if (selectedRacialFeatures[rf.name] && rf.spell) {
        pushLeveledOrCantrip(rf.spell.name, rf.spell.level, true);
      }
    }

    for (const ls of newSpells) {
      pushLeveledOrCantrip(ls.name, ls.level, ls.prepared);
    }

    if (featApp) {
      for (const fsp of featApp.spells) {
        pushLeveledOrCantrip(fsp.name, fsp.level, fsp.prepared);
      }
    }

    // Construct enriched notes
    let fullNotes = notes.trim();
    const extraNotes: string[] = [];
    if (choicesConfig.needsFightingStyle && selectedFightingStyle) {
      const fs = (choicesConfig.fightingStyleOptions || FIGHTING_STYLES).find(
        f => f.id === selectedFightingStyle
      );
      if (fs) extraNotes.push(`[Боевой стиль]: ${fs.name}`);
    }
    if (choicesConfig.needsExpertise && selectedExpertise.length > 0) {
      extraNotes.push(`[Компетентность]: ${selectedExpertise.join(', ')}`);
    }
    if (choicesConfig.needsMetamagic && selectedMetamagic.length > 0) {
      const names = selectedMetamagic
        .map(id => METAMAGIC_OPTIONS.find(m => m.id === id)?.name || id)
        .join(', ');
      extraNotes.push(`[Метамагия]: ${names}`);
    }
    if (choicesConfig.needsDraconicAncestry && selectedDraconicAncestry) {
      const opt = (choicesConfig.draconicAncestryOptions || DRACONIC_ANCESTRY_OPTIONS).find(o => o.id === selectedDraconicAncestry);
      if (opt) extraNotes.push(`[Драконий предок]: ${opt.name} (${opt.damageType})`);
    }
    if (choicesConfig.needsDivineAffinity && selectedDivineAffinity) {
      const opt = (choicesConfig.divineAffinityOptions || DIVINE_AFFINITY_OPTIONS).find(o => o.id === selectedDivineAffinity);
      if (opt) extraNotes.push(`[Божественное проявление]: ${opt.name} (${opt.spell})`);
    }
    if (choicesConfig.needsInvocations && selectedInvocations.length > 0) {
      const names = selectedInvocations
        .map(id => WARLOCK_INVOCATIONS.find(i => i.id === id)?.name || id)
        .join(', ');
      extraNotes.push(`[Воззвания]: ${names}`);
    }
    if (choicesConfig.needsHunterChoice && selectedHunterChoice) {
      const hOpt = choicesConfig.hunterOptions?.find(
        o => o.id === selectedHunterChoice
      );
      if (hOpt) {
        extraNotes.push(
          `[${choicesConfig.hunterChoiceTitle || 'Охотник'}]: ${hOpt.name}`
        );
      }
    }
    if (choicesConfig.needsTotemChoice && selectedTotemChoice) {
      const tOpt = choicesConfig.totemOptions?.find(
        o => o.id === selectedTotemChoice
      );
      if (tOpt) {
        extraNotes.push(
          `[${choicesConfig.totemChoiceTitle || 'Тотем'}]: ${tOpt.name}`
        );
      }
    }
    if (choicesConfig.needsManeuvers && selectedManeuvers.length > 0) {
      const names = selectedManeuvers
        .map(id => BATTLE_MASTER_MANEUVERS.find(m => m.id === id)?.name || id)
        .join(', ');
      extraNotes.push(`[Маневры]: ${names}`);
    }
    if (choicesConfig.needsBarbarianExploits && selectedExploits.length > 0) {
      const expNames = selectedExploits
        .map(id => BARBARIAN_EXPLOITS.find(e => e.id === id)?.name || id)
        .join(', ');
      extraNotes.push(`[Боевые приёмы]: ${expNames}`);
    }
    if (choicesConfig.needsInfusions && selectedInfusions.length > 0) {
      const infNames = selectedInfusions
        .map(id => ARTIFICER_INFUSIONS.find(i => i.id === id)?.name || id)
        .join(', ');
      extraNotes.push(`[Инфузии изобретателя]: ${infNames}`);
    }
    if (choicesConfig.canSwapInfusion && swappedOutInfusion && swappedInInfusion) {
      const inf = ARTIFICER_INFUSIONS.find(i => i.id === swappedInInfusion);
      extraNotes.push(`[Замена инфузии]: «${swappedOutInfusion}» ➔ «${inf?.name || swappedInInfusion}»`);
    }
    if (choicesConfig.needsRunes && selectedRunes.length > 0) {
      const runeNames = selectedRunes
        .map(id => FIGHTER_RUNES.find(r => r.id === id)?.name || id)
        .join(', ');
      extraNotes.push(`[Руны]: ${runeNames}`);
    }
    if (choicesConfig.canSwapRune && swappedOutRune && swappedInRune) {
      const rune = FIGHTER_RUNES.find(r => r.id === swappedInRune);
      extraNotes.push(`[Замена руны]: «${swappedOutRune}» ➔ «${rune?.name || swappedInRune}»`);
    }
    if (choicesConfig.needsArcaneShots && selectedArcaneShots.length > 0) {
      const shotNames = selectedArcaneShots
        .map(id => FIGHTER_ARCANE_SHOTS.find(s => s.id === id)?.name || id)
        .join(', ');
      extraNotes.push(`[Магические выстрелы]: ${shotNames}`);
    }
    if (choicesConfig.needsElementalDisciplines && selectedElementalDisciplines.length > 0) {
      const discNames = selectedElementalDisciplines
        .map(id => MONK_ELEMENTAL_DISCIPLINES.find(d => d.id === id)?.name || id)
        .join(', ');
      extraNotes.push(`[Стихийные практики]: ${discNames}`);
    }
    if (choicesConfig.canSwapElementalDiscipline && swappedOutDiscipline && swappedInDiscipline) {
      const disc = MONK_ELEMENTAL_DISCIPLINES.find(d => d.id === swappedInDiscipline);
      extraNotes.push(`[Замена стихийной практики]: «${swappedOutDiscipline}» ➔ «${disc?.name || swappedInDiscipline}»`);
    }
    if (choicesConfig.needsPactBoon && selectedPactBoon) {
      const pb = (choicesConfig.pactBoonOptions || WARLOCK_PACT_BOONS_LIST).find(b => b.id === selectedPactBoon);
      if (pb) extraNotes.push(`[Предмет договора]: ${pb.name}`);
      if (selectedPactBoon === 'tome' && selectedTomeCantrips.length > 0) {
        extraNotes.push(`[Заговоры Книги Теней]: ${selectedTomeCantrips.join(', ')}`);
      }
    }
    if (choicesConfig.needsMysticArcanum && selectedArcanumSpell) {
      extraNotes.push(`[Таинственный арканум (${choicesConfig.arcanumCircle || 6} круг)]: ${selectedArcanumSpell}`);
    }
    if (choicesConfig.canSwapInvocation && swappedOutInvocation && swappedInInvocation) {
      const inv = WARLOCK_INVOCATIONS.find(opt => opt.id === swappedInInvocation || opt.name === swappedInInvocation);
      extraNotes.push(`[Замена воззвания]: «${swappedOutInvocation}» ➔ «${inv?.name || swappedInInvocation}»`);
    }
    if (choicesConfig.needsFiendResilience && selectedFiendResilience) {
      extraNotes.push(`[Стойкость исчадия]: сопротивление «${selectedFiendResilience}»`);
    }
    if (choicesConfig.needsGenieKind && selectedGenieKind) {
      const g = (choicesConfig.genieKindOptions || GENIE_KINDS_LIST).find(k => k.id === selectedGenieKind);
      if (g) extraNotes.push(`[Покровитель джинн]: ${g.name}`);
    }

    // Scout Level 3: Survivalist (Nature + Survival proficiency and expertise)
    const isScoutLevel3 =
      normClass === 'Плут' &&
      newLevel === 3 &&
      (effectiveSubclass.toLowerCase().includes('скаут') ||
        effectiveSubclass.toLowerCase().includes('scout'));

    const scoutSkillProfs = isScoutLevel3 ? ['Природа', 'Выживание'] : [];
    const scoutSkillExpertise = isScoutLevel3 ? ['Природа', 'Выживание'] : [];
    if (isScoutLevel3) {
      extraNotes.push('[Мастер выживания]: Владение и компетентность в навыках «Природа» и «Выживание»');
    }

    // Saving Throw Proficiencies (Gloom Stalker Iron Mind, Rogue Slippery Mind, Monk Diamond Soul)
    const calculatedNewSavingThrowProfs: AbilityName[] = [];
    if (choicesConfig.needsSavingThrowProficiency && selectedSavingThrow) {
      calculatedNewSavingThrowProfs.push(selectedSavingThrow);
      extraNotes.push(`[Владение спасброском (${choicesConfig.savingThrowTitle || 'Умение'})]: ${ABILITY_FULL[selectedSavingThrow] || selectedSavingThrow}`);
    }
    if (normClass === 'Плут' && newLevel === 15) {
      if (!char.savingThrowProficiencies?.['МДР'] && !calculatedNewSavingThrowProfs.includes('МДР')) {
        calculatedNewSavingThrowProfs.push('МДР');
        extraNotes.push('[Скользкий разум]: Владение спасбросками Мудрости');
      }
    }
    if (normClass === 'Монах' && newLevel === 14) {
      const allAbilities: AbilityName[] = ['СИЛ', 'ЛОВ', 'ТЕЛ', 'ИНТ', 'МДР', 'ХАР'];
      for (const a of allAbilities) {
        if (!char.savingThrowProficiencies?.[a] && !calculatedNewSavingThrowProfs.includes(a)) {
          calculatedNewSavingThrowProfs.push(a);
        }
      }
      extraNotes.push('[Алмазная душа]: Владение всеми спасбросками');
    }

    // Fey Wanderer Level 3: Otherworldly Glamour
    const feyWandererSkillProfs: string[] = [];
    if (choicesConfig.needsFeyWandererSkill && selectedFeyWandererSkill) {
      if (!char.skillProficiencies?.[selectedFeyWandererSkill]) {
        feyWandererSkillProfs.push(selectedFeyWandererSkill);
      }
      extraNotes.push(`[Потустороннее очарование]: Владение навыком «${selectedFeyWandererSkill}»`);
    }

    // Barbarian Totem Warrior Aspect of the Beast: Tiger skills (lvl 6)
    const totemTigerSkillProfs: string[] = [];
    if (
      choicesConfig.needsTotemChoice &&
      selectedTotemChoice === 'tiger' &&
      choicesConfig.tigerSkillsOptions &&
      selectedTotemTigerSkills.length > 0
    ) {
      for (const s of selectedTotemTigerSkills) {
        if (!char.skillProficiencies?.[s]) {
          totemTigerSkillProfs.push(s);
        }
      }
      extraNotes.push(`[Аспект зверя: Тигр]: Владение навыками «${selectedTotemTigerSkills.join(', ')}»`);
    }

    // Barbarian Primal Knowledge: optional skill (lvl 3 & 10)
    const primalKnowledgeSkillProfs: string[] = [];
    if (choicesConfig.needsPrimalKnowledge && selectedPrimalKnowledgeSkill) {
      if (!char.skillProficiencies?.[selectedPrimalKnowledgeSkill]) {
        primalKnowledgeSkillProfs.push(selectedPrimalKnowledgeSkill);
      }
      extraNotes.push(`[Первобытное знание]: Владение навыком «${selectedPrimalKnowledgeSkill}»`);
    }

    // Warlock Beguiling Influence: Deception and Persuasion skills
    const warlockInvocationSkillProfs: string[] = [];
    if (
      (choicesConfig.needsInvocations && selectedInvocations.includes('beguiling-influence')) ||
      (choicesConfig.canSwapInvocation && swappedInInvocation === 'beguiling-influence')
    ) {
      for (const s of ['Обман', 'Убеждение']) {
        if (!char.skillProficiencies?.[s]) {
          warlockInvocationSkillProfs.push(s);
        }
      }
      extraNotes.push('[Таинственное воззвание: Обманчивое влияние]: Владение навыками «Обман» и «Убеждение»');
    }

    // Drakewarden Level 3: Draconic Gift
    let drakewardenProfText = '';
    const isDrakewardenLvl3 =
      normClass === 'Следопыт' &&
      newLevel === 3 &&
      (effectiveSubclass.toLowerCase().includes('дрейк') ||
        effectiveSubclass.toLowerCase().includes('дракон') ||
        effectiveSubclass.toLowerCase().includes('drake'));
    if (isDrakewardenLvl3) {
      drakewardenProfText = 'Язык: Драконий';
      extraNotes.push('[Драконий дар]: Язык Драконий');
    }

    // Barbarian Path of the Giant: Giant power cantrip & language (lvl 3)
    let giantProfText = '';
    const giantCantrips: string[] = [];
    if (choicesConfig.needsGiantChoice) {
      if (selectedGiantCantrip) {
        giantCantrips.push(selectedGiantCantrip);
        extraNotes.push(`[Сила великана]: Заговор «${selectedGiantCantrip}» (Мудрость)`);
      }
      if (selectedGiantLanguage) {
        giantProfText = `Язык: ${selectedGiantLanguage}`;
        extraNotes.push(`[Сила великана]: Язык «${selectedGiantLanguage}»`);
      }
    }

    // Rogue Assassin / Mastermind bonus proficiencies (lvl 3)
    let rogueToolsProfText = '';
    if (choicesConfig.needsRogueTools && choicesConfig.rogueToolsText) {
      rogueToolsProfText = choicesConfig.rogueToolsText;
      extraNotes.push(`[Владения специализации]: ${choicesConfig.rogueToolsText}`);
    }

    // Wizard Bladesinging weapon and training (lvl 2)
    const bladesingerSkillProfs: string[] = [];
    let bladesingerProfText = '';
    if (choicesConfig.needsBladesingingWeapon && selectedBladesingingWeapon) {
      if (!char.skillProficiencies?.['Выступление']) {
        bladesingerSkillProfs.push('Выступление');
      }
      bladesingerProfText = `Доспехи: Лёгкие доспехи. Оружие: ${selectedBladesingingWeapon}. Навык: Выступление.`;
      extraNotes.push(`[Песнь клинка]: Владение лёгкими доспехами, оружием «${selectedBladesingingWeapon}», навыком «Выступление»`);
    }

    if (choicesConfig.needsSpellMastery) {
      const sp1 = selectedSpellMastery1.trim();
      const sp2 = selectedSpellMastery2.trim();
      if (sp1 || sp2) {
        extraNotes.push(`[Мастерство заклинаний]: 1 круг: «${sp1 || '—'}», 2 круг: «${sp2 || '—'}»`);
      }
    }
    if (choicesConfig.needsSignatureSpells) {
      const sig1 = selectedSignatureSpell1.trim();
      const sig2 = selectedSignatureSpell2.trim();
      if (sig1 || sig2) {
        extraNotes.push(`[Превосходство заклинаний]: 3 круг: «${sig1 || '—'}», «${sig2 || '—'}»`);
      }
    }

    const featProfLines: string[] = [];
    if (featApp) {
      for (const ab of featApp.savingThrowProfs) {
        if (!char.savingThrowProficiencies?.[ab] && !calculatedNewSavingThrowProfs.includes(ab)) {
          calculatedNewSavingThrowProfs.push(ab);
        }
      }
      if (featApp.languages.length > 0) featProfLines.push(`Языки (черта): ${featApp.languages.join(', ')}`);
      if (featApp.tools.length > 0) featProfLines.push(`Инструменты (черта): ${featApp.tools.join(', ')}`);
      if (featApp.weapons.length > 0) featProfLines.push(`Оружие (черта): ${featApp.weapons.join(', ')}`);
      if (featApp.otherProficiencies.length > 0) featProfLines.push(`Владения черты: ${featApp.otherProficiencies.join(', ')}`);
      if (featApp.noteSummary) extraNotes.push(featApp.noteSummary);
    }
    const featSkillProfs = (featApp?.skillProfs || []).filter(s => !char.skillProficiencies?.[s]);
    const featExpertise = (featApp?.skillExpertise || []).filter(s => !char.skillExpertise?.[s]);

    // Fighter Rune Knight Level 3: Bonus Proficiencies (Smith's tools & Giant)
    const isRuneKnightLvl3 =
      normClass === 'Воин' &&
      newLevel === 3 &&
      (effectiveSubclass.toLowerCase().includes('рунн') ||
        effectiveSubclass.toLowerCase().includes('rune'));
    const runeKnightProfText = isRuneKnightLvl3
      ? 'Инструменты: Инструменты кузнеца; Язык: Великаний'
      : '';
    if (isRuneKnightLvl3) {
      extraNotes.push('[Рунный рыцарь]: Владение инструментами кузнеца и Великаньим языком');
    }

    // Fighter Arcane Archer Level 3: Skill & Cantrip
    const arcaneArcherSkillProfs: string[] = [];
    const arcaneArcherCantrips: string[] = [];
    if (choicesConfig.needsArcaneArcherSkill) {
      if (selectedArcaneArcherSkill && !char.skillProficiencies?.[selectedArcaneArcherSkill]) {
        arcaneArcherSkillProfs.push(selectedArcaneArcherSkill);
      }
      if (selectedArcaneArcherCantrip) {
        arcaneArcherCantrips.push(selectedArcaneArcherCantrip);
      }
      extraNotes.push(
        `[Предание Мистического лучника]: Навык «${selectedArcaneArcherSkill}», заговор «${selectedArcaneArcherCantrip}»`
      );
    }

    const combinedProfText = [
      drakewardenProfText,
      giantProfText,
      rogueToolsProfText,
      bladesingerProfText,
      runeKnightProfText,
      ...featProfLines,
    ]
      .filter(Boolean)
      .join('\n');

    if (extraNotes.length > 0) {
      fullNotes = fullNotes
        ? `${fullNotes}\n${extraNotes.join('\n')}`
        : extraNotes.join('\n');
    }

    const cantripSeen = new Set<string>();
    const allNewCantrips: string[] = [];
    for (const c of [
      ...newCantrips.filter(x => x.trim()),
      ...(choicesConfig.needsPactBoon && selectedPactBoon === 'tome' ? selectedTomeCantrips : []),
      ...giantCantrips,
      ...arcaneArcherCantrips,
      ...extraGrantedCantrips,
      ...(featApp?.cantrips || []),
    ]) {
      const clean = c.trim();
      if (!clean) continue;
      const norm = clean.toLowerCase();
      if (!cantripSeen.has(norm)) {
        cantripSeen.add(norm);
        allNewCantrips.push(clean);
      }
    }

    return {
      level: newLevel,
      hpGained: finalHP,
      asiAbilities:
        isASI && asiChoice === 'stats' && !isASIOverCap
          ? [asiAbility1, asiAbility2]
          : null,
      selectedFeat: featName,
      selectedFeatId: isASI && asiChoice === 'feat' && selectedFeat ? selectedFeat.id : undefined,
      featAbilityBonus: isASI && asiChoice === 'feat' ? featBonusStat : undefined,
      newSubclass:
        isSubclassChoice && chosenSubclass ? chosenSubclass : undefined,
      newSubclassId:
        isSubclassChoice && chosenSubclass
          ? (currentSubclassObj?.id ?? resolveSubclassId(chosenSubclass, getEffectiveClassId(char)))
          : undefined,
      selectedFightingStyle:
        choicesConfig.needsFightingStyle && selectedFightingStyle
          ? selectedFightingStyle
          : featApp?.fightingStyleId || undefined,
      selectedFightingStyleId:
        choicesConfig.needsFightingStyle && selectedFightingStyle
          ? (resolveFightingStyleId(selectedFightingStyle) ?? `fighting-style-${selectedFightingStyle}`)
          : featApp?.fightingStyleId
            ? (resolveFightingStyleId(featApp.fightingStyleId) ?? `fighting-style-${featApp.fightingStyleId}`)
            : undefined,
      addedTraits,
      swappedOutTraits: swappedOutTraits.length > 0 ? swappedOutTraits : undefined,
      spellSlotsGained: newSpellSlots || undefined,
      notes: fullNotes,
      newCantrips: allNewCantrips,
      newSpells: combinedSpells,
      newSavingThrowProfs: calculatedNewSavingThrowProfs,
      newSkillProfs: Array.from(new Set([
        ...scoutSkillProfs,
        ...feyWandererSkillProfs,
        ...totemTigerSkillProfs,
        ...primalKnowledgeSkillProfs,
        ...warlockInvocationSkillProfs,
        ...bladesingerSkillProfs,
        ...arcaneArcherSkillProfs,
        ...featSkillProfs,
      ])),
      newSkillExpertise: Array.from(new Set([
        ...(choicesConfig.needsExpertise ? selectedExpertise : []),
        ...scoutSkillExpertise,
        ...featExpertise,
      ])),
      newAttacks: [],
      newProficienciesText: combinedProfText,
      newEquipmentText: '',
      pactBoon: choicesConfig.needsPactBoon ? selectedPactBoon : undefined,
      tomeCantrips: (choicesConfig.needsPactBoon && selectedPactBoon === 'tome') ? selectedTomeCantrips : undefined,
      warlockInvocations: choicesConfig.needsInvocations ? selectedInvocations : undefined,
      swappedOutInvocation: (choicesConfig.canSwapInvocation && swappedOutInvocation && swappedInInvocation) ? swappedOutInvocation : undefined,
      swappedInInvocation: (choicesConfig.canSwapInvocation && swappedOutInvocation && swappedInInvocation) ? swappedInInvocation : undefined,
      mysticArcanumSpell: choicesConfig.needsMysticArcanum ? selectedArcanumSpell : undefined,
      fiendResilienceDamageType: choicesConfig.needsFiendResilience ? selectedFiendResilience : undefined,
      genieKind: choicesConfig.needsGenieKind ? selectedGenieKind : undefined,
    };
  };

  return (
    <div
      className="fixed inset-0 parchment-modal-overlay z-[350] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
    >
      <div
        className="parchment-modal max-w-4xl w-[96vw] max-h-[92vh] flex flex-col rounded-xl overflow-hidden shadow-2xl"
        style={{ background: '#F5E6C8', border: '3px solid #C9A84C' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div
          className="p-4 sm:p-5 border-b flex items-center justify-between flex-none"
          style={{
            borderColor: 'rgba(201, 168, 76, 0.4)',
            background:
              'linear-gradient(180deg, rgba(232, 211, 162, 0.5) 0%, rgba(245, 230, 200, 0.25) 100%)',
          }}
        >
          <div>
            <h2
              className="text-lg sm:text-xl font-bold flex items-center gap-2"
              style={{ color: '#3D2012', fontFamily: 'Georgia, serif' }}
            >
              <D20Icon size={24} />
              <span>Повышение до {newLevel}-го уровня</span>
            </h2>
            <div
              className="flex items-center gap-3 text-xs mt-1"
              style={{ color: '#8B6914' }}
            >
              <span>
                {char.name || 'Персонаж'} —{' '}
                <strong>{char.className || 'Без класса'}</strong>{' '}
                {effectiveSubclass ? `(${effectiveSubclass})` : ''}
              </span>
              <span className="font-mono">
                Кость хитов: 1{diceNotation}
                {dieSize}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            title="Закрыть"
            className="parchment-remove-btn w-8 h-8 flex items-center justify-center text-sm font-bold"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4 pr-3 sm:pr-6">
          {/* Proficiency Bonus Notification */}
          {profChanged && (
            <div
              className="p-2.5 rounded text-xs flex items-center gap-2.5"
              style={{
                background: 'rgba(230, 140, 20, 0.15)',
                border: '1px solid rgba(200, 120, 20, 0.4)',
                color: '#7C3E08',
              }}
            >
              <GoldSealCheckIcon size={20} />
              <div>
                <strong>Бонус мастерства увеличивается:</strong>{' '}
                {formatModifier(calcProficiencyBonus(char.level))} →{' '}
                <span className="font-bold text-sm">
                  {formatModifier(calcProficiencyBonus(newLevel))}
                </span>
                <div className="opacity-80 text-[11px]">
                  Автоматически увеличит все ваши профильные атаки, спасброски и
                  навыки.
                </div>
              </div>
            </div>
          )}

          {/* 1. HP Gain Section */}
          <div className="parchment-modal-section">
            <h3
              className="text-sm font-bold mb-2 flex items-center justify-between"
              style={{ color: '#3C2415' }}
            >
              <span className="flex items-center gap-1.5">
                <SparklesDndIcon size={16} />
                <span>Прирост хитов на {newLevel} уровне:</span>
              </span>
              <span
                className="text-sm font-extrabold"
                style={{ color: '#8B2500' }}
              >
                +{finalHP} HP
              </span>
            </h3>
            <div className="flex flex-wrap gap-2 mb-2">
              <button
                type="button"
                onClick={() => setHpMode('average')}
                className={
                  hpMode === 'average'
                    ? 'parchment-btn text-xs py-1'
                    : 'parchment-btn-secondary text-xs py-1'
                }
              >
                Среднее ({avgHP})
              </button>
              <button
                type="button"
                onClick={() => setHpMode('roll')}
                className={
                  hpMode === 'roll'
                    ? 'parchment-btn text-xs py-1'
                    : 'parchment-btn-secondary text-xs py-1'
                }
              >
                Бросок кубика (1{diceNotation}
                {dieSize})
              </button>
            </div>
            {hpMode === 'roll' && (
              <div
                className="flex flex-wrap items-center gap-2 p-2 rounded text-xs mb-2"
                style={{ background: 'rgba(232, 211, 162, 0.3)' }}
              >
                <button
                  type="button"
                  onClick={rollHpDie}
                  className="parchment-btn text-xs py-1 px-2.5 flex items-center gap-1 shrink-0"
                >
                  <D20Icon size={14} />
                  <span>
                    Бросить 1{diceNotation}
                    {dieSize}
                  </span>
                </button>
                <div className="flex items-center gap-1.5">
                  <label style={{ color: '#8B6914' }}>Выпало:</label>
                  <input
                    type="number"
                    min={1}
                    max={dieSize}
                    value={hpRoll}
                    onChange={e =>
                      setHpRoll(
                        Math.min(
                          dieSize,
                          Math.max(1, Number(e.target.value) || 1)
                        )
                      )
                    }
                    className="parchment-input-boxed text-center w-16 text-xs"
                  />
                </div>
                <span style={{ color: '#8B6914' }}>
                  + мод. ТЕЛ ({formatModifier(newConMod)}){' '}
                  {toughBonus > 0 ? `+ Живучий (+${toughBonus})` : ''}{' '}
                  {racialHPBonus > 0 ? `+ Дворф (+${racialHPBonus})` : ''}{' '}
                  {draconicHPBonus > 0 ? `+ Дракон (+${draconicHPBonus})` : ''}{' '}
                  {retroConHP > 0 ? `+ ретро ТЕЛ (+${retroConHP})` : ''}{' '}
                  {retroToughHP > 0 ? `+ ретро Живучий (+${retroToughHP})` : ''} ={' '}
                  <strong>{finalHP}</strong>
                </span>
              </div>
            )}
            <div className="text-[11px]" style={{ color: '#6B3A2A' }}>
              Новый максимум здоровья:{' '}
              <strong>{(char.hpMax || 0) + finalHP} HP</strong>{' '}
              {retroToughHP > 0
                ? `(включая +${toughBonus + retroToughHP} от «Живучий» за все ${newLevel} ур.) `
                : toughBonus > 0
                  ? '(включая +2 от «Живучий») '
                  : ''}
              {retroConHP > 0 ? `(включая +${retroConHP} ретроактивно за рост мод. ТЕЛ) ` : ''}
              {racialHPBonus > 0
                ? '(включая +1 от «Дворфская стойкость»)'
                : ''}
            </div>
          </div>

          {/* 2. Subclass Choice (if reaching subclass level and not yet chosen) */}
          {isSubclassChoice && availableSubclasses.length > 0 && (
            <div
              className="p-3.5 rounded-lg border space-y-2.5"
              style={{
                background: 'rgba(92, 58, 110, 0.08)',
                borderColor: '#8A5D9D',
              }}
            >
              <div className="flex items-center gap-2">
                <ScrollIcon size={18} />
                <h3 className="text-sm font-bold" style={{ color: '#5C3A6E' }}>
                  Выбор воинского пути / Архетипа ({newLevel} уровень):
                </h3>
              </div>
              <p className="text-xs" style={{ color: '#5C3A6E' }}>
                Ваш класс <strong>{char.className}</strong> открывает выбор
                специализации на {newLevel} уровне. Выберите архетип:
              </p>
              <select
                value={chosenSubclass}
                onChange={e => setChosenSubclass(e.target.value)}
                className="parchment-select w-full font-bold text-xs"
              >
                {availableSubclasses.map(sc => (
                  <option key={sc.id} value={sc.name}>
                    {sc.name} ({sc.nameEn}) — {sc.source || 'PHB'}
                  </option>
                ))}
              </select>
              {availableSubclasses.find(s => s.name === chosenSubclass) && (
                <div
                  className="p-2 rounded text-[11px] leading-relaxed"
                  style={{
                    background: 'rgba(245, 230, 200, 0.75)',
                    border: '1px solid rgba(201, 168, 76, 0.4)',
                    color: '#3D2012',
                  }}
                >
                  <p className="font-semibold mb-1">
                    {
                      availableSubclasses.find(s => s.name === chosenSubclass)
                        ?.description
                    }
                  </p>
                  {availableSubclasses
                    .find(s => s.name === chosenSubclass)
                    ?.features?.filter(f => f.level <= newLevel)
                    .map(feat => (
                      <div
                        key={feat.name}
                        className="text-[10px] mt-1 border-t pt-1"
                        style={{ borderColor: 'rgba(201, 168, 76, 0.4)' }}
                      >
                        <strong>{feat.name}: </strong>
                        {feat.description}
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* 3. Class Features at this level */}
          {classFeatures.length > 0 && (
            <div className="parchment-modal-section space-y-2">
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-bold flex items-center gap-1.5"
                  style={{ color: '#3C2415' }}
                >
                  <CrossedSwordsIcon size={16} />
                  <span>Классовые умения {newLevel}-го уровня:</span>
                </h3>
                <span className="text-[10px]" style={{ color: '#8B6914' }}>
                  Отмеченные умения добавятся в особенности листа
                </span>
              </div>
              <div className="space-y-2">
                {classFeatures.map(f => (
                  <div
                    key={f.name}
                    className="p-2.5 rounded text-xs transition-colors"
                    style={{
                      background: selectedFeatures[f.name]
                        ? 'rgba(232, 211, 162, 0.45)'
                        : 'rgba(232, 211, 162, 0.15)',
                      border: '1px solid rgba(201, 168, 76, 0.4)',
                    }}
                  >
                    <div className="flex items-start gap-2">
                      <label className="parchment-checkbox parchment-checkbox-sm mt-0.5 shrink-0">
                        <input
                          type="checkbox"
                          checked={!!selectedFeatures[f.name]}
                          onChange={() => toggleFeature(f.name)}
                        />
                        <span className="checkmark"></span>
                      </label>
                      <div className="flex-1 min-w-0">
                        <span
                          className="font-bold text-xs block"
                          style={{ color: '#3D2012' }}
                        >
                          {f.name}
                        </span>
                        <p
                          className="text-[11px] mt-0.5 leading-relaxed"
                          style={{ color: '#6B3A2A' }}
                        >
                          {f.description}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. Subclass Features at this level */}
          {!isSubclassChoice && subclassFeatures.length > 0 && (
            <div
              className="parchment-modal-section space-y-2"
              style={{
                background: 'rgba(92, 58, 110, 0.08)',
                borderColor: 'rgba(138, 93, 157, 0.4)',
              }}
            >
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-bold flex items-center gap-1.5"
                  style={{ color: '#5C3A6E' }}
                >
                  <ScrollIcon size={16} />
                  <span>
                    Умения архетипа ({effectiveSubclass}, {newLevel} ур.):
                  </span>
                </h3>
                <span className="text-[10px]" style={{ color: '#8B6914' }}>
                  Особенности вашей специализации
                </span>
              </div>
              <div className="space-y-2">
                {subclassFeatures.map(sf => (
                  <div
                    key={sf.name}
                    className="p-2.5 rounded text-xs transition-colors"
                    style={{
                      background: selectedFeatures[sf.name]
                        ? 'rgba(232, 211, 162, 0.45)'
                        : 'rgba(232, 211, 162, 0.15)',
                      border: '1px solid rgba(201, 168, 76, 0.4)',
                    }}
                  >
                    <div className="flex items-start gap-2">
                      <label className="parchment-checkbox parchment-checkbox-sm mt-0.5 shrink-0">
                        <input
                          type="checkbox"
                          checked={!!selectedFeatures[sf.name]}
                          onChange={() => toggleFeature(sf.name)}
                        />
                        <span className="checkmark"></span>
                      </label>
                      <div className="flex-1 min-w-0">
                        <span
                          className="font-bold text-xs block"
                          style={{ color: '#3D2012' }}
                        >
                          {sf.name}
                        </span>
                        <p
                          className="text-[11px] mt-0.5 leading-relaxed"
                          style={{ color: '#6B3A2A' }}
                        >
                          {sf.description}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. Racial Progression at this level */}
          {racialFeatures.length > 0 && (
            <div
              className="parchment-modal-section space-y-2"
              style={{
                background: 'rgba(201, 168, 76, 0.12)',
                border: '1px solid rgba(201, 168, 76, 0.45)',
              }}
            >
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-bold flex items-center gap-1.5"
                  style={{ color: '#5C341F' }}
                >
                  <SparklesDndIcon size={16} />
                  <span>
                    Расовое развитие ({char.race || 'Раса'}
                    {char.subrace ? ` — ${char.subrace}` : ''}, {newLevel} ур.):
                  </span>
                </h3>
                <span className="text-[10px]" style={{ color: '#8B6914' }}>
                  Врождённая магия и масштабирование
                </span>
              </div>
              <div className="space-y-2">
                {racialFeatures.map(rf => (
                  <div
                    key={rf.name}
                    className="p-2.5 rounded text-xs transition-colors"
                    style={{
                      background: selectedRacialFeatures[rf.name]
                        ? 'rgba(232, 211, 162, 0.55)'
                        : 'rgba(232, 211, 162, 0.2)',
                      border: '1px solid rgba(201, 168, 76, 0.4)',
                    }}
                  >
                    <div className="flex items-start gap-2">
                      <label className="parchment-checkbox parchment-checkbox-sm mt-0.5 shrink-0">
                        <input
                          type="checkbox"
                          checked={!!selectedRacialFeatures[rf.name]}
                          onChange={() => toggleRacialFeature(rf.name)}
                        />
                        <span className="checkmark"></span>
                      </label>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="font-bold text-xs"
                            style={{ color: '#3D2012' }}
                          >
                            {rf.name}
                          </span>
                          {rf.spell && (
                            <span
                              className="px-1.5 py-0.2 rounded text-[10px] font-bold font-mono"
                              style={{
                                background: '#E8D3A2',
                                color: '#5C341F',
                                border: '1px solid #C9A84C',
                              }}
                            >
                              Заклинание {rf.spell.level} круга
                            </span>
                          )}
                        </div>
                        <p
                          className="text-[11px] mt-0.5 leading-relaxed"
                          style={{ color: '#6B3A2A' }}
                        >
                          {rf.description}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. Interactive Level-Up Choices */}

          {/* 6.a. Fighting Style Choice */}
          {choicesConfig.needsFightingStyle && (
            <div className="parchment-modal-section space-y-2.5">
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-bold flex items-center gap-1.5"
                  style={{ color: '#3C2415' }}
                >
                  <CrossedSwordsIcon size={16} />
                  <span>Выбор боевого стиля ({newLevel} ур.):</span>
                </h3>
                <span
                  className="text-[11px] font-bold"
                  style={{
                    color: selectedFightingStyle ? '#4a7c3f' : '#8B2500',
                  }}
                >
                  {selectedFightingStyle ? 'Стиль выбран' : 'Требуется выбор'}
                </span>
              </div>
              <p className="text-[11px]" style={{ color: '#6B3A2A' }}>
                Выберите специализацию владения оружием или защитой:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(choicesConfig.fightingStyleOptions || []).map(fs => {
                  const isSel = selectedFightingStyle === fs.id;
                  return (
                    <button
                      key={fs.id}
                      type="button"
                      onClick={() => setSelectedFightingStyle(fs.id)}
                      className="text-left p-3 rounded-lg transition-all flex flex-col justify-between gap-1.5 cursor-pointer"
                      style={{
                        background: isSel
                          ? 'rgba(232, 211, 162, 0.7)'
                          : 'rgba(232, 211, 162, 0.25)',
                        border: isSel
                          ? '2px solid #C9A84C'
                          : '1px solid rgba(201, 168, 76, 0.4)',
                        boxShadow: isSel
                          ? '0 0 10px rgba(201, 168, 76, 0.4)'
                          : 'none',
                      }}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span
                          className="font-bold text-xs"
                          style={{ color: '#3D2012' }}
                        >
                          {fs.name}{' '}
                          <span className="font-normal opacity-75">
                            ({fs.nameEn})
                          </span>
                        </span>
                        {isSel ? (
                          <GoldSealCheckIcon size={18} />
                        ) : (
                          <span className="w-4 h-4 rounded-full border border-[#C9A84C]/60" />
                        )}
                      </div>
                      <p
                        className="text-[11px] leading-relaxed"
                        style={{ color: '#5C341F' }}
                      >
                        {fs.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6.b. Expertise Choice */}
          {choicesConfig.needsExpertise && (
            <div className="parchment-modal-section space-y-2.5">
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-bold flex items-center gap-1.5"
                  style={{ color: '#3C2415' }}
                >
                  <GoldSealCheckIcon size={16} />
                  <span>Выбор навыков для Компетентности (Экспертизы):</span>
                </h3>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{
                    background: '#E8D3A2',
                    border: '1px solid #C9A84C',
                    color: '#5C341F',
                  }}
                >
                  Выбрано {selectedExpertise.length} из{' '}
                  {choicesConfig.expertiseCount || 2}
                </span>
              </div>
              <p className="text-[11px]" style={{ color: '#6B3A2A' }}>
                Бонус мастерства удваивается для выбранных навыков:
              </p>
              {(choicesConfig.eligibleSkills || []).length === 0 ? (
                <p
                  className="text-xs italic p-2 rounded"
                  style={{
                    background: 'rgba(201, 168, 76, 0.15)',
                    color: '#8B6914',
                  }}
                >
                  Нет доступных навыков с владением без уже имеющейся
                  компетентности.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(choicesConfig.eligibleSkills || []).map(skill => {
                    const isSel = selectedExpertise.includes(skill);
                    const canSelect =
                      isSel ||
                      selectedExpertise.length <
                        (choicesConfig.expertiseCount || 2);
                    return (
                      <button
                        key={skill}
                        type="button"
                        disabled={!canSelect}
                        onClick={() => {
                          if (isSel) {
                            setSelectedExpertise(prev =>
                              prev.filter(s => s !== skill)
                            );
                          } else {
                            if (
                              selectedExpertise.length <
                              (choicesConfig.expertiseCount || 2)
                            ) {
                              setSelectedExpertise(prev => [...prev, skill]);
                            }
                          }
                        }}
                        className="p-2 rounded text-xs flex items-center justify-between transition-all text-left disabled:opacity-40 disabled:cursor-not-allowed"
                        style={{
                          background: isSel
                            ? 'rgba(232, 211, 162, 0.75)'
                            : 'rgba(232, 211, 162, 0.25)',
                          border: isSel
                            ? '2px solid #C9A84C'
                            : '1px solid rgba(201, 168, 76, 0.4)',
                          color: '#3D2012',
                        }}
                      >
                        <span className="font-semibold text-xs truncate mr-1">
                          {skill}
                        </span>
                        <span className="text-sm shrink-0">
                          {isSel ? '⭐' : '☆'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 6.c. Metamagic Choice */}
          {choicesConfig.needsMetamagic && (
            <div className="parchment-modal-section space-y-2.5">
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-bold flex items-center gap-1.5"
                  style={{ color: '#3C2415' }}
                >
                  <SparklesDndIcon size={16} />
                  <span>Выбор опций Метамагии:</span>
                </h3>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{
                    background: '#E8D3A2',
                    border: '1px solid #C9A84C',
                    color: '#5C341F',
                  }}
                >
                  Выбрано {selectedMetamagic.length} из{' '}
                  {choicesConfig.metamagicCount || 1}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(choicesConfig.metamagicOptions || []).map(opt => {
                  const isSel = selectedMetamagic.includes(opt.id);
                  const canSelect =
                    isSel ||
                    selectedMetamagic.length <
                      (choicesConfig.metamagicCount || 1);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!canSelect}
                      onClick={() => {
                        if (isSel) {
                          setSelectedMetamagic(prev =>
                            prev.filter(id => id !== opt.id)
                          );
                        } else {
                          setSelectedMetamagic(prev => [...prev, opt.id]);
                        }
                      }}
                      className="text-left p-2.5 rounded-lg transition-all flex flex-col justify-between gap-1 disabled:opacity-40"
                      style={{
                        background: isSel
                          ? 'rgba(232, 211, 162, 0.7)'
                          : 'rgba(232, 211, 162, 0.25)',
                        border: isSel
                          ? '2px solid #C9A84C'
                          : '1px solid rgba(201, 168, 76, 0.4)',
                        boxShadow: isSel
                          ? '0 0 10px rgba(201, 168, 76, 0.4)'
                          : 'none',
                      }}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span
                          className="font-bold text-xs"
                          style={{ color: '#3D2012' }}
                        >
                          {opt.name}
                        </span>
                        <span
                          className="text-[10px] font-mono px-1.5 py-0.5 rounded"
                          style={{ background: '#E8D3A2', color: '#5C341F' }}
                        >
                          {opt.cost}
                        </span>
                      </div>
                      <p
                        className="text-[11px] leading-relaxed"
                        style={{ color: '#5C341F' }}
                      >
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Sorcerer Draconic Ancestry (Level 1) ── */}
          {choicesConfig.needsDraconicAncestry && (
            <div className="parchment-modal-section space-y-3">
              <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: '#3C2415' }}>
                  <D20Icon size={16} />
                  <span>Драконий предок (Вид дракона):</span>
                </h3>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{
                    background: '#5C341F',
                    color: '#FFE58F',
                  }}
                >
                  1-й уровень
                </span>
              </div>
              <p className="text-[11px]" style={{ color: '#8B6914' }}>
                Выберите вид дракона, от которого происходит ваша магия. От этого зависит тип наносимого вами стихийного урона и сопротивление:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(choicesConfig.draconicAncestryOptions || DRACONIC_ANCESTRY_OPTIONS).map(anc => {
                  const isSel = selectedDraconicAncestry === anc.id;
                  return (
                    <button
                      key={anc.id}
                      type="button"
                      onClick={() => setSelectedDraconicAncestry(anc.id)}
                      className="text-left p-2.5 rounded-lg transition-all flex flex-col justify-between gap-1"
                      style={{
                        background: isSel
                          ? 'rgba(232, 211, 162, 0.85)'
                          : 'rgba(232, 211, 162, 0.25)',
                        border: isSel
                          ? '2px solid #C9A84C'
                          : '1px solid rgba(201, 168, 76, 0.4)',
                        boxShadow: isSel
                          ? '0 0 10px rgba(201, 168, 76, 0.4)'
                          : 'none',
                      }}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="font-bold text-xs" style={{ color: '#3D2012' }}>
                          {anc.name}
                        </span>
                        <span
                          className="text-[10px] font-mono px-1.5 py-0.5 rounded"
                          style={{ background: '#E8D3A2', color: '#5C341F' }}
                        >
                          {anc.damageType}
                        </span>
                      </div>
                      <p className="text-[11px] leading-relaxed" style={{ color: '#5C341F' }}>
                        {anc.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Sorcerer Divine Soul Affinity (Level 1) ── */}
          {choicesConfig.needsDivineAffinity && (
            <div className="parchment-modal-section space-y-3">
              <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: '#3C2415' }}>
                  <SparklesDndIcon size={16} />
                  <span>Божественное проявление (Мировоззрение силы):</span>
                </h3>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{
                    background: '#5C341F',
                    color: '#FFE58F',
                  }}
                >
                  1-й уровень
                </span>
              </div>
              <p className="text-[11px]" style={{ color: '#8B6914' }}>
                Выберите источник божественной силы, связанный с мировоззрением вашего предка. Вы бесплатно изучите соответствующее заклинание:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(choicesConfig.divineAffinityOptions || DIVINE_AFFINITY_OPTIONS).map(aff => {
                  const isSel = selectedDivineAffinity === aff.id;
                  return (
                    <button
                      key={aff.id}
                      type="button"
                      onClick={() => setSelectedDivineAffinity(aff.id)}
                      className="text-left p-2.5 rounded-lg transition-all flex flex-col justify-between gap-1"
                      style={{
                        background: isSel
                          ? 'rgba(232, 211, 162, 0.85)'
                          : 'rgba(232, 211, 162, 0.25)',
                        border: isSel
                          ? '2px solid #C9A84C'
                          : '1px solid rgba(201, 168, 76, 0.4)',
                        boxShadow: isSel
                          ? '0 0 10px rgba(201, 168, 76, 0.4)'
                          : 'none',
                      }}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="font-bold text-xs" style={{ color: '#3D2012' }}>
                          {aff.name}
                        </span>
                        <span
                          className="text-[10px] font-mono px-1.5 py-0.5 rounded"
                          style={{ background: '#E8D3A2', color: '#5C341F' }}
                        >
                          {aff.spell}
                        </span>
                      </div>
                      <p className="text-[11px] leading-relaxed" style={{ color: '#5C341F' }}>
                        {aff.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Wizard Bladesinging Weapon (2nd Level) ── */}
          {choicesConfig.needsBladesingingWeapon && (
            <div className="parchment-modal-section space-y-3">
              <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: '#3C2415' }}>
                  <CrossedSwordsIcon size={16} />
                  <span>Песнь клинка: Тренировка войны и песни</span>
                </h3>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{
                    background: '#5C341F',
                    color: '#FFE58F',
                  }}
                >
                  2-й уровень
                </span>
              </div>
              <p className="text-[11px]" style={{ color: '#8B6914' }}>
                Вы получаете владение лёгкими доспехами, навыком «Выступление» и одним видом одноручного рукопашного оружия по вашему выбору:
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(choicesConfig.bladesingingWeaponOptions || BLADESINGING_WEAPONS).map(wep => {
                  const isSel = selectedBladesingingWeapon === wep;
                  return (
                    <button
                      key={wep}
                      type="button"
                      onClick={() => setSelectedBladesingingWeapon(wep)}
                      className="text-left p-2.5 rounded-lg transition-all flex items-center justify-between"
                      style={{
                        background: isSel
                          ? 'rgba(232, 211, 162, 0.85)'
                          : 'rgba(232, 211, 162, 0.25)',
                        border: isSel
                          ? '2px solid #C9A84C'
                          : '1px solid rgba(201, 168, 76, 0.4)',
                        boxShadow: isSel
                          ? '0 0 10px rgba(201, 168, 76, 0.4)'
                          : 'none',
                      }}
                    >
                      <span className="font-bold text-xs" style={{ color: '#3D2012' }}>
                        {wep}
                      </span>
                      {isSel && <GoldSealCheckIcon size={16} />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Wizard Spell Mastery (18th Level) ── */}
          {choicesConfig.needsSpellMastery && (
            <div className="parchment-modal-section space-y-3">
              <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: '#3C2415' }}>
                  <SpellbookIcon size={16} />
                  <span>Мастерство заклинаний (Spell Mastery):</span>
                </h3>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{
                    background: '#5C341F',
                    color: '#FFE58F',
                  }}
                >
                  18-й уровень
                </span>
              </div>
              <p className="text-[11px]" style={{ color: '#8B6914' }}>
                Выберите одно заклинание волшебника 1-го круга и одно заклинание 2-го круга из вашей книги. Вы можете творить их наименьшим кругом без траты ячеек заклинаний:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-bold block mb-1" style={{ color: '#5C341F' }}>
                    Заклинание 1-го круга:
                  </label>
                  <input
                    type="text"
                    value={selectedSpellMastery1}
                    onChange={e => setSelectedSpellMastery1(e.target.value)}
                    placeholder="Например, Щит или Доспех мага"
                    className="parchment-input-boxed w-full text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1" style={{ color: '#5C341F' }}>
                    Заклинание 2-го круга:
                  </label>
                  <input
                    type="text"
                    value={selectedSpellMastery2}
                    onChange={e => setSelectedSpellMastery2(e.target.value)}
                    placeholder="Например, Туманный шаг или Зеркальный образ"
                    className="parchment-input-boxed w-full text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ── Wizard Signature Spells (20th Level) ── */}
          {choicesConfig.needsSignatureSpells && (
            <div className="parchment-modal-section space-y-3">
              <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: '#3C2415' }}>
                  <SparklesDndIcon size={16} />
                  <span>Превосходство заклинаний (Signature Spells):</span>
                </h3>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{
                    background: '#5C341F',
                    color: '#FFE58F',
                  }}
                >
                  20-й уровень
                </span>
              </div>
              <p className="text-[11px]" style={{ color: '#8B6914' }}>
                Выберите два заклинания волшебника 3-го круга из вашей книги. Они всегда подготовлены и каждое можно наложить 3-м кругом 1 раз без траты ячеек за отдых:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-bold block mb-1" style={{ color: '#5C341F' }}>
                    Первое сигнатурное заклинание (3 круг):
                  </label>
                  <input
                    type="text"
                    value={selectedSignatureSpell1}
                    onChange={e => setSelectedSignatureSpell1(e.target.value)}
                    placeholder="Например, Огненный шар или Контрзаклинание"
                    className="parchment-input-boxed w-full text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1" style={{ color: '#5C341F' }}>
                    Второе сигнатурное заклинание (3 круг):
                  </label>
                  <input
                    type="text"
                    value={selectedSignatureSpell2}
                    onChange={e => setSelectedSignatureSpell2(e.target.value)}
                    placeholder="Например, Полёт или Рассеивание магии"
                    className="parchment-input-boxed w-full text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ── Warlock Pact Boon (3rd Level) ── */}
          {choicesConfig.needsPactBoon && (
            <div className="parchment-modal-section space-y-3">
              <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: '#3C2415' }}>
                  <CrossedSwordsIcon size={16} />
                  <span>Предмет договора колдуна (Pact Boon):</span>
                </h3>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{
                    background: '#5C341F',
                    color: '#FFE58F',
                  }}
                >
                  3-й уровень
                </span>
              </div>
              <p className="text-[11px]" style={{ color: '#8B6914' }}>
                Ваш покровитель одаряет вас особым магическим даром в знак верности и служения (dnd.su):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(choicesConfig.pactBoonOptions || WARLOCK_PACT_BOONS_LIST).map(boon => {
                  const isSel = selectedPactBoon === boon.id;
                  return (
                    <button
                      key={boon.id}
                      type="button"
                      onClick={() => setSelectedPactBoon(boon.id)}
                      className={`text-left p-3 rounded-lg transition-all flex flex-col justify-between gap-1.5 cursor-pointer ${
                        isSel ? 'shadow-md scale-[1.01]' : 'hover:bg-[rgba(201,168,76,0.18)]'
                      }`}
                      style={
                        isSel
                          ? { background: '#E8D3A2', border: '2px solid #5C341F', color: '#3D2012' }
                          : { background: 'rgba(245, 230, 200, 0.75)', border: '1px solid rgba(139, 105, 20, 0.3)', color: '#4A2A18' }
                      }
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs" style={{ color: isSel ? '#3D2012' : '#5C341F' }}>
                          {boon.name}
                        </span>
                        {isSel ? (
                          <GoldSealCheckIcon size={16} />
                        ) : (
                          <span className="text-[10px] opacity-70 italic">{boon.nameEn}</span>
                        )}
                      </div>
                      <p className="text-[11px] leading-relaxed opacity-90">{boon.description}</p>
                      <div className="text-[10px] pt-1.5 border-t border-[rgba(201,168,76,0.3)] space-y-0.5">
                        {boon.features.slice(0, 2).map((feat, idx) => (
                          <div key={idx} className="flex items-start gap-1">
                            <span className="text-[#8B6914]">✦</span>
                            <span className="line-clamp-1">{feat}</span>
                          </div>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* If Tome is selected: 3 cantrips picker from any class */}
              {selectedPactBoon === 'tome' && (
                <div
                  className="p-3 rounded-lg space-y-2 mt-2"
                  style={{
                    background: 'rgba(251, 240, 220, 0.9)',
                    border: '1px solid rgba(201, 168, 76, 0.5)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#3D2012]">
                      📖 Заговоры «Книги Теней» (выберите 3 заговора из любых классов):
                    </span>
                    <span
                      className="text-[10px] px-2 py-0.5 rounded font-bold"
                      style={{
                        background: selectedTomeCantrips.length === 3 ? '#5C341F' : '#E8D3A2',
                        color: selectedTomeCantrips.length === 3 ? '#FFE58F' : '#5C341F',
                      }}
                    >
                      {selectedTomeCantrips.length} / 3
                    </span>
                  </div>
                  <div className="max-h-40 overflow-y-auto pr-1 grid grid-cols-2 sm:grid-cols-3 gap-1.5 custom-scrollbar">
                    {DND_COMPENDIUM_SPELLS.filter(s => s.level === 0).map(cantrip => {
                      const isAlreadyKnown =
                        baseKnownSpells.has(normalizeSpellName(cantrip.name)) ||
                        newCantrips.some(c => normalizeSpellName(c) === normalizeSpellName(cantrip.name));
                      const isChosen = selectedTomeCantrips.includes(cantrip.name);
                      return (
                        <button
                          key={cantrip.name}
                          type="button"
                          onClick={() => {
                            if (isAlreadyKnown) return;
                            if (isChosen) {
                              setSelectedTomeCantrips(prev => prev.filter(n => n !== cantrip.name));
                            } else if (selectedTomeCantrips.length < 3) {
                              setSelectedTomeCantrips(prev => [...prev, cantrip.name]);
                            }
                          }}
                          disabled={isAlreadyKnown || (!isChosen && selectedTomeCantrips.length >= 3)}
                          title={isAlreadyKnown ? 'Этот заговор уже изучен вашим персонажем' : undefined}
                          className={`text-left px-2 py-1.5 rounded text-[11px] transition-all flex items-center justify-between ${
                            isChosen
                              ? 'font-bold'
                              : isAlreadyKnown
                                ? 'opacity-40 cursor-not-allowed line-through'
                                : 'disabled:opacity-40'
                          }`}
                          style={
                            isChosen
                              ? { background: '#E8D3A2', border: '1px solid #5C341F', color: '#3D2012' }
                              : isAlreadyKnown
                                ? { background: 'rgba(200, 180, 160, 0.3)', border: '1px solid rgba(139, 105, 20, 0.15)', color: '#7A6B60' }
                                : { background: 'rgba(245, 230, 200, 0.6)', border: '1px solid rgba(139, 105, 20, 0.25)', color: '#4A2A18' }
                          }
                        >
                          <span className="truncate mr-1">{cantrip.name}</span>
                          <span className="shrink-0 text-[10px] opacity-70">
                            {isAlreadyKnown ? 'уже изучен' : cantrip.classes?.[0] || 'заговор'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 6.d. Eldritch Invocations Choice */}
          {choicesConfig.needsInvocations && (
            <div className="parchment-modal-section space-y-2.5">
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-bold flex items-center gap-1.5"
                  style={{ color: '#3C2415' }}
                >
                  <SpellbookIcon size={16} />
                  <span>
                    Выбор Таинственных воззваний (Eldritch Invocations):
                  </span>
                </h3>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{
                    background: '#E8D3A2',
                    border: '1px solid #C9A84C',
                    color: '#5C341F',
                  }}
                >
                  Выбрано {selectedInvocations.length} из{' '}
                  {choicesConfig.invocationsCount || 1}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(choicesConfig.invocationsOptions || []).map(opt => {
                  const isSel = selectedInvocations.includes(opt.id);
                  const canSelect =
                    isSel ||
                    selectedInvocations.length <
                      (choicesConfig.invocationsCount || 1);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!canSelect}
                      onClick={() => {
                        if (isSel) {
                          setSelectedInvocations(prev =>
                            prev.filter(id => id !== opt.id)
                          );
                        } else {
                          setSelectedInvocations(prev => [...prev, opt.id]);
                        }
                      }}
                      className="text-left p-2.5 rounded-lg transition-all flex flex-col justify-between gap-1 disabled:opacity-40"
                      style={{
                        background: isSel
                          ? 'rgba(232, 211, 162, 0.7)'
                          : 'rgba(232, 211, 162, 0.25)',
                        border: isSel
                          ? '2px solid #C9A84C'
                          : '1px solid rgba(201, 168, 76, 0.4)',
                        boxShadow: isSel
                          ? '0 0 10px rgba(201, 168, 76, 0.4)'
                          : 'none',
                      }}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span
                          className="font-bold text-xs"
                          style={{ color: '#3D2012' }}
                        >
                          {opt.name}
                        </span>
                        {isSel ? (
                          <GoldSealCheckIcon size={16} />
                        ) : (
                          <span className="text-[10px] opacity-75 font-mono">
                            Треб. {opt.levelReq} ур.
                          </span>
                        )}
                      </div>
                      <p
                        className="text-[11px] leading-relaxed"
                        style={{ color: '#5C341F' }}
                      >
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Invocation Swapping (Level 3+) ── */}
          {choicesConfig.canSwapInvocation && choicesConfig.existingInvocations && choicesConfig.existingInvocations.length > 0 && (
            <div
              className="parchment-modal-section space-y-2.5 p-3 rounded-lg"
              style={{
                background: 'rgba(232, 211, 162, 0.25)',
                border: '1px solid rgba(201, 168, 76, 0.4)',
              }}
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[#3D2012] flex items-center gap-1.5">
                  <span>🔄</span>
                  <span>Замена одного воззвания (опционально по dnd.su):</span>
                </h4>
                <span className="text-[10px] text-[#8B6914] italic">При повышении уровня</span>
              </div>
              <p className="text-[11px] text-[#5C341F]">
                Вы можете заменить одно из известных вам таинственных воззваний на другое доступное воззвание:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-[#3D2012] block mb-1">Забыть воззвание:</label>
                  <select
                    value={swappedOutInvocation}
                    onChange={e => {
                      setSwappedOutInvocation(e.target.value);
                      if (!e.target.value) setSwappedInInvocation('');
                    }}
                    className="parchment-select w-full text-xs py-1.5 px-2"
                  >
                    <option value="">-- Не заменять --</option>
                    {choicesConfig.existingInvocations.map(invName => (
                      <option key={invName} value={invName}>
                        {invName}
                      </option>
                    ))}
                  </select>
                </div>
                {swappedOutInvocation && (
                  <div>
                    <label className="text-[10px] font-bold text-[#3D2012] block mb-1">Изучить взамен:</label>
                    <select
                      value={swappedInInvocation}
                      onChange={e => setSwappedInInvocation(e.target.value)}
                      className="parchment-select w-full text-xs py-1.5 px-2"
                    >
                      <option value="">-- Выберите новое воззвание --</option>
                      {(choicesConfig.invocationsOptions || [])
                        .filter(opt => !selectedInvocations.includes(opt.id) && opt.name !== swappedOutInvocation)
                        .map(opt => (
                          <option key={opt.id} value={opt.id}>
                            {opt.name} ({opt.levelReq} ур.)
                          </option>
                        ))}
                    </select>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── Warlock Mystic Arcanum (Levels 11, 13, 15, 17) ── */}
          {choicesConfig.needsMysticArcanum && (
            <div className="parchment-modal-section space-y-3">
              <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: '#3C2415' }}>
                  <CrystalBallDndIcon size={16} />
                  <span>
                    Таинственный арканум ({choicesConfig.arcanumCircle || 6}-й круг):
                  </span>
                </h3>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{ background: '#5C341F', color: '#FFE58F' }}
                >
                  1 заклинание
                </span>
              </div>
              <p className="text-[11px]" style={{ color: '#8B6914' }}>
                Ваш покровитель дарует вам доступ к великой магии. Выберите одно заклинание {choicesConfig.arcanumCircle || 6}-го круга, которое вы сможете сотворять один раз в день без ячейки заклинаний (dnd.su):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(choicesConfig.arcanumOptions || []).map(spellName => {
                  const isSel = selectedArcanumSpell === spellName;
                  const spellData = DND_COMPENDIUM_SPELLS.find(s => s.name.toLowerCase() === spellName.toLowerCase());
                  return (
                    <button
                      key={spellName}
                      type="button"
                      onClick={() => setSelectedArcanumSpell(spellName)}
                      className={`text-left p-3 rounded-lg transition-all flex flex-col justify-between gap-1 cursor-pointer ${
                        isSel ? 'shadow-md scale-[1.01]' : 'hover:bg-[rgba(201,168,76,0.18)]'
                      }`}
                      style={
                        isSel
                          ? { background: '#E8D3A2', border: '2px solid #5C341F', color: '#3D2012' }
                          : { background: 'rgba(245, 230, 200, 0.75)', border: '1px solid rgba(139, 105, 20, 0.3)', color: '#4A2A18' }
                      }
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs" style={{ color: isSel ? '#3D2012' : '#5C341F' }}>
                          {spellName}
                        </span>
                        {isSel ? (
                          <GoldSealCheckIcon size={16} />
                        ) : (
                          <span className="text-[10px] opacity-75 font-mono">
                            {spellData?.school || 'Арканум'}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] leading-relaxed line-clamp-2 opacity-90">
                        {spellData?.description || 'Могущественное заклинание великой магии.'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Warlock The Fiend: Fiendish Resilience (Level 10) ── */}
          {choicesConfig.needsFiendResilience && (
            <div className="parchment-modal-section space-y-3">
              <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: '#3C2415' }}>
                  <EngravedShieldIcon size={16} />
                  <span>Стойкость исчадия (10-й уровень):</span>
                </h3>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{ background: '#5C341F', color: '#FFE58F' }}
                >
                  Сопротивление
                </span>
              </div>
              <p className="text-[11px]" style={{ color: '#8B6914' }}>
                Выберите тип урона, к которому вы получаете сопротивление. Вы можете менять его в конце короткого или продолжительного отдыха (dnd.su):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(choicesConfig.fiendResilienceOptions || []).map(dt => {
                  const isSel = selectedFiendResilience === dt;
                  return (
                    <button
                      key={dt}
                      type="button"
                      onClick={() => setSelectedFiendResilience(dt)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        isSel ? 'shadow-md scale-105' : 'hover:bg-[rgba(201,168,76,0.18)]'
                      }`}
                      style={
                        isSel
                          ? { background: '#5C341F', color: '#FFE58F', border: '1px solid #C9A84C' }
                          : { background: 'rgba(245, 230, 200, 0.75)', color: '#3D2012', border: '1px solid rgba(139, 105, 20, 0.3)' }
                      }
                    >
                      {dt}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Warlock Genie Kind (if needed) ── */}
          {choicesConfig.needsGenieKind && (
            <div className="parchment-modal-section space-y-3">
              <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: '#3C2415' }}>
                  <span>🏺</span>
                  <span>Вид джинна-покровителя (Джинн):</span>
                </h3>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded font-bold" style={{ background: '#5C341F', color: '#FFE58F' }}>
                  Покровитель
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {GENIE_KINDS_LIST.map(g => {
                  const isSel = selectedGenieKind === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedGenieKind(g.id)}
                      className={`p-3 rounded-lg text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                        isSel ? 'shadow-md scale-[1.01]' : 'hover:bg-[rgba(201,168,76,0.18)]'
                      }`}
                      style={
                        isSel
                          ? { background: '#E8D3A2', border: '2px solid #5C341F', color: '#3D2012' }
                          : { background: 'rgba(245, 230, 200, 0.75)', border: '1px solid rgba(139, 105, 20, 0.3)', color: '#4A2A18' }
                      }
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs" style={{ color: isSel ? '#3D2012' : '#5C341F' }}>
                          {g.name}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded font-bold" style={{ background: '#5C341F', color: '#FFE58F' }}>
                          {g.damageType}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#5C341F] space-y-0.5">
                        <div><strong>Стихия:</strong> {g.element}</div>
                        <div className="text-[10px] opacity-90"><strong>Сосуд:</strong> {g.vesselType}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6.e. Archetype Choices: Hunter */}
          {choicesConfig.needsHunterChoice && (
            <div className="parchment-modal-section space-y-2.5">
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-bold flex items-center gap-1.5"
                  style={{ color: '#3C2415' }}
                >
                  <CrossedSwordsIcon size={16} />
                  <span>
                    {choicesConfig.hunterChoiceTitle || 'Выбор Охотника'} (
                    {newLevel} ур.):
                  </span>
                </h3>
                <span
                  className="text-[11px] font-bold"
                  style={{
                    color: selectedHunterChoice ? '#4a7c3f' : '#8B2500',
                  }}
                >
                  {selectedHunterChoice ? 'Выбрано' : 'Требуется выбор'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(choicesConfig.hunterOptions || []).map(opt => {
                  const isSel = selectedHunterChoice === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedHunterChoice(opt.id)}
                      className="text-left p-3 rounded-lg transition-all flex flex-col justify-between gap-1.5"
                      style={{
                        background: isSel
                          ? 'rgba(232, 211, 162, 0.7)'
                          : 'rgba(232, 211, 162, 0.25)',
                        border: isSel
                          ? '2px solid #C9A84C'
                          : '1px solid rgba(201, 168, 76, 0.4)',
                        boxShadow: isSel
                          ? '0 0 10px rgba(201, 168, 76, 0.4)'
                          : 'none',
                      }}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span
                          className="font-bold text-xs"
                          style={{ color: '#3D2012' }}
                        >
                          {opt.name}
                        </span>
                        {isSel ? (
                          <GoldSealCheckIcon size={18} />
                        ) : (
                          <span className="w-4 h-4 rounded-full border border-[#C9A84C]/60" />
                        )}
                      </div>
                      <p
                        className="text-[11px] leading-relaxed"
                        style={{ color: '#5C341F' }}
                      >
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6.f. Archetype Choices: Totem */}
          {choicesConfig.needsTotemChoice && (
            <div className="parchment-modal-section space-y-2.5">
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-bold flex items-center gap-1.5"
                  style={{ color: '#3C2415' }}
                >
                  <SparklesDndIcon size={16} />
                  <span>
                    {choicesConfig.totemChoiceTitle || 'Выбор тотема'} (
                    {newLevel} ур.):
                  </span>
                </h3>
                <span
                  className="text-[11px] font-bold"
                  style={{
                    color: selectedTotemChoice ? '#4a7c3f' : '#8B2500',
                  }}
                >
                  {selectedTotemChoice ? 'Выбрано' : 'Требуется выбор'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(choicesConfig.totemOptions || []).map(opt => {
                  const isSel = selectedTotemChoice === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedTotemChoice(opt.id)}
                      className="text-left p-3 rounded-lg transition-all flex flex-col justify-between gap-1.5"
                      style={{
                        background: isSel
                          ? 'rgba(232, 211, 162, 0.7)'
                          : 'rgba(232, 211, 162, 0.25)',
                        border: isSel
                          ? '2px solid #C9A84C'
                          : '1px solid rgba(201, 168, 76, 0.4)',
                        boxShadow: isSel
                          ? '0 0 10px rgba(201, 168, 76, 0.4)'
                          : 'none',
                      }}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span
                          className="font-bold text-xs"
                          style={{ color: '#3D2012' }}
                        >
                          {opt.name}
                        </span>
                        {isSel ? (
                          <GoldSealCheckIcon size={18} />
                        ) : (
                          <span className="w-4 h-4 rounded-full border border-[#C9A84C]/60" />
                        )}
                      </div>
                      <p
                        className="text-[11px] leading-relaxed"
                        style={{ color: '#5C341F' }}
                      >
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              {selectedTotemChoice === 'tiger' && choicesConfig.tigerSkillsOptions && (
                <div
                  className="mt-3 p-3 rounded-lg space-y-2"
                  style={{
                    background: 'rgba(232, 211, 162, 0.35)',
                    border: '1px solid rgba(201, 168, 76, 0.6)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold" style={{ color: '#3D2012' }}>
                      🐅 Аспект тигра: выберите 2 навыка для получения владения (dnd.su):
                    </span>
                    <span
                      className="text-[10px] px-2 py-0.5 rounded font-bold"
                      style={{ background: '#5C341F', color: '#FFE58F' }}
                    >
                      {selectedTotemTigerSkills.length} / 2
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {choicesConfig.tigerSkillsOptions.map(sk => {
                      const isChosen = selectedTotemTigerSkills.includes(sk);
                      const alreadyHas = Boolean(char.skillProficiencies?.[sk]);
                      return (
                        <button
                          key={sk}
                          type="button"
                          disabled={alreadyHas}
                          onClick={() => {
                            if (isChosen) {
                              setSelectedTotemTigerSkills(prev => prev.filter(s => s !== sk));
                            } else if (selectedTotemTigerSkills.length < 2) {
                              setSelectedTotemTigerSkills(prev => [...prev, sk]);
                            }
                          }}
                          className="text-left p-2 rounded text-xs font-semibold flex items-center justify-between transition-all"
                          style={
                            isChosen
                              ? { background: '#E8D3A2', border: '2px solid #5C341F', color: '#3D2012' }
                              : alreadyHas
                                ? { background: 'transparent', border: '1px dashed rgba(139, 105, 20, 0.3)', color: '#8B6914', opacity: 0.5 }
                                : { background: 'rgba(245, 230, 200, 0.6)', border: '1px solid rgba(201, 168, 76, 0.4)', color: '#5C341F' }
                          }
                        >
                          <span>{sk}</span>
                          {isChosen ? (
                            <GoldSealCheckIcon size={14} />
                          ) : alreadyHas ? (
                            <span className="text-[10px] italic">есть</span>
                          ) : (
                            <span className="w-3.5 h-3.5 rounded-full border border-[#C9A84C]/60" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 6.g. Archetype Choices: Maneuvers */}
          {choicesConfig.needsManeuvers && (
            <div className="parchment-modal-section space-y-2.5">
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-bold flex items-center gap-1.5"
                  style={{ color: '#3C2415' }}
                >
                  <CrossedSwordsIcon size={16} />
                  <span>Выбор Маневров (Battle Master Maneuvers):</span>
                </h3>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{
                    background: '#E8D3A2',
                    border: '1px solid #C9A84C',
                    color: '#5C341F',
                  }}
                >
                  Выбрано {selectedManeuvers.length} из{' '}
                  {choicesConfig.maneuverCount || 3}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(choicesConfig.maneuverOptions || []).map(opt => {
                  const isSel = selectedManeuvers.includes(opt.id);
                  const canSelect =
                    isSel ||
                    selectedManeuvers.length <
                      (choicesConfig.maneuverCount || 3);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!canSelect}
                      onClick={() => {
                        if (isSel) {
                          setSelectedManeuvers(prev =>
                            prev.filter(id => id !== opt.id)
                          );
                        } else {
                          setSelectedManeuvers(prev => [...prev, opt.id]);
                        }
                      }}
                      className="text-left p-2.5 rounded-lg transition-all flex flex-col justify-between gap-1 disabled:opacity-40"
                      style={{
                        background: isSel
                          ? 'rgba(232, 211, 162, 0.7)'
                          : 'rgba(232, 211, 162, 0.25)',
                        border: isSel
                          ? '2px solid #C9A84C'
                          : '1px solid rgba(201, 168, 76, 0.4)',
                        boxShadow: isSel
                          ? '0 0 10px rgba(201, 168, 76, 0.4)'
                          : 'none',
                      }}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span
                          className="font-bold text-xs"
                          style={{ color: '#3D2012' }}
                        >
                          {opt.name}
                        </span>
                        {isSel ? (
                          <GoldSealCheckIcon size={16} />
                        ) : (
                          <span className="w-4 h-4 rounded-full border border-[#C9A84C]/60" />
                        )}
                      </div>
                      <p
                        className="text-[11px] leading-relaxed"
                        style={{ color: '#5C341F' }}
                      >
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6.g2. Alternate Barbarian Savage Exploits */}
          {choicesConfig.needsBarbarianExploits && (
            <div className="parchment-modal-section space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                <h3
                  className="text-sm font-bold flex items-center gap-1.5"
                  style={{ color: '#3C2415' }}
                >
                  <CrossedSwordsIcon size={16} />
                  <span>Выбор боевых приёмов (Savage Exploits):</span>
                </h3>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{
                    background: '#E8D3A2',
                    border: '1px solid #C9A84C',
                    color: '#5C341F',
                  }}
                >
                  Выбрано {selectedExploits.length} из{' '}
                  {requiredExploitsCount}
                </span>
              </div>

              <p className="text-[11px] leading-relaxed" style={{ color: '#8B6914' }}>
                Выберите дикарские боевые приёмы альтернативного варвара. Выбранные приёмы будут автоматически записаны в «Особенности и черты» вашего персонажа.
              </p>

              {/* Filters and search */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  placeholder="Поиск приёма по названию или описанию..."
                  value={exploitSearchQuery}
                  onChange={e => setExploitSearchQuery(e.target.value)}
                  className="parchment-input-boxed text-xs flex-1 min-w-[180px]"
                />
                <div className="flex items-center gap-1 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setExploitDegreeFilter('all')}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all cursor-pointer ${
                      exploitDegreeFilter === 'all'
                        ? 'shadow-sm'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                    style={
                      exploitDegreeFilter === 'all'
                        ? { background: '#5C341F', color: '#FFE58F', border: '1px solid #C9A84C' }
                        : { background: 'rgba(232, 211, 162, 0.4)', color: '#3D2012', border: '1px solid rgba(201, 168, 76, 0.3)' }
                    }
                  >
                    Все ступени
                  </button>
                  {[1, 2, 3, 4, 5].map(deg => {
                    const hasDegree = (choicesConfig.barbarianExploitOptions || []).some(o => o.degree === deg);
                    if (!hasDegree) return null;
                    return (
                      <button
                        key={deg}
                        type="button"
                        onClick={() => setExploitDegreeFilter(deg)}
                        className={`px-2 py-1 rounded text-[11px] font-bold transition-all cursor-pointer ${
                          exploitDegreeFilter === deg
                            ? 'shadow-sm'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                        style={
                          exploitDegreeFilter === deg
                            ? { background: '#5C341F', color: '#FFE58F', border: '1px solid #C9A84C' }
                            : { background: 'rgba(232, 211, 162, 0.4)', color: '#3D2012', border: '1px solid rgba(201, 168, 76, 0.3)' }
                        }
                      >
                        {deg} ступень
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Exploits List */}
              <div className="max-h-80 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5 custom-scrollbar">
                {(choicesConfig.barbarianExploitOptions || [])
                  .filter(opt => {
                    if (exploitDegreeFilter !== 'all' && opt.degree !== exploitDegreeFilter) return false;
                    if (exploitSearchQuery.trim()) {
                      const q = exploitSearchQuery.toLowerCase();
                      return (
                        opt.name.toLowerCase().includes(q) ||
                        opt.description.toLowerCase().includes(q) ||
                        (opt.prerequisite && opt.prerequisite.toLowerCase().includes(q))
                      );
                    }
                    return true;
                  })
                  .map(opt => {
                    const isSel = selectedExploits.includes(opt.id);
                    const isKnown = Boolean(choicesConfig.knownExploitIds?.includes(opt.id));
                    const canSelect = isSel || selectedExploits.length < requiredExploitsCount;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!canSelect}
                        onClick={() => {
                          if (isSel) {
                            setSelectedExploits(prev => prev.filter(id => id !== opt.id));
                          } else {
                            setSelectedExploits(prev => [...prev, opt.id]);
                          }
                        }}
                        className="text-left p-2.5 rounded-lg transition-all flex flex-col justify-between gap-1.5 disabled:opacity-40 cursor-pointer"
                        style={{
                          background: isSel
                            ? 'rgba(232, 211, 162, 0.7)'
                            : 'rgba(232, 211, 162, 0.25)',
                          border: isSel
                            ? '2px solid #C9A84C'
                            : '1px solid rgba(201, 168, 76, 0.4)',
                          boxShadow: isSel
                            ? '0 0 10px rgba(201, 168, 76, 0.4)'
                            : 'none',
                        }}
                      >
                        <div className="flex items-start justify-between w-full gap-2">
                          <span className="font-bold text-xs" style={{ color: '#3D2012' }}>
                            {opt.name}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {isKnown && (
                              <span
                                className="text-[9px] px-1.5 py-0.5 rounded font-bold"
                                style={{
                                  background: 'rgba(217, 119, 6, 0.2)',
                                  color: '#78350f',
                                  border: '1px solid rgba(217, 119, 6, 0.4)',
                                }}
                              >
                                уже изучен
                              </span>
                            )}
                            <span
                              className="text-[9px] px-1.5 py-0.5 rounded font-mono font-bold"
                              style={{ background: '#5C341F', color: '#FFE58F' }}
                            >
                              {opt.degree} ступень
                            </span>
                            {isSel ? (
                              <GoldSealCheckIcon size={16} />
                            ) : (
                              <span className="w-4 h-4 rounded-full border border-[#C9A84C]/60" />
                            )}
                          </div>
                        </div>

                        {opt.prerequisite && (
                          <div
                            className="text-[10px] px-1.5 py-0.5 rounded font-mono"
                            style={{
                              background: 'rgba(201, 168, 76, 0.15)',
                              border: '1px solid rgba(201, 168, 76, 0.3)',
                              color: '#6B3A2A',
                            }}
                          >
                            Требование: {opt.prerequisite}
                          </div>
                        )}

                        <p className="text-[11px] leading-relaxed line-clamp-3" style={{ color: '#5C341F' }}>
                          {opt.description}
                        </p>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {/* 6.g2. Artificer Infusions (dnd-shared CLASS_OPTIONS) */}
          {choicesConfig.needsInfusions && (
            <div className="parchment-modal-section space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: '#3C2415' }}>
                  <SparklesDndIcon size={16} />
                  <span>Инфузии изобретателя ({newLevel} ур.):</span>
                </h3>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{ background: '#E8D3A2', border: '1px solid #C9A84C', color: '#5C341F' }}
                >
                  Выбрано {selectedInfusions.length} из {requiredInfusionsCount}
                </span>
              </div>
              <div className="max-h-72 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2 custom-scrollbar">
                {(choicesConfig.infusionOptions || []).map(opt => {
                  const isSel = selectedInfusions.includes(opt.id);
                  const canSelect = isSel || selectedInfusions.length < requiredInfusionsCount;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!canSelect}
                      onClick={() =>
                        setSelectedInfusions(prev =>
                          isSel ? prev.filter(id => id !== opt.id) : [...prev, opt.id]
                        )
                      }
                      className="text-left p-2.5 rounded-lg transition-all flex flex-col justify-between gap-1 disabled:opacity-40 cursor-pointer"
                      style={{
                        background: isSel ? 'rgba(232, 211, 162, 0.7)' : 'rgba(232, 211, 162, 0.25)',
                        border: isSel ? '2px solid #C9A84C' : '1px solid rgba(201, 168, 76, 0.4)',
                      }}
                    >
                      <div className="flex items-center justify-between w-full gap-1">
                        <span className="font-bold text-xs" style={{ color: '#3D2012' }}>{opt.name}</span>
                        {isSel ? (
                          <GoldSealCheckIcon size={16} />
                        ) : (
                          <span className="text-[10px] opacity-75 font-mono">Треб. {opt.levelReq} ур.</span>
                        )}
                      </div>
                      <p className="text-[11px] leading-relaxed line-clamp-3" style={{ color: '#5C341F' }}>
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {choicesConfig.canSwapInfusion && choicesConfig.existingInfusions && choicesConfig.existingInfusions.length > 0 && (
            <div
              className="parchment-modal-section space-y-2 p-3 rounded-lg"
              style={{ background: 'rgba(232, 211, 162, 0.25)', border: '1px solid rgba(201, 168, 76, 0.4)' }}
            >
              <h4 className="text-xs font-bold text-[#3D2012]">🔄 Замена одной инфузии (опционально):</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={swappedOutInfusion}
                  onChange={e => {
                    setSwappedOutInfusion(e.target.value);
                    if (!e.target.value) setSwappedInInfusion('');
                  }}
                  className="parchment-select w-full text-xs py-1.5 px-2"
                >
                  <option value="">-- Не заменять --</option>
                  {choicesConfig.existingInfusions.map(name => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
                {swappedOutInfusion && (
                  <select
                    value={swappedInInfusion}
                    onChange={e => setSwappedInInfusion(e.target.value)}
                    className="parchment-select w-full text-xs py-1.5 px-2"
                  >
                    <option value="">-- Выберите новую инфузию --</option>
                    {(choicesConfig.infusionOptions || [])
                      .filter(opt => !selectedInfusions.includes(opt.id) && opt.name !== swappedOutInfusion)
                      .map(opt => (
                        <option key={opt.id} value={opt.id}>{opt.name} ({opt.levelReq} ур.)</option>
                      ))}
                  </select>
                )}
              </div>
            </div>
          )}

          {/* 6.g3. Fighter Rune Knight Runes */}
          {choicesConfig.needsRunes && (
            <div className="parchment-modal-section space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: '#3C2415' }}>
                  <SparklesDndIcon size={16} />
                  <span>Руны Рунного рыцаря ({newLevel} ур.):</span>
                </h3>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{ background: '#E8D3A2', border: '1px solid #C9A84C', color: '#5C341F' }}
                >
                  Выбрано {selectedRunes.length} из {requiredRunesCount}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(choicesConfig.runeOptions || []).map(opt => {
                  const isSel = selectedRunes.includes(opt.id);
                  const canSelect = isSel || selectedRunes.length < requiredRunesCount;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!canSelect}
                      onClick={() =>
                        setSelectedRunes(prev =>
                          isSel ? prev.filter(id => id !== opt.id) : [...prev, opt.id]
                        )
                      }
                      className="text-left p-2.5 rounded-lg transition-all flex flex-col justify-between gap-1 disabled:opacity-40 cursor-pointer"
                      style={{
                        background: isSel ? 'rgba(232, 211, 162, 0.7)' : 'rgba(232, 211, 162, 0.25)',
                        border: isSel ? '2px solid #C9A84C' : '1px solid rgba(201, 168, 76, 0.4)',
                      }}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="font-bold text-xs" style={{ color: '#3D2012' }}>{opt.name}</span>
                        {isSel && <GoldSealCheckIcon size={16} />}
                      </div>
                      <p className="text-[11px] leading-relaxed line-clamp-3" style={{ color: '#5C341F' }}>
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {choicesConfig.canSwapRune && choicesConfig.existingRunes && choicesConfig.existingRunes.length > 0 && (
            <div
              className="parchment-modal-section space-y-2 p-3 rounded-lg"
              style={{ background: 'rgba(232, 211, 162, 0.25)', border: '1px solid rgba(201, 168, 76, 0.4)' }}
            >
              <h4 className="text-xs font-bold text-[#3D2012]">🔄 Замена одной руны (опционально):</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={swappedOutRune}
                  onChange={e => {
                    setSwappedOutRune(e.target.value);
                    if (!e.target.value) setSwappedInRune('');
                  }}
                  className="parchment-select w-full text-xs py-1.5 px-2"
                >
                  <option value="">-- Не заменять --</option>
                  {choicesConfig.existingRunes.map(name => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
                {swappedOutRune && (
                  <select
                    value={swappedInRune}
                    onChange={e => setSwappedInRune(e.target.value)}
                    className="parchment-select w-full text-xs py-1.5 px-2"
                  >
                    <option value="">-- Выберите новую руну --</option>
                    {(choicesConfig.runeOptions || [])
                      .filter(opt => !selectedRunes.includes(opt.id) && opt.name !== swappedOutRune)
                      .map(opt => (
                        <option key={opt.id} value={opt.id}>{opt.name}</option>
                      ))}
                  </select>
                )}
              </div>
            </div>
          )}

          {/* 6.g4. Fighter Arcane Archer Shots + Lore (L3) */}
          {choicesConfig.needsArcaneShots && (
            <div className="parchment-modal-section space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: '#3C2415' }}>
                  <CrossedSwordsIcon size={16} />
                  <span>Магические выстрелы Мистического лучника ({newLevel} ур.):</span>
                </h3>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{ background: '#E8D3A2', border: '1px solid #C9A84C', color: '#5C341F' }}
                >
                  Выбрано {selectedArcaneShots.length} из {requiredArcaneShotsCount}
                </span>
              </div>
              {choicesConfig.needsArcaneArcherSkill && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-lg" style={{ background: 'rgba(232, 211, 162, 0.3)', border: '1px solid rgba(201, 168, 76, 0.4)' }}>
                  <div>
                    <label className="text-[10px] font-bold text-[#3D2012] block mb-1">Навык (Предание лучника):</label>
                    <select
                      value={selectedArcaneArcherSkill}
                      onChange={e => setSelectedArcaneArcherSkill(e.target.value)}
                      className="parchment-select w-full text-xs py-1.5 px-2"
                    >
                      {(choicesConfig.arcaneArcherSkillOptions || ['Магия', 'Природа']).map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-[#3D2012] block mb-1">Заговор (Предание лучника):</label>
                    <select
                      value={selectedArcaneArcherCantrip}
                      onChange={e => setSelectedArcaneArcherCantrip(e.target.value)}
                      className="parchment-select w-full text-xs py-1.5 px-2"
                    >
                      {(choicesConfig.arcaneArcherCantripOptions || ['Фокусы', 'Искусство друидов']).map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(choicesConfig.arcaneShotOptions || []).map(opt => {
                  const isSel = selectedArcaneShots.includes(opt.id);
                  const canSelect = isSel || selectedArcaneShots.length < requiredArcaneShotsCount;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!canSelect}
                      onClick={() =>
                        setSelectedArcaneShots(prev =>
                          isSel ? prev.filter(id => id !== opt.id) : [...prev, opt.id]
                        )
                      }
                      className="text-left p-2.5 rounded-lg transition-all flex flex-col justify-between gap-1 disabled:opacity-40 cursor-pointer"
                      style={{
                        background: isSel ? 'rgba(232, 211, 162, 0.7)' : 'rgba(232, 211, 162, 0.25)',
                        border: isSel ? '2px solid #C9A84C' : '1px solid rgba(201, 168, 76, 0.4)',
                      }}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="font-bold text-xs" style={{ color: '#3D2012' }}>{opt.name}</span>
                        {isSel && <GoldSealCheckIcon size={16} />}
                      </div>
                      <p className="text-[11px] leading-relaxed line-clamp-3" style={{ color: '#5C341F' }}>
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6.g5. Monk Way of the Four Elements Disciplines */}
          {choicesConfig.needsElementalDisciplines && (
            <div className="parchment-modal-section space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: '#3C2415' }}>
                  <SparklesDndIcon size={16} />
                  <span>Стихийные практики (Путь четырёх стихий, {newLevel} ур.):</span>
                </h3>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{ background: '#E8D3A2', border: '1px solid #C9A84C', color: '#5C341F' }}
                >
                  Выбрано {selectedElementalDisciplines.length} из {requiredDisciplinesCount}
                </span>
              </div>
              {newLevel === 3 && (
                <p className="text-[11px] text-[#5C341F]">
                  Практика «Родство со стихией» добавляется автоматически. Выберите дополнительную практику:
                </p>
              )}
              <div className="max-h-72 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2 custom-scrollbar">
                {(choicesConfig.elementalDisciplineOptions || []).map(opt => {
                  const isSel = selectedElementalDisciplines.includes(opt.id);
                  const canSelect = isSel || selectedElementalDisciplines.length < requiredDisciplinesCount;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!canSelect}
                      onClick={() =>
                        setSelectedElementalDisciplines(prev =>
                          isSel ? prev.filter(id => id !== opt.id) : [...prev, opt.id]
                        )
                      }
                      className="text-left p-2.5 rounded-lg transition-all flex flex-col justify-between gap-1 disabled:opacity-40 cursor-pointer"
                      style={{
                        background: isSel ? 'rgba(232, 211, 162, 0.7)' : 'rgba(232, 211, 162, 0.25)',
                        border: isSel ? '2px solid #C9A84C' : '1px solid rgba(201, 168, 76, 0.4)',
                      }}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="font-bold text-xs" style={{ color: '#3D2012' }}>{opt.name}</span>
                        {isSel ? (
                          <GoldSealCheckIcon size={16} />
                        ) : (
                          <span className="text-[10px] opacity-75 font-mono">{opt.levelReq} ур.</span>
                        )}
                      </div>
                      <p className="text-[11px] leading-relaxed line-clamp-3" style={{ color: '#5C341F' }}>
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {choicesConfig.canSwapElementalDiscipline &&
            choicesConfig.existingElementalDisciplines &&
            choicesConfig.existingElementalDisciplines.length > 0 && (
              <div
                className="parchment-modal-section space-y-2 p-3 rounded-lg"
                style={{ background: 'rgba(232, 211, 162, 0.25)', border: '1px solid rgba(201, 168, 76, 0.4)' }}
              >
                <h4 className="text-xs font-bold text-[#3D2012]">🔄 Замена одной стихийной практики (опционально):</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={swappedOutDiscipline}
                    onChange={e => {
                      setSwappedOutDiscipline(e.target.value);
                      if (!e.target.value) setSwappedInDiscipline('');
                    }}
                    className="parchment-select w-full text-xs py-1.5 px-2"
                  >
                    <option value="">-- Не заменять --</option>
                    {choicesConfig.existingElementalDisciplines.map(name => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                  {swappedOutDiscipline && (
                    <select
                      value={swappedInDiscipline}
                      onChange={e => setSwappedInDiscipline(e.target.value)}
                      className="parchment-select w-full text-xs py-1.5 px-2"
                    >
                      <option value="">-- Выберите новую практику --</option>
                      {(choicesConfig.elementalDisciplineOptions || [])
                        .filter(
                          opt =>
                            !selectedElementalDisciplines.includes(opt.id) &&
                            opt.name !== swappedOutDiscipline
                        )
                        .map(opt => (
                          <option key={opt.id} value={opt.id}>{opt.name} ({opt.levelReq} ур.)</option>
                        ))}
                    </select>
                  )}
                </div>
              </div>
            )}

          {/* 6.h. Saving Throw Proficiency Choice (e.g. Gloom Stalker Iron Mind) */}
          {choicesConfig.needsSavingThrowProficiency && (
            <div className="parchment-modal-section space-y-2.5">
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-bold flex items-center gap-1.5"
                  style={{ color: '#3C2415' }}
                >
                  <D20Icon size={16} />
                  <span>
                    {choicesConfig.savingThrowTitle || 'Владение спасброском'} ({newLevel} ур.):
                  </span>
                </h3>
                <span
                  className="text-[11px] font-bold"
                  style={{
                    color: selectedSavingThrow ? '#4a7c3f' : '#8B2500',
                  }}
                >
                  {selectedSavingThrow ? `Выбрано: ${ABILITY_FULL[selectedSavingThrow] || selectedSavingThrow}` : 'Требуется выбор'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(choicesConfig.savingThrowOptions || []).map(abil => {
                  const isSel = selectedSavingThrow === abil;
                  return (
                    <button
                      key={abil}
                      type="button"
                      onClick={() => setSelectedSavingThrow(abil)}
                      className="text-left p-3 rounded-lg transition-all flex flex-col justify-between gap-1.5"
                      style={{
                        background: isSel
                          ? 'rgba(232, 211, 162, 0.7)'
                          : 'rgba(232, 211, 162, 0.25)',
                        border: isSel
                          ? '2px solid #C9A84C'
                          : '1px solid rgba(201, 168, 76, 0.4)',
                        boxShadow: isSel
                          ? '0 0 10px rgba(201, 168, 76, 0.4)'
                          : 'none',
                      }}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span
                          className="font-bold text-xs"
                          style={{ color: '#3D2012' }}
                        >
                          Спасбросок: {ABILITY_FULL[abil] || abil} ({abil})
                        </span>
                        {isSel ? (
                          <GoldSealCheckIcon size={18} />
                        ) : (
                          <span className="w-4 h-4 rounded-full border border-[#C9A84C]/60" />
                        )}
                      </div>
                      <p
                        className="text-[11px] leading-relaxed"
                        style={{ color: '#5C341F' }}
                      >
                        Вы получаете владение спасбросками этой характеристики, добавляя бонус мастерства.
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6.i. Fey Wanderer Skill Choice */}
          {choicesConfig.needsFeyWandererSkill && (
            <div className="parchment-modal-section space-y-2.5">
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-bold flex items-center gap-1.5"
                  style={{ color: '#3C2415' }}
                >
                  <SparklesDndIcon size={16} />
                  <span>
                    Потустороннее очарование: Выбор навыка ({newLevel} ур.):
                  </span>
                </h3>
                <span
                  className="text-[11px] font-bold"
                  style={{
                    color: selectedFeyWandererSkill ? '#4a7c3f' : '#8B2500',
                  }}
                >
                  {selectedFeyWandererSkill ? `Выбрано: ${selectedFeyWandererSkill}` : 'Требуется выбор'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(choicesConfig.feyWandererSkillOptions || []).map(skillName => {
                  const isSel = selectedFeyWandererSkill === skillName;
                  return (
                    <button
                      key={skillName}
                      type="button"
                      onClick={() => setSelectedFeyWandererSkill(skillName)}
                      className="text-left p-3 rounded-lg transition-all flex flex-col justify-between gap-1.5"
                      style={{
                        background: isSel
                          ? 'rgba(232, 211, 162, 0.7)'
                          : 'rgba(232, 211, 162, 0.25)',
                        border: isSel
                          ? '2px solid #C9A84C'
                          : '1px solid rgba(201, 168, 76, 0.4)',
                        boxShadow: isSel
                          ? '0 0 10px rgba(201, 168, 76, 0.4)'
                          : 'none',
                      }}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span
                          className="font-bold text-xs"
                          style={{ color: '#3D2012' }}
                        >
                          {skillName}
                        </span>
                        {isSel ? (
                          <GoldSealCheckIcon size={18} />
                        ) : (
                          <span className="w-4 h-4 rounded-full border border-[#C9A84C]/60" />
                        )}
                      </div>
                      <p
                        className="text-[11px] leading-relaxed"
                        style={{ color: '#5C341F' }}
                      >
                        Владение навыком на выбор странника фей.
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6.j. Giant Archetype Choice (Barbarian: Path of the Giant 3 lvl) */}
          {choicesConfig.needsGiantChoice && (
            <div className="parchment-modal-section space-y-3">
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-bold flex items-center gap-1.5"
                  style={{ color: '#3C2415' }}
                >
                  <SparklesDndIcon size={16} />
                  <span>
                    Сила великана: Заговор и язык ({newLevel} ур.):
                  </span>
                </h3>
                <span
                  className="text-[11px] font-bold"
                  style={{
                    color: selectedGiantCantrip ? '#4a7c3f' : '#8B2500',
                  }}
                >
                  {selectedGiantCantrip ? `Выбран заговор: ${selectedGiantCantrip}` : 'Требуется выбор'}
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: '#5C341F' }}>
                Вы постигли первобытную силу великанов. Вы изучаете один заговор на выбор: <em>Искусство друидов</em> или <em>Чудотворство</em> (заклинательная характеристика — Мудрость). Также вы обучаетесь языку Великаний.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(choicesConfig.giantCantripOptions || ['Искусство друидов', 'Чудотворство']).map(cantripName => {
                  const isSel = selectedGiantCantrip === cantripName;
                  return (
                    <button
                      key={cantripName}
                      type="button"
                      onClick={() => setSelectedGiantCantrip(cantripName)}
                      className="text-left p-3 rounded-lg transition-all flex flex-col justify-between gap-1.5"
                      style={{
                        background: isSel
                          ? 'rgba(232, 211, 162, 0.7)'
                          : 'rgba(232, 211, 162, 0.25)',
                        border: isSel
                          ? '2px solid #C9A84C'
                          : '1px solid rgba(201, 168, 76, 0.4)',
                        boxShadow: isSel
                          ? '0 0 10px rgba(201, 168, 76, 0.4)'
                          : 'none',
                      }}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span
                          className="font-bold text-xs"
                          style={{ color: '#3D2012' }}
                        >
                          {cantripName}
                        </span>
                        {isSel ? (
                          <GoldSealCheckIcon size={18} />
                        ) : (
                          <span className="w-4 h-4 rounded-full border border-[#C9A84C]/60" />
                        )}
                      </div>
                      <p
                        className="text-[11px] leading-relaxed"
                        style={{ color: '#5C341F' }}
                      >
                        {cantripName === 'Искусство друидов'
                          ? 'Творите природные эффекты погоды, распускание цветов и звуки природы.'
                          : 'Сотворяйте проявления сверхъестественной мощи, усиливайте голос и вызывайте дрожь.'}
                      </p>
                    </button>
                  );
                })}
              </div>
              <div
                className="p-2.5 rounded text-xs flex items-center gap-2"
                style={{
                  background: 'rgba(232, 211, 162, 0.4)',
                  border: '1px solid rgba(201, 168, 76, 0.5)',
                  color: '#5C341F',
                }}
              >
                <ScrollIcon size={16} />
                <span>
                  <strong>Изучен язык:</strong> Великаний (автоматически добавлен в раздел «Владения и языки»).
                </span>
              </div>
            </div>
          )}

          {/* 6.k. Barbarian Primal Knowledge (Levels 3 & 10) */}
          {choicesConfig.needsPrimalKnowledge && (choicesConfig.primalKnowledgeOptions || []).length > 0 && (
            <div className="parchment-modal-section space-y-2.5">
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-bold flex items-center gap-1.5"
                  style={{ color: '#3C2415' }}
                >
                  <SparklesDndIcon size={16} />
                  <span>
                    Первобытное знание: Дополнительный навык ({newLevel} ур.):
                  </span>
                </h3>
                <span
                  className="text-[11px] font-bold"
                  style={{
                    color: selectedPrimalKnowledgeSkill ? '#4a7c3f' : '#8B6914',
                  }}
                >
                  {selectedPrimalKnowledgeSkill ? `Выбрано: ${selectedPrimalKnowledgeSkill}` : 'Не выбрано (опционально)'}
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: '#5C341F' }}>
                Опциональное умение варвара (Таша / dnd.su). Вы можете получить владение одним дополнительным навыком варвара на выбор:
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(choicesConfig.primalKnowledgeOptions || []).map(skillName => {
                  const isSel = selectedPrimalKnowledgeSkill === skillName;
                  return (
                    <button
                      key={skillName}
                      type="button"
                      onClick={() => setSelectedPrimalKnowledgeSkill(isSel ? '' : skillName)}
                      className="text-left p-2.5 rounded-lg transition-all flex items-center justify-between gap-2"
                      style={{
                        background: isSel
                          ? 'rgba(232, 211, 162, 0.8)'
                          : 'rgba(232, 211, 162, 0.25)',
                        border: isSel
                          ? '2px solid #C9A84C'
                          : '1px solid rgba(201, 168, 76, 0.4)',
                        boxShadow: isSel
                          ? '0 0 8px rgba(201, 168, 76, 0.3)'
                          : 'none',
                      }}
                    >
                      <span className="font-bold text-xs" style={{ color: '#3D2012' }}>
                        {skillName}
                      </span>
                      {isSel ? (
                        <GoldSealCheckIcon size={16} />
                      ) : (
                        <span className="w-3.5 h-3.5 rounded-full border border-[#C9A84C]/60" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6.l. Rogue Bonus Proficiencies (Level 3) */}
          {choicesConfig.needsRogueTools && choicesConfig.rogueToolsText && (
            <div
              className="p-3.5 rounded-lg border space-y-2"
              style={{
                background: 'rgba(232, 211, 162, 0.35)',
                borderColor: '#C9A84C',
              }}
            >
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-bold flex items-center gap-1.5"
                  style={{ color: '#3D2012' }}
                >
                  <EngravedShieldIcon size={16} />
                  <span>
                    Бонусные владения архетипа (3 ур.):
                  </span>
                </h3>
                <span
                  className="text-[10px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{
                    background: '#E8D3A2',
                    border: '1px solid #C9A84C',
                    color: '#5C341F',
                  }}
                >
                  Автоматически
                </span>
              </div>
              <p className="text-xs font-semibold" style={{ color: '#3D2012' }}>
                {choicesConfig.rogueToolsText}
              </p>
              <p className="text-[11px]" style={{ color: '#6B3A2A' }}>
                Эти владения инструментами и языками дарованы вашей специализацией и автоматически внесены в раздел «Владения и языки» вашего персонажа.
              </p>
            </div>
          )}

          {/* 7. Auto-Granted Spells Block */}
          {activeAutoSpells.length > 0 && (
            <div
              className="p-3.5 rounded-lg border space-y-2"
              style={{
                background: 'rgba(232, 211, 162, 0.35)',
                borderColor: '#C9A84C',
              }}
            >
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-bold flex items-center gap-1.5"
                  style={{ color: '#3D2012' }}
                >
                  <SparklesDndIcon size={16} />
                  <span>
                    ✨ Подготовленные заклинания архетипа и расы (автоматически
                    добавлены):
                  </span>
                </h3>
                <span
                  className="text-[10px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{
                    background: '#E8D3A2',
                    border: '1px solid #C9A84C',
                    color: '#5C341F',
                  }}
                >
                  +{activeAutoSpells.length}{' '}
                  {activeAutoSpells.length === 1
                    ? 'заклинание'
                    : activeAutoSpells.length < 5
                      ? 'заклинания'
                      : 'заклинаний'}
                </span>
              </div>
              <p className="text-[11px]" style={{ color: '#6B3A2A' }}>
                Эти заклинания дарованы вашей священной клятвой, божественным
                доменом, кругом, расой или боевой карой. Они всегда подготовлены
                и не занимают лимит подготавливаемых заклинаний.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {activeAutoSpells.map(s => (
                  <div
                    key={s.name}
                    className="p-2.5 rounded text-xs flex flex-col justify-between gap-1.5"
                    style={{
                      background: 'rgba(245, 230, 200, 0.75)',
                      border: '1px solid rgba(201, 168, 76, 0.5)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span
                        className="font-bold text-xs"
                        style={{ color: '#3D2012' }}
                      >
                        {s.name}
                      </span>
                      <span
                        className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0"
                        style={{
                          background: '#E8D3A2',
                          border: '1px solid #C9A84C',
                          color: '#5C341F',
                        }}
                      >
                        {s.level > 0 ? `${s.level} круг` : 'Заговор'}
                      </span>
                    </div>
                    <div
                      className="flex items-center justify-between text-[10px] pt-1 border-t"
                      style={{
                        borderColor: 'rgba(201, 168, 76, 0.3)',
                        color: '#8B6914',
                      }}
                    >
                      <span className="truncate max-w-[140px] sm:max-w-[160px]">
                        {s.source}
                      </span>
                      <span
                        className="font-semibold text-[10px]"
                        style={{ color: '#4a7c3f' }}
                      >
                        {s.isRacial ? '1 раз в день' : 'Всегда подготовлено'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 8. ASI or Feat Choice */}
          {isASI && (
            <div className="parchment-modal-section space-y-3">
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-bold flex items-center gap-1.5"
                  style={{ color: '#3C2415' }}
                >
                  <SparklesDndIcon size={16} />
                  <span>Улучшение характеристик (ASI) или Черта:</span>
                </h3>
                <span
                  className="text-[10px] font-bold"
                  style={{ color: '#8B6914' }}
                >
                  Уровень {newLevel}
                </span>
              </div>

              {/* Tabs: Stats vs Feat */}
              <div
                className="flex gap-2 border-b pb-2"
                style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}
              >
                <button
                  type="button"
                  onClick={() => setAsiChoice('stats')}
                  className={
                    asiChoice === 'stats'
                      ? 'parchment-btn text-xs py-1 px-3 font-bold flex items-center gap-1.5'
                      : 'parchment-btn-secondary text-xs py-1 px-3 flex items-center gap-1.5'
                  }
                >
                  <ScrollIcon size={14} />
                  <span>Характеристики (+2 или +1/+1)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAsiChoice('feat')}
                  className={
                    asiChoice === 'feat'
                      ? 'parchment-btn text-xs py-1 px-3 font-bold flex items-center gap-1.5'
                      : 'parchment-btn-secondary text-xs py-1 px-3 flex items-center gap-1.5'
                  }
                >
                  <CrossedSwordsIcon size={14} />
                  <span>Выбрать черту (Feat)</span>
                </button>
              </div>

              {asiChoice === 'stats' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="parchment-label text-xs">
                      Первая характеристика +1:
                    </label>
                    <select
                      value={asiAbility1}
                      onChange={e =>
                        setAsiAbility1(e.target.value as AbilityName)
                      }
                      className="parchment-select text-xs w-full"
                    >
                      {ABILITY_NAMES.map(a => (
                        <option key={a} value={a}>
                          {ABILITY_FULL[a]} ({getTotalScore(char, a)} →{' '}
                          {getTotalScore(char, a) + 1})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="parchment-label text-xs">
                      Вторая характеристика +1:
                    </label>
                    <select
                      value={asiAbility2}
                      onChange={e =>
                        setAsiAbility2(e.target.value as AbilityName)
                      }
                      className="parchment-select text-xs w-full"
                    >
                      {ABILITY_NAMES.map(a => (
                        <option key={a} value={a}>
                          {ABILITY_FULL[a]} ({getTotalScore(char, a)} →{' '}
                          {getTotalScore(char, a) + 1})
                        </option>
                      ))}
                    </select>
                  </div>
                  <p
                    className="col-span-full text-[11px]"
                    style={{ color: '#8B6914' }}
                  >
                    * Если выбрать одну и ту же характеристику в обоих полях, она
                    получит +2.
                  </p>
                  {isASIOverCap && (
                    <div
                      className="col-span-full p-2.5 rounded text-xs font-bold flex items-center gap-2"
                      style={{
                        background: 'rgba(139, 37, 0, 0.12)',
                        border: '1px solid rgba(139, 37, 0, 0.35)',
                        color: '#8B2500',
                      }}
                    >
                      <HourglassIcon size={16} />
                      <span>
                        Значение характеристики не может превышать 20 при
                        стандартном повышении (PHB 5e). Выберите другую
                        характеристику.
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="parchment-label text-xs font-bold block" style={{ color: '#3D2012' }}>
                      Выберите официальную черту D&D 5e:
                    </label>
                    <span className="text-[11px] text-[#8B6914]">
                      {featSearch.trim()
                        ? `Найдено: ${filteredFeats.length} из ${allFeats.length}`
                        : `${allFeats.length} вариантов черт`}
                    </span>
                  </div>

                  {/* Поле поиска черт */}
                  <div className="relative">
                    <input
                      type="text"
                      value={featSearch}
                      onChange={e => setFeatSearch(e.target.value)}
                      placeholder="Поиск черты (по названию, требованиям или описанию)…"
                      className="parchment-input-boxed text-xs w-full py-2 px-3 pr-8"
                    />
                    {featSearch && (
                      <button
                        type="button"
                        onClick={() => setFeatSearch('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#8B6914] hover:text-[#3D2012] font-bold p-1 cursor-pointer"
                        title="Очистить поиск"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  {/* Сетка карточек черт */}
                  {filteredFeats.length > 0 ? (
                    <div
                      className={`grid grid-cols-1 sm:grid-cols-2 gap-2 ${
                        selectedFeat ? 'max-h-[250px]' : 'max-h-[320px]'
                      } overflow-y-auto pr-1`}
                    >
                      {filteredFeats.map(f => {
                        const isSel = f.id === selectedFeatId;
                        const featCfg = getFeatChoicesConfig(f, {
                          level: newLevel,
                          isWarlock: normClass === 'Колдун',
                        });
                        const badgeText = f.abilityBonus || featCfg?.cardBadgeText;
                        const selValidation = isSel && featCfg
                          ? validateFeatChoices(f, featCfg, featSelections, {
                              proficientSkills: existingProficientSkills,
                              expertiseSkills: existingExpertiseSkills,
                            })
                          : null;
                        const selApp = isSel && featCfg
                          ? buildFeatApplicationResult(f, featCfg, featSelections)
                          : null;
                        const prereqStatus = checkFeatPrerequisites(f, {
                          stats: {
                            'СИЛ': getTotalScore(char, 'СИЛ'),
                            'ЛОВ': getTotalScore(char, 'ЛОВ'),
                            'ТЕЛ': getTotalScore(char, 'ТЕЛ'),
                            'ИНТ': getTotalScore(char, 'ИНТ'),
                            'МДР': getTotalScore(char, 'МДР'),
                            'ХАР': getTotalScore(char, 'ХАР'),
                          },
                          level: newLevel,
                          race: char.race,
                          subrace: char.subrace,
                          className: char.className,
                          armorProficiencies: [char.otherProficienciesLanguages || ''],
                          existingFeatNames: (char.traitsList || []).map(t => t.name),
                          background: char.background,
                          canCastSpells: isCasterAtNewLevel,
                        });
                        const isUnmet = !prereqStatus.satisfied;

                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              setSelectedFeatId(f.id);
                              setFeatSelections(createInitialFeatSelections(featCfg));
                              if (featCfg?.hasInteractiveChoices || featCfg?.abilityBonus) {
                                requestAnimationFrame(() => {
                                  featChoicesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                                });
                              }
                            }}
                            className={`p-2.5 rounded-lg text-left text-xs cursor-pointer transition-all flex flex-col justify-between gap-1.5 ${
                              isSel
                                ? 'font-bold shadow-sm ring-2 ring-[#C9A84C]'
                                : isUnmet
                                  ? 'opacity-65 hover:opacity-95 bg-[rgba(232,211,162,0.15)] text-[#5C341F]'
                                  : 'hover:bg-[rgba(201,168,76,0.2)] text-[#3D2012] bg-[rgba(251,240,220,0.7)]'
                            }`}
                            style={
                              isSel
                                ? { background: '#E8D3A2', border: '1.5px solid #C9A84C', color: '#3D2012' }
                                : { border: isUnmet ? '1px dashed rgba(180, 83, 9, 0.45)' : '1px solid rgba(201, 168, 76, 0.35)' }
                            }
                          >
                            <div className="flex items-start justify-between gap-1 w-full">
                              <div className="min-w-0 flex-1">
                                <div className="font-bold text-xs truncate" style={{ color: '#3D2012' }}>
                                  {f.name}
                                </div>
                                <div className="text-[10px] text-[#8B6914] italic truncate">
                                  {f.nameEn}
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {badgeText && (
                                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded font-bold shrink-0 bg-[#E8D3A2]/90 text-[#5C341F] border border-[#C9A84C]/40">
                                    {badgeText}
                                  </span>
                                )}
                                {isSel && <GoldSealCheckIcon size={16} />}
                              </div>
                            </div>

                            <p className="text-[11px] leading-tight line-clamp-2 text-[#5C341F] opacity-90">
                              {f.summary}
                            </p>

                            {isSel && featCfg?.hasInteractiveChoices && selValidation && (
                              <div
                                className={`text-[10px] font-bold pt-1 border-t border-[rgba(201,168,76,0.3)] w-full ${
                                  selValidation.valid ? 'text-[#2d5f24]' : 'text-[#B45309]'
                                }`}
                              >
                                {selValidation.valid && selApp?.summaryBadge
                                  ? `✓ ${selApp.summaryBadge}`
                                  : '↓ Выберите параметры ниже'}
                              </div>
                            )}

                            {isUnmet && (
                              <div className="text-[10px] text-[#B45309] font-medium flex items-center gap-1 pt-1 border-t border-[rgba(201,168,76,0.25)] w-full">
                                <WarningSignIcon size={12} className="shrink-0" />
                                <span className="truncate">{prereqStatus.unmetReason}</span>
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-4 text-center text-xs text-[#8B6914] bg-[rgba(245,230,200,0.4)] rounded-lg border border-dashed border-[#C9A84C]">
                      Черты по запросу «{featSearch}» не найдены
                    </div>
                  )}

                  {/* Выбранная черта: детальный баннер и выбор параметров */}
                  {selectedFeat && (() => {
                    const currentCharStats: Record<AbilityName, number> = {
                      'СИЛ': getTotalScore(char, 'СИЛ'),
                      'ЛОВ': getTotalScore(char, 'ЛОВ'),
                      'ТЕЛ': getTotalScore(char, 'ТЕЛ'),
                      'ИНТ': getTotalScore(char, 'ИНТ'),
                      'МДР': getTotalScore(char, 'МДР'),
                      'ХАР': getTotalScore(char, 'ХАР'),
                    };

                    return (
                      <div
                        ref={featChoicesRef}
                        className="p-3 rounded-lg text-xs space-y-2 shadow-sm mt-2"
                        style={{
                          background: 'rgba(251, 240, 220, 0.95)',
                          border: '1.5px solid rgba(201, 168, 76, 0.6)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-xs text-[#3D2012]">
                            {selectedFeat.name} <span className="text-[11px] font-normal text-[#8B6914]">({selectedFeat.nameEn})</span>
                          </span>
                          {(selectedFeat.abilityBonus || selectedFeatChoicesConfig?.cardBadgeText) && (
                            <span className="text-[11px] font-bold text-[#5C341F] px-2 py-0.5 rounded bg-[#E8D3A2] border border-[#C9A84C] shrink-0">
                              {selectedFeat.abilityBonus
                                ? `Бонус: ${selectedFeat.abilityBonus}`
                                : selectedFeatChoicesConfig?.cardBadgeText}
                            </span>
                          )}
                        </div>
                        {selectedFeat.prerequisite && (
                          <div
                            className={`text-[11px] font-medium rounded-md px-2.5 py-1.5 flex items-start gap-1.5 ${
                              selectedFeatPrereq.satisfied
                                ? 'bg-[rgba(74,124,63,0.12)] text-[#2d5f24] border border-[rgba(74,124,63,0.3)]'
                                : 'bg-[rgba(180,83,9,0.12)] text-[#B45309] border border-[rgba(180,83,9,0.3)]'
                            }`}
                          >
                            <span className="shrink-0 mt-0.5 font-bold">
                              {selectedFeatPrereq.satisfied ? '✓' : <WarningSignIcon size={12} className="inline" />}
                            </span>
                            <div className="leading-snug">
                              <span className="font-semibold">Требование: </span>
                              {selectedFeat.prerequisite}
                              {selectedFeatPrereq.satisfied ? (
                                <span className="ml-1.5 text-[10px] uppercase font-bold text-[#2d5f24] tracking-wide bg-[rgba(74,124,63,0.2)] px-1.5 py-0.5 rounded border border-[rgba(74,124,63,0.4)]">
                                  Выполнено
                                </span>
                              ) : (
                                <span className="ml-1.5 text-[10px] font-bold text-[#B45309]">
                                  ({selectedFeatPrereq.unmetReason || 'не выполнено'})
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Interactive Feat Choices IMMEDIATELY visible above description */}
                        {selectedFeatChoicesConfig &&
                          (selectedFeatChoicesConfig.hasInteractiveChoices ||
                            selectedFeatChoicesConfig.abilityBonus ||
                            selectedFeatChoicesConfig.autoGrants) && (
                          <FeatChoicesPanel
                            feat={selectedFeat}
                            config={selectedFeatChoicesConfig}
                            selections={featSelections}
                            onChange={setFeatSelections}
                            currentStats={currentCharStats}
                            proficientSkills={existingProficientSkills}
                            expertiseSkills={existingExpertiseSkills}
                            knownCantrips={char.cantrips || []}
                            knownSpells={Array.from(baseKnownSpells)}
                            isWarlock={normClass === 'Колдун'}
                          />
                        )}

                        <div className="text-[11px] font-medium text-[#8B4513]">
                          {selectedFeat.summary}
                        </div>
                        <div className="text-[11px] text-[#3D2012] whitespace-pre-line leading-relaxed pt-1.5 border-t border-[rgba(201,168,76,0.3)] max-h-36 overflow-y-auto">
                          {selectedFeat.description}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          )}

          {/* 9. Spellcasting Progression & Spell Learning (Only for spellcasters) */}
          {hasSpellSlots && (
            <div className="parchment-modal-section space-y-2">
              <h3
                className="text-sm font-bold flex items-center gap-1.5"
                style={{ color: '#3C2415' }}
              >
                <SparklesDndIcon size={16} />
                <span>Магия и ячейки заклинаний:</span>
              </h3>
              {unlockedCircle && (
                <div
                  className="p-2 rounded text-xs font-bold flex items-center gap-2"
                  style={{
                    background: 'rgba(92, 58, 110, 0.12)',
                    border: '1px solid #8A5D9D',
                    color: '#5C3A6E',
                  }}
                >
                  <CrystalBallDndIcon size={18} />
                  <span>
                    Поздравляем! Открыт доступ к заклинаниям {unlockedCircle}
                    -го круга!
                  </span>
                </div>
              )}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {Object.entries(newSpellSlots || {}).map(([circle, count]) => (
                  <span
                    key={circle}
                    className="px-2 py-0.5 rounded text-xs font-mono font-semibold"
                    style={{
                      background: '#E8D3A2',
                      border: '1px solid #C9A84C',
                      color: '#5C341F',
                    }}
                  >
                    {circle} круг: {count}{' '}
                    {count === 1
                      ? 'ячейка'
                      : count < 5
                        ? 'ячейки'
                        : 'ячеек'}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 9.b. New Cantrips (only if class gains new selectable cantrips at this level) */}
          {selectableCantripsGained > 0 && (
            <div className="parchment-modal-section space-y-2">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3
                    className="text-sm font-bold flex items-center gap-1.5"
                    style={{ color: '#3C2415' }}
                  >
                    <SparklesDndIcon size={16} />
                    <span>Новые заговоры:</span>
                  </h3>
                  <div className="flex items-center gap-2 flex-wrap mt-0.5">
                    <span className="text-[11px] font-mono font-bold" style={{ color: '#5C341F' }}>
                      +{selectableCantripsGained}{' '}
                      {selectableCantripsGained === 1
                        ? 'новый заговор'
                        : selectableCantripsGained < 5
                          ? 'новых заговора'
                          : 'новых заговоров'}{' '}
                      (по таблице класса на {newLevel}-м ур.{autoCantripsCount > 0 ? ` + ${autoCantripsCount} авт.: ${activeAutoSpells.filter(s => s.level === 0 && !s.isRacial).map(s => s.name).join(', ')}` : ''})
                    </span>
                    <span
                      className="text-[10px] font-mono px-2 py-0.5 rounded font-bold"
                      style={{
                        background:
                          newCantrips.filter(c => c.trim()).length >= selectableCantripsGained
                            ? 'rgba(74, 124, 63, 0.15)'
                            : 'rgba(139, 37, 0, 0.12)',
                        color:
                          newCantrips.filter(c => c.trim()).length >= selectableCantripsGained
                            ? '#4a7c3f'
                            : '#8B2500',
                        border: `1px solid ${
                          newCantrips.filter(c => c.trim()).length >= selectableCantripsGained
                            ? 'rgba(74, 124, 63, 0.35)'
                            : 'rgba(139, 37, 0, 0.35)'
                        }`,
                      }}
                    >
                      Выбрано {newCantrips.filter(c => c.trim()).length} из {selectableCantripsGained}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={addCantripRow}
                  className="parchment-btn-sm font-bold shrink-0"
                  style={{ color: '#4a7c3f' }}
                >
                  + Заговор
                </button>
              </div>
              {newCantrips.length === 0 ? (
                <p
                  className="text-xs italic"
                  style={{ color: '#8B6914' }}
                >
                  Нажмите «+ Заговор», чтобы выбрать положенный заговор для персонажа.
                </p>
              ) : (
                <div className="space-y-2">
                  {newCantrips.map((c, i) => (
                    <div
                      key={i}
                      className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 rounded-lg border"
                      style={{
                        background: 'rgba(245, 230, 200, 0.65)',
                        borderColor: 'rgba(201, 168, 76, 0.45)',
                      }}
                    >
                      <div className="flex-1 min-w-0">
                        {customCantrips[i] ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={c}
                              onChange={e => updateCantripRow(i, e.target.value)}
                              placeholder="Название заговора вашего класса…"
                              className="w-full parchment-input-boxed text-xs py-1 px-2.5"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => toggleCustomCantrip(i, false)}
                              className="parchment-btn-secondary text-[11px] py-1 px-2 shrink-0"
                              title="Вернуться к списку заговоров"
                            >
                              Список
                            </button>
                          </div>
                        ) : (
                          (() => {
                            const selectableCantrips = getSelectableCantripsForIndex(i, c);
                            return (
                              <select
                                value={c}
                                onChange={e => {
                                  if (e.target.value === '__custom__') {
                                    toggleCustomCantrip(i, true);
                                    updateCantripRow(i, '');
                                  } else {
                                    updateCantripRow(i, e.target.value);
                                  }
                                }}
                                className="parchment-select text-xs w-full py-1 px-2 font-medium"
                              >
                                <option value="">
                                  {selectableCantrips.length === 0
                                    ? '-- Все доступные заговоры уже изучены --'
                                    : `-- Выберите заговор (${selectableCantrips.length} доступно) --`}
                                </option>
                                {selectableCantrips.map(spell => (
                                  <option key={spell.name} value={spell.name}>
                                    {spell.name} ({spell.school}){spell.nameEn ? ` — ${spell.nameEn}` : ''}
                                  </option>
                                ))}
                                <option value="__custom__">✍️ Ввести другое название вручную...</option>
                              </select>
                            );
                          })()
                        )}
                      </div>
                      <div className="flex items-center justify-end shrink-0">
                        <button
                          type="button"
                          onClick={() => removeCantripRow(i)}
                          className="parchment-remove-btn w-6 h-6 flex items-center justify-center text-xs"
                          title="Удалить заговор"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 9.c. New Leveled Spells (only if class learns new spells at this level) */}
          {newSpellsLearned > 0 && maxSlotLevelAtNewLevel > 0 && (
            <div className="parchment-modal-section space-y-2">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3
                    className="text-sm font-bold flex items-center gap-1.5"
                    style={{ color: '#3C2415' }}
                  >
                    <SpellbookIcon size={16} />
                    <span>
                      {normClass === 'Волшебник'
                        ? 'Новые заклинания в книгу заклинаний:'
                        : 'Изучение новых заклинаний:'}
                    </span>
                  </h3>
                  <div className="flex items-center gap-2 flex-wrap mt-0.5">
                    <span
                      className="text-[11px] font-mono font-bold"
                      style={{ color: '#5C341F' }}
                    >
                      +{newSpellsLearned}{' '}
                      {newSpellsLearned === 1
                        ? 'заклинание'
                        : newSpellsLearned < 5
                          ? 'заклинания'
                          : 'заклинаний'}{' '}
                      (по таблице класса на {newLevel}-м ур.)
                    </span>
                    <span
                      className="text-[11px] font-mono"
                      style={{ color: '#8B6914' }}
                    >
                      • Доступны круги до {maxSlotLevelAtNewLevel}-го включительно
                    </span>
                    <span
                      className="text-[10px] font-mono px-2 py-0.5 rounded font-bold"
                      style={{
                        background:
                          newSpells.filter(s => s.name.trim()).length >= newSpellsLearned
                            ? 'rgba(74, 124, 63, 0.15)'
                            : 'rgba(139, 37, 0, 0.12)',
                        color:
                          newSpells.filter(s => s.name.trim()).length >= newSpellsLearned
                            ? '#4a7c3f'
                            : '#8B2500',
                        border: `1px solid ${
                          newSpells.filter(s => s.name.trim()).length >= newSpellsLearned
                            ? 'rgba(74, 124, 63, 0.35)'
                            : 'rgba(139, 37, 0, 0.35)'
                        }`,
                      }}
                    >
                      Выбрано {newSpells.filter(s => s.name.trim()).length} из {newSpellsLearned}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={addSpellRow}
                  className="parchment-btn-sm font-bold shrink-0"
                  style={{ color: '#6B3A2A' }}
                >
                  + Заклинание
                </button>
              </div>
              {newSpells.length === 0 ? (
                <p
                  className="text-xs italic"
                  style={{ color: '#8B6914' }}
                >
                  Нажмите «+ Заклинание», чтобы добавить положенные заклинания вашего класса.
                </p>
              ) : (
                <div className="space-y-2">
                  {newSpells.map((s, i) => (
                    <div
                      key={i}
                      className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 rounded-lg border"
                      style={{
                        background: 'rgba(245, 230, 200, 0.65)',
                        borderColor: 'rgba(201, 168, 76, 0.45)',
                      }}
                    >
                      {/* Circle Selector */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <label className="text-[11px] font-bold" style={{ color: '#8B6914' }}>
                          Круг:
                        </label>
                        <select
                          value={s.level}
                          onChange={e => {
                            const lvl = Number(e.target.value);
                            updateSpellRow(i, 'level', lvl);
                            updateSpellRow(i, 'name', '');
                          }}
                          className="parchment-select text-xs font-bold shrink-0"
                          style={{ width: '82px' }}
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9]
                            .filter(l => l <= Math.max(1, maxSlotLevelAtNewLevel))
                            .map(l => (
                              <option key={l} value={l}>
                                {l} круг
                              </option>
                            ))}
                        </select>
                      </div>

                      {/* Spell Selector / Custom Input */}
                      <div className="flex-1 min-w-0">
                        {s.isCustom ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={s.name}
                              onChange={e => updateSpellRow(i, 'name', e.target.value)}
                              placeholder="Название заклинания вашего класса…"
                              className="w-full parchment-input-boxed text-xs py-1 px-2.5"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => {
                                updateSpellRow(i, 'isCustom', false);
                                updateSpellRow(i, 'name', '');
                              }}
                              className="parchment-btn-secondary text-[11px] py-1 px-2 shrink-0"
                              title="Вернуться к каталогу заклинаний"
                            >
                              Список
                            </button>
                          </div>
                        ) : (
                          (() => {
                            const selectableSpells = getSelectableSpellsForIndex(i, s.level, s.name);
                            return (
                              <select
                                value={s.name}
                                onChange={e => {
                                  if (e.target.value === '__custom__') {
                                    updateSpellRow(i, 'isCustom', true);
                                    updateSpellRow(i, 'name', '');
                                  } else {
                                    updateSpellRow(i, 'name', e.target.value);
                                  }
                                }}
                                className="parchment-select text-xs w-full py-1 px-2 font-medium"
                              >
                                <option value="">
                                  {selectableSpells.length === 0
                                    ? `-- Все доступные заклинания ${s.level}-го круга уже изучены --`
                                    : `-- Выберите заклинание ${s.level}-го круга (${selectableSpells.length} доступно) --`}
                                </option>
                                {selectableSpells.map(spell => (
                                  <option key={spell.name} value={spell.name}>
                                    {spell.name} ({spell.school}){spell.nameEn ? ` — ${spell.nameEn}` : ''}
                                  </option>
                                ))}
                                <option value="__custom__">✍️ Ввести другое название вручную...</option>
                              </select>
                            );
                          })()
                        )}
                      </div>

                      {/* Prepared checkbox & Remove */}
                      <div className="flex items-center justify-end gap-2 shrink-0">
                        <label
                          className="parchment-checkbox parchment-checkbox-sm flex items-center gap-1"
                          style={{ color: '#8B6914' }}
                          title="Заклинание подготовлено к использованию"
                        >
                          <input
                            type="checkbox"
                            checked={s.prepared}
                            onChange={e =>
                              updateSpellRow(i, 'prepared', e.target.checked)
                            }
                          />
                          <span className="checkmark"></span>
                          <span className="text-xs select-none">Подг.</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => removeSpellRow(i)}
                          className="parchment-remove-btn w-6 h-6 flex items-center justify-center text-xs"
                          title="Удалить строку"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 10. Freeform Notes */}
          <div className="parchment-modal-section">
            <h3
              className="text-sm font-bold mb-2 flex items-center gap-1.5"
              style={{ color: '#3C2415' }}
            >
              <ScrollIcon size={16} />
              <span>Заметки к уровню:</span>
            </h3>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows={2}
              className="parchment-textarea"
              placeholder="Дополнительные примечания к повышению уровня…"
            />
          </div>

          {/* 11. Summary of Changes */}
          <div
            className="parchment-modal-section-accent text-xs space-y-1"
            style={{ color: '#3C2415' }}
          >
            <p
              className="font-bold text-sm mb-1"
              style={{ color: '#5C3A6E' }}
            >
              Итоговые изменения {newLevel}-го уровня:
            </p>
            <p>
              • Уровень: {char.level} → <strong>{newLevel}</strong>
            </p>
            <p>
              • Хиты: +{finalHP} (новый максимум:{' '}
              {(char.hpMax || 0) + finalHP})
            </p>
            {profChanged && (
              <p>
                • Бонус мастерства:{' '}
                {formatModifier(calcProficiencyBonus(char.level))} →{' '}
                {formatModifier(calcProficiencyBonus(newLevel))}
              </p>
            )}
            {isSubclassChoice && chosenSubclass && (
              <p>
                • Выбран архетип: <strong>{chosenSubclass}</strong>
              </p>
            )}
            {choicesConfig.needsFightingStyle && selectedFightingStyle && (
              <p>
                • Боевой стиль:{' '}
                <strong>
                  {
                    (
                      choicesConfig.fightingStyleOptions || FIGHTING_STYLES
                    ).find(f => f.id === selectedFightingStyle)?.name
                  }
                </strong>
              </p>
            )}
            {choicesConfig.needsExpertise && selectedExpertise.length > 0 && (
              <p>
                • Компетентность в навыках:{' '}
                <strong>{selectedExpertise.join(', ')}</strong>
              </p>
            )}
            {choicesConfig.needsMetamagic && selectedMetamagic.length > 0 && (
              <p>
                • Метамагия:{' '}
                <strong>
                  {selectedMetamagic
                    .map(
                      id =>
                        METAMAGIC_OPTIONS.find(m => m.id === id)?.name || id
                    )
                    .join(', ')}
                </strong>
              </p>
            )}
            {choicesConfig.needsInvocations && selectedInvocations.length > 0 && (
              <p>
                • Воззвания:{' '}
                <strong>
                  {selectedInvocations
                    .map(
                      id =>
                        WARLOCK_INVOCATIONS.find(i => i.id === id)?.name || id
                    )
                    .join(', ')}
                </strong>
              </p>
            )}
            {choicesConfig.needsInfusions && selectedInfusions.length > 0 && (
              <p>
                • Инфузии:{' '}
                <strong>
                  {selectedInfusions
                    .map(id => ARTIFICER_INFUSIONS.find(i => i.id === id)?.name || id)
                    .join(', ')}
                </strong>
              </p>
            )}
            {choicesConfig.needsRunes && selectedRunes.length > 0 && (
              <p>
                • Руны:{' '}
                <strong>
                  {selectedRunes
                    .map(id => FIGHTER_RUNES.find(r => r.id === id)?.name || id)
                    .join(', ')}
                </strong>
              </p>
            )}
            {choicesConfig.needsArcaneShots && selectedArcaneShots.length > 0 && (
              <p>
                • Магические выстрелы:{' '}
                <strong>
                  {selectedArcaneShots
                    .map(id => FIGHTER_ARCANE_SHOTS.find(s => s.id === id)?.name || id)
                    .join(', ')}
                </strong>
              </p>
            )}
            {choicesConfig.needsElementalDisciplines && selectedElementalDisciplines.length > 0 && (
              <p>
                • Стихийные практики:{' '}
                <strong>
                  {selectedElementalDisciplines
                    .map(id => MONK_ELEMENTAL_DISCIPLINES.find(d => d.id === id)?.name || id)
                    .join(', ')}
                </strong>
              </p>
            )}
            {choicesConfig.needsHunterChoice && selectedHunterChoice && (
              <p>
                • {choicesConfig.hunterChoiceTitle || 'Охотник'}:{' '}
                <strong>
                  {
                    choicesConfig.hunterOptions?.find(
                      o => o.id === selectedHunterChoice
                    )?.name
                  }
                </strong>
              </p>
            )}
            {choicesConfig.needsTotemChoice && selectedTotemChoice && (
              <p>
                • {choicesConfig.totemChoiceTitle || 'Тотем'}:{' '}
                <strong>
                  {
                    choicesConfig.totemOptions?.find(
                      o => o.id === selectedTotemChoice
                    )?.name
                  }
                </strong>
              </p>
            )}
            {choicesConfig.needsTotemChoice && selectedTotemChoice === 'tiger' && selectedTotemTigerSkills.length > 0 && (
              <p>
                • Навыки духа тигра: <strong>{selectedTotemTigerSkills.join(', ')}</strong>
              </p>
            )}
            {choicesConfig.needsGiantChoice && (
              <p>
                • Сила великана: Заговор «<strong>{selectedGiantCantrip}</strong>», язык «<strong>Великаний</strong>»
              </p>
            )}
            {choicesConfig.needsPrimalKnowledge && selectedPrimalKnowledgeSkill && (
              <p>
                • Первобытное знание: Навык «<strong>{selectedPrimalKnowledgeSkill}</strong>»
              </p>
            )}
            {choicesConfig.needsRogueTools && choicesConfig.rogueToolsText && (
              <p>
                • {choicesConfig.rogueToolsText}
              </p>
            )}
            {choicesConfig.needsManeuvers && selectedManeuvers.length > 0 && (
              <p>
                • Маневры:{' '}
                <strong>
                  {selectedManeuvers
                    .map(
                      id =>
                        BATTLE_MASTER_MANEUVERS.find(m => m.id === id)?.name ||
                        id
                    )
                    .join(', ')}
                </strong>
              </p>
            )}
            {choicesConfig.needsBarbarianExploits && selectedExploits.length > 0 && (
              <p>
                • Боевые приёмы:{' '}
                <strong>
                  {selectedExploits
                    .map(
                      id =>
                        BARBARIAN_EXPLOITS.find(e => e.id === id)?.name ||
                        id
                    )
                    .join(', ')}
                </strong>
              </p>
            )}
            {isASI && asiChoice === 'stats' && (
              <p>
                • Улучшение характеристик: {ABILITY_FULL[asiAbility1]} +1,{' '}
                {ABILITY_FULL[asiAbility2]} +1
              </p>
            )}
            {isASI && asiChoice === 'feat' && selectedFeat && (() => {
              const preview = buildFeatApplicationResult(selectedFeat, selectedFeatChoicesConfig, featSelections);
              return (
                <p>
                  • Получена черта: <strong>{selectedFeat.name}</strong>
                  {preview.summaryBadge && (
                    <span className="ml-1 text-[#2d5f24] font-bold">
                      ({preview.summaryBadge})
                    </span>
                  )}
                </p>
              );
            })()}
            {activeAutoSpells.length > 0 && (
              <p>
                • Авто-заклинания:{' '}
                {activeAutoSpells.map(s => s.name).join(', ')}
              </p>
            )}
            {newSpells.filter(s => s.name.trim()).length > 0 && (
              <p>
                • Изученные заклинания:{' '}
                {newSpells
                  .filter(s => s.name.trim())
                  .map(s => `${s.name} (${s.level} ур.)`)
                  .join(', ')}
              </p>
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div
          className="p-3.5 sm:p-4 border-t flex flex-wrap items-center justify-between gap-3 flex-none"
          style={{
            borderColor: 'rgba(201, 168, 76, 0.4)',
            background:
              'linear-gradient(180deg, rgba(245, 230, 200, 0.95) 0%, #F5E6C8 100%)',
          }}
        >
          <button
            type="button"
            onClick={onCancel}
            className="parchment-btn-secondary px-5 py-2 text-xs sm:text-sm"
          >
            Отмена
          </button>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            {validationErrors.length > 0 && (
              <div
                className="px-2.5 py-1 rounded text-xs flex items-center gap-1.5 font-bold"
                style={{
                  background: 'rgba(139, 37, 0, 0.12)',
                  border: '1px solid rgba(139, 37, 0, 0.35)',
                  color: '#8B2500',
                }}
              >
                <HourglassIcon size={14} />
                <span>{validationErrors[0]}</span>
              </div>
            )}

            <button
              type="button"
              disabled={validationErrors.length > 0}
              onClick={() => onConfirm(buildEntry())}
              className="parchment-btn font-bold text-xs sm:text-sm px-5 py-2 flex items-center justify-center gap-2 shadow-md disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <D20Icon size={18} />
              <span>Повысить до {newLevel}-го уровня</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});
