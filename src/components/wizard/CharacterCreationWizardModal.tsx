'use client';

import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  CharacterData, AbilityName, ABILITY_NAMES, ABILITY_FULL, ALL_SKILLS, SKILL_MAP,
  calcModifier, formatModifier, formatAbilityBonus, Attack, SpellEntry, createDefaultCharacter,
  BaseGenderChoice, resolveCharacterGender, parseCharacterGender
} from '@/lib/dnd-types';
import { DND_COMPENDIUM_RACES, type CompendiumRace, type CompendiumSubrace } from '@/data/compendium/races';
import { DND_COMPENDIUM_CLASSES, type CompendiumClass } from '@/data/compendium/classes';
import { DND_COMPENDIUM_BACKGROUNDS, type CompendiumBackground } from '@/data/compendium/backgrounds';
import { DND_COMPENDIUM_SPELLS, type DndSpell } from '@/data/compendium/spells';
import { DND_COMPENDIUM_FEATS, getFeats, checkFeatPrerequisites, type CompendiumFeat } from '@/data/compendium/feats';
import {
  getFeatChoicesConfig,
  createInitialFeatSelections,
  validateFeatChoices,
  buildFeatApplicationResult,
  type FeatChoiceSelections,
} from '@/lib/feat-choices-engine';
import { FeatChoicesPanel } from '@/components/shared/FeatChoicesPanel';
import { GENIE_KINDS, GENIE_KINDS_LIST, type GenieKindId } from '@/data/compendium/warlock-choices';
import { getClassFeaturesForLevel } from '@/data/compendium/class-progression';
import { getAutoGrantedSpellsForLevel } from '@/data/compendium/auto-spells-engine';
import { getAvailableSpellsForCharacter } from '@/data/compendium/class-spells';
import { DIVINE_AFFINITY_OPTIONS } from '@/components/levelup/level-up-choices';
import {
  generateFantasyName,
  generateRaceFantasyName,
  getRacialSkillData,
  getRacialBonusConfig,
  getClassSkillConfig,
  getClassSpellcastingLimits,
  POINT_BUY_BUDGET,
  POINT_BUY_COST_TABLE,
  calcPointBuyTotalSpent,
  roll4d6DropLowest,
  validateStandardArray,
  calcPreparedSpellsLimit,
  calculateWizardAC,
  getRacialChoicesConfig,
  DWARF_TOOL_OPTIONS,
  DRAGON_ANCESTRIES,
  ALL_DND_LANGUAGES,
  STANDARD_LANGUAGES,
  EXOTIC_LANGUAGES,
  getClassLevel1ChoicesConfig,
  FIGHTING_STYLES,
  getFightingStylesForClass,
  RANGER_FAVORED_ENEMIES,
  RANGER_FAVORED_TERRAINS,
  resolveBackgroundSkills,
  getBackgroundLanguageChoiceConfig
} from './wizard-helpers';
import {
  D20Icon, ScrollIcon, SpellbookIcon, CrossedSwordsIcon,
  EngravedShieldIcon, SparklesDndIcon, CoinsChestIcon,
  MasksDramaIcon, BackpackPackIcon, InfoSealIcon,
  UserHeroIcon, GoldSealCheckIcon, WarningSignIcon,
  LockSealIcon, CrownRulerIcon
} from '@/components/dnd-icons';
import {
  detectWeaponCategoryPlaceholder,
  detectConcreteWeaponCount,
  getWeaponsByCategory,
  getDefaultWeaponForCategory,
  findWeaponByName,
  isProficientWithWeapon,
  isProficientWithArmor,
  type DndWeapon
} from '@/data/dnd-weapons';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import {
  parseBackgroundEquipment,
  mergeGearItems,
  itemRegistry,
  detectPackInText,
  type GearItemModel,
} from '@/lib/inventory';

interface CharacterCreationWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: (character: CharacterData) => void;
}

const CLERIC_HEAVY_ARMOR_DOMAINS = new Set(['life', 'nature', 'tempest', 'war', 'forge', 'order', 'twilight']);
const CLERIC_MARTIAL_WEAPON_DOMAINS = new Set(['tempest', 'war', 'death', 'twilight']);

function resolveFixedEquipmentDisplay(fixedText: string, w1: string, w2?: string): string {
  const replacement = w2 ? `${w1}, ${w2}` : w1;
  const replaced = fixedText.replace(
    /(?:два\s+простых\s+оружия(?:\s+на\s+ваш\s+выбор)?|любое\s+(?:простое|воинское)(?:\s+(?:рукопашное|дальнобойное))?\s+оружие|одно\s+простое\s+оружие|простое\s+рукопашное\s+оружие)/i,
    replacement
  );
  return replaced !== fixedText ? replaced : `${fixedText} (${replacement})`;
}

export function CharacterCreationWizardModal({ isOpen, onClose, onComplete }: CharacterCreationWizardModalProps) {
  useEscapeKey(onClose, isOpen);

  // ── Step Navigation ──
  // 1: Concept & Race, 2: Class & Skills, 3: Background, 4: Ability Scores, 5: Spells, 6: Finalize & Review
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [stepError, setStepError] = useState<string | null>(null);

  // ── Step 1: Character Concept & Race ──
  const [charName, setCharName] = useState<string>('');
  const [genderChoice, setGenderChoice] = useState<BaseGenderChoice>('Мужской');
  const [customGender, setCustomGender] = useState<string>('');
  const [nameLoreInfo, setNameLoreInfo] = useState<{ isOfficial: boolean; tradition?: string; warning?: string; culture?: string } | null>(null);
  const [selectedRaceId, setSelectedRaceId] = useState<string>('');
  const [selectedSubraceId, setSelectedSubraceId] = useState<string>('');
  const [raceSearch, setRaceSearch] = useState<string>('');
  // For races with customizable ability bonuses (Half-Elf, Variant Human)
  const [customRacialBonuses, setCustomRacialBonuses] = useState<AbilityName[]>([]);
  // Flexible ASI choices for Lineages (Dhampir, Hexblood, Reborn, etc.)
  const [flexibleASIMode, setFlexibleASIMode] = useState<'two_plus_one' | 'three_plus_one'>('two_plus_one');
  const [flexiblePlus2Ability, setFlexiblePlus2Ability] = useState<AbilityName | null>(null);
  const [flexiblePlus1Ability, setFlexiblePlus1Ability] = useState<AbilityName | null>(null);
  const [flexibleThreeAbilities, setFlexibleThreeAbilities] = useState<AbilityName[]>([]);
  // For races with skill choice (Variant Human, Half-Elf, Kenku, etc.)
  const [customRacialSkills, setCustomRacialSkills] = useState<string[]>([]);
  // Additional racial choices (Variant Human Feat, High Elf Cantrip, Dwarf Tool, Dragon Ancestry, Languages)
  const [selectedRacialFeatId, setSelectedRacialFeatId] = useState<string>('');
  const [racialFeatSelections, setRacialFeatSelections] = useState<FeatChoiceSelections>({});
  const racialFeatChoicesRef = useRef<HTMLDivElement | null>(null);
  const [racialFeatSearch, setRacialFeatSearch] = useState<string>('');
  const [selectedRacialCantrip, setSelectedRacialCantrip] = useState<string>('');
  const [selectedRacialTools, setSelectedRacialTools] = useState<string[]>([]);
  const [selectedRacialWeapons, setSelectedRacialWeapons] = useState<string[]>([]);
  const [selectedDragonColor, setSelectedDragonColor] = useState<string>('Красный');
  const [selectedExtraLanguages, setSelectedExtraLanguages] = useState<string[]>([]);
  const [selectedRacialSize, setSelectedRacialSize] = useState<'Средний' | 'Маленький' | 'Крошечный'>('Средний');
  const [selectedRacialSpellAbility, setSelectedRacialSpellAbility] = useState<'ИНТ' | 'МДР' | 'ХАР'>('ИНТ');
  const [selectedCustomFeatureOptionId, setSelectedCustomFeatureOptionId] = useState<string>('');

  // ── Step 2: Class & Skills ──
  const [selectedClassId, setSelectedClassId] = useState<string>('fighter');
  const [selectedClassSkills, setSelectedClassSkills] = useState<string[]>(['Атлетика', 'Внимательность']);
  const [selectedSubclassId, setSelectedSubclassId] = useState<string>('');
  const [selectedFightingStyle, setSelectedFightingStyle] = useState<string>('defense');
  const [selectedExpertise, setSelectedExpertise] = useState<string[]>([]);
  const [selectedFavoredEnemy, setSelectedFavoredEnemy] = useState<string>('Звери');
  const [selectedFavoredTerrain, setSelectedFavoredTerrain] = useState<string>('Лес');
  const [selectedSorcererDragon, setSelectedSorcererDragon] = useState<string>('Красный');
  const [selectedDivineAffinity, setSelectedDivineAffinity] = useState<string>('good');
  const [selectedGenieKind, setSelectedGenieKind] = useState<GenieKindId>('dao');
  // Class starting equipment choices: record of choice index -> selected option index
  const [selectedClassEquipmentChoices, setSelectedClassEquipmentChoices] = useState<Record<number, number>>(() => {
    const defaultCls = DND_COMPENDIUM_CLASSES.find(c => c.id === 'fighter') || DND_COMPENDIUM_CLASSES[0];
    const initial: Record<number, number> = {};
    defaultCls.startingEquipment?.choices.forEach((_, idx) => {
      initial[idx] = 0;
    });
    return initial;
  });
  // Custom chosen weapons for generic starting equipment options: key `${choiceIdx}_${slotIdx}` -> weapon name
  const [selectedCustomWeapons, setSelectedCustomWeapons] = useState<Record<string, string>>({});
  // Currently open weapon dropdown key
  const [activeWeaponPickerKey, setActiveWeaponPickerKey] = useState<string | null>(null);

  // ── Step 3: Background ──
  const [selectedBackgroundId, setSelectedBackgroundId] = useState<string>('soldier');
  const [backgroundSearch, setBackgroundSearch] = useState<string>('');
  const [selectedBackgroundSkills, setSelectedBackgroundSkills] = useState<string[]>([]);
  // If background skills overlap with race/class, user picks replacements
  const [backgroundSkillReplacements, setBackgroundSkillReplacements] = useState<Record<string, string>>({});
  // Background languages on choice
  const [selectedBackgroundLanguages, setSelectedBackgroundLanguages] = useState<string[]>([]);

  // ── Step 4: Ability Scores ──
  const [scoreMethod, setScoreMethod] = useState<'point-buy' | 'standard' | 'roll'>('standard');
  // Base scores (before racial bonuses)
  const [baseScores, setBaseScores] = useState<Record<AbilityName, number>>({
    'СИЛ': 15, 'ЛОВ': 14, 'ТЕЛ': 13, 'ИНТ': 10, 'МДР': 12, 'ХАР': 8
  });
  // 4d6 roll results record
  const [rollResults, setRollResults] = useState<Record<AbilityName, { dice: number[]; droppedIndex: number; total: number } | null>>({
    'СИЛ': null, 'ЛОВ': null, 'ТЕЛ': null, 'ИНТ': null, 'МДР': null, 'ХАР': null
  });

  // ── Step 5: Spells (Level 1 Casters) ──
  const [selectedCantrips, setSelectedCantrips] = useState<string[]>([]);
  const [selectedSpells, setSelectedSpells] = useState<string[]>([]);
  const [activeSpellInfo, setActiveSpellInfo] = useState<DndSpell | null>(null);
  const [spellSearch, setSpellSearch] = useState<string>('');

  // ── Step 6: Alignment & Details ──
  const [alignment, setAlignment] = useState<string>('Хаотично-добрый');
  const [age, setAge] = useState<string>('25');
  const [height, setHeight] = useState<string>('178 см');
  const [weight, setWeight] = useState<string>('75 кг');
  const [eyes, setEyes] = useState<string>('Карие');
  const [skin, setSkin] = useState<string>('Светлая');
  const [hair, setHair] = useState<string>('Тёмные');
  const [appearance, setAppearance] = useState<string>('');
  const [playerName, setPlayerName] = useState<string>('');
  const [personalityTraits, setPersonalityTraits] = useState<string>('');
  const [ideals, setIdeals] = useState<string>('');
  const [bonds, setBonds] = useState<string>('');
  const [flaws, setFlaws] = useState<string>('');

  // ── Computed Entities ──

  const selectedRace = useMemo(() => {
    if (!selectedRaceId) return null;
    return DND_COMPENDIUM_RACES.find(r => r.id === selectedRaceId) || null;
  }, [selectedRaceId]);

  const selectedSubrace = useMemo(() => {
    if (!selectedRace || !selectedRace.subraces || selectedRace.subraces.length === 0) return undefined;
    return selectedRace.subraces.find(sr => sr.id === selectedSubraceId) || selectedRace.subraces[0];
  }, [selectedRace, selectedSubraceId]);

  const selectedClass = useMemo(() => {
    return DND_COMPENDIUM_CLASSES.find(c => c.id === selectedClassId) || DND_COMPENDIUM_CLASSES[0];
  }, [selectedClassId]);

  const selectedSubclass = useMemo(() => {
    if (selectedClass.subclassLevel !== 1 || !selectedClass.subclasses || selectedClass.subclasses.length === 0) {
      return undefined;
    }
    return selectedClass.subclasses.find(s => s.id === selectedSubclassId || s.name === selectedSubclassId) || selectedClass.subclasses[0];
  }, [selectedClass, selectedSubclassId]);

  const selectedBackground = useMemo(() => {
    return DND_COMPENDIUM_BACKGROUNDS.find(b => b.id === selectedBackgroundId) || DND_COMPENDIUM_BACKGROUNDS[0];
  }, [selectedBackgroundId]);

  // Filtered backgrounds based on search query
  const filteredBackgrounds = useMemo(() => {
    const q = backgroundSearch.trim().toLowerCase();
    if (!q) return DND_COMPENDIUM_BACKGROUNDS;
    return DND_COMPENDIUM_BACKGROUNDS.filter(bg =>
      bg.name.toLowerCase().includes(q) ||
      (bg.nameEn && bg.nameEn.toLowerCase().includes(q)) ||
      bg.skillProficiencies.some(s => s.toLowerCase().includes(q)) ||
      (bg.description && bg.description.toLowerCase().includes(q))
    );
  }, [backgroundSearch]);

  // Racial bonuses configuration
  const racialBonusConfig = useMemo(() => {
    if (!selectedRace) {
      return {
        hasCustomBonus: false,
        fixedBonuses: {},
        choiceCount: 0,
        bonusAmount: 0,
        availableAbilities: [],
        description: ''
      };
    }
    return getRacialBonusConfig(selectedRace, selectedSubrace);
  }, [selectedRace, selectedSubrace]);

  // Racial choices configuration (Feat, Cantrip, Tool, Dragon Ancestry, Languages)
  const racialChoicesConfig = useMemo(() => {
    if (!selectedRace) return null;
    return getRacialChoicesConfig(selectedRace, selectedSubrace);
  }, [selectedRace, selectedSubrace]);

  // Selected racial feat details
  const selectedRacialFeat = useMemo(() => {
    if (!selectedRacialFeatId) return null;
    return DND_COMPENDIUM_FEATS.find(f => f.id === selectedRacialFeatId) || null;
  }, [selectedRacialFeatId]);

  const selectedRacialFeatChoicesConfig = useMemo(() => {
    return getFeatChoicesConfig(selectedRacialFeat, {
      level: 1,
      isWarlock: selectedClass?.id === 'warlock' || selectedClass?.name === 'Колдун',
    });
  }, [selectedRacialFeat, selectedClass]);

  const selectedRacialFeatAbilityBonus = racialFeatSelections.abilityBonus ?? null;

  // Reset feat & selections if race no longer grants a feat
  useEffect(() => {
    if (!racialChoicesConfig?.needsFeat && (selectedRacialFeatId || Object.keys(racialFeatSelections).length > 0)) {
      setSelectedRacialFeatId('');
      setRacialFeatSelections({});
    }
  }, [racialChoicesConfig?.needsFeat, selectedRacialFeatId, racialFeatSelections]);

  // Keep racial tools/weapons valid when race/subrace changes
  useEffect(() => {
    if (!racialChoicesConfig?.needsTool) {
      setSelectedRacialTools(prev => (prev.length === 0 ? prev : []));
    } else {
      const allowed = new Set(racialChoicesConfig.toolOptions);
      const maxCount = racialChoicesConfig.toolCount || 1;
      setSelectedRacialTools(prev => {
        const filtered = prev.filter(t => allowed.has(t)).slice(0, maxCount);
        if (filtered.length === 0 && maxCount === 1 && racialChoicesConfig.toolOptions.length === 1) {
          return [racialChoicesConfig.toolOptions[0]];
        }
        return filtered.length === prev.length ? prev : filtered;
      });
    }
  }, [racialChoicesConfig?.needsTool, racialChoicesConfig?.toolOptions, racialChoicesConfig?.toolCount]);

  const racialWeaponProfOptions = useMemo(() => {
    const cfg = racialChoicesConfig?.weaponProfConfig;
    if (!cfg) return [] as string[];
    if (cfg.options && cfg.options.length > 0) return cfg.options;
    if (cfg.category === 'martial') return getWeaponsByCategory('martial').map(w => w.name);
    if (cfg.category === 'simple') return getWeaponsByCategory('simple').map(w => w.name);
    return [...getWeaponsByCategory('simple'), ...getWeaponsByCategory('martial')].map(w => w.name);
  }, [racialChoicesConfig?.weaponProfConfig]);

  useEffect(() => {
    if (!racialChoicesConfig?.needsWeaponProf) {
      setSelectedRacialWeapons(prev => (prev.length === 0 ? prev : []));
    } else {
      const allowed = new Set(racialWeaponProfOptions);
      const maxCount = racialChoicesConfig.weaponProfConfig?.count || 1;
      setSelectedRacialWeapons(prev => {
        const filtered = prev.filter(w => allowed.has(w)).slice(0, maxCount);
        return filtered.length === prev.length ? prev : filtered;
      });
    }
  }, [racialChoicesConfig?.needsWeaponProf, racialWeaponProfOptions, racialChoicesConfig?.weaponProfConfig?.count]);

  // Final effective racial bonuses map
  const racialBonuses = useMemo<Record<AbilityName, number>>(() => {
    const map: Record<AbilityName, number> = { 'СИЛ': 0, 'ЛОВ': 0, 'ТЕЛ': 0, 'ИНТ': 0, 'МДР': 0, 'ХАР': 0 };
    // Add fixed bonuses from racialBonusConfig (properly accounts for subrace overrides & base)
    if (racialBonusConfig.fixedBonuses) {
      for (const [k, v] of Object.entries(racialBonusConfig.fixedBonuses)) {
        if (typeof v === 'number') map[k as AbilityName] = v;
      }
    }
    // Add custom picked bonuses (e.g. Variant Human, Half-Elf or Lineage flexible ASI)
    if (racialBonusConfig.hasCustomBonus) {
      if (racialBonusConfig.isFlexibleASI) {
        if (flexibleASIMode === 'two_plus_one') {
          if (flexiblePlus2Ability) {
            map[flexiblePlus2Ability] = (map[flexiblePlus2Ability] || 0) + 2;
          }
          if (flexiblePlus1Ability) {
            map[flexiblePlus1Ability] = (map[flexiblePlus1Ability] || 0) + 1;
          }
        } else {
          for (const ab of flexibleThreeAbilities) {
            map[ab] = (map[ab] || 0) + 1;
          }
        }
      } else {
        for (const ab of customRacialBonuses) {
          map[ab] = (map[ab] || 0) + racialBonusConfig.bonusAmount;
        }
      }
    }
    // Add racial feat ability bonus (e.g. Athlete, Resilient, Heavy Armor Master)
    if (racialChoicesConfig?.needsFeat && selectedRacialFeatAbilityBonus) {
      map[selectedRacialFeatAbilityBonus] = (map[selectedRacialFeatAbilityBonus] || 0) + 1;
    }
    return map;
  }, [
    racialBonusConfig,
    customRacialBonuses,
    racialChoicesConfig?.needsFeat,
    selectedRacialFeatAbilityBonus,
    flexibleASIMode,
    flexiblePlus2Ability,
    flexiblePlus1Ability,
    flexibleThreeAbilities
  ]);

  // Racial skills
  const racialSkillData = useMemo(() => {
    if (!selectedRace) {
      return {
        fixedSkills: [],
        choiceCount: 0,
        choiceOptions: [],
        description: ''
      };
    }
    return getRacialSkillData(selectedRace, selectedSubrace);
  }, [selectedRace, selectedSubrace]);

  const baseRacialSkills = useMemo(() => {
    const list = [...racialSkillData.fixedSkills];
    for (const s of customRacialSkills) {
      if (!list.includes(s)) list.push(s);
    }
    return list;
  }, [racialSkillData, customRacialSkills]);

  const finalRacialSkills = useMemo(() => {
    const list = [...baseRacialSkills];
    if (racialChoicesConfig?.needsFeat && racialFeatSelections.skills) {
      for (const s of racialFeatSelections.skills) {
        if (!list.includes(s)) list.push(s);
      }
    }
    return list;
  }, [baseRacialSkills, racialChoicesConfig?.needsFeat, racialFeatSelections.skills]);

  // Prune class skills that are already covered by race or starting feat so Step 2 never deadlocks
  useEffect(() => {
    setSelectedClassSkills(prev => {
      const filtered = prev.filter(s => !finalRacialSkills.includes(s));
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [finalRacialSkills]);

  // Prune expertise skills that are already covered by starting feat expertise
  useEffect(() => {
    const featExp = racialChoicesConfig?.needsFeat ? racialFeatSelections.expertise || [] : [];
    if (featExp.length === 0) return;
    setSelectedExpertise(prev => {
      const filtered = prev.filter(s => !featExp.includes(s));
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [racialChoicesConfig?.needsFeat, racialFeatSelections.expertise]);

  // Base languages granted by race (excluding placeholder text like "на выбор")
  const baseRaceLanguages = useMemo(() => {
    if (!selectedRace?.languages) return [];
    return selectedRace.languages.filter(l => !l.toLowerCase().includes('выбор'));
  }, [selectedRace]);

  // All official feats from compendium (excluding class traits)
  const allCompendiumFeats = useMemo(() => {
    return getFeats().sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }, []);

  const filteredRacialFeats = useMemo(() => {
    const q = racialFeatSearch.trim().toLowerCase();
    if (!q) return allCompendiumFeats;
    return allCompendiumFeats.filter(f =>
      f.name.toLowerCase().includes(q) ||
      f.nameEn.toLowerCase().includes(q) ||
      (f.prerequisite && f.prerequisite.toLowerCase().includes(q)) ||
      (f.summary && f.summary.toLowerCase().includes(q)) ||
      (f.abilityBonus && f.abilityBonus.toLowerCase().includes(q))
    );
  }, [allCompendiumFeats, racialFeatSearch]);

  // Dynamic racial cantrips (High Elf -> wizard, Kobold -> sorcerer, Astral Elf -> fixed list, etc.)
  const availableRacialCantrips = useMemo(() => {
    // If specific spell list is designated in cantripConfig (e.g. Astral Elf)
    if (racialChoicesConfig?.cantripConfig?.spellOptions && racialChoicesConfig.cantripConfig.spellOptions.length > 0) {
      const allowed = racialChoicesConfig.cantripConfig.spellOptions.map(n => n.toLowerCase());
      return DND_COMPENDIUM_SPELLS.filter(
        s => s.level === 0 && (allowed.includes(s.name.toLowerCase()) || (s.nameEn && allowed.includes(s.nameEn.toLowerCase())))
      ).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
    }

    const clsTarget = (racialChoicesConfig?.cantripClass || 'wizard').toLowerCase();
    if (clsTarget === 'any') {
      return DND_COMPENDIUM_SPELLS.filter(s => s.level === 0).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
    }

    const CLASS_MAP: Record<string, string> = {
      wizard: 'волшебник',
      druid: 'друид',
      cleric: 'жрец',
      sorcerer: 'чародей',
      warlock: 'колдун',
      bard: 'бард',
      artificer: 'изобретатель'
    };
    const ruName = CLASS_MAP[clsTarget] || clsTarget;
    const enName = clsTarget;
    return DND_COMPENDIUM_SPELLS.filter(
      s => s.level === 0 && (s.classes || []).some(cls => {
        const c = cls.toLowerCase();
        return c === ruName || c === enName;
      })
    ).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }, [racialChoicesConfig]);

  // Selected dragon ancestry details
  const selectedDragonAncestry = useMemo(() => {
    return DRAGON_ANCESTRIES.find(d => d.color === selectedDragonColor) || DRAGON_ANCESTRIES[0];
  }, [selectedDragonColor]);

  // Class skill config
  const classSkillConfig = useMemo(() => {
    return getClassSkillConfig(selectedClass.name);
  }, [selectedClass]);

  // Class Level 1 choices config
  const classChoicesConfig = useMemo(() => {
    return getClassLevel1ChoicesConfig(selectedClass.name, selectedSubclass?.id);
  }, [selectedClass, selectedSubclass]);

  // Class starting equipment summary derived from user choices + fixed items
  const classEquipmentSummary = useMemo(() => {
    if (selectedClass.startingEquipment) {
      const chosen: string[] = [];
      selectedClass.startingEquipment.choices.forEach((choice, idx) => {
        const optIdx = selectedClassEquipmentChoices[idx] ?? 0;
        const opt = choice.options[optIdx] ?? choice.options[0];
        if (opt) {
          const placeholder = detectWeaponCategoryPlaceholder(opt);
          if (placeholder.needed) {
            const w1 = selectedCustomWeapons[`${idx}_${optIdx}_0`] || getDefaultWeaponForCategory(placeholder.category, 0);
            if (placeholder.count === 2) {
              const w2 = selectedCustomWeapons[`${idx}_${optIdx}_1`] || getDefaultWeaponForCategory(placeholder.category, 1);
              chosen.push(`${w1}, ${w2}`);
            } else {
              chosen.push(placeholder.hasShield ? `${w1} и щит` : w1);
            }
          } else {
            chosen.push(opt);
          }
        }
      });
      if (selectedClass.startingEquipment.fixed && selectedClass.startingEquipment.fixed.length > 0) {
        selectedClass.startingEquipment.fixed.forEach((fixedItem, fixedIdx) => {
          const placeholder = detectWeaponCategoryPlaceholder(fixedItem);
          if (placeholder.needed) {
            const w1 = selectedCustomWeapons[`fixed_${fixedIdx}_0`] || getDefaultWeaponForCategory(placeholder.category, 0);
            const w2 = placeholder.count === 2
              ? (selectedCustomWeapons[`fixed_${fixedIdx}_1`] || getDefaultWeaponForCategory(placeholder.category, 1))
              : undefined;
            chosen.push(resolveFixedEquipmentDisplay(fixedItem, w1, w2));
          } else {
            chosen.push(fixedItem);
          }
        });
      }
      return chosen.join(', ');
    }
    return selectedClass.equipmentDefault || '';
  }, [selectedClass, selectedClassEquipmentChoices, selectedCustomWeapons]);

  // Selected dragon ancestry for Draconic Sorcerer
  const selectedSorcererDragonAncestry = useMemo(() => {
    return DRAGON_ANCESTRIES.find(d => d.color === selectedSorcererDragon) || DRAGON_ANCESTRIES[0];
  }, [selectedSorcererDragon]);

  // Available proficient skills for Rogue expertise (from race + class, excluding already expert from feat)
  const availableExpertiseSkills = useMemo(() => {
    const featExpertise = new Set(
      racialChoicesConfig?.needsFeat ? racialFeatSelections.expertise || [] : []
    );
    return Array.from(new Set([...finalRacialSkills, ...selectedClassSkills])).filter(
      s => !featExpertise.has(s)
    );
  }, [finalRacialSkills, selectedClassSkills, racialChoicesConfig?.needsFeat, racialFeatSelections.expertise]);

  // Prune stale Rogue expertise skills when race/class skills or feat expertise change
  useEffect(() => {
    if (!classChoicesConfig.needsExpertise) return;
    const availSet = new Set(availableExpertiseSkills);
    setSelectedExpertise(prev => {
      const filtered = prev.filter(s => availSet.has(s));
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [classChoicesConfig.needsExpertise, availableExpertiseSkills]);

  // Prune stale backgroundSkillReplacements when race/class skills change
  useEffect(() => {
    const existingSet = new Set([...finalRacialSkills, ...selectedClassSkills]);
    const bgSkillsSet = new Set([
      ...selectedBackground.skillProficiencies,
      ...selectedBackgroundSkills,
    ]);
    setBackgroundSkillReplacements(prev => {
      let changed = false;
      const next: Record<string, string> = {};
      for (const [orig, repl] of Object.entries(prev)) {
        if (!bgSkillsSet.has(orig) || !existingSet.has(orig)) {
          changed = true;
          continue;
        }
        if (repl && (existingSet.has(repl) || bgSkillsSet.has(repl))) {
          changed = true;
          continue;
        }
        next[orig] = repl;
      }
      return changed ? next : prev;
    });
  }, [finalRacialSkills, selectedClassSkills, selectedBackground.skillProficiencies, selectedBackgroundSkills]);

  // Spellcasting limits
  const spellLimits = useMemo(() => {
    return getClassSpellcastingLimits(selectedClass.name, baseScores, racialBonuses);
  }, [selectedClass, baseScores, racialBonuses]);

  // Synthetic character for level-1 spell list & auto-granted subclass spells (Cleric domains, Divine Soul, Aberrant Mind, Clockwork Soul, Warlock patrons & Genie)
  const syntheticLevel1Char = useMemo(() => {
    const base = createDefaultCharacter();
    return {
      ...base,
      level: 1,
      race: selectedRace?.name || '',
      subrace: selectedSubrace?.name || '',
      className: selectedClass.name,
      subclass: selectedClass.subclassLevel === 1 && selectedSubclass ? selectedSubclass.name : '',
      spellcastingClass: selectedClass.name,
      ...(classChoicesConfig.needsGenieKind ? { genieKind: selectedGenieKind } : {}),
    } as CharacterData;
  }, [selectedRace?.name, selectedSubrace?.name, selectedClass.name, selectedClass.subclassLevel, selectedSubclass, classChoicesConfig.needsGenieKind, selectedGenieKind]);

  const level1AutoSpells = useMemo(() => {
    return getAutoGrantedSpellsForLevel(
      syntheticLevel1Char,
      1,
      selectedClass.subclassLevel === 1 && selectedSubclass ? selectedSubclass.name : ''
    );
  }, [syntheticLevel1Char, selectedClass.subclassLevel, selectedSubclass]);

  const selectedRacialFeatApp = useMemo(() => {
    if (!racialChoicesConfig?.needsFeat || !selectedRacialFeat) return null;
    return buildFeatApplicationResult(
      selectedRacialFeat,
      selectedRacialFeatChoicesConfig,
      racialFeatSelections
    );
  }, [racialChoicesConfig?.needsFeat, selectedRacialFeat, selectedRacialFeatChoicesConfig, racialFeatSelections]);

  const isToughRacialFeat = useMemo(() => {
    if (!racialChoicesConfig?.needsFeat || !selectedRacialFeat) return false;
    return (
      selectedRacialFeat.id === 'tough' ||
      selectedRacialFeat.name.toLowerCase().includes('живучий') ||
      selectedRacialFeat.nameEn.toLowerCase() === 'tough'
    );
  }, [racialChoicesConfig?.needsFeat, selectedRacialFeat]);

  // Combined weapon & armor proficiency text (class + level-1 Cleric domain + race/subrace + feats)
  const wizardProfText = useMemo(() => {
    const parts: string[] = [selectedClass.armorWeaponProfs || ''];
    if (selectedClass.id === 'cleric' && selectedSubclass?.id) {
      if (CLERIC_HEAVY_ARMOR_DOMAINS.has(selectedSubclass.id)) {
        parts.push('тяжёлые доспехи');
      }
      if (CLERIC_MARTIAL_WEAPON_DOMAINS.has(selectedSubclass.id)) {
        parts.push('воинское оружие');
      }
    }
    const allRaceTraits = [...(selectedRace?.traits || []), ...(selectedSubrace?.traits || [])];
    for (const tr of allRaceTraits) {
      const text = `${tr.name || ''} ${tr.description || ''}`;
      if (/владен|тренировк|оружи|доспех|щит/i.test(text)) {
        parts.push(text);
      }
    }
    if (selectedRacialWeapons.length > 0) {
      parts.push(selectedRacialWeapons.join(', '));
    }
    if (selectedRacialFeatApp?.weapons?.length) {
      parts.push(selectedRacialFeatApp.weapons.join(', '));
    }
    if (racialChoicesConfig?.needsFeat && selectedRacialFeat?.description) {
      parts.push(selectedRacialFeat.description);
    }
    return parts.filter(Boolean).join(', ');
  }, [
    selectedClass.armorWeaponProfs,
    selectedClass.id,
    selectedSubclass?.id,
    selectedRace?.traits,
    selectedSubrace?.traits,
    selectedRacialWeapons,
    selectedRacialFeatApp?.weapons,
    racialChoicesConfig?.needsFeat,
    selectedRacialFeat?.description,
  ]);

  // Checks "(если владеете)" conditional starting equipment options (e.g. Cleric warhammer / chain mail)
  const isStartingEquipmentOptionAllowed = useCallback(
    (opt: string): boolean => {
      if (!/если\s+владеете/i.test(opt)) return true;
      const lower = opt.toLowerCase().replace(/ё/g, 'е');
      if (lower.includes('кольчуг')) {
        return isProficientWithArmor('Кольчуга', 'Тяжёлый доспех', wizardProfText, false);
      }
      const wDef = findWeaponByName(opt);
      if (wDef) {
        return isProficientWithWeapon(wDef, wizardProfText);
      }
      return true;
    },
    [wizardProfText]
  );

  // If user switches away from a Cleric domain / race that granted proficiency for a chosen "(если владеете)" option, reset to default
  useEffect(() => {
    const choices = selectedClass.startingEquipment?.choices;
    if (!choices || choices.length === 0) return;
    setSelectedClassEquipmentChoices(prev => {
      let changed = false;
      const next = { ...prev };
      choices.forEach((choice, idx) => {
        const chosenIdx = prev[idx] ?? 0;
        const opt = choice.options[chosenIdx];
        if (opt && !isStartingEquipmentOptionAllowed(opt)) {
          next[idx] = 0;
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [selectedClass.startingEquipment?.choices, isStartingEquipmentOptionAllowed]);

  const alreadyGrantedCantripsSet = useMemo(() => {
    const set = new Set<string>();
    const add = (n?: string) => {
      if (n && n.trim()) set.add(n.trim().toLowerCase());
    };
    if (racialChoicesConfig?.needsCantrip && selectedRacialCantrip) add(selectedRacialCantrip);
    for (const s of level1AutoSpells) {
      if (s.level === 0) add(s.name);
    }
    const isWarlock = selectedClass.name.toLowerCase().includes('колдун') || selectedClass.id === 'warlock';
    const subLower = (selectedSubclass?.name || '').toLowerCase();
    if (isWarlock && (selectedSubclassId.includes('celestial') || subLower.includes('небожитель'))) {
      add('Свет');
      add('Священное пламя');
    }
    if (isWarlock && (selectedSubclassId.includes('undying') || subLower.includes('бессмертный'))) {
      add('Уход за умирающим');
    }
    for (const c of selectedRacialFeatApp?.cantrips || []) add(c);
    for (const sp of selectedRacialFeatApp?.spells || []) {
      if (sp.level === 0) add(sp.name);
    }
    return set;
  }, [
    racialChoicesConfig?.needsCantrip,
    selectedRacialCantrip,
    level1AutoSpells,
    selectedClass.name,
    selectedClass.id,
    selectedSubclass?.name,
    selectedSubclassId,
    selectedRacialFeatApp,
  ]);

  const alreadyGrantedSpellsSet = useMemo(() => {
    const set = new Set<string>();
    const add = (n?: string) => {
      if (n && n.trim()) set.add(n.trim().toLowerCase());
    };
    for (const s of level1AutoSpells) {
      if (s.level === 1) add(s.name);
    }
    if (classChoicesConfig.needsDivineAffinity && selectedDivineAffinity) {
      const opt = DIVINE_AFFINITY_OPTIONS.find(o => o.id === selectedDivineAffinity);
      if (opt?.spell) add(opt.spell);
    }
    for (const sp of selectedRacialFeatApp?.spells || []) {
      if (sp.level === 1) add(sp.name);
    }
    return set;
  }, [level1AutoSpells, classChoicesConfig.needsDivineAffinity, selectedDivineAffinity, selectedRacialFeatApp]);

  // Available spells for class + subclass (includes Divine Soul -> Cleric, Warlock Patron & Genie expanded lists)
  const availableClassCantrips = useMemo(() => {
    return getAvailableSpellsForCharacter(syntheticLevel1Char)
      .filter(s => s.level === 0)
      .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }, [syntheticLevel1Char]);

  const availableClassSpells = useMemo(() => {
    return getAvailableSpellsForCharacter(syntheticLevel1Char)
      .filter(s => s.level === 1)
      .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }, [syntheticLevel1Char]);

  // Prune selected cantrips/spells if no longer available or already auto-granted
  useEffect(() => {
    const availCantripNames = new Set(availableClassCantrips.map(s => s.name));
    setSelectedCantrips(prev => {
      const next = prev.filter(
        name => availCantripNames.has(name) && !alreadyGrantedCantripsSet.has(name.trim().toLowerCase())
      );
      return next.length === prev.length ? prev : next;
    });
  }, [availableClassCantrips, alreadyGrantedCantripsSet]);

  useEffect(() => {
    const availSpellNames = new Set(availableClassSpells.map(s => s.name));
    setSelectedSpells(prev => {
      const next = prev.filter(
        name => availSpellNames.has(name) && !alreadyGrantedSpellsSet.has(name.trim().toLowerCase())
      );
      return next.length === prev.length ? prev : next;
    });
  }, [availableClassSpells, alreadyGrantedSpellsSet]);

  // Total ability scores and modifiers
  const finalAbilityScores = useMemo(() => {
    const totals: Record<AbilityName, number> = {} as any;
    const mods: Record<AbilityName, number> = {} as any;
    for (const ab of ABILITY_NAMES) {
      const base = baseScores[ab] || 10;
      const bonus = racialBonuses[ab] || 0;
      const tot = base + bonus;
      totals[ab] = tot;
      mods[ab] = calcModifier(tot);
    }
    return { totals, mods };
  }, [baseScores, racialBonuses]);

  // Background skills calculation (with choice options and overlap replacements)
  const backgroundSkillResolution = useMemo(() => {
    return resolveBackgroundSkills({
      background: selectedBackground,
      selectedChoices: selectedBackgroundSkills,
      existingSkills: [...finalRacialSkills, ...selectedClassSkills],
      replacements: backgroundSkillReplacements
    });
  }, [selectedBackground, selectedBackgroundSkills, finalRacialSkills, selectedClassSkills, backgroundSkillReplacements]);

  const backgroundSkills = useMemo(() => {
    return backgroundSkillResolution.finalSkills;
  }, [backgroundSkillResolution]);

  // Background language choice configuration
  const backgroundLangConfig = useMemo(() => {
    return getBackgroundLanguageChoiceConfig(selectedBackground);
  }, [selectedBackground]);

  // All combined proficient skills
  const allProficientSkills = useMemo(() => {
    const set = new Set<string>();
    for (const s of finalRacialSkills) set.add(s);
    for (const s of selectedClassSkills) set.add(s);
    for (const s of backgroundSkills) set.add(s);
    return Array.from(set);
  }, [finalRacialSkills, selectedClassSkills, backgroundSkills]);

  // ── Synchronize state when Race or Class changes ──

  // Random name generator button
  const handleGenerateName = useCallback(() => {
    if (!selectedRaceId) return;
    const result = generateRaceFantasyName(selectedRaceId, selectedSubraceId, genderChoice);
    setCharName(result.name);
    setNameLoreInfo(result);
    setStepError(null);
  }, [selectedRaceId, selectedSubraceId, genderChoice]);

  // On selecting race
  const handleSelectRace = useCallback((race: CompendiumRace) => {
    setSelectedRaceId(race.id);
    setNameLoreInfo(null);
    const firstSubrace = race.subraces && race.subraces.length > 0 ? race.subraces[0] : undefined;
    if (firstSubrace) {
      setSelectedSubraceId(firstSubrace.id);
    } else {
      setSelectedSubraceId('');
    }
    // Reset custom bonus and flexible ASI
    const cfg = getRacialBonusConfig(race, firstSubrace);
    if (cfg.hasCustomBonus) {
      setCustomRacialBonuses(cfg.availableAbilities.slice(0, cfg.choiceCount));
    } else {
      setCustomRacialBonuses([]);
    }
    setFlexibleASIMode('two_plus_one');
    setFlexiblePlus2Ability(null);
    setFlexiblePlus1Ability(null);
    setFlexibleThreeAbilities([]);
    const sData = getRacialSkillData(race, firstSubrace);
    setCustomRacialSkills([]);
    // Prune class skills that conflict with new race's fixed skills
    setSelectedClassSkills(prev => prev.filter(s => !sData.fixedSkills.includes(s)));

    // Reset racial choices
    setSelectedRacialFeatId('');
    setRacialFeatSelections({});
    setSelectedRacialCantrip('');
    setSelectedRacialTools([]);
    setSelectedRacialWeapons([]);
    setSelectedDragonColor('Красный');
    setSelectedExtraLanguages([]);
    setSelectedRacialSize(race.choices?.sizeChoice?.[0] || race.size || 'Средний');
    const abilityOpt = race.choices?.cantripChoice && typeof race.choices.cantripChoice === 'object' ? race.choices.cantripChoice.abilityChoice?.[0] : undefined;
    setSelectedRacialSpellAbility(abilityOpt || 'ИНТ');
    setSelectedCustomFeatureOptionId(race.choices?.customFeatureChoice?.options?.[0]?.id || '');
  }, []);

  const handleSelectSubrace = useCallback((subrace: CompendiumSubrace) => {
    setSelectedSubraceId(subrace.id);
    if (!selectedRace) return;
    const cfg = getRacialBonusConfig(selectedRace, subrace);
    if (cfg.hasCustomBonus) {
      setCustomRacialBonuses(cfg.availableAbilities.slice(0, cfg.choiceCount));
    } else {
      setCustomRacialBonuses([]);
    }
    setFlexibleASIMode('two_plus_one');
    setFlexiblePlus2Ability(null);
    setFlexiblePlus1Ability(null);
    setFlexibleThreeAbilities([]);
    const sData = getRacialSkillData(selectedRace, subrace);
    setCustomRacialSkills([]);
    setSelectedClassSkills(prev => prev.filter(s => !sData.fixedSkills.includes(s)));

    // Reset racial choices on subrace switch
    setSelectedRacialFeatId('');
    setRacialFeatSelections({});
    setSelectedRacialCantrip('');
    setSelectedRacialTools([]);
    setSelectedRacialWeapons([]);
    setSelectedDragonColor('Красный');
    setSelectedExtraLanguages([]);
    setSelectedRacialSize(subrace.choices?.sizeChoice?.[0] || selectedRace.choices?.sizeChoice?.[0] || selectedRace.size || 'Средний');
    const abilityOpt = (subrace.choices?.cantripChoice && typeof subrace.choices.cantripChoice === 'object' ? subrace.choices.cantripChoice.abilityChoice?.[0] : undefined) ||
                       (selectedRace.choices?.cantripChoice && typeof selectedRace.choices.cantripChoice === 'object' ? selectedRace.choices.cantripChoice.abilityChoice?.[0] : undefined);
    setSelectedRacialSpellAbility(abilityOpt || 'ИНТ');
    setSelectedCustomFeatureOptionId(subrace.choices?.customFeatureChoice?.options?.[0]?.id || selectedRace.choices?.customFeatureChoice?.options?.[0]?.id || '');
  }, [selectedRace]);

  // Toggle extra racial language (with strict limit enforcement)
  const handleToggleExtraLanguage = useCallback((lang: string) => {
    if (baseRaceLanguages.includes(lang)) return;
    setSelectedExtraLanguages(prev => {
      if (prev.includes(lang)) {
        return prev.filter(l => l !== lang);
      }
      const maxCount = racialChoicesConfig?.extraLanguageCount || 0;
      if (prev.length >= maxCount) {
        return prev;
      }
      return [...prev, lang];
    });
  }, [baseRaceLanguages, racialChoicesConfig]);

  // Languages known before background selection
  const languagesKnownBeforeBackground = useMemo(() => {
    const set = new Set<string>();
    for (const l of baseRaceLanguages) set.add(l);
    for (const l of selectedExtraLanguages) set.add(l);
    for (const l of backgroundLangConfig.fixedLanguages) set.add(l);
    if (classChoicesConfig?.needsDraconicAncestor) set.add('Драконий');
    if (racialChoicesConfig?.needsFeat) {
      for (const l of racialFeatSelections.languages || []) set.add(l);
      for (const l of selectedRacialFeatChoicesConfig?.autoGrants?.languages || []) set.add(l);
    }
    return set;
  }, [
    baseRaceLanguages,
    selectedExtraLanguages,
    backgroundLangConfig.fixedLanguages,
    classChoicesConfig?.needsDraconicAncestor,
    racialChoicesConfig?.needsFeat,
    racialFeatSelections.languages,
    selectedRacialFeatChoicesConfig?.autoGrants?.languages,
  ]);

  useEffect(() => {
    setSelectedBackgroundLanguages(prev => {
      const filtered = prev.filter(l => !languagesKnownBeforeBackground.has(l));
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [languagesKnownBeforeBackground]);

  // Toggle background language choice (with strict limit enforcement)
  const handleToggleBackgroundLanguage = useCallback((lang: string) => {
    if (languagesKnownBeforeBackground.has(lang)) return;
    setSelectedBackgroundLanguages(prev => {
      if (prev.includes(lang)) {
        return prev.filter(l => l !== lang);
      }
      if (prev.length >= backgroundLangConfig.choiceCount) {
        return prev;
      }
      return [...prev, lang];
    });
  }, [languagesKnownBeforeBackground, backgroundLangConfig.choiceCount]);

  // On selecting class: initialize default recommended skills and scores
  const handleSelectClass = useCallback((cls: CompendiumClass) => {
    setSelectedClassId(cls.id);
    if (cls.subclassLevel === 1 && cls.subclasses && cls.subclasses.length > 0) {
      setSelectedSubclassId(cls.subclasses[0].id);
    } else {
      setSelectedSubclassId('');
    }
    const cfg = getClassSkillConfig(cls.name);

    // Filter out skills already given by race
    const availableRec = cfg.recommendedSkills.filter(s => !finalRacialSkills.includes(s));
    const chosenClassSkills = availableRec.slice(0, cfg.skillChoices);
    setSelectedClassSkills(chosenClassSkills);

    // Initialize defaults for class choices
    setSelectedFightingStyle('defense');
    setSelectedFavoredEnemy('Звери');
    setSelectedFavoredTerrain('Лес');
    setSelectedSorcererDragon('Красный');
    setSelectedDivineAffinity('good');
    setSelectedGenieKind('dao');

    // For Rogue: auto-suggest the first 2 class skills into selectedExpertise
    const normName = cls.name.toLowerCase();
    if (normName.includes('плут') || cls.id === 'rogue') {
      setSelectedExpertise(chosenClassSkills.slice(0, 2));
    } else {
      setSelectedExpertise([]);
    }

    // Reset starting equipment choices
    const defaultEqChoices: Record<number, number> = {};
    if (cls.startingEquipment?.choices) {
      cls.startingEquipment.choices.forEach((_, idx) => {
        defaultEqChoices[idx] = 0;
      });
    }
    setSelectedClassEquipmentChoices(defaultEqChoices);
    setSelectedCustomWeapons({});
    setActiveWeaponPickerKey(null);

    // Reset spells
    setSelectedCantrips([]);
    setSelectedSpells([]);

    // Update standard array preset if on standard method
    if (scoreMethod === 'standard' && cfg.template) {
      setBaseScores({ ...cfg.template.recommendedScores });
    }
  }, [finalRacialSkills, scoreMethod]);

  // Toggle class skill (with strict limit enforcement)
  const handleToggleClassSkill = useCallback((skill: string) => {
    // If skill is already granted by race, it's locked!
    if (finalRacialSkills.includes(skill)) return;

    setSelectedClassSkills(prev => {
      if (prev.includes(skill)) {
        // Also remove from expertise if it's no longer proficient
        setSelectedExpertise(ex => ex.filter(s => s !== skill || finalRacialSkills.includes(s)));
        return prev.filter(s => s !== skill);
      }
      if (prev.length >= classSkillConfig.skillChoices) {
        return prev; // Strict limit!
      }
      return [...prev, skill];
    });
  }, [finalRacialSkills, classSkillConfig]);

  // Toggle rogue expertise skill
  const handleToggleExpertise = useCallback((skill: string) => {
    setSelectedExpertise(prev => {
      if (prev.includes(skill)) {
        return prev.filter(s => s !== skill);
      }
      if (prev.length >= (classChoicesConfig?.expertiseCount || 2)) {
        return prev;
      }
      return [...prev, skill];
    });
  }, [classChoicesConfig]);

  // Toggle custom racial skill (for Half-Elf, Kenku, etc.)
  const handleToggleCustomRacialSkill = useCallback((skill: string) => {
    setCustomRacialSkills(prev => {
      if (prev.includes(skill)) return prev.filter(s => s !== skill);
      if (prev.length >= racialSkillData.choiceCount) return prev;
      return [...prev, skill];
    });
  }, [racialSkillData]);

  // Toggle custom racial ability bonus (for Half-Elf, Variant Human)
  const handleToggleCustomBonus = useCallback((ab: AbilityName) => {
    setCustomRacialBonuses(prev => {
      if (prev.includes(ab)) return prev.filter(a => a !== ab);
      if (prev.length >= racialBonusConfig.choiceCount) return prev;
      return [...prev, ab];
    });
  }, [racialBonusConfig]);

  // Select flexible +2 ability for lineage
  const handleSelectFlexiblePlus2 = useCallback((ab: AbilityName) => {
    setFlexiblePlus2Ability(ab);
    if (flexiblePlus1Ability === ab) {
      setFlexiblePlus1Ability(null);
    }
  }, [flexiblePlus1Ability]);

  // Select flexible +1 ability for lineage
  const handleSelectFlexiblePlus1 = useCallback((ab: AbilityName) => {
    if (ab === flexiblePlus2Ability) return;
    setFlexiblePlus1Ability(prev => (prev === ab ? null : ab));
  }, [flexiblePlus2Ability]);

  // Toggle flexible +1 abilities (for 3 different abilities mode)
  const handleToggleFlexibleThree = useCallback((ab: AbilityName) => {
    setFlexibleThreeAbilities(prev => {
      if (prev.includes(ab)) return prev.filter(a => a !== ab);
      if (prev.length >= 3) return prev;
      return [...prev, ab];
    });
  }, []);

  // Point Buy handlers
  const handlePointBuyChange = useCallback((ab: AbilityName, delta: number) => {
    setBaseScores(prev => {
      const current = prev[ab] || 8;
      const next = current + delta;
      if (next < 8 || next > 15) return prev;

      const currentCost = POINT_BUY_COST_TABLE[current] ?? 0;
      const nextCost = POINT_BUY_COST_TABLE[next] ?? 0;
      const costDiff = nextCost - currentCost;

      const currentSpent = calcPointBuyTotalSpent(prev);
      if (currentSpent + costDiff > POINT_BUY_BUDGET) return prev;

      return { ...prev, [ab]: next };
    });
  }, []);

  // Standard Array presets
  const handleApplyStandardPreset = useCallback(() => {
    const tmpl = classSkillConfig.template;
    if (tmpl) {
      setBaseScores({ ...tmpl.recommendedScores });
    } else {
      setBaseScores({ 'СИЛ': 15, 'ЛОВ': 14, 'ТЕЛ': 13, 'ИНТ': 10, 'МДР': 12, 'ХАР': 8 });
    }
  }, [classSkillConfig]);

  // Roll 4d6 for all stats
  const handleRollAllStats = useCallback(() => {
    const newResults: Record<AbilityName, any> = {} as any;
    const newScores: Record<AbilityName, number> = {} as any;
    for (const ab of ABILITY_NAMES) {
      const roll = roll4d6DropLowest();
      newResults[ab] = roll;
      newScores[ab] = roll.total;
    }
    setRollResults(newResults);
    setBaseScores(newScores);
  }, []);

  const handleRollSingleStat = useCallback((ab: AbilityName) => {
    const roll = roll4d6DropLowest();
    setRollResults(prev => ({ ...prev, [ab]: roll }));
    setBaseScores(prev => ({ ...prev, [ab]: roll.total }));
  }, []);

  // Spell toggling with strict limits (blocks already auto-granted spells/cantrips)
  const handleToggleCantrip = useCallback((spellName: string) => {
    if (alreadyGrantedCantripsSet.has(spellName.trim().toLowerCase())) return;
    setSelectedCantrips(prev => {
      if (prev.includes(spellName)) return prev.filter(s => s !== spellName);
      if (prev.length >= spellLimits.cantripsLimit) return prev;
      return [...prev, spellName];
    });
  }, [spellLimits, alreadyGrantedCantripsSet]);

  const handleToggleSpell = useCallback((spellName: string) => {
    if (alreadyGrantedSpellsSet.has(spellName.trim().toLowerCase())) return;
    setSelectedSpells(prev => {
      if (prev.includes(spellName)) return prev.filter(s => s !== spellName);
      if (prev.length >= spellLimits.spellsLimit) return prev;
      return [...prev, spellName];
    });
  }, [spellLimits, alreadyGrantedSpellsSet]);

  // Validation before advancing to next step
  const validateStep = (step: number): { valid: boolean; error?: string } => {
    if (step === 1) {
      if (!selectedRaceId) {
        return { valid: false, error: 'Пожалуйста, сначала выберите расу персонажа.' };
      }
      if (!charName.trim()) {
        return { valid: false, error: 'Пожалуйста, введите имя персонажа или воспользуйтесь генератором 🎲.' };
      }
      if (racialBonusConfig.hasCustomBonus) {
        if (racialBonusConfig.isFlexibleASI) {
          if (flexibleASIMode === 'two_plus_one') {
            if (!flexiblePlus2Ability || !flexiblePlus1Ability) {
              return { valid: false, error: 'Пожалуйста, выберите характеристики для бонусов (+2 к одной и +1 к другой).' };
            }
            if (flexiblePlus2Ability === flexiblePlus1Ability) {
              return { valid: false, error: 'Бонусы +2 и +1 должны быть назначены к разным характеристикам.' };
            }
          } else {
            if (flexibleThreeAbilities.length < 3) {
              return { valid: false, error: 'Пожалуйста, выберите 3 разные характеристики для бонуса +1 к каждой.' };
            }
            if (new Set(flexibleThreeAbilities).size !== 3) {
              return { valid: false, error: 'Характеристики для бонуса +1 не должны повторяться.' };
            }
          }
        } else {
          if (customRacialBonuses.length < racialBonusConfig.choiceCount) {
            return { valid: false, error: `Пожалуйста, выберите ${racialBonusConfig.choiceCount} характеристики для расового бонуса.` };
          }
          if (new Set(customRacialBonuses).size !== customRacialBonuses.length) {
            return { valid: false, error: 'Расовые бонусы должны быть назначены к разным характеристикам.' };
          }
        }
      }
      if (racialSkillData.choiceCount > 0) {
        if (customRacialSkills.length < racialSkillData.choiceCount) {
          return { valid: false, error: `Пожалуйста, выберите ${racialSkillData.choiceCount} расовых навыка.` };
        }
        if (new Set(customRacialSkills).size !== customRacialSkills.length) {
          return { valid: false, error: 'Расовые навыки не могут повторяться.' };
        }
      }
      if (racialChoicesConfig?.needsFeat && !selectedRacialFeatId) {
        return { valid: false, error: 'Пожалуйста, выберите стартовую черту (Feat).' };
      }
      if (racialChoicesConfig?.needsFeat && selectedRacialFeat) {
        const step1Prereq = checkFeatPrerequisites(selectedRacialFeat, {
          level: 1,
          race: selectedRace?.name,
          subrace: selectedSubrace?.name,
          existingFeatNames: [],
        });
        if (!step1Prereq.satisfied) {
          return {
            valid: false,
            error: `Стартовая черта «${selectedRacialFeat.name}»: ${step1Prereq.unmetReason || 'требования не выполнены'}.`
          };
        }
        const featValidation = validateFeatChoices(
          selectedRacialFeat,
          selectedRacialFeatChoicesConfig,
          racialFeatSelections,
          { proficientSkills: baseRacialSkills }
        );
        if (!featValidation.valid) {
          return {
            valid: false,
            error: featValidation.missing[0] || 'Пожалуйста, завершите выбор параметров для стартовой черты.'
          };
        }
      }
      if (racialChoicesConfig?.needsCantrip && !selectedRacialCantrip) {
        return { valid: false, error: 'Пожалуйста, выберите дополнительный расовый заговор.' };
      }
      if (racialChoicesConfig?.needsTool && selectedRacialTools.length < (racialChoicesConfig.toolCount || 1)) {
        const needCount = racialChoicesConfig.toolCount || 1;
        return {
          valid: false,
          error:
            needCount > 1
              ? `Пожалуйста, выберите ${needCount} инструмента (выбрано: ${selectedRacialTools.length}).`
              : 'Пожалуйста, выберите владение инструментом.'
        };
      }
      if (racialChoicesConfig?.needsWeaponProf && selectedRacialWeapons.length < (racialChoicesConfig.weaponProfConfig?.count || 1)) {
        const needCount = racialChoicesConfig.weaponProfConfig?.count || 1;
        return {
          valid: false,
          error: `Пожалуйста, выберите ${needCount} вида оружия для расового владения (выбрано: ${selectedRacialWeapons.length}).`
        };
      }
      if (racialChoicesConfig?.needsDragonColor && !selectedDragonColor) {
        return { valid: false, error: 'Пожалуйста, выберите драконье наследие.' };
      }
      if (racialChoicesConfig?.needsCustomFeature && !selectedCustomFeatureOptionId) {
        return { valid: false, error: `Пожалуйста, сделайте выбор для «${racialChoicesConfig.customFeature?.featureName || 'особенности расы'}».` };
      }
      if (racialChoicesConfig && selectedExtraLanguages.length < racialChoicesConfig.extraLanguageCount) {
        return { valid: false, error: `Пожалуйста, выберите ещё ${racialChoicesConfig.extraLanguageCount - selectedExtraLanguages.length} доп. язык(а).` };
      }
      return { valid: true };
    }
    if (step === 2) {
      if (selectedClass.subclassLevel === 1 && !selectedSubclass) {
        return {
          valid: false,
          error: `Для класса «${selectedClass.name}» необходимо выбрать архетип (${selectedClass.subclassTitle || 'Подкласс'}) на 1-м уровне.`
        };
      }
      if (selectedClassSkills.length < classSkillConfig.skillChoices) {
        return {
          valid: false,
          error: `Вам необходимо выбрать ещё ${classSkillConfig.skillChoices - selectedClassSkills.length} навыка от класса.`
        };
      }
      const overlap = selectedClassSkills.find(s => finalRacialSkills.includes(s));
      if (overlap) {
        return {
          valid: false,
          error: `Навык «${overlap}» уже получен от расы. Пожалуйста, выберите другой навык класса.`
        };
      }
      if (classChoicesConfig.needsFightingStyle && !selectedFightingStyle) {
        return { valid: false, error: 'Пожалуйста, выберите боевой стиль воина.' };
      }
      if (classChoicesConfig.needsExpertise) {
        const validExpertise = selectedExpertise.filter(s => availableExpertiseSkills.includes(s));
        if (validExpertise.length < classChoicesConfig.expertiseCount) {
          return { valid: false, error: `Пожалуйста, выберите ${classChoicesConfig.expertiseCount} навыка для экспертизы плута.` };
        }
      }
      if (classChoicesConfig.needsDivineAffinity && !selectedDivineAffinity) {
        return { valid: false, error: 'Пожалуйста, выберите мировоззренческий источник силы (Божественная душа).' };
      }
      if (classChoicesConfig.needsFavoredEnemy && !selectedFavoredEnemy) {
        return { valid: false, error: 'Пожалуйста, выберите избранного врага следопыта.' };
      }
      if (classChoicesConfig.needsFavoredTerrain && !selectedFavoredTerrain) {
        return { valid: false, error: 'Пожалуйста, выберите любимую местность следопыта.' };
      }
      if (classChoicesConfig.needsWarlockPatron && !selectedSubclassId) {
        return { valid: false, error: 'Пожалуйста, выберите покровителя колдуна (подкласс 1-го уровня).' };
      }
      if (classChoicesConfig.needsGenieKind && !selectedGenieKind) {
        return { valid: false, error: 'Пожалуйста, выберите вид джинна-покровителя (Дао, Джинни, Ифрит или Марид).' };
      }
      if (racialChoicesConfig?.needsFeat && selectedRacialFeat) {
        const step2Prereq = checkFeatPrerequisites(selectedRacialFeat, {
          level: 1,
          race: selectedRace?.name,
          subrace: selectedSubrace?.name,
          className: selectedClass.name,
          armorProficiencies: [selectedClass.armorWeaponProfs || ''],
          canCastSpells: spellLimits.isCaster || Boolean(racialChoicesConfig?.needsCantrip),
          existingFeatNames: [],
        });
        if (!step2Prereq.satisfied) {
          return {
            valid: false,
            error: `Стартовая черта «${selectedRacialFeat.name}» несовместима с классом «${selectedClass.name}»: ${step2Prereq.unmetReason || 'требования не выполнены'}.`
          };
        }
      }
      return { valid: true };
    }
    if (step === 3) {
      if (!backgroundSkillResolution.isValid) {
        return { valid: false, error: backgroundSkillResolution.error || 'Пожалуйста, завершите настройку навыков предыстории.' };
      }
      if (backgroundLangConfig.needsChoice && selectedBackgroundLanguages.length < backgroundLangConfig.choiceCount) {
        return {
          valid: false,
          error: `Пожалуйста, выберите ещё ${backgroundLangConfig.choiceCount - selectedBackgroundLanguages.length} язык(а) от предыстории.`
        };
      }
      return { valid: true };
    }
    if (step === 4) {
      if (scoreMethod === 'point-buy') {
        const spent = calcPointBuyTotalSpent(baseScores);
        if (Number.isNaN(spent)) {
          return { valid: false, error: 'В методе Point Buy все характеристики должны быть в диапазоне от 8 до 15.' };
        }
        if (spent > POINT_BUY_BUDGET) {
          return { valid: false, error: `Превышен лимит очков Point Buy! Потрачено: ${spent} из ${POINT_BUY_BUDGET}.` };
        }
        if (spent < POINT_BUY_BUDGET) {
          return { valid: false, error: `У вас осталось ${POINT_BUY_BUDGET - spent} непотраченных очков Point Buy. Распределите их перед переходом.` };
        }
      } else if (scoreMethod === 'standard') {
        const stdRes = validateStandardArray(baseScores);
        if (!stdRes.valid) return stdRes;
      } else if (scoreMethod === 'roll') {
        for (const ab of ABILITY_NAMES) {
          if (!rollResults[ab]) {
            return { valid: false, error: `Пожалуйста, бросьте кубики для характеристики «${ABILITY_FULL[ab]}» (${ab}).` };
          }
        }
      }
      if (racialChoicesConfig?.needsFeat && selectedRacialFeat) {
        const preFeatStats: Record<AbilityName, number> = {
          'СИЛ': (finalAbilityScores.totals['СИЛ'] || 10) - (selectedRacialFeatAbilityBonus === 'СИЛ' ? 1 : 0),
          'ЛОВ': (finalAbilityScores.totals['ЛОВ'] || 10) - (selectedRacialFeatAbilityBonus === 'ЛОВ' ? 1 : 0),
          'ТЕЛ': (finalAbilityScores.totals['ТЕЛ'] || 10) - (selectedRacialFeatAbilityBonus === 'ТЕЛ' ? 1 : 0),
          'ИНТ': (finalAbilityScores.totals['ИНТ'] || 10) - (selectedRacialFeatAbilityBonus === 'ИНТ' ? 1 : 0),
          'МДР': (finalAbilityScores.totals['МДР'] || 10) - (selectedRacialFeatAbilityBonus === 'МДР' ? 1 : 0),
          'ХАР': (finalAbilityScores.totals['ХАР'] || 10) - (selectedRacialFeatAbilityBonus === 'ХАР' ? 1 : 0),
        };
        const step4Prereq = checkFeatPrerequisites(selectedRacialFeat, {
          stats: preFeatStats,
          level: 1,
          race: selectedRace?.name,
          subrace: selectedSubrace?.name,
          className: selectedClass.name,
          armorProficiencies: [selectedClass.armorWeaponProfs || ''],
          canCastSpells: spellLimits.isCaster || Boolean(racialChoicesConfig?.needsCantrip),
          background: selectedBackground.name,
          existingFeatNames: [],
        });
        if (!step4Prereq.satisfied) {
          return {
            valid: false,
            error: `Стартовая черта «${selectedRacialFeat.name}»: ${step4Prereq.unmetReason || 'требования не выполнены'}.`
          };
        }
      }
      return { valid: true };
    }
    if (step === 5) {
      if (spellLimits.isCaster) {
        if (selectedCantrips.length !== spellLimits.cantripsLimit) {
          return { valid: false, error: `Пожалуйста, выберите ровно ${spellLimits.cantripsLimit} заговора (выбрано: ${selectedCantrips.length}).` };
        }
        const dupCantrip = selectedCantrips.find(c => alreadyGrantedCantripsSet.has(c.trim().toLowerCase()));
        if (dupCantrip) {
          return { valid: false, error: `Заговор «${dupCantrip}» уже получен автоматически от расы, подкласса или черты.` };
        }
        if (selectedSpells.length !== spellLimits.spellsLimit) {
          return { valid: false, error: `Пожалуйста, выберите ровно ${spellLimits.spellsLimit} заклинаний 1-го уровня (выбрано: ${selectedSpells.length}).` };
        }
        const dupSpell = selectedSpells.find(s => alreadyGrantedSpellsSet.has(s.trim().toLowerCase()));
        if (dupSpell) {
          return { valid: false, error: `Заклинание «${dupSpell}» уже получено автоматически от подкласса или черты.` };
        }
      }
      return { valid: true };
    }
    return { valid: true };
  };

  // Safe navigation checker across step buttons
  const canNavigateTo = (targetStep: number): boolean => {
    if (targetStep <= currentStep) return true;
    for (let s = 1; s < targetStep; s++) {
      if (s === 5 && !spellLimits.isCaster) continue;
      if (!validateStep(s).valid) return false;
    }
    return true;
  };

  const handleNext = () => {
    const v = validateStep(currentStep);
    if (!v.valid) {
      setStepError(v.error || 'Заполните обязательные поля');
      return;
    }
    setStepError(null);

    // If step 4 and class is not caster, skip step 5 directly to step 6
    if (currentStep === 4 && !spellLimits.isCaster) {
      setCurrentStep(6);
    } else {
      setCurrentStep(prev => Math.min(6, prev + 1));
    }
  };

  const handlePrev = () => {
    setStepError(null);
    if (currentStep === 6 && !spellLimits.isCaster) {
      setCurrentStep(4);
    } else {
      setCurrentStep(prev => Math.max(1, prev - 1));
    }
  };

  // ── Build Final Character Data ──

  const handleFinish = () => {
    // 1. Comprehensive validation of all preceding steps
    for (let s = 1; s <= 5; s++) {
      if (s === 5 && !spellLimits.isCaster) continue;
      const v = validateStep(s);
      if (!v.valid) {
        setCurrentStep(s);
        setStepError(v.error || 'Заполните обязательные поля перед завершением');
        return;
      }
    }

    const tmpl = classSkillConfig.template;
    const strMod = finalAbilityScores.mods['СИЛ'];
    const dexMod = finalAbilityScores.mods['ЛОВ'];
    const conMod = finalAbilityScores.mods['ТЕЛ'];
    const intMod = finalAbilityScores.mods['ИНТ'];
    const wisMod = finalAbilityScores.mods['МДР'];

    // Hill Dwarf (+1), Draconic Sorcerer (+1), Tough feat (+2 at L1)
    const isHillDwarf = selectedSubraceId.includes('hill') || selectedSubrace?.name.toLowerCase().includes('холмов');
    const racialHpBonus = isHillDwarf ? 1 : 0;
    const isDraconicSorcerer = classChoicesConfig.needsDraconicAncestor;
    const draconicHpBonus = isDraconicSorcerer ? 1 : 0;
    const toughHpBonus = isToughRacialFeat ? 2 : 0;
    const hpMax = Math.max(1, classSkillConfig.hitDieSize + conMod + racialHpBonus + draconicHpBonus + toughHpBonus);

    // Armor and Shield detection (reacts dynamically to user-chosen starting equipment)
    let equippedArmor = '';
    let equippedShield = false;
    const eqSource = (classEquipmentSummary || tmpl?.equipment || selectedClass.equipmentDefault || '').toLowerCase().replace(/ё/g, 'е');
    const isTortleRace = /тортл|tortle/i.test(selectedRace?.name || '');
    equippedArmor = isTortleRace ? '' :
                    eqSource.includes('кольчуга') ? 'Кольчуга' :
                    eqSource.includes('чешуйчат') ? 'Чешуйчатый доспех' :
                    eqSource.includes('проклепан') ? 'Проклепанный кожаный доспех' :
                    eqSource.includes('кожан') ? 'Кожаный доспех' : '';
    equippedShield = eqSource.includes('щит');

    const featApp = selectedRacialFeatApp;

    // Saving throws map
    const savingThrowProficiencies: Record<AbilityName, boolean> = {
      'СИЛ': false, 'ЛОВ': false, 'ТЕЛ': false, 'ИНТ': false, 'МДР': false, 'ХАР': false
    };
    for (const ab of classSkillConfig.savingThrowProfs) {
      savingThrowProficiencies[ab] = true;
    }
    for (const ab of featApp?.savingThrowProfs || []) {
      savingThrowProficiencies[ab] = true;
    }

    // Skill proficiencies map
    const skillProficiencies: Record<string, boolean> = {};
    const combinedSkillProfs = new Set([...allProficientSkills, ...(featApp?.skillProfs || [])]);
    for (const s of ALL_SKILLS) {
      skillProficiencies[s] = combinedSkillProfs.has(s);
    }

    // Skill expertise map
    const skillExpertise: Record<string, boolean> = {};
    const combinedExpertise = new Set([...selectedExpertise, ...(featApp?.skillExpertise || [])]);
    for (const s of ALL_SKILLS) {
      skillExpertise[s] = combinedExpertise.has(s);
    }

    // Starting gold
    const startingGold = (selectedBackground.startingGold || 10);

    // Languages: Base Race languages + Selected Extra languages + Background languages (+ Draconic + Feat languages)
    const baseLangs = (selectedRace?.languages || []).filter(l => !l.toLowerCase().includes('выбор'));
    const bgLangs = backgroundLangConfig.needsChoice
      ? [...backgroundLangConfig.fixedLanguages, ...selectedBackgroundLanguages]
      : (selectedBackground.languages || []).filter(l => !l.toLowerCase().includes('выбор'));
    const languagesList = Array.from(new Set([
      ...baseLangs,
      ...selectedExtraLanguages,
      ...bgLangs,
      ...(classChoicesConfig.needsDraconicAncestor ? ['Драконий'] : []),
      ...(featApp?.languages || []),
    ]));
    const toolsList: string[] = Array.from(new Set([
      ...(selectedBackground.toolProficiencies || []),
      ...(racialChoicesConfig?.needsTool ? selectedRacialTools : []),
      ...(featApp?.tools || []),
    ]));
    const featExtraProfLines: string[] = [];
    if (racialChoicesConfig?.needsWeaponProf && selectedRacialWeapons.length > 0) {
      featExtraProfLines.push(`Оружие (раса): ${selectedRacialWeapons.join(', ')}`);
    }
    if (featApp && featApp.weapons.length > 0) {
      featExtraProfLines.push(`Оружие (черта): ${featApp.weapons.join(', ')}`);
    }
    if (featApp && featApp.otherProficiencies.length > 0) {
      featExtraProfLines.push(`Владения черты: ${featApp.otherProficiencies.join(', ')}`);
    }
    const baseProfText = `Языки: ${languagesList.join(', ')}\nВладение доспехами и оружием: ${classSkillConfig.template?.armorWeaponProfs || selectedClass.armorWeaponProfs}\nВладение инструментами: ${toolsList.join(', ') || 'Нет'}`;
    const languagesText = featExtraProfLines.length > 0
      ? `${baseProfText}\n${featExtraProfLines.join('\n')}`
      : baseProfText;

    // Features & Traits list
    const traitsList: any[] = [];
    const featureTextLines: string[] = [];

    // Racial traits
    for (const t of (selectedRace?.traits || [])) {
      traitsList.push({
        id: `race-${t.name}`,
        name: t.name,
        source: selectedRace?.name || '',
        summary: t.description.slice(0, 90) + '…',
        description: t.description
      });
      featureTextLines.push(`[${selectedRace?.name || ''}] ${t.name}: ${t.description}`);
    }
    if (selectedSubrace?.traits) {
      for (const t of selectedSubrace.traits) {
        traitsList.push({
          id: `subrace-${t.name}`,
          name: t.name,
          source: selectedSubrace.name,
          summary: t.description.slice(0, 90) + '…',
          description: t.description
        });
        featureTextLines.push(`[${selectedSubrace.name}] ${t.name}: ${t.description}`);
      }
    }

    // Draconic Ancestry trait (Dragonborn)
    if (racialChoicesConfig?.needsDragonColor && selectedDragonAncestry) {
      traitsList.push({
        id: 'race-dragon-ancestry',
        name: `Драконье наследие: ${selectedDragonAncestry.color}`,
        source: selectedRace?.name || 'Драконорождённый',
        summary: selectedDragonAncestry.description,
        description: `Вид дракона: ${selectedDragonAncestry.color}. Тип урона: ${selectedDragonAncestry.damageType}. Оружие дыхания: ${selectedDragonAncestry.breathShape} (спасбросок ${selectedDragonAncestry.saveAbility}). Сопротивление урону: ${selectedDragonAncestry.damageType}.`
      });
      featureTextLines.push(`[Драконье наследие] ${selectedDragonAncestry.color}: урон ${selectedDragonAncestry.damageType}, дыхание ${selectedDragonAncestry.breathShape} (спасбросок ${selectedDragonAncestry.saveAbility}).`);
    }

    // Racial Feat trait (Variant Human, Custom Lineage)
    if (racialChoicesConfig?.needsFeat && selectedRacialFeat && featApp) {
      traitsList.push({
        id: `feat-${selectedRacialFeat.id}`,
        canonicalId: selectedRacialFeat.id,
        kind: 'feat',
        name: `Черта: ${selectedRacialFeat.name}${featApp.traitTitleSuffix}`,
        source: selectedRace?.name || 'Раса',
        summary: selectedRacialFeat.summary,
        description: selectedRacialFeat.description + featApp.detailsAppendix,
      });
      traitsList.push(...featApp.extraTraits);
      featureTextLines.push(
        `[Черта] ${selectedRacialFeat.name}${featApp.traitTitleSuffix}: ${selectedRacialFeat.description}${featApp.detailsAppendix}`
      );
    }

    // Racial Cantrip trait (High Elf, Kobold MPMM, etc. — dynamic race/ability)
    if (racialChoicesConfig?.needsCantrip && selectedRacialCantrip) {
      const cantripSource = selectedSubrace?.name || selectedRace?.name || 'Раса';
      const cantripAbility =
        racialChoicesConfig.cantripConfig?.abilityChoice && racialChoicesConfig.cantripConfig.abilityChoice.length > 0
          ? selectedRacialSpellAbility
          : 'ИНТ';
      const cantripAbilityFull = ABILITY_FULL[cantripAbility] || cantripAbility;
      traitsList.push({
        id: 'race-cantrip',
        name: `Расовый заговор (${cantripSource}): ${selectedRacialCantrip}`,
        source: cantripSource,
        summary: `Дополнительный расовый заговор: ${selectedRacialCantrip} (базовая характеристика — ${cantripAbilityFull}).`,
        description: `Вы знаете дополнительный заговор от расы «${cantripSource}»: ${selectedRacialCantrip}. Базовой характеристикой для его использования является ${cantripAbilityFull}.`
      });
      featureTextLines.push(`[Расовый заговор: ${cantripSource}] ${selectedRacialCantrip} (${cantripAbility})`);
    }

    // Racial Tool trait(s) (Dwarf, Autognome, etc.)
    if (racialChoicesConfig?.needsTool && selectedRacialTools.length > 0) {
      const toolSource = selectedSubrace?.name || selectedRace?.name || 'Раса';
      const toolsJoined = selectedRacialTools.join(', ');
      traitsList.push({
        id: 'race-tool-proficiency',
        name: `Владение инструментами: ${toolsJoined}`,
        source: toolSource,
        summary: `Владение инструментами (${toolsJoined}).`,
        description: `Вы получаете владение инструментами на ваш выбор: ${toolsJoined}.`
      });
      featureTextLines.push(`[Расовые инструменты: ${toolSource}] ${toolsJoined}`);
    }

    // Racial Weapon proficiency trait(s)
    if (racialChoicesConfig?.needsWeaponProf && selectedRacialWeapons.length > 0) {
      const weapSource = selectedSubrace?.name || selectedRace?.name || 'Раса';
      const weapsJoined = selectedRacialWeapons.join(', ');
      traitsList.push({
        id: 'race-weapon-proficiency',
        name: `Владение оружием: ${weapsJoined}`,
        source: weapSource,
        summary: `Владение оружием (${weapsJoined}).`,
        description: `Вы получаете владение выбранным оружием: ${weapsJoined}.`
      });
      featureTextLines.push(`[Расовое оружие: ${weapSource}] ${weapsJoined}`);
    }

    // Class 1st level features (full texts from CLASS_PROGRESSION instead of truncated featuresAt1)
    const level1ClassFeatures = getClassFeaturesForLevel(selectedClass.name, 1);
    if (level1ClassFeatures.length > 0) {
      for (const f of level1ClassFeatures) {
        traitsList.push({
          id: `class-1-${f.name}`,
          name: f.name,
          source: `${selectedClass.name} (1 ур.)`,
          summary: f.description.slice(0, 90) + (f.description.length > 90 ? '…' : ''),
          description: f.description
        });
        featureTextLines.push(`[${selectedClass.name}] 1 ур. — ${f.name}: ${f.description}`);
      }
    } else if (selectedClass.featuresAt1) {
      traitsList.push({
        id: `class-${selectedClass.name}`,
        name: 'Классовые особенности 1-го уровня',
        source: selectedClass.name,
        summary: selectedClass.featuresAt1.slice(0, 90),
        description: selectedClass.featuresAt1
      });
      featureTextLines.push(`[${selectedClass.name}] 1 ур.:\n${selectedClass.featuresAt1}`);
    }

    // Subclass 1st level features (for classes choosing subclass at level 1)
    if (selectedClass.subclassLevel === 1 && selectedSubclass) {
      const subFeatures = selectedSubclass.features.filter(f => f.level <= 1);
      for (const f of subFeatures) {
        traitsList.push({
          id: `subclass-${f.name}`,
          name: f.name,
          source: `Подкласс: ${selectedSubclass.name}`,
          summary: f.description.slice(0, 90) + '…',
          description: f.description
        });
        featureTextLines.push(`[${selectedSubclass.name}] 1 ур. — ${f.name}: ${f.description}`);
      }
    }

    // Fighting Style trait (Fighter)
    if (classChoicesConfig.needsFightingStyle && selectedFightingStyle) {
      const fs = FIGHTING_STYLES.find(f => f.id === selectedFightingStyle);
      if (fs) {
        traitsList.push({
          id: `class-fighting-style-${fs.id}`,
          canonicalId: `fighting-style-${fs.id}`,
          kind: 'fighting-style',
          name: `Боевой стиль: ${fs.name}`,
          source: selectedClass.name,
          summary: fs.description,
          description: `${fs.name} (${fs.nameEn}): ${fs.description}`
        });
        featureTextLines.push(`[Боевой стиль] ${fs.name} (${fs.nameEn}): ${fs.description}`);
      }
    }

    // Rogue Expertise trait
    if (classChoicesConfig.needsExpertise && selectedExpertise.length > 0) {
      traitsList.push({
        id: 'rogue-expertise',
        name: `Компетентность: ${selectedExpertise.join(', ')}`,
        source: selectedClass.name,
        summary: `Бонус мастерства удваивается для проверок навыков: ${selectedExpertise.join(', ')}.`,
        description: `На 1-м уровне выберите два ваших навыка, в которых вы владеете мастерством. Ваш бонус мастерства удваивается для всех проверок характеристик, использующих любое из выбранных владений.`
      });
      featureTextLines.push(`[Компетентность] Бонус мастерства удваивается для навыков: ${selectedExpertise.join(', ')}.`);
    }

    // Ranger Favored Enemy & Favored Terrain
    if (classChoicesConfig.needsFavoredEnemy && selectedFavoredEnemy) {
      traitsList.push({
        id: 'ranger-favored-enemy',
        name: `Избранный враг: ${selectedFavoredEnemy}`,
        source: selectedClass.name,
        summary: `Избранный враг — ${selectedFavoredEnemy}. Преимущество на проверки Выживания и Интеллекта.`,
        description: `Вы обладаете значительным опытом изучения, выслеживания и охоты на определенный вид врагов: ${selectedFavoredEnemy}. Вы совершаете с преимуществом проверки Мудрости (Выживание) при выслеживании избранных врагов, а также проверки Интеллекта при вспоминании информации о них.`
      });
      featureTextLines.push(`[Избранный враг] ${selectedFavoredEnemy}: преимущество на выслеживание (Выживание) и знания (Интеллект).`);
    }

    if (classChoicesConfig.needsFavoredTerrain && selectedFavoredTerrain) {
      traitsList.push({
        id: 'ranger-favored-terrain',
        name: `Любимая местность: ${selectedFavoredTerrain}`,
        source: selectedClass.name,
        summary: `Естественный исследователь — ${selectedFavoredTerrain}. Сложная местность не замедляет группу.`,
        description: `Вы отлично ориентируетесь в местности типа «${selectedFavoredTerrain}». Передвижение по труднопроходимой местности не замедляет вашу группу при путешествии длительностью от 1 часа. Ваша группа не может заблудиться, если только не задействована магия.`
      });
      featureTextLines.push(`[Естественный исследователь] ${selectedFavoredTerrain}: группа не замедляется сложной местностью, невозможно немагически заблудиться.`);
    }

    // Sorcerer Draconic Ancestor
    if (classChoicesConfig.needsDraconicAncestor && selectedSorcererDragonAncestry) {
      traitsList.push({
        id: 'sorcerer-draconic-ancestor',
        name: `Драконий предок: ${selectedSorcererDragonAncestry.color}`,
        source: `Чародей (${selectedSubclass?.name || 'Драконья кровь'})`,
        summary: `Драконья кровь: ${selectedSorcererDragonAncestry.color} (урон: ${selectedSorcererDragonAncestry.damageType}). +1 хит за уровень, КД 13 + ЛОВ.`,
        description: `Вид дракона: ${selectedSorcererDragonAncestry.color}. Тип урона: ${selectedSorcererDragonAncestry.damageType}. Вы говорите, читаете и пишете на драконьем языке. Кроме того, всякий раз, когда вы совершаете проверку Харизмы при взаимодействии с драконами, ваш бонус мастерства удваивается. Максимум ваших хитов увеличивается на 1 за каждый уровень в этом классе, а пока вы без доспехов, базовый КД равен 13 + модификатор Ловкости.`
      });
      featureTextLines.push(`[Драконий предок] ${selectedSorcererDragonAncestry.color} (урон: ${selectedSorcererDragonAncestry.damageType}). Максимум хитов +1, базовый КД 13 + ЛОВ.`);
    }

    // Sorcerer Divine Soul Affinity (Level 1)
    if (classChoicesConfig.needsDivineAffinity && selectedDivineAffinity) {
      const opt = DIVINE_AFFINITY_OPTIONS.find(o => o.id === selectedDivineAffinity);
      if (opt) {
        traitsList.push({
          id: `divine-affinity-${opt.id}`,
          name: `Божественное проявление: ${opt.name}`,
          source: `Чародей (${selectedSubclass?.name || 'Божественная душа'})`,
          summary: `Мировоззрение: ${opt.name}. Дополнительное заклинание: ${opt.spell}.`,
          description: `Божественное проявление (${opt.name}): ${opt.description}`
        });
        featureTextLines.push(`[Божественное проявление] ${opt.name} — дополнительное заклинание: ${opt.spell}.`);
      }
    }

    // Warlock choices and features
    const isWarlockClass = selectedClass.name.toLowerCase().includes('колдун') || selectedClass.id === 'warlock';
    const isCelestialWarlock = isWarlockClass && (selectedSubclassId.includes('celestial') || (selectedSubclass?.name || '').toLowerCase().includes('небожитель'));
    const isUndyingWarlock = isWarlockClass && (selectedSubclassId.includes('undying') || (selectedSubclass?.name || '').toLowerCase().includes('бессмертный'));

    if (isWarlockClass && classChoicesConfig.needsGenieKind && selectedGenieKind) {
      const genieData = GENIE_KINDS[selectedGenieKind] || GENIE_KINDS.dao;
      const allGenieSpells = Object.values(genieData.spells).flat().join(', ');
      traitsList.push({
        id: 'warlock-genie-kind',
        name: `Покровитель: Джинн (${genieData.name})`,
        source: `Колдун (${selectedSubclass?.name || 'Джинн'})`,
        summary: `Стихия: ${genieData.element}. Урон: ${genieData.damageType}. Сосуд: ${genieData.vesselType}.`,
        description: `Вид джинна: ${genieData.name}. Стихия: ${genieData.element}. Дополнительный урон от «Гнева джинна»: ${genieData.damageType}. Сосуд джинна: ${genieData.vesselType}. Заклинания списка: ${allGenieSpells}.`
      });
      featureTextLines.push(`[Покровитель джинн] ${genieData.name}: стихия ${genieData.element}, урон ${genieData.damageType}, сосуд: ${genieData.vesselType}.`);
    }

    if (isCelestialWarlock) {
      traitsList.push({
        id: 'warlock-celestial-bonus-cantrips',
        name: 'Бонусные заговоры (Небожитель)',
        source: 'Колдун (Небожитель)',
        summary: 'Вы знаете заговоры «Свет» и «Священное пламя». Они считаются заговорами колдуна и не учитываются в лимите.',
        description: 'Вы изучаете заговоры «Свет» и «Священное пламя». Для вас они считаются заговорами колдуна, но не учитываются при подсчёте известных вам заговоров.'
      });
      featureTextLines.push('[Бонусные заговоры] «Свет» и «Священное пламя» от покровителя Небожителя.');
    }

    if (isUndyingWarlock) {
      traitsList.push({
        id: 'warlock-undying-among-the-dead',
        name: 'Среди мертвецов (Бессмертный)',
        source: 'Колдун (Бессмертный)',
        summary: 'Заговор «Уход за умирающим», преимущество против болезней, защита от нежити.',
        description: 'Вы знаете заговор «Уход за умирающим». Преимущество на спасброски против болезней. Нежить, пытающаяся атаковать вас, должна совершить спасбросок Мудрости Сл вашей магии.'
      });
      featureTextLines.push('[Среди мертвецов] Заговор «Уход за умирающим», преимущество против болезней, защита от нежити.');
    }

    // Background feature
    if (selectedBackground.feature) {
      traitsList.push({
        id: `bg-${selectedBackground.feature.name}`,
        name: selectedBackground.feature.name,
        source: selectedBackground.name,
        summary: selectedBackground.feature.description.slice(0, 90) + '…',
        description: selectedBackground.feature.description
      });
      featureTextLines.push(`[Предыстория: ${selectedBackground.name}] ${selectedBackground.feature.name}: ${selectedBackground.feature.description}`);
    }

    // Custom racial feature (Simic hybrid mutations, Eladrin seasons, Shifter beasts, etc.)
    if (racialChoicesConfig?.needsCustomFeature && selectedCustomFeatureOptionId && racialChoicesConfig.customFeature) {
      const opt = racialChoicesConfig.customFeature.options.find(o => o.id === selectedCustomFeatureOptionId);
      if (opt) {
        traitsList.push({
          id: `race-custom-${opt.id}`,
          name: `${racialChoicesConfig.customFeature.featureName}: ${opt.name}`,
          source: selectedRace?.name || 'Раса',
          summary: opt.description.slice(0, 90) + '…',
          description: opt.description
        });
        featureTextLines.push(`[${racialChoicesConfig.customFeature.featureName}] ${opt.name}: ${opt.description}`);
      }
    }

    // Equipment text (incorporates user-chosen starting equipment options)
    const equipmentText = `[Класс]: ${classEquipmentSummary || classSkillConfig.template?.equipment || selectedClass.equipmentDefault}\n[Предыстория]: ${selectedBackground.equipment}`;

    // Extract concrete weapons from chosen starting equipment (preserving duplicates for dual-wielding)
    const startingWeaponsList: DndWeapon[] = [];
    if (selectedClass.startingEquipment?.choices) {
      selectedClass.startingEquipment.choices.forEach((choice, idx) => {
        const optIdx = selectedClassEquipmentChoices[idx] ?? 0;
        const opt = choice.options[optIdx] ?? choice.options[0];
        if (!opt) return;
        const placeholder = detectWeaponCategoryPlaceholder(opt);
        if (placeholder.needed) {
          const w1Name = selectedCustomWeapons[`${idx}_${optIdx}_0`] || getDefaultWeaponForCategory(placeholder.category, 0);
          const w1 = findWeaponByName(w1Name);
          if (w1) startingWeaponsList.push(w1);
          if (placeholder.count === 2) {
            const w2Name = selectedCustomWeapons[`${idx}_${optIdx}_1`] || getDefaultWeaponForCategory(placeholder.category, 1);
            const w2 = findWeaponByName(w2Name);
            if (w2) startingWeaponsList.push(w2);
          }
        } else {
          // Check if opt names a concrete weapon (e.g., "секира", "два коротких меча", "пять метательных копий")
          const matched = findWeaponByName(opt);
          if (matched) {
            const count = detectConcreteWeaponCount(opt);
            for (let c = 0; c < count; c++) {
              startingWeaponsList.push(matched);
            }
          }
        }
      });
    }

    // Also check fixed starting equipment items (e.g. "четыре метательных копья", Warlock simple weapon + 2 daggers, Artificer 2 simple weapons)
    if (selectedClass.startingEquipment?.fixed) {
      selectedClass.startingEquipment.fixed.forEach((item, fixedIdx) => {
        const placeholder = detectWeaponCategoryPlaceholder(item);
        if (placeholder.needed) {
          const w1Name = selectedCustomWeapons[`fixed_${fixedIdx}_0`] || getDefaultWeaponForCategory(placeholder.category, 0);
          const w1 = findWeaponByName(w1Name);
          if (w1) startingWeaponsList.push(w1);
          if (placeholder.count === 2) {
            const w2Name = selectedCustomWeapons[`fixed_${fixedIdx}_1`] || getDefaultWeaponForCategory(placeholder.category, 1);
            const w2 = findWeaponByName(w2Name);
            if (w2) startingWeaponsList.push(w2);
          }
          // Check if the fixed line ALSO names a concrete weapon alongside the placeholder (e.g. Warlock: "... и два кинжала")
          const stripped = item.replace(
            /(?:два\s+простых\s+оружия(?:\s+на\s+ваш\s+выбор)?|любое\s+(?:простое|воинское)(?:\s+(?:рукопашное|дальнобойное))?\s+оружие|одно\s+простое\s+оружие|простое\s+рукопашное\s+оружие)/gi,
            ''
          );
          const extraMatched = findWeaponByName(stripped);
          if (extraMatched) {
            const count = detectConcreteWeaponCount(stripped);
            for (let c = 0; c < count; c++) {
              startingWeaponsList.push(extraMatched);
            }
          }
        } else {
          const matched = findWeaponByName(item);
          if (matched) {
            const count = detectConcreteWeaponCount(item);
            for (let c = 0; c < count; c++) {
              startingWeaponsList.push(matched);
            }
          }
        }
      });
    }

    // Attacks scaled with actual stat modifiers & proficiency (+2 only when proficient)
    const attacks: Attack[] = [];
    const seenAttackNames = new Set<string>();
    if (startingWeaponsList.length > 0) {
      for (const weapon of startingWeaponsList) {
        if (seenAttackNames.has(weapon.name)) continue;
        seenAttackNames.add(weapon.name);
        const isFinesse = !!weapon.finesse;
        const isRanged = weapon.category.includes('дальнобойн');
        const isMonk = selectedClass.id === 'monk';
        const useDex = isRanged || ((isFinesse || isMonk) && dexMod >= strMod);
        const mod = useDex ? dexMod : strMod;
        const usedAbility: AbilityName = useDex ? 'ЛОВ' : 'СИЛ';
        const isProf = isProficientWithWeapon(weapon, wizardProfText);
        const atkBonusNum = (isProf ? 2 : 0) + mod;
        const sign = atkBonusNum >= 0 ? '+' : '';
        const dmgSign = mod >= 0 ? '+' : '';
        const dmgStr = weapon.damageDice === '-'
          ? '-'
          : `${weapon.damageDice}${dmgSign}${mod} ${weapon.damageType}`.trim();

        attacks.push({
          name: weapon.name,
          attackBonus: `${sign}${atkBonusNum}`,
          damageAndType: dmgStr,
          ability: usedAbility
        });
      }
    } else {
      (tmpl?.typicalAttacks || []).forEach(att => {
        const isFinesseOrRanged = /рапира|короткий меч|кинжал|лук|арбалет|дротик|rapier|bow|crossbow|dagger/i.test(att.name);
        const mod = isFinesseOrRanged ? Math.max(dexMod, strMod) : strMod;
        const atkBonusNum = 2 + mod;
        const sign = atkBonusNum >= 0 ? '+' : '';
        
        const diceMatch = att.damageAndType.match(/(\d+d\d+)/);
        const dice = diceMatch ? diceMatch[1] : '1d8';
        const typeMatch = att.damageAndType.match(/(рубящий|колющий|дробящий|slashing|piercing|bludgeoning)/i);
        const damType = typeMatch ? typeMatch[1] : '';
        const dmgSign = mod >= 0 ? '+' : '';
        const dmgStr = `${dice}${dmgSign}${mod} ${damType}`.trim();
        const usedAbility: AbilityName = isFinesseOrRanged ? (dexMod >= strMod ? 'ЛОВ' : 'СИЛ') : 'СИЛ';

        attacks.push({
          name: att.name,
          attackBonus: `${sign}${atkBonusNum}`,
          damageAndType: dmgStr,
          ability: usedAbility
        });
      });
    }

    if (attacks.length === 0) {
      attacks.push({
        name: 'Безоружный удар',
        attackBonus: formatModifier(strMod + 2),
        damageAndType: `${Math.max(1, 1 + strMod)} дроб.`,
        ability: 'СИЛ'
      });
    }

    // Spells structure: user picks + L1 subclass auto-spells + Divine Soul affinity + feat spells (level 0 -> cantrips)
    const spellsByLevel: Record<number, SpellEntry[]> = {};
    const autoGrantedCantrips: string[] = [];
    const pushLeveledSpell = (name: string, level: number, prepared: boolean) => {
      const clean = name.trim();
      if (!clean) return;
      if (level === 0) {
        autoGrantedCantrips.push(clean);
        return;
      }
      const existing = spellsByLevel[level] || [];
      if (!existing.some(e => e.name.toLowerCase() === clean.toLowerCase())) {
        spellsByLevel[level] = [...existing, { name: clean, prepared }];
      }
    };

    if (spellLimits.isCaster && selectedSpells.length > 0) {
      if (spellLimits.spellbookOnly) {
        const prepLimit = calcPreparedSpellsLimit('Волшебник', 1, intMod);
        selectedSpells.forEach((name, idx) => pushLeveledSpell(name, 1, idx < prepLimit));
      } else {
        selectedSpells.forEach(name => pushLeveledSpell(name, 1, true));
      }
    }
    for (const as of level1AutoSpells) {
      pushLeveledSpell(as.name, as.level, as.prepared);
    }
    if (classChoicesConfig.needsDivineAffinity && selectedDivineAffinity) {
      const opt = DIVINE_AFFINITY_OPTIONS.find(o => o.id === selectedDivineAffinity);
      if (opt?.spell) pushLeveledSpell(opt.spell, 1, true);
    }
    if (featApp && featApp.spells.length > 0) {
      for (const sp of featApp.spells) {
        pushLeveledSpell(sp.name, sp.level, sp.prepared);
      }
    }

    const equippedSlots: Record<string, any> = {};
    if (equippedArmor) {
      equippedSlots.armor = { id: 'start-armor', name: equippedArmor, slot: 'armor' };
    }

    let finalEquippedShield = equippedShield;
    if (startingWeaponsList.length > 0) {
      const isWeapon2H = (w: DndWeapon) => w.properties.some(p => /двуручное|two-handed/i.test(p));
      // If character has a shield, prefer equipping a 1-handed weapon in mainHand so shield + 2H weapon don't conflict
      const mainWeaponIdx = finalEquippedShield
        ? startingWeaponsList.findIndex(w => !isWeapon2H(w))
        : 0;
      const resolvedMainIdx = mainWeaponIdx >= 0 ? mainWeaponIdx : 0;
      const firstW = startingWeaponsList[resolvedMainIdx];
      const is2H = isWeapon2H(firstW);

      equippedSlots.mainHand = {
        id: 'start-main',
        name: firstW.name,
        slot: 'mainHand',
        twoHanded: is2H,
      };

      if (is2H) {
        // Two-handed weapon occupies both hands: cannot hold a shield simultaneously
        finalEquippedShield = false;
      } else if (finalEquippedShield) {
        equippedSlots.offHand = { id: 'start-shield', name: 'Щит', slot: 'offHand', isShield: true, bonusAC: 2 };
      } else {
        const secondW = startingWeaponsList.find((w, i) => i !== resolvedMainIdx && !isWeapon2H(w));
        if (secondW) {
          equippedSlots.offHand = {
            id: 'start-off',
            name: secondW.name,
            slot: 'offHand',
          };
        }
      }
    } else if (finalEquippedShield) {
      equippedSlots.offHand = { id: 'start-shield', name: 'Щит', slot: 'offHand', isShield: true, bonusAC: 2 };
    }
    equippedShield = finalEquippedShield;

    // ── Unpack Class Packs & Background Equipment ──
    let classGearModels: GearItemModel[] = [];
    const classEquipCandidates: string[] = [];

    if (selectedClass.startingEquipment?.choices) {
      selectedClass.startingEquipment.choices.forEach((choice, idx) => {
        const optIdx = selectedClassEquipmentChoices[idx] ?? 0;
        const opt = choice.options[optIdx] ?? choice.options[0];
        if (opt) classEquipCandidates.push(opt);
      });
    }
    if (selectedClass.startingEquipment?.fixed) {
      classEquipCandidates.push(...selectedClass.startingEquipment.fixed);
    }
    if (classEquipmentSummary) {
      classEquipCandidates.push(...classEquipmentSummary.split(','));
    }
    if (!selectedClass.startingEquipment && selectedClass.equipmentDefault) {
      classEquipCandidates.push(...selectedClass.equipmentDefault.split(','));
    }

    const unpackedPackIds = new Set<string>();
    for (const cand of classEquipCandidates) {
      const trimmed = cand.trim();
      if (!trimmed) continue;
      const pack = detectPackInText(trimmed) || itemRegistry.getPack(trimmed);
      if (pack && !unpackedPackIds.has(pack.id)) {
        unpackedPackIds.add(pack.id);
        classGearModels = mergeGearItems(classGearModels, pack.unpack());
      }
    }

    // Unpack background equipment
    const bgGearModels = parseBackgroundEquipment(selectedBackground.equipment);

    // Merge class pack gear with background equipment
    const allGearModels = mergeGearItems(classGearModels, bgGearModels);
    const finalInventoryGear = allGearModels.map(g => g.toJSON());

    const newChar: CharacterData = {
      name: charName.trim() || 'Герой',
      className: selectedClass.name,
      classId: selectedClass.id,
      level: 1,
      background: selectedBackground.name,
      backgroundId: selectedBackground.id,
      playerName: playerName.trim(),
      race: selectedRace?.name || '',
      raceId: selectedRace?.id,
      subrace: selectedSubrace?.name || '',
      subraceId: selectedSubrace?.id,
      subclass: (selectedClass.subclassLevel === 1 && selectedSubclass) ? selectedSubclass.name : '',
      subclassId: (selectedClass.subclassLevel === 1 && selectedSubclass) ? selectedSubclass.id : undefined,
      alignment,
      experiencePoints: 0,
      inspiration: false,

      abilityScores: { ...baseScores },
      abilityBonuses: { ...racialBonuses },
      asiBonuses: { 'СИЛ': 0, 'ЛОВ': 0, 'ТЕЛ': 0, 'ИНТ': 0, 'МДР': 0, 'ХАР': 0 },

      savingThrowProficiencies,
      skillProficiencies,
      skillExpertise,

      armorClass: null,
      equippedArmor,
      equippedShield,
      equippedSlots,
      initiativeOverride: null,
      speed: selectedSubrace?.speed || selectedRace?.speed || 30,
      hpMax,
      hpCurrent: hpMax,
      hpTemp: 0,
      hitDice: `1d${classSkillConfig.hitDieSize}`,

      deathSaveSuccesses: 0,
      deathSaveFailures: 0,

      attacks,

      cp: 0,
      sp: 0,
      ep: 0,
      gp: startingGold,
      pp: 0,

      personalityTraits: personalityTraits || selectedBackground.suggestedCharacteristics?.personalityTraits[0] || '',
      ideals: ideals || selectedBackground.suggestedCharacteristics?.ideals[0] || '',
      bonds: bonds || selectedBackground.suggestedCharacteristics?.bonds[0] || '',
      flaws: flaws || selectedBackground.suggestedCharacteristics?.flaws[0] || '',

      otherProficienciesLanguages: languagesText,
      featuresTraits: featureTextLines.join('\n\n'),
      traitsList,
      equipment: equipmentText,
      inventoryGear: finalInventoryGear,
      potions: [],

      gender: resolveCharacterGender(genderChoice, customGender),
      age,
      height,
      weight,
      eyes,
      skin,
      hair,
      appearance: racialChoicesConfig?.needsSizeChoice
        ? (appearance ? `${appearance} (Размер: ${selectedRacialSize})` : `Размер: ${selectedRacialSize}`)
        : appearance,
      alliesOrganizations: '',
      additionalFeaturesTraits: '',
      backstory: `Предыстория: ${selectedBackground.name}. ${selectedBackground.description}`,
      treasure: '',

      spellcastingClass: spellLimits.isCaster ? selectedClass.name : '',
      spellcastingAbility: (spellLimits.spellcastingAbility || (racialChoicesConfig?.needsCantrip && selectedRacialCantrip ? (racialChoicesConfig.cantripConfig?.abilityChoice ? selectedRacialSpellAbility : 'ИНТ') : '')) as AbilityName | '',
      spellSlots: spellLimits.isCaster && spellLimits.spellSlotsAt1[1]
        ? { 1: { totalSlots: spellLimits.spellSlotsAt1[1], expendedSlots: 0 } }
        : {},
      cantrips: (() => {
        const seen = new Set<string>();
        const list: string[] = [];
        for (const c of [
          ...(spellLimits.isCaster ? selectedCantrips : []),
          ...(racialChoicesConfig?.needsCantrip && selectedRacialCantrip ? [selectedRacialCantrip] : []),
          ...(isCelestialWarlock ? ['Свет', 'Священное пламя'] : []),
          ...(isUndyingWarlock ? ['Уход за умирающим'] : []),
          ...autoGrantedCantrips,
          ...(featApp?.cantrips || [])
        ]) {
          const clean = c.trim();
          if (!clean) continue;
          const key = clean.toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            list.push(clean);
          }
        }
        return list;
      })(),
      spellsByLevel,
      levelHistory: []
    };

    onComplete(newChar);
  };

  // ── Step Indicators ──
  const steps = [
    { num: 1, title: 'Раса', icon: <UserHeroIcon size={14} /> },
    { num: 2, title: 'Класс & Навыки', icon: <CrossedSwordsIcon size={14} /> },
    { num: 3, title: 'Предыстория', icon: <ScrollIcon size={14} /> },
    { num: 4, title: 'Характеристики', icon: <D20Icon size={14} /> },
    { num: 5, title: spellLimits.isCaster ? 'Заклинания' : 'Магия (—)', icon: <SpellbookIcon size={14} /> },
    { num: 6, title: 'Завершение', icon: <GoldSealCheckIcon size={14} /> },
  ];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 parchment-modal-overlay z-[350] flex items-center justify-center p-2 sm:p-4 bg-black/70 backdrop-blur-sm">
      <div
        className="parchment-modal max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl relative rounded-xl overflow-hidden"
        style={{
          background: '#F5E6C8',
          border: '3px solid #C9A84C',
          boxShadow: '0 16px 56px rgba(30, 15, 8, 0.7)'
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-5 py-3.5 flex items-center justify-between border-b" style={{ borderColor: 'rgba(201, 168, 76, 0.4)', background: 'linear-gradient(180deg, rgba(232, 211, 162, 0.6) 0%, rgba(245, 230, 200, 0.3) 100%)' }}>
          <div className="flex items-center gap-2.5">
            <D20Icon size={26} />
            <div>
              <h2 className="text-lg sm:text-xl font-bold leading-tight" style={{ color: '#3D2012', fontFamily: 'Georgia, serif' }}>
                Интерактивное создание персонажа
              </h2>
              <p className="text-[11px] leading-tight" style={{ color: '#8B6914' }}>
                Пошаговый мастер D&D 5-й редакции (SRD 5.1) · Шаг {currentStep} из 6
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="Закрыть"
            className="parchment-remove-btn w-8 h-8 flex items-center justify-center text-sm font-bold"
          >
            ✕
          </button>
        </div>

        {/* Step Progress Bar & Indicators */}
        <div className="px-5 py-2.5 border-b flex flex-col gap-2" style={{ borderColor: 'rgba(201, 168, 76, 0.25)', background: 'rgba(232, 211, 162, 0.2)' }}>
          {/* Progress fill */}
          <div className="w-full h-1.5 rounded-full overflow-hidden bg-[rgba(139,105,20,0.15)]">
            <div
              className="h-full transition-all duration-300 rounded-full"
              style={{
                width: `${(currentStep / 6) * 100}%`,
                background: 'linear-gradient(90deg, #8B6914 0%, #C9A84C 100%)'
              }}
            />
          </div>

          {/* Mobile Step Indicator (sm:hidden) */}
          <div className="flex sm:hidden items-center justify-between py-1">
            <div className="flex items-center gap-2">
              <span className="p-1 rounded bg-[#E8D3A2] border border-[#C9A84C]/60 text-xs">
                {steps[currentStep - 1].icon}
              </span>
              <span className="text-xs font-bold" style={{ color: '#3D2012' }}>
                Шаг {currentStep} из 6: {steps[currentStep - 1].title}
              </span>
            </div>
            {/* Step dot indicators */}
            <div className="flex items-center gap-1.5">
              {steps.map(s => (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => {
                    if (canNavigateTo(s.num)) {
                      setStepError(null);
                      setCurrentStep(s.num);
                    }
                  }}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    s.num === currentStep
                      ? 'w-5 bg-[#C9A84C]'
                      : s.num < currentStep
                      ? 'w-2 bg-[#8B6914]'
                      : 'w-2 bg-[#C9A84C]/30'
                  }`}
                  title={`Шаг ${s.num}: ${s.title}`}
                />
              ))}
            </div>
          </div>

          {/* Desktop Steps buttons (hidden on mobile) */}
          <div className="hidden sm:grid grid-cols-6 gap-2">
            {steps.map(s => {
              const isActive = currentStep === s.num;
              const isPassed = currentStep > s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => {
                    if (canNavigateTo(s.num)) {
                      setStepError(null);
                      setCurrentStep(s.num);
                    } else {
                      for (let stepNum = 1; stepNum < s.num; stepNum++) {
                        if (stepNum === 5 && !spellLimits.isCaster) continue;
                        const v = validateStep(stepNum);
                        if (!v.valid) {
                          setStepError(v.error || 'Заполните обязательные поля');
                          break;
                        }
                      }
                    }
                  }}
                  className={`text-left px-2 py-1.5 rounded transition-all flex items-center gap-1.5 ${
                    isActive
                      ? 'font-bold shadow-xs'
                      : isPassed
                      ? 'opacity-90 hover:opacity-100 cursor-pointer'
                      : 'opacity-60 cursor-pointer'
                  }`}
                  style={
                    isActive
                      ? { background: '#E8D3A2', border: '1px solid #C9A84C', color: '#3D2012' }
                      : { border: '1px solid transparent' }
                  }
                >
                  <span className="text-xs">{s.icon}</span>
                  <span className="text-xs truncate" style={{ color: isActive ? '#3D2012' : '#5C341F' }}>
                    {s.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Error message banner */}
        {stepError && (
          <div className="px-5 py-2 text-xs flex items-center gap-2 bg-[#FDE8E8] border-b border-[#F8B4B4] text-[#9B1C1C]">
            <span>⚠️</span>
            <span>{stepError}</span>
          </div>
        )}

        {/* Main Step Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6 space-y-4 sm:space-y-6">
          {/* ══════════════════════════════════════════════
              ШАГ 1: КОНЦЕПЦИЯ И РАСА
          ══════════════════════════════════════════════ */}
          {currentStep === 1 && (
            <div className="space-y-4 sm:space-y-6">
              {/* Name Generator Block */}
              <div className="p-3.5 sm:p-4 rounded-lg space-y-2.5" style={{ background: 'rgba(232, 211, 162, 0.4)', border: '1px solid rgba(201, 168, 76, 0.4)' }}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="parchment-label text-xs sm:text-sm font-bold block" style={{ color: '#3D2012' }}>
                    Имя персонажа
                  </label>
                  {/* Gender Selector Pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-[#8B6914] mr-0.5">Пол:</span>
                    {(['Мужской', 'Женский', 'Другой'] as const).map(g => {
                      const isSel = genderChoice === g;
                      const icon = g === 'Мужской' ? '♂' : g === 'Женский' ? '♀' : '⚧';
                      return (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setGenderChoice(g)}
                          className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer transition-all flex items-center gap-1 ${
                            isSel
                              ? 'parchment-btn shadow-xs scale-100'
                              : 'parchment-btn-secondary opacity-75 hover:opacity-100'
                          }`}
                        >
                          <span className="text-xs">{icon}</span>
                          <span>{g}</span>
                        </button>
                      );
                    })}
                    {genderChoice === 'Другой' && (
                      <input
                        type="text"
                        value={customGender}
                        onChange={e => setCustomGender(e.target.value)}
                        placeholder="Укажите пол (напр., Бесполый)…"
                        className="parchment-input-boxed text-xs py-1 px-2.5 w-full sm:w-52"
                      />
                    )}
                  </div>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={charName}
                    onChange={e => {
                      setCharName(e.target.value);
                      if (stepError) setStepError(null);
                    }}
                    disabled={!selectedRaceId}
                    placeholder={
                      !selectedRaceId
                        ? "Сначала выберите расу персонажа из списка ниже…"
                        : "Например, Торин Дубощит, Лираэль Лунная Тень…"
                    }
                    className={`parchment-input-boxed flex-1 text-sm py-1.5 px-3 ${
                      !selectedRaceId ? 'opacity-60 cursor-not-allowed' : ''
                    }`}
                  />
                  <button
                    type="button"
                    onClick={handleGenerateName}
                    disabled={!selectedRaceId}
                    title="Сгенерировать атмосферное фэнтезийное имя по выбранному полу и расе"
                    className={`parchment-btn text-xs px-3.5 py-1.5 flex items-center gap-1.5 shadow-sm active:scale-95 transition-transform ${
                      !selectedRaceId ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                  >
                    <D20Icon size={14} />
                    <span className="hidden sm:inline">Случайное имя</span>
                  </button>
                </div>

                {/* Lore or Warning Note */}
                {nameLoreInfo && (
                  <div className="pt-0.5">
                    {!nameLoreInfo.isOfficial && nameLoreInfo.warning ? (
                      <div
                        className="p-2 sm:p-2.5 rounded text-xs flex items-start gap-2 shadow-xs"
                        style={{
                          background: 'rgba(254, 243, 199, 0.85)',
                          border: '1px solid rgba(217, 119, 6, 0.45)',
                          color: '#92400E'
                        }}
                      >
                        <WarningSignIcon size={16} className="shrink-0 mt-0.5 text-amber-700" />
                        <div className="leading-snug">
                          <span className="font-semibold">{nameLoreInfo.warning}</span>
                        </div>
                      </div>
                    ) : nameLoreInfo.isOfficial && nameLoreInfo.tradition ? (
                      <div
                        className="p-2 sm:p-2.5 rounded text-xs flex items-start gap-2 shadow-xs"
                        style={{
                          background: 'rgba(249, 243, 227, 0.85)',
                          border: '1px solid rgba(201, 168, 76, 0.5)',
                          color: '#3D2012'
                        }}
                      >
                        <ScrollIcon size={16} className="shrink-0 mt-0.5" />
                        <div className="leading-snug">
                          <span className="font-bold text-[#8B4513]">Традиция имён dnd.su: </span>
                          <span className="text-[#5C341F]">{nameLoreInfo.tradition}</span>
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>

              {/* Race Selector Grid & Detail */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Race List (Left Column) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="parchment-label text-xs font-bold" style={{ color: '#3D2012' }}>Выберите расу:</span>
                    <span className="text-[10px] text-[#8B6914]">{DND_COMPENDIUM_RACES.length} доступно</span>
                  </div>
                  <input
                    type="text"
                    value={raceSearch}
                    onChange={e => setRaceSearch(e.target.value)}
                    placeholder="Поиск расы…"
                    className="parchment-input-boxed text-xs w-full py-1.5 px-2.5"
                  />
                  <div className="max-h-[380px] overflow-y-auto space-y-1 pr-1">
                    {DND_COMPENDIUM_RACES.filter(r =>
                      !raceSearch.trim() ||
                      r.name.toLowerCase().includes(raceSearch.toLowerCase().trim()) ||
                      r.nameEn.toLowerCase().includes(raceSearch.toLowerCase().trim())
                    ).map(r => {
                      const isSel = r.id === selectedRaceId;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => handleSelectRace(r)}
                          className={`w-full text-left px-3 py-2 rounded text-xs transition-all flex items-center justify-between cursor-pointer ${
                            isSel ? 'font-bold shadow-xs' : 'hover:bg-[rgba(201,168,76,0.15)] text-[#5C341F]'
                          }`}
                          style={
                            isSel
                              ? { background: '#E8D3A2', border: '1px solid #C9A84C', color: '#3D2012' }
                              : { border: '1px solid transparent' }
                          }
                        >
                          <div>
                            <div>{r.name}</div>
                            <div className="text-[10px] opacity-75">{r.nameEn} · {r.source}</div>
                          </div>
                          <span className="text-[11px] font-mono text-[#8B6914]">
                            {Object.entries(r.abilityBonuses || {}).map(([k, v]) => `${k} ${formatAbilityBonus(v as number)}`).join(' ')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Subrace & Racial Details (Right 2 Columns) */}
                <div className="md:col-span-2 space-y-4">
                  {selectedRace ? (
                    <>
                      {/* Subrace Selector (if available) */}
                      {selectedRace.subraces && selectedRace.subraces.length > 0 && (
                        <div className="p-3.5 rounded-lg space-y-2" style={{ background: 'rgba(232, 211, 162, 0.3)', border: '1px solid rgba(201, 168, 76, 0.3)' }}>
                          <label className="parchment-label text-xs font-bold block" style={{ color: '#3D2012' }}>
                            Подраса / Разновидность:
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {selectedRace.subraces.map(sr => {
                              const isSrSel = sr.id === selectedSubraceId;
                              return (
                                <button
                                  key={sr.id}
                                  type="button"
                                  onClick={() => handleSelectSubrace(sr)}
                                  className={`text-left p-2 rounded text-xs cursor-pointer transition-all ${
                                    isSrSel ? 'font-bold' : 'hover:bg-[rgba(201,168,76,0.15)]'
                                  }`}
                                  style={
                                    isSrSel
                                      ? { background: '#E8D3A2', border: '1px solid #C9A84C', color: '#3D2012' }
                                      : { border: '1px solid rgba(139, 105, 20, 0.2)', color: '#5C341F' }
                                  }
                                >
                                  <div className="font-semibold">{sr.name}</div>
                                  <div className="text-[10px] opacity-75 mt-0.5">{sr.description}</div>
                                  {sr.abilityBonuses && Object.keys(sr.abilityBonuses).length > 0 && (
                                    <div className="text-[10px] font-mono mt-1 text-[#4a7c3f]">
                                      Бонус: {Object.entries(sr.abilityBonuses).map(([k, v]) => `${k} ${formatAbilityBonus(v as number)}`).join(', ')}
                                    </div>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Customizable Racial Ability Bonuses (Lineages, Half-Elf, Variant Human) */}
                      {racialBonusConfig.hasCustomBonus && (
                        <div
                          className="p-3.5 rounded-lg space-y-3"
                          style={{
                            background: 'rgba(232, 211, 162, 0.3)',
                            border: '1px solid rgba(201, 168, 76, 0.5)'
                          }}
                        >
                          {racialBonusConfig.isFlexibleASI ? (
                            <>
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <label className="parchment-label text-xs font-bold block" style={{ color: '#3D2012' }}>
                                  ✨ Увеличение характеристик происхождения (Lineage ASI):
                                </label>
                                {/* Mode toggle pills */}
                                <div className="flex gap-1.5 p-1 rounded-md" style={{ background: 'rgba(251, 240, 220, 0.7)', border: '1px solid rgba(201, 168, 76, 0.4)' }}>
                                  <button
                                    type="button"
                                    onClick={() => setFlexibleASIMode('two_plus_one')}
                                    className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all cursor-pointer ${
                                      flexibleASIMode === 'two_plus_one'
                                        ? 'bg-[#8B4513] text-[#FFE58F] shadow-xs'
                                        : 'text-[#5C341F] hover:bg-[rgba(201,168,76,0.2)]'
                                    }`}
                                  >
                                    +2 к одной и +1 к другой
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setFlexibleASIMode('three_plus_one')}
                                    className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all cursor-pointer ${
                                      flexibleASIMode === 'three_plus_one'
                                        ? 'bg-[#8B4513] text-[#FFE58F] shadow-xs'
                                        : 'text-[#5C341F] hover:bg-[rgba(201,168,76,0.2)]'
                                    }`}
                                  >
                                    +1 к трем разным
                                  </button>
                                </div>
                              </div>

                              <p className="text-[11px] text-[#5C341F]">
                                {flexibleASIMode === 'two_plus_one'
                                  ? 'Выберите одну характеристику для увеличения на 2 и другую отдельную характеристику для увеличения на 1.'
                                  : 'Выберите три разные характеристики для увеличения каждой на 1.'}
                              </p>

                              {flexibleASIMode === 'two_plus_one' ? (
                                <div className="space-y-3 pt-1">
                                  {/* Select +2 */}
                                  <div>
                                    <div className="flex items-center justify-between text-[11px] mb-1">
                                      <span className="font-bold text-[#3D2012]">Характеристика для бонуса +2:</span>
                                      <span className="font-semibold text-[#4a7c3f]">
                                        {flexiblePlus2Ability ? `✓ Выбрано: ${ABILITY_FULL[flexiblePlus2Ability]} (+2)` : '— Не выбрано'}
                                      </span>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5">
                                      {racialBonusConfig.availableAbilities.map(ab => {
                                        const isSelected = flexiblePlus2Ability === ab;
                                        return (
                                          <button
                                            key={`plus2-${ab}`}
                                            type="button"
                                            onClick={() => handleSelectFlexiblePlus2(ab)}
                                            className={`p-2 rounded text-xs text-center cursor-pointer transition-all ${
                                              isSelected ? 'font-bold shadow-xs' : 'hover:bg-[rgba(201,168,76,0.15)] text-[#5C341F]'
                                            }`}
                                            style={
                                              isSelected
                                                ? { background: '#E8D3A2', border: '1px solid #C9A84C', color: '#3D2012' }
                                                : { background: 'rgba(251, 240, 220, 0.6)', border: '1px solid rgba(139, 105, 20, 0.25)', color: '#5C341F' }
                                            }
                                          >
                                            <div className="font-bold">{isSelected ? '+2 ✓' : '+2'} {ab}</div>
                                            <div className="text-[10px] opacity-75">{ABILITY_FULL[ab]}</div>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  {/* Select +1 */}
                                  <div>
                                    <div className="flex items-center justify-between text-[11px] mb-1">
                                      <span className="font-bold text-[#3D2012]">Характеристика для бонуса +1:</span>
                                      <span className="font-semibold text-[#4a7c3f]">
                                        {flexiblePlus1Ability ? `✓ Выбрано: ${ABILITY_FULL[flexiblePlus1Ability]} (+1)` : '— Не выбрано'}
                                      </span>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5">
                                      {racialBonusConfig.availableAbilities.map(ab => {
                                        const isSelected = flexiblePlus1Ability === ab;
                                        const isPlus2 = flexiblePlus2Ability === ab;
                                        return (
                                          <button
                                            key={`plus1-${ab}`}
                                            type="button"
                                            disabled={isPlus2}
                                            onClick={() => handleSelectFlexiblePlus1(ab)}
                                            className={`p-2 rounded text-xs text-center transition-all ${
                                              isPlus2
                                                ? 'opacity-40 cursor-not-allowed'
                                                : isSelected
                                                  ? 'font-bold shadow-xs cursor-pointer'
                                                  : 'hover:bg-[rgba(201,168,76,0.15)] text-[#5C341F] cursor-pointer'
                                            }`}
                                            style={
                                              isSelected
                                                ? { background: '#E8D3A2', border: '1px solid #C9A84C', color: '#3D2012' }
                                                : isPlus2
                                                  ? { background: 'rgba(232, 211, 162, 0.15)', border: '1px dashed rgba(139, 105, 20, 0.2)', color: '#8C7A6B' }
                                                  : { background: 'rgba(251, 240, 220, 0.6)', border: '1px solid rgba(139, 105, 20, 0.25)', color: '#5C341F' }
                                            }
                                          >
                                            <div className="font-bold">
                                              {isPlus2 ? `(+2)` : isSelected ? `+1 ✓` : `+1`} {ab}
                                            </div>
                                            <div className="text-[10px] opacity-75">
                                              {isPlus2 ? '(Занято +2)' : ABILITY_FULL[ab]}
                                            </div>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                /* Three different abilities (+1 each) */
                                <div className="space-y-2 pt-1">
                                  <div className="flex items-center justify-between text-[11px]">
                                    <span className="font-bold text-[#3D2012]">Выберите 3 характеристики (+1 к каждой):</span>
                                    <span
                                      className={`font-semibold px-2 py-0.5 rounded ${
                                        flexibleThreeAbilities.length === 3
                                          ? 'bg-[rgba(74,124,63,0.15)] text-[#4a7c3f] font-bold'
                                          : 'bg-[rgba(180,83,9,0.1)] text-[#B45309]'
                                      }`}
                                    >
                                      Выбрано {flexibleThreeAbilities.length} из 3
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5">
                                    {racialBonusConfig.availableAbilities.map(ab => {
                                      const isSelected = flexibleThreeAbilities.includes(ab);
                                      const isDisabled = !isSelected && flexibleThreeAbilities.length >= 3;
                                      return (
                                        <button
                                          key={`three-${ab}`}
                                          type="button"
                                          disabled={isDisabled}
                                          onClick={() => handleToggleFlexibleThree(ab)}
                                          className={`p-2 rounded text-xs text-center transition-all ${
                                            isDisabled
                                              ? 'opacity-40 cursor-not-allowed'
                                              : isSelected
                                                ? 'font-bold shadow-xs cursor-pointer'
                                                : 'hover:bg-[rgba(201,168,76,0.15)] text-[#5C341F] cursor-pointer'
                                          }`}
                                          style={
                                            isSelected
                                              ? { background: '#E8D3A2', border: '1px solid #C9A84C', color: '#3D2012' }
                                              : { background: 'rgba(251, 240, 220, 0.6)', border: '1px solid rgba(139, 105, 20, 0.25)', color: '#5C341F' }
                                          }
                                        >
                                          <div className="font-bold">{isSelected ? '✓ +1' : '+1'} {ab}</div>
                                          <div className="text-[10px] opacity-75">{ABILITY_FULL[ab]}</div>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </>
                          ) : (
                            /* Standard custom racial bonuses (Variant Human, Half-Elf) */
                            <>
                              <div className="flex items-center justify-between text-xs">
                                <label className="parchment-label text-xs font-bold block" style={{ color: '#3D2012' }}>
                                  ✨ Настройка расовых бонусов:
                                </label>
                                <span className="text-[11px] font-medium text-[#8B6914]">
                                  Выбрано {customRacialBonuses.length} из {racialBonusConfig.choiceCount} (+{racialBonusConfig.bonusAmount} к каждой)
                                </span>
                              </div>
                              <p className="text-[11px] text-[#5C341F]">{racialBonusConfig.description}</p>
                              <div className="flex flex-wrap gap-2 pt-1">
                                {racialBonusConfig.availableAbilities.map(ab => {
                                  const isChecked = customRacialBonuses.includes(ab);
                                  return (
                                    <button
                                      key={ab}
                                      type="button"
                                      onClick={() => handleToggleCustomBonus(ab)}
                                      className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer transition-all ${
                                        isChecked ? 'font-bold shadow-xs' : 'hover:bg-[rgba(201,168,76,0.15)] text-[#5C341F]'
                                      }`}
                                      style={
                                        isChecked
                                          ? { background: '#E8D3A2', border: '1px solid #C9A84C', color: '#3D2012' }
                                          : { background: 'rgba(251, 240, 220, 0.6)', border: '1px solid rgba(139, 105, 20, 0.25)', color: '#5C341F' }
                                      }
                                    >
                                      {isChecked ? '✓ ' : '+1 '}{ABILITY_FULL[ab]} ({ab})
                                    </button>
                                  );
                                })}
                              </div>
                            </>
                          )}
                        </div>
                      )}

                      {/* Customizable Racial Skills (Kenku, Changeling, Half-Elf, Variant Human) */}
                      {racialSkillData.choiceCount > 0 && (
                        <div className="p-3 rounded-lg space-y-2" style={{ background: 'rgba(92, 58, 110, 0.08)', border: '1px dashed #5C3A6E' }}>
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-[#5C3A6E]">🎯 Расовые навыки на выбор:</span>
                            <span className="text-[11px] font-medium text-[#6B3A2A]">
                              Выбрано {customRacialSkills.length} из {racialSkillData.choiceCount}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#3D2012]">{racialSkillData.description}</p>
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {(racialSkillData.choiceOptions || ALL_SKILLS).map(skill => {
                              const isChecked = customRacialSkills.includes(skill);
                              return (
                                <button
                                  key={skill}
                                  type="button"
                                  onClick={() => handleToggleCustomRacialSkill(skill)}
                                  className={`px-2.5 py-1 rounded text-xs cursor-pointer transition-all ${
                                    isChecked ? 'font-bold shadow-xs' : 'opacity-75 hover:opacity-100'
                                  }`}
                                  style={
                                    isChecked
                                      ? { background: '#5C3A6E', color: '#FBF0DC', border: '1px solid #3E244B' }
                                      : { background: 'rgba(245, 230, 200, 0.75)', color: '#5C3A6E', border: '1px solid rgba(92, 58, 110, 0.4)' }
                                  }
                                >
                                  {isChecked ? '✓ ' : ''}{skill}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Feat Selector (Variant Human & Custom Lineage) */}
                      {racialChoicesConfig?.needsFeat && (
                        <div
                          className="p-3.5 rounded-lg space-y-3"
                          style={{
                            background: 'rgba(232, 211, 162, 0.3)',
                            border: '1px solid rgba(201, 168, 76, 0.4)'
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <label className="parchment-label text-xs font-bold block" style={{ color: '#3D2012' }}>
                              📜 Стартовая черта (Feat):
                            </label>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-[#8B6914]">
                                {racialFeatSearch.trim()
                                  ? `Найдено: ${filteredRacialFeats.length} из ${allCompendiumFeats.length}`
                                  : `${allCompendiumFeats.length} вариантов черт`}
                              </span>
                              {selectedRacialFeatId ? (
                                <span className="text-[11px] font-semibold text-[#4a7c3f]">✓ Выбрано</span>
                              ) : (
                                <span className="text-[11px] font-semibold text-[#B45309]">Обязательный выбор</span>
                              )}
                            </div>
                          </div>

                          {/* Поле поиска черт */}
                          <div className="relative">
                            <input
                              type="text"
                              value={racialFeatSearch}
                              onChange={e => setRacialFeatSearch(e.target.value)}
                              placeholder="Поиск черты (по названию, требованиям или описанию)…"
                              className="parchment-input-boxed text-xs w-full py-2 px-3 pr-8"
                            />
                            {racialFeatSearch && (
                              <button
                                type="button"
                                onClick={() => setRacialFeatSearch('')}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#8B6914] hover:text-[#3D2012] font-bold p-1 cursor-pointer"
                                title="Очистить поиск"
                              >
                                ✕
                              </button>
                            )}
                          </div>

                          {/* Сетка карточек черт */}
                          {filteredRacialFeats.length > 0 ? (
                            <div
                              className={`grid grid-cols-1 sm:grid-cols-2 gap-2 ${
                                selectedRacialFeat ? 'max-h-[250px]' : 'max-h-[320px]'
                              } overflow-y-auto pr-1`}
                            >
                              {filteredRacialFeats.map(feat => {
                                const isSel = feat.id === selectedRacialFeatId;
                                const isWarlockSelected = selectedClass?.id === 'warlock' || selectedClass?.name === 'Колдун';
                                const featCfg = getFeatChoicesConfig(feat, { level: 1, isWarlock: isWarlockSelected });
                                const badgeText = feat.abilityBonus || featCfg?.cardBadgeText;
                                const selValidation = isSel && featCfg
                                  ? validateFeatChoices(feat, featCfg, racialFeatSelections, { proficientSkills: baseRacialSkills })
                                  : null;
                                const selApp = isSel && featCfg
                                  ? buildFeatApplicationResult(feat, featCfg, racialFeatSelections)
                                  : null;
                                const prereqStatus = checkFeatPrerequisites(feat, {
                                  stats: finalAbilityScores.totals,
                                  level: 1,
                                  race: selectedRace?.name,
                                  subrace: selectedSubrace?.name,
                                  className: selectedClass?.name,
                                  armorProficiencies: [selectedClass?.armorWeaponProfs || ''],
                                  canCastSpells: selectedClass?.spellcasting?.isCaster ?? false,
                                  background: selectedBackground?.name,
                                });
                                const isUnmet = !prereqStatus.satisfied;

                                return (
                                  <button
                                    key={feat.id}
                                    type="button"
                                    onClick={() => {
                                      setSelectedRacialFeatId(feat.id);
                                      setRacialFeatSelections(createInitialFeatSelections(featCfg));
                                      if (featCfg?.hasInteractiveChoices || featCfg?.abilityBonus) {
                                        requestAnimationFrame(() => {
                                          racialFeatChoicesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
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
                                          {feat.name}
                                        </div>
                                        <div className="text-[10px] text-[#8B6914] italic truncate">
                                          {feat.nameEn}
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
                                      {feat.summary}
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
                              Черты по запросу «{racialFeatSearch}» не найдены
                            </div>
                          )}

                          {/* Selected Feat Details & Immediate Choices Banner */}
                          {selectedRacialFeat && (() => {
                            const selectedFeatPrereq = checkFeatPrerequisites(selectedRacialFeat, {
                              stats: finalAbilityScores.totals,
                              level: 1,
                              race: selectedRace?.name,
                              subrace: selectedSubrace?.name,
                              className: selectedClass?.name,
                              armorProficiencies: [selectedClass?.armorWeaponProfs || ''],
                              canCastSpells: selectedClass?.spellcasting?.isCaster ?? false,
                              background: selectedBackground?.name,
                            });

                            const preFeatStats: Record<AbilityName, number> = {
                              'СИЛ': (finalAbilityScores.totals['СИЛ'] || 10) - (selectedRacialFeatAbilityBonus === 'СИЛ' ? 1 : 0),
                              'ЛОВ': (finalAbilityScores.totals['ЛОВ'] || 10) - (selectedRacialFeatAbilityBonus === 'ЛОВ' ? 1 : 0),
                              'ТЕЛ': (finalAbilityScores.totals['ТЕЛ'] || 10) - (selectedRacialFeatAbilityBonus === 'ТЕЛ' ? 1 : 0),
                              'ИНТ': (finalAbilityScores.totals['ИНТ'] || 10) - (selectedRacialFeatAbilityBonus === 'ИНТ' ? 1 : 0),
                              'МДР': (finalAbilityScores.totals['МДР'] || 10) - (selectedRacialFeatAbilityBonus === 'МДР' ? 1 : 0),
                              'ХАР': (finalAbilityScores.totals['ХАР'] || 10) - (selectedRacialFeatAbilityBonus === 'ХАР' ? 1 : 0),
                            };

                            return (
                              <div
                                ref={racialFeatChoicesRef}
                                className="p-3 rounded-lg text-xs space-y-2 shadow-sm mt-2"
                                style={{
                                  background: 'rgba(251, 240, 220, 0.95)',
                                  border: '1.5px solid rgba(201, 168, 76, 0.6)'
                                }}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-xs text-[#3D2012]">
                                    {selectedRacialFeat.name} <span className="text-[11px] font-normal text-[#8B6914]">({selectedRacialFeat.nameEn})</span>
                                  </span>
                                  {(selectedRacialFeat.abilityBonus || selectedRacialFeatChoicesConfig?.cardBadgeText) && (
                                    <span className="text-[11px] font-bold text-[#5C341F] px-2 py-0.5 rounded bg-[#E8D3A2] border border-[#C9A84C] shrink-0">
                                      {selectedRacialFeat.abilityBonus
                                        ? `Бонус: ${selectedRacialFeat.abilityBonus}`
                                        : selectedRacialFeatChoicesConfig?.cardBadgeText}
                                    </span>
                                  )}
                                </div>
                                {selectedRacialFeat.prerequisite && (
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
                                      {selectedRacialFeat.prerequisite}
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
                                {selectedRacialFeatChoicesConfig &&
                                  (selectedRacialFeatChoicesConfig.hasInteractiveChoices ||
                                    selectedRacialFeatChoicesConfig.abilityBonus ||
                                    selectedRacialFeatChoicesConfig.autoGrants) && (
                                  <FeatChoicesPanel
                                    feat={selectedRacialFeat}
                                    config={selectedRacialFeatChoicesConfig}
                                    selections={racialFeatSelections}
                                    onChange={setRacialFeatSelections}
                                    currentStats={preFeatStats}
                                    proficientSkills={baseRacialSkills}
                                    knownLanguages={[...baseRaceLanguages, ...selectedExtraLanguages]}
                                    knownCantrips={selectedRacialCantrip ? [selectedRacialCantrip] : []}
                                    isWarlock={selectedClass?.id === 'warlock' || selectedClass?.name === 'Колдун'}
                                  />
                                )}

                                <div className="text-[11px] font-medium text-[#8B4513]">
                                  {selectedRacialFeat.summary}
                                </div>
                                <div className="text-[11px] text-[#3D2012] whitespace-pre-line leading-relaxed pt-1.5 border-t border-[rgba(201,168,76,0.3)] max-h-36 overflow-y-auto">
                                  {selectedRacialFeat.description}
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      )}

                      {/* Cantrip Selector */}
                      {racialChoicesConfig?.needsCantrip && (() => {
                        const clsTarget = racialChoicesConfig?.cantripClass || 'wizard';
                        const CLASS_RU_LABELS: Record<string, string> = {
                          wizard: 'волшебника',
                          druid: 'друида',
                          cleric: 'жреца',
                          sorcerer: 'чародея',
                          warlock: 'колдуна',
                          bard: 'барда',
                          artificer: 'изобретателя',
                          any: 'любого класса'
                        };
                        const clsLabel = CLASS_RU_LABELS[clsTarget] || clsTarget;
                        const raceLabel = selectedSubrace?.name || selectedRace?.name || 'раса';
                        const abilityChoice = racialChoicesConfig.cantripConfig?.abilityChoice;

                        return (
                          <div
                            className="p-3.5 rounded-lg space-y-2.5"
                            style={{
                              background: 'rgba(232, 211, 162, 0.3)',
                              border: '1px solid rgba(201, 168, 76, 0.4)'
                            }}
                          >
                            <div className="flex items-center justify-between">
                              <label className="parchment-label text-xs font-bold block" style={{ color: '#3D2012' }}>
                                ✨ Заговор {clsLabel} ({raceLabel}):
                              </label>
                              {selectedRacialCantrip ? (
                                <span className="text-[11px] font-semibold text-[#4a7c3f]">✓ Выбрано</span>
                              ) : (
                                <span className="text-[11px] font-semibold text-[#B45309]">Обязательный выбор</span>
                              )}
                            </div>
                            <select
                              value={selectedRacialCantrip}
                              onChange={e => setSelectedRacialCantrip(e.target.value)}
                              className="parchment-select w-full text-xs py-1.5 px-2.5"
                            >
                              <option value="">-- Выберите дополнительный заговор {clsLabel} --</option>
                              {availableRacialCantrips.map(spell => (
                                <option key={spell.name} value={spell.name}>
                                  {spell.name} {spell.nameEn ? `(${spell.nameEn})` : ''} · {spell.school}
                                </option>
                              ))}
                            </select>

                            {/* MPMM Spellcasting Ability Picker */}
                            {abilityChoice && abilityChoice.length > 1 && (
                              <div className="flex items-center justify-between pt-1 border-t border-[rgba(201,168,76,0.3)]">
                                <span className="text-[11px] text-[#8B6914] font-semibold">Базовая характеристика заговора:</span>
                                <div className="flex items-center gap-1.5">
                                  {abilityChoice.map(ab => (
                                    <button
                                      key={ab}
                                      type="button"
                                      onClick={() => setSelectedRacialSpellAbility(ab)}
                                      className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer transition-all ${
                                        selectedRacialSpellAbility === ab
                                          ? 'bg-[#8B4513] text-[#FFE58F] shadow-xs'
                                          : 'bg-[rgba(251,240,220,0.6)] text-[#5C341F] hover:bg-[rgba(201,168,76,0.2)]'
                                      }`}
                                    >
                                      {ab}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {selectedRacialCantrip && (() => {
                              const spellObj = availableRacialCantrips.find(s => s.name === selectedRacialCantrip);
                              if (!spellObj) return null;
                              return (
                                <div
                                  className="p-2.5 rounded text-xs space-y-1 shadow-sm"
                                  style={{ background: 'rgba(251, 240, 220, 0.85)', border: '1px solid rgba(201, 168, 76, 0.4)' }}
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-[#3D2012]">{spellObj.name} {spellObj.nameEn ? `(${spellObj.nameEn})` : ''}</span>
                                    <span className="text-[10px] text-[#8B6914]">{spellObj.school} · Дистанция: {spellObj.range}</span>
                                  </div>
                                  <div className="text-[11px] text-[#5C341F] line-clamp-2">{spellObj.description}</div>
                                </div>
                              );
                            })()}
                          </div>
                        );
                      })()}

                      {/* Racial Tool Choice (supports single or multiple tools, e.g. Autognome 2 artisan tools) */}
                      {racialChoicesConfig?.needsTool && (() => {
                        const toolCount = racialChoicesConfig.toolCount || 1;
                        return (
                          <div
                            className="p-3.5 rounded-lg space-y-2.5"
                            style={{
                              background: 'rgba(232, 211, 162, 0.3)',
                              border: '1px solid rgba(201, 168, 76, 0.4)'
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <label className="parchment-label text-xs font-bold block" style={{ color: '#3D2012' }}>
                                ⚒️ Владение инструментами{toolCount > 1 ? ` (выберите ${toolCount})` : ''}:
                              </label>
                              <span className="text-[11px] font-semibold text-[#4a7c3f]">
                                {toolCount > 1
                                  ? `Выбрано: ${selectedRacialTools.length} / ${toolCount}`
                                  : selectedRacialTools[0]
                                    ? `✓ Выбрано: ${selectedRacialTools[0]}`
                                    : 'Требуется выбор'}
                              </span>
                            </div>
                            {toolCount > 1 || racialChoicesConfig.toolOptions.length <= 4 ? (
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
                                {racialChoicesConfig.toolOptions.map(tool => {
                                  const isSel = selectedRacialTools.includes(tool);
                                  const isDisabled = !isSel && toolCount > 1 && selectedRacialTools.length >= toolCount;
                                  return (
                                    <button
                                      key={tool}
                                      type="button"
                                      disabled={isDisabled}
                                      onClick={() => {
                                        if (toolCount === 1) {
                                          setSelectedRacialTools([tool]);
                                        } else {
                                          setSelectedRacialTools(prev =>
                                            prev.includes(tool)
                                              ? prev.filter(t => t !== tool)
                                              : prev.length < toolCount
                                                ? [...prev, tool]
                                                : prev
                                          );
                                        }
                                      }}
                                      className={`p-2 rounded text-xs text-center transition-all ${
                                        isDisabled
                                          ? 'opacity-45 cursor-not-allowed'
                                          : isSel
                                            ? 'font-bold shadow-xs cursor-pointer'
                                            : 'hover:bg-[rgba(201,168,76,0.15)] text-[#5C341F] cursor-pointer'
                                      }`}
                                      style={
                                        isSel
                                          ? { background: '#E8D3A2', border: '1px solid #C9A84C', color: '#3D2012' }
                                          : { background: 'rgba(251, 240, 220, 0.6)', border: '1px solid rgba(139, 105, 20, 0.2)', color: '#5C341F' }
                                      }
                                    >
                                      {isSel ? '✓ ' : ''}{tool}
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              <select
                                value={selectedRacialTools[0] || ''}
                                onChange={e => setSelectedRacialTools(e.target.value ? [e.target.value] : [])}
                                className="parchment-select w-full text-xs py-1.5 px-2.5"
                              >
                                <option value="">-- Выберите инструмент --</option>
                                {racialChoicesConfig.toolOptions.map(tool => (
                                  <option key={tool} value={tool}>
                                    {tool}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        );
                      })()}

                      {/* Racial Weapon Proficiency Choice */}
                      {racialChoicesConfig?.needsWeaponProf && (() => {
                        const weaponCount = racialChoicesConfig.weaponProfConfig?.count || 1;
                        return (
                          <div
                            className="p-3.5 rounded-lg space-y-2.5"
                            style={{
                              background: 'rgba(232, 211, 162, 0.3)',
                              border: '1px solid rgba(201, 168, 76, 0.4)'
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <label className="parchment-label text-xs font-bold block" style={{ color: '#3D2012' }}>
                                ⚔️ Владение оружием (выберите {weaponCount}):
                              </label>
                              <span className="text-[11px] font-semibold text-[#4a7c3f]">
                                Выбрано: {selectedRacialWeapons.length} / {weaponCount}
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
                              {racialWeaponProfOptions.map(weapon => {
                                const isSel = selectedRacialWeapons.includes(weapon);
                                const isDisabled = !isSel && selectedRacialWeapons.length >= weaponCount;
                                return (
                                  <button
                                    key={weapon}
                                    type="button"
                                    disabled={isDisabled}
                                    onClick={() =>
                                      setSelectedRacialWeapons(prev =>
                                        prev.includes(weapon)
                                          ? prev.filter(w => w !== weapon)
                                          : prev.length < weaponCount
                                            ? [...prev, weapon]
                                            : prev
                                      )
                                    }
                                    className={`p-2 rounded text-xs text-center transition-all ${
                                      isDisabled
                                        ? 'opacity-45 cursor-not-allowed'
                                        : isSel
                                          ? 'font-bold shadow-xs cursor-pointer'
                                          : 'hover:bg-[rgba(201,168,76,0.15)] text-[#5C341F] cursor-pointer'
                                    }`}
                                    style={
                                      isSel
                                        ? { background: '#E8D3A2', border: '1px solid #C9A84C', color: '#3D2012' }
                                        : { background: 'rgba(251, 240, 220, 0.6)', border: '1px solid rgba(139, 105, 20, 0.2)', color: '#5C341F' }
                                    }
                                  >
                                    {isSel ? '✓ ' : ''}{weapon}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}

                      {/* Size Choice (MPMM) */}
                      {racialChoicesConfig?.needsSizeChoice && (
                        <div
                          className="p-3.5 rounded-lg space-y-2.5"
                          style={{
                            background: 'rgba(232, 211, 162, 0.3)',
                            border: '1px solid rgba(201, 168, 76, 0.4)'
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <label className="parchment-label text-xs font-bold block" style={{ color: '#3D2012' }}>
                              📏 Размер персонажа (на ваш выбор):
                            </label>
                            <span className="text-[11px] font-semibold text-[#4a7c3f]">✓ Выбран: {selectedRacialSize}</span>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {(racialChoicesConfig.availableSizes || ['Средний', 'Маленький']).map(sz => {
                              const isSel = selectedRacialSize === sz;
                              return (
                                <button
                                  key={sz}
                                  type="button"
                                  onClick={() => setSelectedRacialSize(sz)}
                                  className={`p-2 rounded text-xs text-center cursor-pointer transition-all ${
                                    isSel ? 'font-bold shadow-xs' : 'hover:bg-[rgba(201,168,76,0.15)] text-[#5C341F]'
                                  }`}
                                  style={
                                    isSel
                                      ? { background: '#E8D3A2', border: '1px solid #C9A84C', color: '#3D2012' }
                                      : { background: 'rgba(251, 240, 220, 0.6)', border: '1px solid rgba(139, 105, 20, 0.2)', color: '#5C341F' }
                                  }
                                >
                                  {isSel ? '✓ ' : ''}{sz}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Custom Feature Choice (Mutations, Seasons, etc.) */}
                      {racialChoicesConfig?.needsCustomFeature && racialChoicesConfig.customFeature && (
                        <div
                          className="p-3.5 rounded-lg space-y-2.5"
                          style={{
                            background: 'rgba(232, 211, 162, 0.3)',
                            border: '1px solid rgba(201, 168, 76, 0.4)'
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <label className="parchment-label text-xs font-bold block" style={{ color: '#3D2012' }}>
                              🧬 {racialChoicesConfig.customFeature.featureName}:
                            </label>
                            {selectedCustomFeatureOptionId ? (
                              <span className="text-[11px] font-semibold text-[#4a7c3f]">✓ Выбрано</span>
                            ) : (
                              <span className="text-[11px] font-semibold text-[#B45309]">Обязательный выбор</span>
                            )}
                          </div>
                          <div className="space-y-2">
                            {racialChoicesConfig.customFeature.options.map(opt => {
                              const isSel = selectedCustomFeatureOptionId === opt.id;
                              return (
                                <div
                                  key={opt.id}
                                  onClick={() => setSelectedCustomFeatureOptionId(opt.id)}
                                  className={`p-2.5 rounded-lg cursor-pointer transition-all border ${
                                    isSel
                                      ? 'bg-[rgba(251,240,220,0.95)] border-[#C9A84C] shadow-xs'
                                      : 'bg-[rgba(251,240,220,0.5)] border-[rgba(139,105,20,0.2)] hover:border-[#C9A84C]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-[#3D2012]">
                                      {isSel ? '✓ ' : ''}{opt.name}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-[#5C341F] mt-1 leading-relaxed">{opt.description}</p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Draconic Ancestry */}
                      {racialChoicesConfig?.needsDragonColor && (
                        <div
                          className="p-3.5 rounded-lg space-y-2.5"
                          style={{
                            background: 'rgba(232, 211, 162, 0.3)',
                            border: '1px solid rgba(201, 168, 76, 0.4)'
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <label className="parchment-label text-xs font-bold block" style={{ color: '#3D2012' }}>
                              🐉 Драконье наследие (выберите предка):
                            </label>
                            <span className="text-[11px] font-semibold text-[#4a7c3f]">
                              {selectedDragonAncestry.color} дракон ({selectedDragonAncestry.damageType})
                            </span>
                          </div>
                          <select
                            value={selectedDragonColor}
                            onChange={e => setSelectedDragonColor(e.target.value)}
                            className="parchment-select w-full text-xs py-1.5 px-2.5"
                          >
                            {DRAGON_ANCESTRIES.map(da => (
                              <option key={da.color} value={da.color}>
                                {da.color} дракон — {da.damageType} ({da.breathShape}, спасбросок {da.saveAbility})
                              </option>
                            ))}
                          </select>
                          {selectedDragonAncestry && (
                            <div
                              className="p-3 rounded-lg text-xs space-y-1.5 shadow-sm"
                              style={{
                                background: 'rgba(251, 240, 220, 0.85)',
                                border: '1px solid rgba(201, 168, 76, 0.4)'
                              }}
                            >
                              <div className="font-bold text-[#3D2012] flex items-center justify-between">
                                <span>Предок: {selectedDragonAncestry.color} дракон</span>
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold" style={{ background: '#E8D3A2', color: '#5C341F' }}>
                                  Урон: {selectedDragonAncestry.damageType}
                                </span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] pt-1 border-t border-[rgba(201,168,76,0.3)]">
                                <div><strong className="text-[#3D2012]">Дыхание: </strong><span className="text-[#5C341F]">{selectedDragonAncestry.breathShape}</span></div>
                                <div><strong className="text-[#3D2012]">Спасбросок: </strong><span className="text-[#5C341F]">{selectedDragonAncestry.saveAbility} (половина урона при успехе)</span></div>
                                <div className="sm:col-span-2"><strong className="text-[#3D2012]">Сопротивление: </strong><span className="text-[#5C341F]">к урону типа «{selectedDragonAncestry.damageType}»</span></div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Interactive Language Checkboxes */}
                      {racialChoicesConfig && racialChoicesConfig.extraLanguageCount > 0 && (
                        <div
                          className="p-3.5 rounded-lg space-y-3"
                          style={{
                            background: 'rgba(232, 211, 162, 0.3)',
                            border: '1px solid rgba(201, 168, 76, 0.4)'
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <label className="parchment-label text-xs font-bold block" style={{ color: '#3D2012' }}>
                              🗣️ Дополнительные языки (выберите {racialChoicesConfig.extraLanguageCount}):
                            </label>
                            <span
                              className={`text-[11px] font-medium px-2 py-0.5 rounded ${
                                selectedExtraLanguages.length === racialChoicesConfig.extraLanguageCount
                                  ? 'bg-[rgba(74,124,63,0.15)] text-[#4a7c3f] font-bold'
                                  : 'bg-[rgba(180,83,9,0.1)] text-[#B45309]'
                              }`}
                            >
                              Выбрано {selectedExtraLanguages.length} из {racialChoicesConfig.extraLanguageCount}
                            </span>
                          </div>

                          {/* Standard Languages */}
                          <div className="space-y-1.5">
                            <span className="text-[11px] font-semibold text-[#8B6914] block">
                              Обычные языки:
                            </span>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                              {STANDARD_LANGUAGES.map(lang => {
                                const isBase = baseRaceLanguages.includes(lang);
                                const isSelected = selectedExtraLanguages.includes(lang);
                                const isMaxReached = selectedExtraLanguages.length >= racialChoicesConfig.extraLanguageCount;
                                const isDisabled = isBase || (!isSelected && isMaxReached);

                                return (
                                  <label
                                    key={lang}
                                    onClick={e => {
                                      e.preventDefault();
                                      if (!isBase) handleToggleExtraLanguage(lang);
                                    }}
                                    className={`flex items-center gap-1.5 p-1.5 rounded text-xs select-none transition-all ${
                                      isBase
                                        ? 'cursor-default opacity-85'
                                        : isDisabled
                                        ? 'cursor-not-allowed opacity-50'
                                        : 'cursor-pointer hover:bg-[rgba(201,168,76,0.2)]'
                                    } ${isSelected ? 'font-bold' : ''}`}
                                    style={
                                      isSelected
                                        ? { background: '#E8D3A2', border: '1px solid #C9A84C', color: '#3D2012' }
                                        : isBase
                                        ? { background: 'rgba(232, 211, 162, 0.25)', border: '1px dashed rgba(139, 105, 20, 0.3)', color: '#5C341F' }
                                        : { background: 'rgba(251, 240, 220, 0.6)', border: '1px solid rgba(139, 105, 20, 0.2)', color: '#3D2012' }
                                    }
                                  >
                                    <input
                                      type="checkbox"
                                      checked={isBase || isSelected}
                                      disabled={isDisabled}
                                      readOnly
                                      className="accent-[#8B4513] rounded cursor-pointer"
                                    />
                                    <span className="truncate flex-1">{lang}</span>
                                    {isBase && (
                                      <span className="text-[9px] px-1 py-0.5 rounded font-semibold text-[#8B6914] bg-[rgba(201,168,76,0.25)]">
                                        ✓ От расы
                                      </span>
                                    )}
                                  </label>
                                );
                              })}
                            </div>
                          </div>

                          {/* Exotic Languages */}
                          <div className="space-y-1.5 pt-1">
                            <span className="text-[11px] font-semibold text-[#8B6914] block">
                              Экзотические языки:
                            </span>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                              {EXOTIC_LANGUAGES.map(lang => {
                                const isBase = baseRaceLanguages.includes(lang);
                                const isSelected = selectedExtraLanguages.includes(lang);
                                const isMaxReached = selectedExtraLanguages.length >= racialChoicesConfig.extraLanguageCount;
                                const isDisabled = isBase || (!isSelected && isMaxReached);

                                return (
                                  <label
                                    key={lang}
                                    onClick={e => {
                                      e.preventDefault();
                                      if (!isBase) handleToggleExtraLanguage(lang);
                                    }}
                                    className={`flex items-center gap-1.5 p-1.5 rounded text-xs select-none transition-all ${
                                      isBase
                                        ? 'cursor-default opacity-85'
                                        : isDisabled
                                        ? 'cursor-not-allowed opacity-50'
                                        : 'cursor-pointer hover:bg-[rgba(201,168,76,0.2)]'
                                    } ${isSelected ? 'font-bold' : ''}`}
                                    style={
                                      isSelected
                                        ? { background: '#E8D3A2', border: '1px solid #C9A84C', color: '#3D2012' }
                                        : isBase
                                        ? { background: 'rgba(232, 211, 162, 0.25)', border: '1px dashed rgba(139, 105, 20, 0.3)', color: '#5C341F' }
                                        : { background: 'rgba(251, 240, 220, 0.6)', border: '1px solid rgba(139, 105, 20, 0.2)', color: '#3D2012' }
                                    }
                                  >
                                    <input
                                      type="checkbox"
                                      checked={isBase || isSelected}
                                      disabled={isDisabled}
                                      readOnly
                                      className="accent-[#8B4513] rounded cursor-pointer"
                                    />
                                    <span className="truncate flex-1">{lang}</span>
                                    {isBase && (
                                      <span className="text-[9px] px-1 py-0.5 rounded font-semibold text-[#8B6914] bg-[rgba(201,168,76,0.25)]">
                                        ✓ От расы
                                      </span>
                                    )}
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Highlights Summary Card */}
                      <div className="p-4 rounded-lg space-y-3" style={{ background: 'rgba(245, 230, 200, 0.75)', border: '1px solid rgba(201, 168, 76, 0.4)' }}>
                        <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                          <div>
                            <h3 className="text-sm font-bold text-[#3D2012]">
                              {selectedRace.name} {selectedSubrace ? `(${selectedSubrace.name})` : ''}
                            </h3>
                            <p className="text-[11px] text-[#8B6914]">{selectedRace.description}</p>
                          </div>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider" style={{ background: '#E8D3A2', color: '#5C341F' }}>
                            {selectedRace.category}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                          <div className="p-2 rounded" style={{ background: 'rgba(232, 211, 162, 0.25)' }}>
                            <div className="text-[10px] text-[#8B6914]">Бонусы:</div>
                            <div className="font-bold text-[#4a7c3f]">
                              {Object.entries(racialBonuses).filter(([_, v]) => typeof v === 'number' && v !== 0).map(([k, v]) => `${k} ${formatAbilityBonus(v as number)}`).join(', ') || 'Нет'}
                            </div>
                          </div>
                          <div className="p-2 rounded" style={{ background: 'rgba(232, 211, 162, 0.25)' }}>
                            <div className="text-[10px] text-[#8B6914]">Скорость:</div>
                            <div className="font-bold text-[#3D2012]">
                              {selectedSubrace?.speed || selectedRace.speed} футов
                            </div>
                          </div>
                          <div className="p-2 rounded" style={{ background: 'rgba(232, 211, 162, 0.25)' }}>
                            <div className="text-[10px] text-[#8B6914]">Тёмное зрение:</div>
                            <div className="font-bold text-[#3D2012]">
                              {selectedRace.darkvision ? `${selectedRace.darkvision} фт` : 'Нет'}
                            </div>
                          </div>
                          <div className="p-2 rounded" style={{ background: 'rgba(232, 211, 162, 0.25)' }}>
                            <div className="text-[10px] text-[#8B6914]">Расовые навыки:</div>
                            <div className="font-bold text-[#5C3A6E]">
                              {finalRacialSkills.length > 0 ? finalRacialSkills.join(', ') : 'Нет'}
                            </div>
                          </div>
                        </div>

                        {/* Traits breakdown */}
                        <div className="space-y-1.5 text-xs pt-1">
                          <span className="font-semibold text-[#5C341F] text-[11px]">📜 Расовые особенности и черты:</span>
                          <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                            {[...(selectedRace.traits || []), ...(selectedSubrace?.traits || [])].map((t, idx) => (
                              <div key={idx} className="p-2 rounded text-[11px]" style={{ background: 'rgba(232, 211, 162, 0.15)', border: '1px solid rgba(201, 168, 76, 0.2)' }}>
                                <strong className="text-[#3D2012]">{t.name}: </strong>
                                <span className="text-[#5C341F]">{t.description}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="p-8 rounded-lg text-center flex flex-col items-center justify-center space-y-2" style={{ background: 'rgba(232, 211, 162, 0.2)', border: '1px dashed rgba(201, 168, 76, 0.4)' }}>
                      <span className="text-3xl">👤</span>
                      <span className="font-bold text-sm text-[#3D2012]">Раса ещё не выбрана</span>
                      <p className="text-xs text-[#5C341F] max-w-sm">
                        Выберите расу персонажа из списка слева, чтобы настроить её разновидность, увидеть характеристики и разблокировать генератор имени.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════
              ШАГ 2: КЛАСС И НАВЫКИ
          ══════════════════════════════════════════════ */}
          {currentStep === 2 && (
            <div className="space-y-6">
              {/* Class Selection Carousel / Grid */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="parchment-label text-sm font-bold block" style={{ color: '#3D2012' }}>
                    Выберите класс персонажа:
                  </label>
                  <span className="text-xs text-[#8B6914]">Кость хитов и спасброски назначаются автоматически</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
                  {DND_COMPENDIUM_CLASSES.map(cls => {
                    const isSel = cls.id === selectedClassId;
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => handleSelectClass(cls)}
                        className={`p-2.5 rounded-lg text-center cursor-pointer transition-all flex flex-col items-center gap-1 ${
                          isSel ? 'font-bold shadow-md scale-102' : 'hover:bg-[rgba(201,168,76,0.15)] text-[#5C341F]'
                        }`}
                        style={
                          isSel
                            ? { background: '#E8D3A2', border: '2px solid #C9A84C', color: '#3D2012' }
                            : { background: 'rgba(245, 230, 200, 0.6)', border: '1px solid rgba(139, 105, 20, 0.25)' }
                        }
                      >
                        <span className="text-2xl">{cls.emoji}</span>
                        <span className="text-xs font-semibold">{cls.name}</span>
                        <span className="text-[10px] opacity-75 font-mono">1d{cls.hitDieSize}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Class Feature Details & Proficiency summary */}
              <div className="p-4 rounded-lg space-y-3" style={{ background: 'rgba(245, 230, 200, 0.75)', border: '1px solid rgba(201, 168, 76, 0.4)' }}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b pb-2.5 gap-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{selectedClass.emoji}</span>
                    <div>
                      <h3 className="text-base font-bold text-[#3D2012]">{selectedClass.name} ({selectedClass.nameEn})</h3>
                      <p className="text-xs text-[#8B6914]">{selectedClass.role}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-1 rounded text-xs font-bold" style={{ background: 'rgba(139, 37, 0, 0.1)', color: '#8B2500', border: '1px solid rgba(139, 37, 0, 0.25)' }}>
                      🎲 Кость хитов: 1d{selectedClass.hitDieSize}
                    </span>
                    <span className="px-2.5 py-1 rounded text-xs font-bold" style={{ background: 'rgba(92, 58, 110, 0.1)', color: '#5C3A6E', border: '1px solid rgba(92, 58, 110, 0.25)' }}>
                      🛡️ Спасброски: {selectedClass.savingThrowProfs.map(a => ABILITY_FULL[a]).join(', ')}
                    </span>
                  </div>
                </div>

                <div className="text-xs text-[#5C341F] space-y-1">
                  <div><strong>Владение оружием и доспехами: </strong>{selectedClass.armorWeaponProfs}</div>
                  <div><strong>Особенности 1-го уровня: </strong>{selectedClass.featuresAt1}</div>
                </div>
              </div>

              {/* ── Subclass Selection at 1st Level (Cleric, Sorcerer, Warlock) ── */}
              {selectedClass.subclassLevel === 1 && selectedClass.subclasses && selectedClass.subclasses.length > 0 && (
                <div className="p-4 rounded-lg space-y-3" style={{ background: 'rgba(232, 211, 162, 0.45)', border: '2px solid #C9A84C' }}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.4)' }}>
                    <div>
                      <h4 className="text-sm font-bold flex items-center gap-1.5" style={{ color: '#3D2012' }}>
                        <CrownRulerIcon size={16} />
                        <span>{selectedClass.subclassTitle || 'Выбор архетипа / подкласса'} (1-й уровень)</span>
                      </h4>
                      <p className="text-[11px] text-[#8B6914]">
                        Класс «{selectedClass.name}» определяет свой архетип уже на 1-м уровне. Выберите специализацию вашего персонажа:
                      </p>
                    </div>
                    {selectedSubclass && (
                      <span className="text-xs font-bold px-2.5 py-1 rounded shadow-xs self-start sm:self-auto" style={{ background: '#5C341F', color: '#FFE58F' }}>
                        Выбран: {selectedSubclass.name}
                      </span>
                    )}
                  </div>

                  {/* Subclass cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1">
                    {selectedClass.subclasses.map(sub => {
                      const isSel = sub.id === selectedSubclassId || sub.name === selectedSubclassId;
                      const lvl1Features = sub.features.filter(f => f.level <= 1);
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => setSelectedSubclassId(sub.id)}
                          className={`p-3 rounded-lg text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                            isSel ? 'shadow-md scale-[1.01]' : 'hover:bg-[rgba(201,168,76,0.18)]'
                          }`}
                          style={
                            isSel
                              ? { background: '#E8D3A2', border: '2px solid #5C341F', color: '#3D2012' }
                              : { background: 'rgba(245, 230, 200, 0.75)', border: '1px solid rgba(139, 105, 20, 0.3)', color: '#4A2A18' }
                          }
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-xs" style={{ color: isSel ? '#3D2012' : '#5C341F' }}>{sub.name}</span>
                              <span className="text-[10px] opacity-70 italic">{sub.nameEn}</span>
                            </div>
                            <p className="text-[11px] mt-1 leading-snug line-clamp-3 opacity-90">{sub.description}</p>
                          </div>
                          {lvl1Features.length > 0 && (
                            <div className="text-[10px] pt-1.5 border-t border-[rgba(201,168,76,0.3)] space-y-0.5">
                              <span className="font-semibold text-[#6B3A2A]">Умения 1-го уровня:</span>
                              <div className="text-[#3D2012] line-clamp-2">
                                {lvl1Features.map(f => f.name).join(', ')}
                              </div>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ── Subclass Preview for Classes Choosing Subclass at Level 2 or 3 ── */}
              {selectedClass.subclassLevel > 1 && selectedClass.subclasses && selectedClass.subclasses.length > 0 && (
                <div className="p-4 rounded-lg space-y-2.5" style={{ background: 'rgba(232, 211, 162, 0.3)', border: '1px solid rgba(201, 168, 76, 0.45)' }}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                    <h4 className="text-sm font-bold flex items-center gap-1.5" style={{ color: '#3D2012' }}>
                      <CrownRulerIcon size={15} />
                      <span>{selectedClass.subclassTitle || 'Архетип / подкласс'} (открывается на {selectedClass.subclassLevel}-м уровне)</span>
                    </h4>
                    <span className="text-[11px] font-semibold" style={{ color: '#6B3A2A' }}>
                      Доступно вариантов: {selectedClass.subclasses.length}
                    </span>
                  </div>
                  <p className="text-[11px] leading-snug" style={{ color: '#8B6914' }}>
                    По правилам D&D 5e класс «{selectedClass.name}» выбирает специализацию при повышении до {selectedClass.subclassLevel}-го уровня (в окне повышения уровня). Доступные пути развития:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedClass.subclasses.map(sub => (
                      <span
                        key={sub.id}
                        title={sub.description}
                        className="px-2 py-0.5 rounded text-[11px] font-medium"
                        style={{
                          background: 'rgba(245, 230, 200, 0.8)',
                          border: '1px solid rgba(139, 105, 20, 0.3)',
                          color: '#5C341F',
                        }}
                      >
                        {sub.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* ── Strict Class Skill Picker ── */}
              <div className="p-4 rounded-lg space-y-3" style={{ background: 'rgba(232, 211, 162, 0.35)', border: '1px solid rgba(201, 168, 76, 0.4)' }}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                  <div>
                    <h4 className="text-sm font-bold text-[#3D2012]">
                      Выбор классовых навыков
                    </h4>
                    <p className="text-[11px] text-[#8B6914]">
                      Классу положено выбрать строго <strong>{classSkillConfig.skillChoices}</strong> навыка из доступного списка.
                    </p>
                  </div>
                  <div className="text-xs font-bold px-3 py-1 rounded-full shadow-xs self-start sm:self-auto" style={{
                    background: selectedClassSkills.length === classSkillConfig.skillChoices ? '#D1E7DD' : '#FFF3CD',
                    color: selectedClassSkills.length === classSkillConfig.skillChoices ? '#0F5132' : '#664D03',
                    border: `1px solid ${selectedClassSkills.length === classSkillConfig.skillChoices ? '#BADBCC' : '#FFECB5'}`
                  }}>
                    Выбрано: {selectedClassSkills.length} из {classSkillConfig.skillChoices}
                  </div>
                </div>

                {/* Skill Options Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-1">
                  {classSkillConfig.skillOptions.map(skill => {
                    const isFromRace = finalRacialSkills.includes(skill);
                    const isSelected = selectedClassSkills.includes(skill);
                    const isRecommended = classSkillConfig.recommendedSkills.includes(skill);
                    const isMaxReached = selectedClassSkills.length >= classSkillConfig.skillChoices;
                    const isDisabled = isFromRace || (!isSelected && isMaxReached);

                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => handleToggleClassSkill(skill)}
                        disabled={isDisabled}
                        className={`p-2.5 rounded-md text-left text-xs transition-all flex items-center justify-between ${
                          isFromRace
                            ? 'opacity-85 cursor-not-allowed'
                            : isDisabled
                            ? 'opacity-50 cursor-not-allowed'
                            : 'cursor-pointer hover:shadow-xs'
                        }`}
                        style={
                          isFromRace
                            ? { background: 'rgba(92, 58, 110, 0.12)', border: '1px solid #5C3A6E', color: '#5C3A6E' }
                            : isSelected
                            ? { background: '#4a7c3f', border: '1px solid #365b2e', color: '#FFFFFF' }
                            : { background: 'rgba(245, 230, 200, 0.75)', border: '1px solid rgba(139, 105, 20, 0.3)', color: '#3D2012' }
                        }
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm flex items-center justify-center">
                            {isFromRace ? <LockSealIcon size={14} /> : isSelected ? '☑' : '☐'}
                          </span>
                          <div>
                            <div className="font-semibold flex items-center gap-1">
                              <span>{skill}</span>
                              {isRecommended && !isFromRace && <span title="Рекомендуется для этого класса" className="text-amber-500 text-[10px]">⭐</span>}
                            </div>
                            <div className="text-[10px] opacity-75">
                              {SKILL_MAP[skill] ? `${ABILITY_FULL[SKILL_MAP[skill]]} (${SKILL_MAP[skill]})` : ''}
                            </div>
                          </div>
                        </div>

                        {isFromRace ? (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold" style={{ background: '#5C3A6E', color: '#FFFFFF' }}>
                            {baseRacialSkills.includes(skill) ? 'От расы' : 'От черты'}
                          </span>
                        ) : isSelected ? (
                          <span className="text-[10px] font-bold">Выбран</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ── Fighting Style Selector (Fighter) ── */}
              {classChoicesConfig.needsFightingStyle && (
                <div
                  className="p-4 rounded-lg space-y-3"
                  style={{
                    background: 'rgba(232, 211, 162, 0.35)',
                    border: '1px solid rgba(201, 168, 76, 0.4)'
                  }}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                    <div>
                      <h4 className="text-sm font-bold text-[#3D2012] flex items-center gap-1.5">
                        <span>⚔️</span>
                        <span>Боевой стиль (выберите 1):</span>
                      </h4>
                      <p className="text-[11px] text-[#8B6914]">
                        Выберите боевую специализацию воина, дающую постоянный пассивный бонус.
                      </p>
                    </div>
                    {selectedFightingStyle && (
                      <span
                        className="text-xs font-bold px-2.5 py-1 rounded shadow-xs self-start sm:self-auto"
                        style={{ background: '#5C341F', color: '#FFE58F' }}
                      >
                        {FIGHTING_STYLES.find(fs => fs.id === selectedFightingStyle)?.name || 'Выбран'}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {getFightingStylesForClass('fighter').map(style => {
                      const isSel = selectedFightingStyle === style.id;
                      return (
                        <button
                          key={style.id}
                          type="button"
                          onClick={() => setSelectedFightingStyle(style.id)}
                          className={`p-3 rounded-lg text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                            isSel ? 'shadow-md scale-[1.01]' : 'hover:bg-[rgba(201,168,76,0.18)]'
                          }`}
                          style={
                            isSel
                              ? { background: '#E8D3A2', border: '2px solid #C9A84C', color: '#3D2012' }
                              : { background: 'rgba(245, 230, 200, 0.75)', border: '1px solid rgba(139, 105, 20, 0.3)', color: '#4A2A18' }
                          }
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-sm">{isSel ? '🔘' : '⚪'}</span>
                              <span className="font-bold text-xs" style={{ color: isSel ? '#3D2012' : '#5C341F' }}>
                                {style.name}
                              </span>
                            </div>
                            <span className="text-[10px] opacity-70 italic">{style.nameEn}</span>
                          </div>
                          <p className="text-[11px] leading-snug opacity-90 pl-5">{style.description}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ── Rogue Expertise Selector (Rogue) ── */}
              {classChoicesConfig.needsExpertise && (
                <div
                  className="p-4 rounded-lg space-y-3"
                  style={{
                    background: 'rgba(232, 211, 162, 0.35)',
                    border: '1px solid rgba(201, 168, 76, 0.4)'
                  }}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                    <div>
                      <h4 className="text-sm font-bold text-[#3D2012] flex items-center gap-1.5">
                        <span>⭐</span>
                        <span>Компетентность / Экспертиза (выберите {classChoicesConfig.expertiseCount} навыка):</span>
                      </h4>
                      <p className="text-[11px] text-[#8B6914]">
                        Бонус мастерства удваивается для любых проверок выбранных характеристик. Выберите из имеющихся владений:
                      </p>
                    </div>
                    <div
                      className="text-xs font-bold px-3 py-1 rounded-full shadow-xs self-start sm:self-auto"
                      style={{
                        background: selectedExpertise.length === classChoicesConfig.expertiseCount ? '#D1E7DD' : '#FFF3CD',
                        color: selectedExpertise.length === classChoicesConfig.expertiseCount ? '#0F5132' : '#664D03',
                        border: `1px solid ${selectedExpertise.length === classChoicesConfig.expertiseCount ? '#BADBCC' : '#FFECB5'}`
                      }}
                    >
                      Выбрано {selectedExpertise.length} из {classChoicesConfig.expertiseCount}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-1">
                    {availableExpertiseSkills.map(skill => {
                      const isSelected = selectedExpertise.includes(skill);
                      const isMaxReached = selectedExpertise.length >= classChoicesConfig.expertiseCount;
                      const isDisabled = !isSelected && isMaxReached;

                      return (
                        <button
                          key={skill}
                          type="button"
                          onClick={() => handleToggleExpertise(skill)}
                          disabled={isDisabled}
                          className={`p-2.5 rounded-md text-left text-xs transition-all flex items-center justify-between ${
                            isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:shadow-xs'
                          }`}
                          style={
                            isSelected
                              ? { background: '#E8D3A2', border: '2px solid #C9A84C', color: '#3D2012' }
                              : { background: 'rgba(245, 230, 200, 0.75)', border: '1px solid rgba(139, 105, 20, 0.3)', color: '#3D2012' }
                          }
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm">
                              {isSelected ? '⭐' : '☆'}
                            </span>
                            <div>
                              <div className="font-semibold text-xs text-[#3D2012]">
                                {skill}
                              </div>
                              <div className="text-[10px] text-[#8B6914]">
                                {SKILL_MAP[skill] ? `${ABILITY_FULL[SKILL_MAP[skill]]} (${SKILL_MAP[skill]})` : ''}
                              </div>
                            </div>
                          </div>
                          {isSelected && (
                            <span
                              className="px-1.5 py-0.5 rounded text-[10px] font-bold"
                              style={{ background: '#5C341F', color: '#FFE58F' }}
                            >
                              Экспертиза
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ── Ranger Favored Enemy & Favored Terrain (Ranger) ── */}
              {classChoicesConfig.needsFavoredEnemy && (
                <div
                  className="p-4 rounded-lg space-y-3"
                  style={{
                    background: 'rgba(232, 211, 162, 0.35)',
                    border: '1px solid rgba(201, 168, 76, 0.4)'
                  }}
                >
                  <div className="border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                    <h4 className="text-sm font-bold text-[#3D2012] flex items-center gap-1.5">
                      <span>🏹</span>
                      <span>Особенности следопыта (1 уровень):</span>
                    </h4>
                    <p className="text-[11px] text-[#8B6914]">
                      Настройте избранного врага и естественного исследователя (любимую местность) вашего следопыта.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {/* Favored Enemy */}
                    <div className="space-y-1.5">
                      <label className="parchment-label text-xs font-bold block" style={{ color: '#3D2012' }}>
                        Избранный враг:
                      </label>
                      <select
                        value={selectedFavoredEnemy}
                        onChange={e => setSelectedFavoredEnemy(e.target.value)}
                        className="parchment-select w-full text-xs py-2 px-2.5"
                      >
                        {RANGER_FAVORED_ENEMIES.map(enemy => (
                          <option key={enemy} value={enemy}>
                            {enemy}
                          </option>
                        ))}
                      </select>
                      <p className="text-[10px] text-[#5C341F]">
                        Преимущество на проверки Выживания при выслеживании и проверки Интеллекта для воспоминания информации.
                      </p>
                    </div>

                    {/* Favored Terrain */}
                    <div className="space-y-1.5">
                      <label className="parchment-label text-xs font-bold block" style={{ color: '#3D2012' }}>
                        Естественный исследователь (местность):
                      </label>
                      <select
                        value={selectedFavoredTerrain}
                        onChange={e => setSelectedFavoredTerrain(e.target.value)}
                        className="parchment-select w-full text-xs py-2 px-2.5"
                      >
                        {RANGER_FAVORED_TERRAINS.map(terrain => (
                          <option key={terrain} value={terrain}>
                            {terrain}
                          </option>
                        ))}
                      </select>
                      <p className="text-[10px] text-[#5C341F]">
                        Сложная местность не замедляет путешествие группы, невозможно заблудиться немагическим образом.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* ── Sorcerer Draconic Ancestor (Draconic Sorcerer) ── */}
              {classChoicesConfig.needsDraconicAncestor && (
                <div
                  className="p-4 rounded-lg space-y-3"
                  style={{
                    background: 'rgba(232, 211, 162, 0.35)',
                    border: '1px solid rgba(201, 168, 76, 0.4)'
                  }}
                >
                  <div className="border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                    <h4 className="text-sm font-bold text-[#3D2012] flex items-center gap-1.5">
                      <span>🐉</span>
                      <span>Драконий предок (Драконья кровь):</span>
                    </h4>
                    <p className="text-[11px] text-[#8B6914]">
                      Выберите вид дракона, кровь которого течёт в ваших жилах. Это определит связанный тип урона и устойчивость.
                    </p>
                  </div>

                  <div className="space-y-2 pt-1">
                    <label className="parchment-label text-xs font-bold block" style={{ color: '#3D2012' }}>
                      Вид дракона:
                    </label>
                    <select
                      value={selectedSorcererDragon}
                      onChange={e => setSelectedSorcererDragon(e.target.value)}
                      className="parchment-select w-full text-xs py-2 px-2.5"
                    >
                      {DRAGON_ANCESTRIES.map(d => (
                        <option key={d.color} value={d.color}>
                          {d.color} дракон (Урон: {d.damageType})
                        </option>
                      ))}
                    </select>

                    {selectedSorcererDragonAncestry && (
                      <div
                        className="p-3 rounded-lg text-xs space-y-1.5"
                        style={{
                          background: 'rgba(251, 240, 220, 0.9)',
                          border: '1px solid rgba(201, 168, 76, 0.5)'
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-[#3D2012]">
                            {selectedSorcererDragonAncestry.color} дракон
                          </span>
                          <span
                            className="px-2 py-0.5 rounded text-[10px] font-bold"
                            style={{ background: '#E8D3A2', color: '#5C341F' }}
                          >
                            Стихия: {selectedSorcererDragonAncestry.damageType}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#5C341F]">
                          <strong>Особенность чародея: </strong>
                          Вы говорите на драконьем языке, удваиваете бонус мастерства при проверках Харизмы при взаимодействии с драконами, ваш максимум хитов увеличивается на 1 за каждый уровень чародея, а ваш базовый КД без доспехов равен 13 + ЛОВ.
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── Sorcerer Divine Soul Affinity (Божественная душа) ── */}
              {classChoicesConfig.needsDivineAffinity && (
                <div
                  className="p-4 rounded-lg space-y-3"
                  style={{
                    background: 'rgba(232, 211, 162, 0.35)',
                    border: '1px solid rgba(201, 168, 76, 0.4)'
                  }}
                >
                  <div className="border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                    <h4 className="text-sm font-bold text-[#3D2012] flex items-center gap-1.5">
                      <span>✨</span>
                      <span>Божественное проявление (Божественная душа):</span>
                    </h4>
                    <p className="text-[11px] text-[#8B6914]">
                      Выберите источник вашей божественной магии — он дарует дополнительное заклинание 1-го круга и открывает доступ к списку заклинаний Жреца.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {DIVINE_AFFINITY_OPTIONS.map(opt => {
                      const isSel = selectedDivineAffinity === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedDivineAffinity(opt.id)}
                          className={`p-2.5 rounded-lg text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                            isSel ? 'shadow-md' : 'hover:bg-[rgba(201,168,76,0.18)]'
                          }`}
                          style={
                            isSel
                              ? { background: '#E8D3A2', border: '2px solid #5C341F', color: '#3D2012' }
                              : { background: 'rgba(245, 230, 200, 0.75)', border: '1px solid rgba(139, 105, 20, 0.3)', color: '#4A2A18' }
                          }
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-xs">{opt.name}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded font-bold bg-[#5C341F] text-[#FFE58F]">
                              {opt.spell}
                            </span>
                          </div>
                          <p className="text-[10px] opacity-90 leading-snug">{opt.description}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ── Warlock Genie Kind (Джинн) ── */}
              {classChoicesConfig.needsGenieKind && (
                <div
                  className="p-4 rounded-lg space-y-3"
                  style={{
                    background: 'rgba(232, 211, 162, 0.35)',
                    border: '1px solid rgba(201, 168, 76, 0.4)'
                  }}
                >
                  <div className="border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                    <h4 className="text-sm font-bold text-[#3D2012] flex items-center gap-1.5">
                      <span>🏺</span>
                      <span>Вид джинна-покровителя (Джинн):</span>
                    </h4>
                    <p className="text-[11px] text-[#8B6914]">
                      Выберите благородного джинна, с которым заключён ваш договор. Это определит стихию, тип дополнительного урона «Гнева джинна», вид сосуда и расширенный список заклинаний по правилам dnd.su.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {GENIE_KINDS_LIST.map(g => {
                      const isSel = g.id === selectedGenieKind;
                      const spellPreview = Object.values(g.spells).flat().slice(0, 4).join(', ') + '…';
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
                            <span
                              className="text-[10px] px-2 py-0.5 rounded font-bold"
                              style={{ background: '#5C341F', color: '#FFE58F' }}
                            >
                              {g.damageType}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#5C341F] space-y-1">
                            <div><strong>Стихия:</strong> {g.element}</div>
                            <div className="text-[10px] opacity-90 leading-tight"><strong>Сосуд:</strong> {g.vesselType}</div>
                            <div className="text-[10px] opacity-80 line-clamp-1"><strong>Заклинания:</strong> {spellPreview}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ── Стартовое снаряжение класса (dnd.su) ── */}
              <div
                className="p-4 rounded-lg space-y-4"
                style={{
                  background: 'rgba(232, 211, 162, 0.35)',
                  border: '1px solid rgba(201, 168, 76, 0.4)'
                }}
              >
                <div className="border-b pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                  <div>
                    <h4 className="text-sm font-bold text-[#3D2012] flex items-center gap-1.5">
                      <BackpackPackIcon size={18} />
                      <span>Стартовое снаряжение класса ({selectedClass.name}):</span>
                    </h4>
                    <p className="text-[11px] text-[#8B6914]">
                      Выберите стартовую экипировку по правилам D&D 5e. Выбранное оружие и доспехи автоматически влияют на КД и характеристики!
                    </p>
                  </div>
                </div>

                {selectedClass.startingEquipment?.choices && selectedClass.startingEquipment.choices.length > 0 ? (
                  <div className="space-y-3">
                    {selectedClass.startingEquipment.choices.map((choice, choiceIdx) => {
                      const selectedOptIdx = selectedClassEquipmentChoices[choiceIdx] ?? 0;
                      return (
                        <div key={choiceIdx} className="space-y-1.5">
                          <label className="text-xs font-bold text-[#5C341F] flex items-center gap-1">
                            <span>Выбор {choiceIdx + 1}:</span>
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {choice.options.map((opt, optIdx) => {
                              const isSelected = selectedOptIdx === optIdx;
                              const placeholder = detectWeaponCategoryPlaceholder(opt);
                              const isOptionAllowed = isStartingEquipmentOptionAllowed(opt);

                              return (
                                <div
                                  key={optIdx}
                                  className={`p-2.5 rounded-lg text-left transition-all flex flex-col gap-1.5 ${
                                    !isOptionAllowed
                                      ? 'opacity-55 cursor-not-allowed'
                                      : isSelected
                                      ? 'shadow-sm ring-1 ring-[#8B6914]'
                                      : 'hover:bg-[rgba(201,168,76,0.18)]'
                                  }`}
                                  style={
                                    isSelected
                                      ? { background: '#E8D3A2', border: '2px solid #5C341F', color: '#3D2012' }
                                      : { background: 'rgba(245, 230, 200, 0.75)', border: '1px solid rgba(139, 105, 20, 0.3)', color: '#4A2A18' }
                                  }
                                >
                                  <div
                                    role="button"
                                    tabIndex={isOptionAllowed ? 0 : -1}
                                    aria-disabled={!isOptionAllowed}
                                    onClick={() => {
                                      if (!isOptionAllowed) return;
                                      setSelectedClassEquipmentChoices(prev => ({
                                        ...prev,
                                        [choiceIdx]: optIdx
                                      }));
                                    }}
                                    onKeyDown={(e) => {
                                      if (!isOptionAllowed) return;
                                      if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        setSelectedClassEquipmentChoices(prev => ({
                                          ...prev,
                                          [choiceIdx]: optIdx
                                        }));
                                      }
                                    }}
                                    className={`flex items-start gap-2 select-none ${isOptionAllowed ? 'cursor-pointer' : 'cursor-not-allowed'}`}
                                    title={!isOptionAllowed ? 'Требуется владение (от выбранного домена, расы или черты)' : undefined}
                                  >
                                    <span className="text-sm mt-0.5">{!isOptionAllowed ? '🔒' : isSelected ? '🔘' : '⚪'}</span>
                                    <span className="text-xs font-medium leading-tight flex-1">
                                      {opt}
                                      {!isOptionAllowed && (
                                        <span className="block text-[10px] text-[#8B2500] font-semibold mt-0.5">
                                          Нет владения (нужен подходящий домен или раса)
                                        </span>
                                      )}
                                    </span>
                                  </div>

                                  {isSelected && placeholder.needed && (
                                    <div className="mt-1 pt-2 border-t border-[rgba(139,105,20,0.25)] space-y-2">
                                      {Array.from({ length: placeholder.count }).map((_, slotIdx) => {
                                        const pickerKey = `${choiceIdx}_${optIdx}_${slotIdx}`;
                                        const currentWeaponName = selectedCustomWeapons[pickerKey] || getDefaultWeaponForCategory(placeholder.category, slotIdx);
                                        const currentWeaponData = findWeaponByName(currentWeaponName);
                                        const isOpen = activeWeaponPickerKey === pickerKey;
                                        const availableWeapons = getWeaponsByCategory(placeholder.category);

                                        return (
                                          <div key={slotIdx} className="space-y-1">
                                            <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-[#5C341F]">
                                              <span className="flex items-center gap-1">
                                                <CrossedSwordsIcon size={13} />
                                                <span>{placeholder.count === 2 ? `Оружие ${slotIdx + 1}:` : 'Конкретное оружие:'}</span>
                                              </span>
                                              {currentWeaponData && (
                                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[rgba(139,105,20,0.15)] text-[#3D2012]">
                                                  {currentWeaponData.damageDice} {currentWeaponData.damageType}
                                                </span>
                                              )}
                                            </div>

                                            <button
                                              type="button"
                                              onClick={() => {
                                                setActiveWeaponPickerKey(prev => (prev === pickerKey ? null : pickerKey));
                                              }}
                                              className="parchment-btn-secondary w-full py-1.5 px-2 text-xs flex items-center justify-between gap-1 rounded transition-colors cursor-pointer"
                                              style={{ borderColor: '#C9A84C', background: 'rgba(251, 240, 220, 0.95)' }}
                                            >
                                              <span className="font-semibold text-[#3D2012] truncate">
                                                ⚔️ {currentWeaponName}
                                              </span>
                                              <span className="text-[10px] text-[#8B6914] shrink-0 font-medium">
                                                {isOpen ? '▲ Свернуть' : '▼ Выбрать другое'}
                                              </span>
                                            </button>

                                            {isOpen && (
                                              <div
                                                className="p-1.5 rounded-lg max-h-52 overflow-y-auto space-y-1 z-10 border shadow-md"
                                                style={{ background: '#FAF2E4', borderColor: '#C9A84C' }}
                                              >
                                                <div className="text-[10px] uppercase tracking-wider font-bold text-[#8B6914] px-1 pb-1 border-b border-[rgba(201,168,76,0.3)]">
                                                  Доступно ({availableWeapons.length} видов):
                                                </div>
                                                <div className="space-y-0.5">
                                                  {availableWeapons.map(w => {
                                                    const isCurrent = w.name === currentWeaponName;
                                                    const isProf = isProficientWithWeapon(w, wizardProfText);
                                                    return (
                                                      <button
                                                        key={w.name}
                                                        type="button"
                                                        onClick={() => {
                                                          setSelectedCustomWeapons(prev => ({
                                                            ...prev,
                                                            [pickerKey]: w.name
                                                          }));
                                                          setActiveWeaponPickerKey(null);
                                                        }}
                                                        className={`w-full text-left p-1.5 rounded text-xs transition-colors flex items-center justify-between gap-1.5 cursor-pointer ${
                                                          isCurrent ? 'bg-[#E8D3A2] font-bold border border-[#5C341F]' : 'hover:bg-[rgba(201,168,76,0.25)]'
                                                        }`}
                                                      >
                                                        <div className="flex flex-col min-w-0">
                                                          <span className="text-[#3D2012] truncate flex items-center gap-1.5">
                                                            <span>{w.name}</span>
                                                            {!isProf && (
                                                              <span className="text-[9px] px-1 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 font-semibold shrink-0">
                                                                Нет владения
                                                              </span>
                                                            )}
                                                          </span>
                                                          <span className="text-[10px] text-[#8B6914] truncate">
                                                            {w.category} • {w.properties.join(', ') || 'Стандартное'}
                                                          </span>
                                                        </div>
                                                        <div className="text-right shrink-0">
                                                          <span className="text-[10px] font-mono font-bold text-[#5C341F] bg-[rgba(245,230,200,0.85)] px-1.5 py-0.5 rounded border border-[rgba(139,105,20,0.25)]">
                                                            {w.damageDice} {w.damageType}
                                                          </span>
                                                        </div>
                                                      </button>
                                                    );
                                                  })}
                                                </div>
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })}

                                      {placeholder.hasShield && (
                                        <div className="flex items-center gap-1.5 text-xs text-[#5C341F] font-semibold pt-1">
                                          <EngravedShieldIcon size={14} />
                                          <span>В комплекте: Щит (+2 к КД)</span>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}

                    {selectedClass.startingEquipment.fixed && selectedClass.startingEquipment.fixed.length > 0 && (
                      <div className="pt-2 border-t space-y-2" style={{ borderColor: 'rgba(201, 168, 76, 0.25)' }}>
                        <div className="text-xs font-bold text-[#5C341F]">Гарантированное снаряжение:</div>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedClass.startingEquipment.fixed.map((item, idx) => {
                            const placeholder = detectWeaponCategoryPlaceholder(item);
                            if (!placeholder.needed) {
                              return (
                                <span
                                  key={idx}
                                  className="px-2.5 py-1 rounded text-xs"
                                  style={{ background: 'rgba(245, 230, 200, 0.85)', border: '1px solid rgba(139, 105, 20, 0.25)', color: '#3D2012' }}
                                >
                                  ✓ {item}
                                </span>
                              );
                            }
                            const w1 = selectedCustomWeapons[`fixed_${idx}_0`] || getDefaultWeaponForCategory(placeholder.category, 0);
                            const w2 = placeholder.count === 2
                              ? (selectedCustomWeapons[`fixed_${idx}_1`] || getDefaultWeaponForCategory(placeholder.category, 1))
                              : undefined;
                            const availableWeapons = getWeaponsByCategory(placeholder.category);
                            return (
                              <div
                                key={idx}
                                className="w-full p-2.5 rounded-lg space-y-2"
                                style={{ background: '#E8D3A2', border: '1.5px solid #5C341F', color: '#3D2012' }}
                              >
                                <div className="text-xs font-semibold text-[#3D2012]">
                                  ✓ {resolveFixedEquipmentDisplay(item, w1, w2)}
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {Array.from({ length: placeholder.count }).map((_, slotIdx) => {
                                    const pickerKey = `fixed_${idx}_${slotIdx}`;
                                    const currentWeaponName = selectedCustomWeapons[pickerKey] || getDefaultWeaponForCategory(placeholder.category, slotIdx);
                                    const currentWeaponData = findWeaponByName(currentWeaponName);
                                    const isOpen = activeWeaponPickerKey === pickerKey;
                                    return (
                                      <div key={slotIdx} className="space-y-1">
                                        <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-[#5C341F]">
                                          <span className="flex items-center gap-1">
                                            <CrossedSwordsIcon size={13} />
                                            <span>{placeholder.count === 2 ? `Оружие ${slotIdx + 1}:` : 'Конкретное оружие:'}</span>
                                          </span>
                                          {currentWeaponData && (
                                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[rgba(139,105,20,0.15)] text-[#3D2012]">
                                              {currentWeaponData.damageDice} {currentWeaponData.damageType}
                                            </span>
                                          )}
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => setActiveWeaponPickerKey(prev => (prev === pickerKey ? null : pickerKey))}
                                          className="parchment-btn-secondary w-full py-1.5 px-2 text-xs flex items-center justify-between gap-1 rounded transition-colors cursor-pointer"
                                          style={{ borderColor: '#C9A84C', background: 'rgba(251, 240, 220, 0.95)' }}
                                        >
                                          <span className="font-semibold text-[#3D2012] truncate">⚔️ {currentWeaponName}</span>
                                          <span className="text-[10px] text-[#8B6914] shrink-0 font-medium">
                                            {isOpen ? '▲ Свернуть' : '▼ Выбрать другое'}
                                          </span>
                                        </button>
                                        {isOpen && (
                                          <div
                                            className="p-1.5 rounded-lg max-h-52 overflow-y-auto space-y-1 z-10 border shadow-md"
                                            style={{ background: '#FAF2E4', borderColor: '#C9A84C' }}
                                          >
                                            <div className="text-[10px] uppercase tracking-wider font-bold text-[#8B6914] px-1 pb-1 border-b border-[rgba(201,168,76,0.3)]">
                                              Доступно ({availableWeapons.length} видов):
                                            </div>
                                            <div className="space-y-0.5">
                                              {availableWeapons.map(w => {
                                                const isCurrent = w.name === currentWeaponName;
                                                const isProf = isProficientWithWeapon(w, wizardProfText);
                                                return (
                                                  <button
                                                    key={w.name}
                                                    type="button"
                                                    onClick={() => {
                                                      setSelectedCustomWeapons(prev => ({ ...prev, [pickerKey]: w.name }));
                                                      setActiveWeaponPickerKey(null);
                                                    }}
                                                    className={`w-full text-left p-1.5 rounded text-xs transition-colors flex items-center justify-between gap-1.5 cursor-pointer ${
                                                      isCurrent ? 'bg-[#E8D3A2] font-bold border border-[#5C341F]' : 'hover:bg-[rgba(201,168,76,0.25)]'
                                                    }`}
                                                  >
                                                    <div className="flex flex-col min-w-0">
                                                      <span className="text-[#3D2012] truncate flex items-center gap-1.5">
                                                        <span>{w.name}</span>
                                                        {!isProf && (
                                                          <span className="text-[9px] px-1 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 font-semibold shrink-0">
                                                            Нет владения
                                                          </span>
                                                        )}
                                                      </span>
                                                      <span className="text-[10px] text-[#8B6914] truncate">
                                                        {w.category} • {w.properties.join(', ') || 'Стандартное'}
                                                      </span>
                                                    </div>
                                                    <div className="text-right shrink-0">
                                                      <span className="text-[10px] font-mono font-bold text-[#5C341F] bg-[rgba(245,230,200,0.85)] px-1.5 py-0.5 rounded border border-[rgba(139,105,20,0.25)]">
                                                        {w.damageDice} {w.damageType}
                                                      </span>
                                                    </div>
                                                  </button>
                                                );
                                              })}
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-xs text-[#5C341F] bg-[rgba(245,230,200,0.6)] p-3 rounded border border-[rgba(139,105,20,0.25)]">
                    <p className="font-bold mb-1">Стандартный набор:</p>
                    <p>{selectedClass.equipmentDefault}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════
              ШАГ 3: ПРЕДЫСТОРИЯ
          ══════════════════════════════════════════════ */}
          {currentStep === 3 && (
            <div className="space-y-6">
              {/* Background Selector Grid */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="parchment-label text-sm font-bold block" style={{ color: '#3D2012' }}>
                    Выберите предысторию персонажа:
                  </label>
                  <span className="text-xs text-[#8B6914]">
                    {backgroundSearch.trim()
                      ? `Найдено: ${filteredBackgrounds.length} из ${DND_COMPENDIUM_BACKGROUNDS.length}`
                      : `${DND_COMPENDIUM_BACKGROUNDS.length} вариантов предысторий`}
                  </span>
                </div>

                {/* Поле поиска предысторий */}
                <div className="relative">
                  <input
                    type="text"
                    value={backgroundSearch}
                    onChange={e => setBackgroundSearch(e.target.value)}
                    placeholder="Поиск предыстории (по названию, навыкам или описанию)…"
                    className="parchment-input-boxed text-xs w-full py-2 px-3 pr-8"
                  />
                  {backgroundSearch && (
                    <button
                      type="button"
                      onClick={() => setBackgroundSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#8B6914] hover:text-[#3D2012] font-bold p-1 cursor-pointer"
                      title="Очистить поиск"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {filteredBackgrounds.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-[380px] overflow-y-auto pr-1">
                    {filteredBackgrounds.map(bg => {
                      const isSel = bg.id === selectedBackgroundId;
                      return (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() => {
                            setSelectedBackgroundId(bg.id);
                            setSelectedBackgroundSkills([]);
                            setBackgroundSkillReplacements({});
                            setSelectedBackgroundLanguages([]);
                          }}
                          className={`p-2.5 rounded-lg text-left text-xs cursor-pointer transition-all ${
                            isSel ? 'font-bold shadow-sm' : 'hover:bg-[rgba(201,168,76,0.15)] text-[#5C341F]'
                          }`}
                          style={
                            isSel
                              ? { background: '#E8D3A2', border: '1px solid #C9A84C', color: '#3D2012' }
                              : { background: 'rgba(245, 230, 200, 0.6)', border: '1px solid rgba(139, 105, 20, 0.25)' }
                          }
                        >
                          <div className="font-bold">{bg.name}</div>
                          <div className="text-[10px] opacity-75">{bg.nameEn}</div>
                          <div className="text-[10px] font-mono mt-1 text-[#5C3A6E]">
                            {bg.skillProficiencies.length > 0
                              ? bg.skillProficiencies.join(', ') + (bg.skillChoices ? ` + ${bg.skillChoices.choose} на выбор` : '')
                              : bg.skillChoices
                                ? `Выбор навыков (${bg.skillChoices.choose})`
                                : 'Нет'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-4 rounded-lg text-center text-xs text-[#5C341F] bg-[rgba(245,230,200,0.5)] border border-[rgba(201,168,76,0.3)] space-y-2">
                    <p>По запросу «<span className="font-semibold text-[#3D2012]">{backgroundSearch}</span>» предысторий не найдено.</p>
                    <button
                      type="button"
                      onClick={() => setBackgroundSearch('')}
                      className="parchment-btn-secondary text-[11px] py-1 px-3 rounded cursor-pointer"
                    >
                      Сбросить поиск
                    </button>
                  </div>
                )}
              </div>

              {/* Background Detail & Skill Overlap Resolver */}
              <div className="p-4 rounded-lg space-y-4" style={{ background: 'rgba(245, 230, 200, 0.75)', border: '1px solid rgba(201, 168, 76, 0.4)' }}>
                <div className="border-b pb-2.5" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                  <h3 className="text-base font-bold text-[#3D2012]">
                    Предыстория: {selectedBackground.name} ({selectedBackground.nameEn})
                  </h3>
                  <p className="text-xs text-[#5C341F] mt-1">{selectedBackground.description}</p>
                </div>

                {/* Skills granted by background & overlap handling */}
                {selectedBackground.skillProficiencies.length > 0 && (
                  <div className="p-3 rounded-lg space-y-2" style={{ background: 'rgba(232, 211, 162, 0.25)', border: '1px solid rgba(201, 168, 76, 0.3)' }}>
                    <span className="text-xs font-bold text-[#3D2012] block">
                      🎯 Фиксированные навыки предыстории ({selectedBackground.skillProficiencies.length}):
                    </span>
                    <div className="space-y-2">
                      {selectedBackground.skillProficiencies.map(bgSkill => {
                        const isFromRace = finalRacialSkills.includes(bgSkill);
                        const isFromClass = selectedClassSkills.includes(bgSkill);
                        const isOverlapping = isFromRace || isFromClass;
                        const replacement = backgroundSkillReplacements[bgSkill] || '';

                        const otherReplacements = Object.entries(backgroundSkillReplacements)
                          .filter(([k]) => k !== bgSkill)
                          .map(([, v]) => v);

                        const availableReplacements = ALL_SKILLS.filter(s =>
                          !finalRacialSkills.includes(s) &&
                          !selectedClassSkills.includes(s) &&
                          !selectedBackground.skillProficiencies.includes(s) &&
                          !selectedBackgroundSkills.includes(s) &&
                          s !== bgSkill &&
                          !otherReplacements.includes(s)
                        );

                        return (
                          <div key={bgSkill} className="p-2.5 rounded text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2" style={{ background: 'rgba(245, 230, 200, 0.8)', border: '1px solid rgba(139, 105, 20, 0.3)' }}>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-[#3D2012]">{bgSkill}</span>
                              {isOverlapping && (
                                replacement ? (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold text-[#2b6cb0] bg-[rgba(43,108,176,0.1)] border border-[rgba(43,108,176,0.3)]">
                                    ✓ Заменён на «{replacement}»
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold text-[#8B2500] bg-[rgba(217,56,30,0.1)] border border-[rgba(217,56,30,0.3)] inline-flex items-center gap-1">
                                    <WarningSignIcon size={12} className="shrink-0" />
                                    <span>Уже получен от {isFromRace ? 'расы' : 'класса'}!</span>
                                  </span>
                                )
                              )}
                            </div>

                            {isOverlapping ? (
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] text-[#8B2500]">Выберите замену:</span>
                                <select
                                  value={replacement}
                                  onChange={e => {
                                    const val = e.target.value;
                                    setBackgroundSkillReplacements(prev => ({ ...prev, [bgSkill]: val }));
                                  }}
                                  className="parchment-select text-xs py-1 px-2"
                                >
                                  <option value="">— Выберите другой навык —</option>
                                  {availableReplacements.map(s => (
                                    <option key={s} value={s}>{s} ({SKILL_MAP[s]})</option>
                                  ))}
                                </select>
                              </div>
                            ) : (
                              <span className="text-[11px] text-[#4a7c3f] font-semibold">✓ Будет добавлен</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Skill Choices granted by background */}
                {selectedBackground.skillChoices && (
                  <div className="p-3 rounded-lg space-y-2.5" style={{ background: 'rgba(232, 211, 162, 0.25)', border: '1px solid rgba(201, 168, 76, 0.3)' }}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <span className="text-xs font-bold text-[#3D2012] block">
                        🎯 Навыки на выбор ({selectedBackgroundSkills.length} из {selectedBackground.skillChoices.choose}):
                      </span>
                      <span className={`text-[11px] font-semibold ${selectedBackgroundSkills.length === selectedBackground.skillChoices.choose ? 'text-[#4a7c3f]' : 'text-[#8B2500]'}`}>
                        {selectedBackgroundSkills.length === selectedBackground.skillChoices.choose
                          ? '✓ Выбор сделан'
                          : `Необходимо выбрать: ${selectedBackground.skillChoices.choose - selectedBackgroundSkills.length}`}
                      </span>
                    </div>

                    {selectedBackground.skillChoices.description && (
                      <p className="text-[11px] text-[#5C341F] italic">
                        {selectedBackground.skillChoices.description}
                      </p>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {selectedBackground.skillChoices.options.map(opt => {
                        const isFromRace = finalRacialSkills.includes(opt);
                        const isFromClass = selectedClassSkills.includes(opt);
                        const isFixedBg = selectedBackground.skillProficiencies.includes(opt);
                        const isAlreadyKnown = isFromRace || isFromClass || isFixedBg;
                        const isSelected = selectedBackgroundSkills.includes(opt);

                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={isAlreadyKnown}
                            onClick={() => {
                              setSelectedBackgroundSkills(prev => {
                                if (prev.includes(opt)) {
                                  return prev.filter(s => s !== opt);
                                }
                                const max = selectedBackground.skillChoices!.choose;
                                if (prev.length < max) {
                                  return [...prev, opt];
                                }
                                if (max === 1) {
                                  return [opt];
                                }
                                return [...prev.slice(1), opt];
                              });
                            }}
                            className={`p-2 rounded text-xs text-center transition-all ${
                              isAlreadyKnown
                                ? 'opacity-40 cursor-not-allowed text-[#8C7A6B]'
                                : isSelected
                                  ? 'font-bold cursor-pointer shadow-xs'
                                  : 'hover:bg-[rgba(201,168,76,0.15)] text-[#5C341F] cursor-pointer'
                            }`}
                            style={
                              isSelected
                                ? { background: '#E8D3A2', border: '1px solid #C9A84C', color: '#3D2012' }
                                : { background: 'rgba(251, 240, 220, 0.6)', border: '1px solid rgba(139, 105, 20, 0.25)', color: '#5C341F' }
                            }
                          >
                            <div className="flex items-center justify-center gap-1">
                              <span>{isSelected ? '✓ ' : ''}{opt}</span>
                            </div>
                            <div className="text-[10px] opacity-75">
                              {isAlreadyKnown ? '(Уже есть)' : SKILL_MAP[opt]}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Overlap replacements for choice skills (if any) */}
                    {selectedBackgroundSkills.some(s => finalRacialSkills.includes(s) || selectedClassSkills.includes(s)) && (
                      <div className="space-y-2 pt-2 border-t border-[rgba(201,168,76,0.3)]">
                        {selectedBackgroundSkills.filter(s => finalRacialSkills.includes(s) || selectedClassSkills.includes(s)).map(chSkill => {
                          const isFromRace = finalRacialSkills.includes(chSkill);
                          const replacement = backgroundSkillReplacements[chSkill] || '';
                          const otherReplacements = Object.entries(backgroundSkillReplacements)
                            .filter(([k]) => k !== chSkill)
                            .map(([, v]) => v);

                          const availableReplacements = ALL_SKILLS.filter(s =>
                            !finalRacialSkills.includes(s) &&
                            !selectedClassSkills.includes(s) &&
                            !selectedBackground.skillProficiencies.includes(s) &&
                            !selectedBackgroundSkills.includes(s) &&
                            s !== chSkill &&
                            !otherReplacements.includes(s)
                          );

                          return (
                            <div key={chSkill} className="p-2.5 rounded text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2" style={{ background: 'rgba(245, 230, 200, 0.8)', border: '1px solid rgba(139, 105, 20, 0.3)' }}>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-[#3D2012]">{chSkill}</span>
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold text-[#8B2500] bg-[rgba(217,56,30,0.1)] border border-[rgba(217,56,30,0.3)] inline-flex items-center gap-1">
                                  <WarningSignIcon size={12} className="shrink-0" />
                                  <span>Уже получен от {isFromRace ? 'расы' : 'класса'}!</span>
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] text-[#8B2500]">Выберите замену:</span>
                                <select
                                  value={replacement}
                                  onChange={e => {
                                    const val = e.target.value;
                                    setBackgroundSkillReplacements(prev => ({ ...prev, [chSkill]: val }));
                                  }}
                                  className="parchment-select text-xs py-1 px-2"
                                >
                                  <option value="">— Выберите другой навык —</option>
                                  {availableReplacements.map(s => (
                                    <option key={s} value={s}>{s} ({SKILL_MAP[s]})</option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Background Language Selector (if background grants choices) */}
                {backgroundLangConfig.needsChoice && (
                  <div
                    className="p-3.5 rounded-lg space-y-3"
                    style={{
                      background: 'rgba(232, 211, 162, 0.3)',
                      border: '1px solid rgba(201, 168, 76, 0.4)'
                    }}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <label className="parchment-label text-xs font-bold block" style={{ color: '#3D2012' }}>
                        🗣️ Языки предыстории (выберите {backgroundLangConfig.choiceCount}):
                      </label>
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded ${
                          selectedBackgroundLanguages.length === backgroundLangConfig.choiceCount
                            ? 'bg-[rgba(74,124,63,0.15)] text-[#4a7c3f] font-bold'
                            : 'bg-[rgba(180,83,9,0.1)] text-[#B45309]'
                        }`}
                      >
                        Выбрано {selectedBackgroundLanguages.length} из {backgroundLangConfig.choiceCount}
                      </span>
                    </div>

                    {backgroundLangConfig.description && (
                      <p className="text-[11px] text-[#5C341F]">{backgroundLangConfig.description}</p>
                    )}

                    {/* Fixed languages already given by background */}
                    {backgroundLangConfig.fixedLanguages.length > 0 && (
                      <div className="text-[11px] text-[#8B6914]">
                        <strong>Фиксированные языки:</strong> {backgroundLangConfig.fixedLanguages.join(', ')}
                      </div>
                    )}

                    {/* Standard Languages */}
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold text-[#8B6914] block">Обычные языки:</span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {STANDARD_LANGUAGES.map(lang => {
                          const isAlreadyKnown = languagesKnownBeforeBackground.has(lang);
                          const isSelected = selectedBackgroundLanguages.includes(lang);
                          const isMaxReached = selectedBackgroundLanguages.length >= backgroundLangConfig.choiceCount;
                          const isDisabled = isAlreadyKnown || (!isSelected && isMaxReached);

                          return (
                            <label
                              key={`bg-${lang}`}
                              onClick={e => {
                                e.preventDefault();
                                if (!isAlreadyKnown) handleToggleBackgroundLanguage(lang);
                              }}
                              className={`flex items-center gap-1.5 p-1.5 rounded text-xs select-none transition-all ${
                                isAlreadyKnown
                                  ? 'cursor-default opacity-85'
                                  : isDisabled
                                    ? 'cursor-not-allowed opacity-50'
                                    : 'cursor-pointer hover:bg-[rgba(201,168,76,0.2)]'
                              } ${isSelected ? 'font-bold' : ''}`}
                              style={
                                isSelected
                                  ? { background: '#E8D3A2', border: '1px solid #C9A84C', color: '#3D2012' }
                                  : isAlreadyKnown
                                    ? { background: 'rgba(232, 211, 162, 0.25)', border: '1px dashed rgba(139, 105, 20, 0.3)', color: '#5C341F' }
                                    : { background: 'rgba(251, 240, 220, 0.6)', border: '1px solid rgba(139, 105, 20, 0.2)', color: '#3D2012' }
                              }
                            >
                              <input
                                type="checkbox"
                                checked={isAlreadyKnown || isSelected}
                                disabled={isDisabled}
                                readOnly
                                className="accent-[#8B4513] rounded cursor-pointer"
                              />
                              <span className="truncate flex-1">{lang}</span>
                              {isAlreadyKnown && (
                                <span className="text-[9px] px-1 py-0.5 rounded font-semibold text-[#8B6914] bg-[rgba(201,168,76,0.25)]">
                                  ✓ Известен
                                </span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {/* Exotic Languages */}
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[11px] font-semibold text-[#8B6914] block">Экзотические языки:</span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {EXOTIC_LANGUAGES.map(lang => {
                          const isAlreadyKnown = languagesKnownBeforeBackground.has(lang);
                          const isSelected = selectedBackgroundLanguages.includes(lang);
                          const isMaxReached = selectedBackgroundLanguages.length >= backgroundLangConfig.choiceCount;
                          const isDisabled = isAlreadyKnown || (!isSelected && isMaxReached);

                          return (
                            <label
                              key={`bg-${lang}`}
                              onClick={e => {
                                e.preventDefault();
                                if (!isAlreadyKnown) handleToggleBackgroundLanguage(lang);
                              }}
                              className={`flex items-center gap-1.5 p-1.5 rounded text-xs select-none transition-all ${
                                isAlreadyKnown
                                  ? 'cursor-default opacity-85'
                                  : isDisabled
                                    ? 'cursor-not-allowed opacity-50'
                                    : 'cursor-pointer hover:bg-[rgba(201,168,76,0.2)]'
                              } ${isSelected ? 'font-bold' : ''}`}
                              style={
                                isSelected
                                  ? { background: '#E8D3A2', border: '1px solid #C9A84C', color: '#3D2012' }
                                  : isAlreadyKnown
                                    ? { background: 'rgba(232, 211, 162, 0.25)', border: '1px dashed rgba(139, 105, 20, 0.3)', color: '#5C341F' }
                                    : { background: 'rgba(251, 240, 220, 0.6)', border: '1px solid rgba(139, 105, 20, 0.2)', color: '#3D2012' }
                              }
                            >
                              <input
                                type="checkbox"
                                checked={isAlreadyKnown || isSelected}
                                disabled={isDisabled}
                                readOnly
                                className="accent-[#8B4513] rounded cursor-pointer"
                              />
                              <span className="truncate flex-1">{lang}</span>
                              {isAlreadyKnown && (
                                <span className="text-[9px] px-1 py-0.5 rounded font-semibold text-[#8B6914] bg-[rgba(201,168,76,0.25)]">
                                  ✓ Известен
                                </span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Background Feature */}
                <div className="p-3 rounded-lg space-y-1" style={{ background: 'rgba(232, 211, 162, 0.25)', border: '1px solid rgba(201, 168, 76, 0.3)' }}>
                  <div className="text-xs font-bold text-[#3D2012]">
                    📜 Умение: {selectedBackground.feature.name}
                  </div>
                  <p className="text-xs text-[#5C341F]">{selectedBackground.feature.description}</p>
                </div>

                {/* Additional proficiencies & equipment */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-2.5 rounded" style={{ background: 'rgba(232, 211, 162, 0.2)' }}>
                    <div className="font-semibold text-[#8B6914]">Инструменты:</div>
                    <div className="text-[#3D2012] mt-0.5">{selectedBackground.toolProficiencies.join(', ') || 'Нет'}</div>
                  </div>
                  <div className="p-2.5 rounded" style={{ background: 'rgba(232, 211, 162, 0.2)' }}>
                    <div className="font-semibold text-[#8B6914]">Языки:</div>
                    <div className="text-[#3D2012] mt-0.5">
                      {backgroundLangConfig.needsChoice
                        ? [
                            ...backgroundLangConfig.fixedLanguages,
                            ...selectedBackgroundLanguages
                          ].join(', ') || `(Требуется выбрать: ${backgroundLangConfig.choiceCount})`
                        : selectedBackground.languages.join(', ') || 'Нет'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded" style={{ background: 'rgba(232, 211, 162, 0.2)' }}>
                    <div className="font-semibold text-[#8B6914]">Стартовое золото:</div>
                    <div className="font-bold text-[#4a7c3f] mt-0.5">{selectedBackground.startingGold} зм</div>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-[#8B6914]">Снаряжение предыстории:</div>
                  <p className="text-xs text-[#3D2012] mt-0.5">{selectedBackground.equipment}</p>
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════
              ШАГ 4: ХАРАКТЕРИСТИКИ
          ══════════════════════════════════════════════ */}
          {currentStep === 4 && (
            <div className="space-y-6">
              {/* Method Switcher Header */}
              <div className="p-3.5 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3" style={{ background: 'rgba(232, 211, 162, 0.4)', border: '1px solid rgba(201, 168, 76, 0.4)' }}>
                <div>
                  <label className="parchment-label text-sm font-bold block" style={{ color: '#3D2012' }}>
                    Способ определения характеристик:
                  </label>
                  <p className="text-[11px] text-[#8B6914]">
                    Выберите удобный для вас метод генерации базовых значений.
                  </p>
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setScoreMethod('point-buy');
                      setBaseScores({ 'СИЛ': 8, 'ЛОВ': 8, 'ТЕЛ': 8, 'ИНТ': 8, 'МДР': 8, 'ХАР': 8 });
                    }}
                    className={`px-3 py-1.5 rounded text-xs cursor-pointer font-semibold transition-all ${
                      scoreMethod === 'point-buy' ? 'shadow-sm' : 'opacity-70 hover:opacity-100'
                    }`}
                    style={
                      scoreMethod === 'point-buy'
                        ? { background: '#5C341F', color: '#FBF0DC', border: '1px solid #3D2012' }
                        : { background: 'rgba(245, 230, 200, 0.7)', color: '#5C341F', border: '1px solid rgba(139,105,20,0.35)' }
                    }
                  >
                    ⚖️ Point Buy (27 очков)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScoreMethod('standard');
                      handleApplyStandardPreset();
                    }}
                    className={`px-3 py-1.5 rounded text-xs cursor-pointer font-semibold transition-all ${
                      scoreMethod === 'standard' ? 'shadow-sm' : 'opacity-70 hover:opacity-100'
                    }`}
                    style={
                      scoreMethod === 'standard'
                        ? { background: '#5C341F', color: '#FBF0DC', border: '1px solid #3D2012' }
                        : { background: 'rgba(245, 230, 200, 0.7)', color: '#5C341F', border: '1px solid rgba(139,105,20,0.35)' }
                    }
                  >
                    📊 Стандартный массив
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScoreMethod('roll');
                      handleRollAllStats();
                    }}
                    className={`px-3 py-1.5 rounded text-xs cursor-pointer font-semibold transition-all ${
                      scoreMethod === 'roll' ? 'shadow-sm' : 'opacity-70 hover:opacity-100'
                    }`}
                    style={
                      scoreMethod === 'roll'
                        ? { background: '#5C341F', color: '#FBF0DC', border: '1px solid #3D2012' }
                        : { background: 'rgba(245, 230, 200, 0.7)', color: '#5C341F', border: '1px solid rgba(139,105,20,0.35)' }
                    }
                  >
                    🎲 Бросок 4d6
                  </button>
                </div>
              </div>

              {/* Point Buy Status Bar */}
              {scoreMethod === 'point-buy' && (
                <div className="p-3 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-2" style={{ background: 'rgba(245, 230, 200, 0.75)', border: '1px solid rgba(201, 168, 76, 0.4)' }}>
                  <div>
                    <span className="font-bold text-[#3D2012]">Покупка характеристик (Point Buy): </span>
                    <span className="text-[#5C341F]">Базовые значения от 8 (0 очков) до 15 (9 очков).</span>
                  </div>
                  {(() => {
                    const spent = calcPointBuyTotalSpent(baseScores);
                    const isNaN = Number.isNaN(spent);
                    const remaining = isNaN ? 0 : POINT_BUY_BUDGET - spent;
                    const isPerfect = !isNaN && remaining === 0;
                    const isOver = !isNaN && remaining < 0;
                    return (
                      <div className="font-bold text-xs sm:text-sm px-3 py-1 rounded self-start sm:self-auto" style={{
                        background: isPerfect ? '#D1E7DD' : isOver ? '#FDE8E8' : '#FFF3CD',
                        color: isPerfect ? '#0F5132' : isOver ? '#9B1C1C' : '#664D03',
                        border: `1px solid ${isPerfect ? '#BADBCC' : isOver ? '#F8B4B4' : '#FFECB5'}`
                      }}>
                        {isOver ? `Превышение на ${Math.abs(remaining)} очков!` : `Осталось очков: ${remaining} / ${POINT_BUY_BUDGET}`}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Standard Array Preset Button & Status */}
              {scoreMethod === 'standard' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs flex-wrap gap-2">
                    <span className="text-[#5C341F]">
                      Значения стандартного набора: <strong>15, 14, 13, 12, 10, 8</strong>
                    </span>
                    <button
                      type="button"
                      onClick={handleApplyStandardPreset}
                      className="text-xs font-semibold px-3 py-1 rounded cursor-pointer transition-all active:scale-95"
                      style={{ background: '#E8D3A2', border: '1px solid #C9A84C', color: '#3D2012' }}
                    >
                      ⭐ Рекомендованный для «{selectedClass.name}»
                    </button>
                  </div>
                  {(() => {
                    const stdVal = validateStandardArray(baseScores);
                    if (!stdVal.valid) {
                      return (
                        <div className="p-2 rounded text-xs flex items-center gap-2 bg-[rgba(254,243,199,0.7)] border border-[#D97706] text-[#92400E]">
                          <WarningSignIcon size={14} className="shrink-0" />
                          <span>{stdVal.error}</span>
                        </div>
                      );
                    }
                    return (
                      <div className="p-2 rounded text-xs flex items-center gap-2 bg-[rgba(209,231,221,0.7)] border border-[#BADBCC] text-[#0F5132]">
                        <span>✓</span>
                        <span>Все 6 значений стандартного набора распределены корректно без повторов.</span>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Roll 4d6 All Button */}
              {scoreMethod === 'roll' && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#5C341F]">
                    Бросок 4 шестигранных костей с отбрасыванием наименьшей (3..18)
                  </span>
                  <button
                    type="button"
                    onClick={handleRollAllStats}
                    className="text-xs font-bold px-3 py-1 rounded cursor-pointer transition-all active:scale-95 flex items-center gap-1.5 shadow-sm"
                    style={{ background: '#5C341F', color: '#FBF0DC' }}
                  >
                    <D20Icon size={14} />
                    <span>Перебросить все</span>
                  </button>
                </div>
              )}

              {/* Abilities Interactive Grid Table */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {ABILITY_NAMES.map(ab => {
                  const base = baseScores[ab] || 10;
                  const bonus = racialBonuses[ab] || 0;
                  const total = finalAbilityScores.totals[ab];
                  const mod = finalAbilityScores.mods[ab];
                  const isPrimary = classSkillConfig.primaryAbility.includes(ab);
                  const rollData = rollResults[ab];

                  return (
                    <div
                      key={ab}
                      className="p-3 rounded-lg space-y-2.5 relative"
                      style={{
                        background: isPrimary ? 'rgba(232, 211, 162, 0.6)' : 'rgba(245, 230, 200, 0.65)',
                        border: isPrimary ? '2px solid #D97706' : '1px solid rgba(201, 168, 76, 0.4)'
                      }}
                    >
                      {/* Ability Card Header */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-sm text-[#3D2012]">{ABILITY_FULL[ab]}</span>
                          <span className="text-xs text-[#8B6914] font-mono">({ab})</span>
                        </div>
                        {isPrimary && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded text-[#B45309]" style={{ background: '#FDE68A' }}>
                            ⭐ Ключевая
                          </span>
                        )}
                      </div>

                      {/* Controls according to method */}
                      <div className="flex items-center justify-between pt-1">
                        {scoreMethod === 'point-buy' && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handlePointBuyChange(ab, -1)}
                              disabled={base <= 8}
                              className="w-7 h-7 rounded flex items-center justify-center font-bold text-base cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                              style={{ background: '#E8D3A2', color: '#3D2012' }}
                            >
                              −
                            </button>
                            <span className="text-base font-bold font-mono min-w-[28px] text-center">{base}</span>
                            <button
                              type="button"
                              onClick={() => handlePointBuyChange(ab, 1)}
                              disabled={base >= 15 || calcPointBuyTotalSpent(baseScores) >= POINT_BUY_BUDGET}
                              className="w-7 h-7 rounded flex items-center justify-center font-bold text-base cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                              style={{ background: '#E8D3A2', color: '#3D2012' }}
                            >
                              +
                            </button>
                          </div>
                        )}

                        {scoreMethod === 'standard' && (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-[#8B6914]">Значение:</span>
                            <select
                              value={base}
                              onChange={e => {
                                const val = Number(e.target.value);
                                setBaseScores(prev => ({ ...prev, [ab]: val }));
                              }}
                              className="parchment-select text-xs font-bold py-1 px-2"
                            >
                              {[15, 14, 13, 12, 10, 8].map(v => (
                                <option key={v} value={v}>{v}</option>
                              ))}
                            </select>
                          </div>
                        )}

                        {scoreMethod === 'roll' && (
                          <div className="flex items-center gap-2">
                            {rollData && (
                              <div className="text-[11px] font-mono flex items-center gap-1 text-[#5C341F]">
                                <span>[</span>
                                {rollData.dice.map((d, i) => (
                                  <span key={i} className={i === rollData.droppedIndex ? 'line-through text-neutral-400' : 'font-bold'}>
                                    {d}
                                  </span>
                                ))}
                                <span>]</span>
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRollSingleStat(ab)}
                              title="Перебросить этот кубик"
                              className="w-6 h-6 rounded flex items-center justify-center text-xs cursor-pointer active:scale-95 transition-transform"
                              style={{ background: '#E8D3A2', color: '#3D2012' }}
                            >
                              <D20Icon size={12} />
                            </button>
                          </div>
                        )}

                        {/* Breakdown: Base + Racial = Total & Mod */}
                        <div className="text-right">
                          <div className="text-[10px] text-[#8B6914]">
                            {base} {bonus > 0 ? `+ ${bonus} раса` : bonus < 0 ? `- ${Math.abs(bonus)} раса` : ''}
                          </div>
                          <div className="flex items-center gap-1.5 justify-end">
                            <span className="text-lg font-bold font-mono text-[#3D2012]">{total}</span>
                            <span className="calc-badge font-mono text-xs font-bold">
                              {formatModifier(mod)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════
              ШАГ 5: ЗАКЛИНАНИЯ (ДЛЯ ЗАКЛИНАТЕЛЕЙ 1 УРОВНЯ)
          ══════════════════════════════════════════════ */}
          {currentStep === 5 && (
            <div className="space-y-6">
              {!spellLimits.isCaster ? (
                /* Non-caster Card */
                <div className="p-8 rounded-xl text-center space-y-4 max-w-lg mx-auto" style={{ background: 'rgba(245, 230, 200, 0.85)', border: '2px solid rgba(201, 168, 76, 0.4)' }}>
                  <div className="flex justify-center">
                    <CrossedSwordsIcon size={52} />
                  </div>
                  <h3 className="text-lg font-bold text-[#3D2012]">
                    Класс «{selectedClass.name}» не использует заклинания на 1-м уровне
                  </h3>
                  <p className="text-xs text-[#5C341F] leading-relaxed">
                    Ваш персонаж полагается на воинскую доблесть, физические навыки и классовые особенности.
                    Этот шаг пропускается автоматически.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(6)}
                    className="parchment-btn text-sm px-6 py-2 shadow-md inline-flex items-center gap-2"
                  >
                    <span>Перейти к шагу 6: Завершение →</span>
                  </button>
                </div>
              ) : (
                /* Caster Spell Selection */
                <div className="space-y-6">
                  {/* Spells Header & Rule Explanation */}
                  <div className="p-4 rounded-lg space-y-2" style={{ background: 'rgba(232, 211, 162, 0.35)', border: '1px solid rgba(201, 168, 76, 0.4)' }}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                      <div className="flex items-center gap-2">
                        <SpellbookIcon size={24} />
                        <div>
                          <h3 className="text-sm font-bold text-[#3D2012]">
                            Магия класса {selectedClass.name} ({spellLimits.spellcastingAbility ? ABILITY_FULL[spellLimits.spellcastingAbility] : ''})
                          </h3>
                          <p className="text-[11px] text-[#8B6914]">{spellLimits.ruleExplanation}</p>
                        </div>
                      </div>
                      <div className="flex gap-2 text-xs">
                        <span className="px-2.5 py-1 rounded font-semibold" style={{ background: '#EDE0C8', color: '#5C3A6E', border: '1px solid #C9A84C' }}>
                          Ячейки 1-го круга: {spellLimits.spellSlotsAt1[1] || 1}
                        </span>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={spellSearch}
                      onChange={e => setSpellSearch(e.target.value)}
                      placeholder="Быстрый поиск по заклинаниям…"
                      className="parchment-input-boxed text-xs w-full py-1.5 px-2.5"
                    />
                  </div>

                  {/* 1. Cantrips Section */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-[#3D2012]">
                          Заговоры (0-й круг)
                        </h4>
                        <p className="text-[11px] text-[#8B6914]">
                          Не расходуют ячейки заклинаний. Применяются неограниченное число раз.
                        </p>
                      </div>
                      <div className="text-xs font-bold px-3 py-1 rounded-full shadow-xs" style={{
                        background: selectedCantrips.length === spellLimits.cantripsLimit ? '#D1E7DD' : '#FFF3CD',
                        color: selectedCantrips.length === spellLimits.cantripsLimit ? '#0F5132' : '#664D03',
                        border: `1px solid ${selectedCantrips.length === spellLimits.cantripsLimit ? '#BADBCC' : '#FFECB5'}`
                      }}>
                        Выбрано: {selectedCantrips.length} из {spellLimits.cantripsLimit}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {availableClassCantrips.filter(s =>
                        !spellSearch.trim() ||
                        s.name.toLowerCase().includes(spellSearch.toLowerCase().trim()) ||
                        (s.nameEn && s.nameEn.toLowerCase().includes(spellSearch.toLowerCase().trim()))
                      ).map(s => {
                        const isAutoGranted = alreadyGrantedCantripsSet.has(s.name.trim().toLowerCase());
                        const isSelected = selectedCantrips.includes(s.name);
                        const isMax = selectedCantrips.length >= spellLimits.cantripsLimit;
                        const isDisabled = isAutoGranted || (!isSelected && isMax);

                        return (
                          <div
                            key={s.name}
                            onClick={() => !isDisabled && handleToggleCantrip(s.name)}
                            title={isAutoGranted ? 'Уже получено автоматически от расы, подкласса или черты' : undefined}
                            className={`p-2.5 rounded-md text-xs transition-all flex items-start justify-between gap-2 ${
                              isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:shadow-xs'
                            }`}
                            style={
                              isSelected
                                ? { background: '#5C3A6E', border: '1px solid #3E244B', color: '#FBF0DC' }
                                : { background: 'rgba(245, 230, 200, 0.75)', border: '1px solid rgba(201, 168, 76, 0.3)', color: '#3D2012' }
                            }
                          >
                            <div className="flex-1">
                              <div className="font-semibold flex items-center gap-1.5">
                                <span>{isSelected ? '✓ ' : '+ '}{s.name}</span>
                              </div>
                              <div className={`text-[10px] ${isSelected ? 'text-purple-200' : 'text-[#8B6914]'}`}>
                                {s.school} · {s.castingTime} · {s.range}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                setActiveSpellInfo(s);
                              }}
                              title="Подробнее о заклинании"
                              className="w-5 h-5 flex items-center justify-center rounded transition-transform active:scale-95 cursor-pointer opacity-80 hover:opacity-100"
                            >
                              <InfoSealIcon size={16} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 2. Level 1 Spells Section */}
                  <div className="space-y-2.5 pt-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-[#3D2012]">
                          {spellLimits.spellbookOnly ? 'Заклинания 1-го круга в книгу' : 'Заклинания 1-го круга'}
                        </h4>
                        <p className="text-[11px] text-[#8B6914]">
                          {spellLimits.spellbookOnly
                            ? '6 заклинаний записываются в вашу книгу заклинаний на 1-м уровне.'
                            : 'Выбираются согласно правилам класса.'}
                        </p>
                      </div>
                      <div className="text-xs font-bold px-3 py-1 rounded-full shadow-xs" style={{
                        background: selectedSpells.length === spellLimits.spellsLimit ? '#D1E7DD' : '#FFF3CD',
                        color: selectedSpells.length === spellLimits.spellsLimit ? '#0F5132' : '#664D03',
                        border: `1px solid ${selectedSpells.length === spellLimits.spellsLimit ? '#BADBCC' : '#FFECB5'}`
                      }}>
                        Выбрано: {selectedSpells.length} из {spellLimits.spellsLimit}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {availableClassSpells.filter(s =>
                        !spellSearch.trim() ||
                        s.name.toLowerCase().includes(spellSearch.toLowerCase().trim()) ||
                        (s.nameEn && s.nameEn.toLowerCase().includes(spellSearch.toLowerCase().trim()))
                      ).map(s => {
                        const isAutoGranted = alreadyGrantedSpellsSet.has(s.name.trim().toLowerCase());
                        const isSelected = selectedSpells.includes(s.name);
                        const isMax = selectedSpells.length >= spellLimits.spellsLimit;
                        const isDisabled = isAutoGranted || (!isSelected && isMax);

                        return (
                          <div
                            key={s.name}
                            onClick={() => !isDisabled && handleToggleSpell(s.name)}
                            title={isAutoGranted ? 'Уже получено автоматически от подкласса или черты' : undefined}
                            className={`p-2.5 rounded-md text-xs transition-all flex items-start justify-between gap-2 ${
                              isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:shadow-xs'
                            }`}
                            style={
                              isSelected
                                ? { background: '#6B3A2A', border: '1px solid #4D2619', color: '#FBF0DC' }
                                : { background: 'rgba(245, 230, 200, 0.75)', border: '1px solid rgba(201, 168, 76, 0.3)', color: '#3D2012' }
                            }
                          >
                            <div className="flex-1">
                              <div className="font-semibold flex items-center gap-1.5">
                                <span>{isAutoGranted ? '★ ' : isSelected ? '✓ ' : '+ '}{s.name}</span>
                                {isAutoGranted && <span className="text-[10px] opacity-80">(авто)</span>}
                              </div>
                              <div className={`text-[10px] ${isSelected ? 'text-amber-200' : 'text-[#8B6914]'}`}>
                                {s.school} · {s.castingTime} · {s.range}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                setActiveSpellInfo(s);
                              }}
                              title="Подробнее о заклинании"
                              className="w-5 h-5 flex items-center justify-center rounded transition-transform active:scale-95 cursor-pointer opacity-80 hover:opacity-100"
                            >
                              <InfoSealIcon size={16} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ══════════════════════════════════════════════
              ШАГ 6: ЗАВЕРШЕНИЕ И СТАРТ
          ══════════════════════════════════════════════ */}
          {currentStep === 6 && (
            <div className="space-y-6">
              {/* Alignment Selector */}
              <div className="p-4 rounded-lg space-y-2.5" style={{ background: 'rgba(232, 211, 162, 0.35)', border: '1px solid rgba(201, 168, 76, 0.4)' }}>
                <label className="parchment-label text-sm font-bold block" style={{ color: '#3D2012' }}>
                  Мировоззрение (Alignment):
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                  {[
                    'Законно-добрый', 'Нейтрально-добрый', 'Хаотично-добрый',
                    'Законно-нейтральный', 'Истинно нейтральный', 'Хаотично-нейтральный',
                    'Законно-злой', 'Нейтрально-злой', 'Хаотично-злой',
                    'Без мировоззрения'
                  ].map(al => {
                    const isSel = alignment === al;
                    return (
                      <button
                        key={al}
                        type="button"
                        onClick={() => setAlignment(al)}
                        className={`px-2.5 py-2 rounded text-xs cursor-pointer text-center transition-all ${
                          isSel ? 'font-bold shadow-xs' : 'hover:bg-[rgba(201,168,76,0.15)] text-[#5C341F]'
                        }`}
                        style={
                          isSel
                            ? { background: '#E8D3A2', border: '1px solid #C9A84C', color: '#3D2012' }
                            : { background: 'rgba(245, 230, 200, 0.6)', border: '1px solid rgba(139, 105, 20, 0.25)' }
                        }
                      >
                        {al}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Bio & Appearance Inputs */}
              <div className="p-4 rounded-lg space-y-3" style={{ background: 'rgba(245, 230, 200, 0.75)', border: '1px solid rgba(201, 168, 76, 0.4)' }}>
                <h4 className="text-sm font-bold text-[#3D2012]">
                  Внешность и данные персонажа:
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                  <div className={genderChoice === 'Другой' ? 'col-span-2' : ''}>
                    <label className="parchment-label block mb-1">Пол:</label>
                    <div className="flex gap-1.5">
                      <select
                        value={genderChoice}
                        onChange={e => setGenderChoice(e.target.value as BaseGenderChoice)}
                        className="parchment-select text-xs py-1.5 px-2.5"
                      >
                        <option value="Мужской">♂ Мужской</option>
                        <option value="Женский">♀ Женский</option>
                        <option value="Другой">⚧ Другой</option>
                      </select>
                      {genderChoice === 'Другой' && (
                        <input
                          type="text"
                          value={customGender}
                          onChange={e => setCustomGender(e.target.value)}
                          placeholder="Свой вариант…"
                          className="parchment-input-boxed text-xs py-1.5 px-2.5 flex-1"
                        />
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="parchment-label block mb-1">Имя игрока:</label>
                    <input
                      type="text"
                      value={playerName}
                      onChange={e => setPlayerName(e.target.value)}
                      placeholder="Ваше имя"
                      className="parchment-input-boxed text-xs w-full py-1.5 px-2.5"
                    />
                  </div>
                  <div>
                    <label className="parchment-label block mb-1">Возраст:</label>
                    <input
                      type="text"
                      value={age}
                      onChange={e => setAge(e.target.value)}
                      placeholder="25 лет"
                      className="parchment-input-boxed text-xs w-full py-1.5 px-2.5"
                    />
                  </div>
                  <div>
                    <label className="parchment-label block mb-1">Рост:</label>
                    <input
                      type="text"
                      value={height}
                      onChange={e => setHeight(e.target.value)}
                      placeholder="175 см"
                      className="parchment-input-boxed text-xs w-full py-1.5 px-2.5"
                    />
                  </div>
                  <div>
                    <label className="parchment-label block mb-1">Вес:</label>
                    <input
                      type="text"
                      value={weight}
                      onChange={e => setWeight(e.target.value)}
                      placeholder="70 кг"
                      className="parchment-input-boxed text-xs w-full py-1.5 px-2.5"
                    />
                  </div>
                </div>

                <div>
                  <label className="parchment-label block mb-1 text-xs">Внешность / Описание:</label>
                  <textarea
                    value={appearance}
                    onChange={e => setAppearance(e.target.value)}
                    placeholder="Опишите внешность вашего персонажа: особые приметы, шрамы, осанку…"
                    rows={2}
                    className="parchment-textarea text-xs w-full p-2.5"
                  />
                </div>
              </div>

              {/* ── Ready Character Preview Sheet ── */}
              <div className="p-5 rounded-xl space-y-4 shadow-sm" style={{ background: 'rgba(245, 230, 200, 0.85)', border: '2px solid #C9A84C' }}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b pb-3 gap-2" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
                  <div>
                    <div className="text-xl font-bold text-[#3D2012]" style={{ fontFamily: 'Georgia, serif' }}>
                      {charName || 'Безымянный герой'}
                    </div>
                    <div className="text-xs text-[#8B6914]">
                      {selectedRace ? selectedRace.name : ''} {selectedSubrace ? `(${selectedSubrace.name})` : ''} · {selectedClass.name}{selectedSubclass ? ` (${selectedSubclass.name})` : ''} 1 ур. · {selectedBackground.name} · {alignment}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded text-xs font-bold" style={{ background: '#E8D3A2', color: '#5C341F' }}>
                      1 Уровень
                    </span>
                    <span className="px-3 py-1 rounded text-xs font-bold text-[#4a7c3f]" style={{ background: 'rgba(74, 124, 63, 0.1)' }}>
                      💰 {selectedBackground.startingGold} зм
                    </span>
                  </div>
                </div>

                {/* Combat Stats Badges */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
                  <div className="p-2 rounded" style={{ background: 'rgba(139, 37, 0, 0.08)', border: '1px solid rgba(139, 37, 0, 0.2)' }}>
                    <div className="text-[10px] text-[#8B2500]">Макс. Хиты</div>
                    <div className="text-base font-bold text-[#8B2500]">
                      {Math.max(1, classSkillConfig.hitDieSize + finalAbilityScores.mods['ТЕЛ'] + (selectedSubraceId.includes('hill') || selectedSubrace?.name.toLowerCase().includes('холмов') ? 1 : 0) + (classChoicesConfig.needsDraconicAncestor ? 1 : 0) + (isToughRacialFeat ? 2 : 0))}
                    </div>
                  </div>
                  <div className="p-2 rounded" style={{ background: 'rgba(139, 105, 20, 0.08)', border: '1px solid rgba(139, 105, 20, 0.2)' }}>
                    <div className="text-[10px] text-[#8B6914]">Класс доспеха (КД)</div>
                    <div className="text-base font-bold text-[#6B3A2A]">
                      {(() => {
                        const tmpl = classSkillConfig.template;
                        const dexMod = finalAbilityScores.mods['ЛОВ'];
                        const conMod = finalAbilityScores.mods['ТЕЛ'];
                        const wisMod = finalAbilityScores.mods['МДР'];
                        let equippedArmor = '';
                        let equippedShield = false;
                        const eqSource = (classEquipmentSummary || tmpl?.equipment || selectedClass.equipmentDefault || '').toLowerCase().replace(/ё/g, 'е');
                        const isTortleRace = /тортл|tortle/i.test(selectedRace?.name || '');
                        equippedArmor = isTortleRace ? '' :
                                        eqSource.includes('кольчуга') ? 'Кольчуга' :
                                        eqSource.includes('чешуйчат') ? 'Чешуйчатый доспех' :
                                        eqSource.includes('проклепан') ? 'Проклепанный кожаный доспех' :
                                        eqSource.includes('кожан') ? 'Кожаный доспех' : '';
                        equippedShield = eqSource.includes('щит');
                        const hasDefenseFightingStyle = classChoicesConfig.needsFightingStyle && selectedFightingStyle === 'defense';
                        const isDraconicSorcerer = classChoicesConfig.needsDraconicAncestor;
                        return calculateWizardAC(selectedClass.name, equippedArmor, equippedShield, dexMod, conMod, wisMod, {
                          hasDefenseFightingStyle,
                          isDraconicSorcerer,
                          raceName: selectedRace?.name,
                          raceId: selectedRace?.id,
                          classId: selectedClass.id,
                        });
                      })()}
                    </div>
                  </div>
                  <div className="p-2 rounded" style={{ background: 'rgba(74, 124, 63, 0.08)', border: '1px solid rgba(74, 124, 63, 0.2)' }}>
                    <div className="text-[10px] text-[#4a7c3f]">Инициатива</div>
                    <div className="text-base font-bold text-[#4a7c3f]">
                      {formatModifier(finalAbilityScores.mods['ЛОВ'])}
                    </div>
                  </div>
                  <div className="p-2 rounded" style={{ background: 'rgba(92, 58, 110, 0.08)', border: '1px solid rgba(92, 58, 110, 0.2)' }}>
                    <div className="text-[10px] text-[#5C3A6E]">Скорость</div>
                    <div className="text-base font-bold text-[#5C3A6E]">
                      {selectedSubrace?.speed || selectedRace?.speed || 30} фт
                    </div>
                  </div>
                  <div className="p-2 rounded col-span-2 sm:col-span-1" style={{ background: 'rgba(201, 168, 76, 0.15)', border: '1px solid rgba(201, 168, 76, 0.3)' }}>
                    <div className="text-[10px] text-[#3D2012]">Кость хитов</div>
                    <div className="text-base font-bold text-[#3D2012]">1d{selectedClass.hitDieSize}</div>
                  </div>
                </div>

                {/* Abilities Summary Row */}
                <div className="grid grid-cols-6 gap-2 text-center text-xs">
                  {ABILITY_NAMES.map(ab => (
                    <div key={ab} className="p-2 rounded" style={{ background: 'rgba(232, 211, 162, 0.2)', border: '1px solid rgba(201, 168, 76, 0.3)' }}>
                      <div className="text-[10px] text-[#8B6914]">{ab}</div>
                      <div className="font-bold text-sm text-[#3D2012]">{finalAbilityScores.totals[ab]}</div>
                      <div className="text-[10px] font-mono text-[#5C341F]">{formatModifier(finalAbilityScores.mods[ab])}</div>
                    </div>
                  ))}
                </div>

                {/* Skills with source tags */}
                <div className="text-xs space-y-1.5 pt-1">
                  <span className="font-semibold text-[#3D2012]">🎯 Владение навыками ({allProficientSkills.length}):</span>
                  <div className="flex flex-wrap gap-1.5">
                    {allProficientSkills.map(skill => {
                      const fromRace = finalRacialSkills.includes(skill);
                      const fromClass = selectedClassSkills.includes(skill);
                      const fromBg = backgroundSkills.includes(skill);

                      let badgeText = 'От класса';
                      let badgeStyle = { background: 'rgba(74, 124, 63, 0.15)', color: '#2d4d23', border: '1px solid #4a7c3f' };
                      if (fromRace) {
                        badgeText = 'От расы';
                        badgeStyle = { background: 'rgba(92, 58, 110, 0.15)', color: '#5C3A6E', border: '1px solid #5C3A6E' };
                      } else if (fromBg) {
                        badgeText = 'От предыстории';
                        badgeStyle = { background: 'rgba(139, 105, 20, 0.15)', color: '#8B6914', border: '1px solid #8B6914' };
                      }

                      return (
                        <span key={skill} className="px-2 py-1 rounded text-xs flex items-center gap-1.5" style={badgeStyle}>
                          <span className="font-bold">{skill}</span>
                          <span className="text-[9px] opacity-75 uppercase font-mono">({badgeText})</span>
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* Racial Choices summary */}
                {racialChoicesConfig && (racialChoicesConfig.needsFeat || racialChoicesConfig.needsCantrip || racialChoicesConfig.needsTool || racialChoicesConfig.needsDragonColor) && (
                  <div className="text-xs space-y-1 pt-1 border-t" style={{ borderColor: 'rgba(201, 168, 76, 0.25)' }}>
                    <div className="font-semibold text-[#5C341F]">📜 Расовые особенности и выбор:</div>
                    {racialChoicesConfig.needsFeat && selectedRacialFeat && (() => {
                      const preview = buildFeatApplicationResult(selectedRacialFeat, selectedRacialFeatChoicesConfig, racialFeatSelections);
                      return (
                        <div className="text-[11px] text-[#3D2012]">
                          <strong>Стартовая черта: </strong>{selectedRacialFeat.name}
                          {preview.summaryBadge ? ` (${preview.summaryBadge})` : ''}
                        </div>
                      );
                    })()}
                    {racialChoicesConfig.needsCantrip && selectedRacialCantrip && (
                      <div className="text-[11px] text-[#3D2012]">
                        <strong>Расовый заговор: </strong>{selectedRacialCantrip}
                      </div>
                    )}
                    {racialChoicesConfig.needsTool && selectedRacialTools.length > 0 && (
                      <div className="text-[11px] text-[#3D2012]">
                        <strong>Владение инструментами: </strong>{selectedRacialTools.join(', ')}
                      </div>
                    )}
                    {racialChoicesConfig.needsWeaponProf && selectedRacialWeapons.length > 0 && (
                      <div className="text-[11px] text-[#3D2012]">
                        <strong>Владение оружием: </strong>{selectedRacialWeapons.join(', ')}
                      </div>
                    )}
                    {racialChoicesConfig.needsDragonColor && selectedDragonAncestry && (
                      <div className="text-[11px] text-[#3D2012]">
                        <strong>Драконье наследие: </strong>{selectedDragonAncestry.color} (урон: {selectedDragonAncestry.damageType})
                      </div>
                    )}
                  </div>
                )}

                {/* Class Choices summary */}
                {(classChoicesConfig.needsFightingStyle || classChoicesConfig.needsExpertise || classChoicesConfig.needsFavoredEnemy || classChoicesConfig.needsDraconicAncestor || classChoicesConfig.needsGenieKind) && (
                  <div className="text-xs space-y-1 pt-1 border-t" style={{ borderColor: 'rgba(201, 168, 76, 0.25)' }}>
                    <div className="font-semibold text-[#5C341F]">⚔️ Классовые особенности и выбор:</div>
                    {classChoicesConfig.needsFightingStyle && (
                      <div className="text-[11px] text-[#3D2012]">
                        <strong>Боевой стиль: </strong>{FIGHTING_STYLES.find(f => f.id === selectedFightingStyle)?.name || selectedFightingStyle}
                      </div>
                    )}
                    {classChoicesConfig.needsExpertise && selectedExpertise.length > 0 && (
                      <div className="text-[11px] text-[#3D2012]">
                        <strong>Экспертиза (Компетентность): </strong>⭐ {selectedExpertise.join(', ')}
                      </div>
                    )}
                    {classChoicesConfig.needsFavoredEnemy && (
                      <div className="text-[11px] text-[#3D2012]">
                        <strong>Избранный враг: </strong>{selectedFavoredEnemy} · <strong>Местность: </strong>{selectedFavoredTerrain}
                      </div>
                    )}
                    {classChoicesConfig.needsDraconicAncestor && (
                      <div className="text-[11px] text-[#3D2012]">
                        <strong>Драконий предок: </strong>{selectedSorcererDragonAncestry.color} дракон (Стихия: {selectedSorcererDragonAncestry.damageType})
                      </div>
                    )}
                    {classChoicesConfig.needsGenieKind && (
                      <div className="text-[11px] text-[#3D2012]">
                        <strong>Вид джинна: </strong>{GENIE_KINDS[selectedGenieKind]?.name || selectedGenieKind} (Урон: {GENIE_KINDS[selectedGenieKind]?.damageType})
                      </div>
                    )}
                  </div>
                )}

                {/* Spells summary (if caster) */}
                {spellLimits.isCaster && (
                  <div className="text-xs space-y-1 pt-1 border-t" style={{ borderColor: 'rgba(201, 168, 76, 0.25)' }}>
                    <div className="font-semibold text-[#5C3A6E]">✨ Магическая книга и заклинания:</div>
                    <div className="text-[11px] text-[#5C341F]">
                      <strong>Заговоры: </strong>{selectedCantrips.join(', ') || 'Не выбраны'}
                    </div>
                    <div className="text-[11px] text-[#5C341F]">
                      <strong>Заклинания 1-го круга: </strong>{selectedSpells.join(', ') || 'Не выбраны'}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Navigation Toolbar */}
        <div className="p-3 sm:p-4 border-t flex items-center justify-between gap-2 sm:gap-3 shrink-0" style={{ borderColor: 'rgba(201, 168, 76, 0.4)', background: 'linear-gradient(180deg, rgba(245, 230, 200, 0.95) 0%, rgba(232, 211, 162, 0.95) 100%)' }}>
          <div>
            {currentStep > 1 ? (
              <button
                type="button"
                onClick={handlePrev}
                className="parchment-btn-secondary text-xs sm:text-sm px-3.5 sm:px-4 py-2 cursor-pointer font-semibold min-h-[40px] flex items-center gap-1"
              >
                <span>←</span>
                <span>Назад</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="parchment-btn-secondary text-xs sm:text-sm px-3.5 py-2 cursor-pointer min-h-[40px]"
              >
                Отмена
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {currentStep > 1 && (
              <button
                type="button"
                onClick={onClose}
                className="px-2.5 sm:px-3.5 py-2 text-xs text-[#5C341F] hover:underline cursor-pointer hidden sm:inline"
              >
                Отмена
              </button>
            )}

            {currentStep < 6 ? (
              <button
                type="button"
                onClick={handleNext}
                className="parchment-btn text-xs sm:text-sm px-5 sm:px-6 py-2 shadow-md cursor-pointer font-bold flex items-center gap-1.5 transition-transform active:scale-95 min-h-[40px]"
              >
                <span>Далее</span>
                <span>→</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="px-4 sm:px-6 py-2 rounded-lg text-xs sm:text-sm font-bold shadow-lg cursor-pointer flex items-center gap-2 transition-transform active:scale-95 min-h-[40px]"
                style={{
                  background: 'linear-gradient(180deg, #5C341F 0%, #3D2012 100%)',
                  color: '#FBF0DC',
                  border: '1px solid #C9A84C'
                }}
              >
                <span>🎉</span>
                <span>Завершить</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Spell Detail Submodal */}
      {activeSpellInfo && (
        <div className="fixed inset-0 z-[400] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs" onClick={() => setActiveSpellInfo(null)}>
          <div
            className="parchment-modal max-w-md w-full p-5 space-y-3 rounded-lg shadow-2xl relative"
            style={{ background: '#F5E6C8', border: '2px solid #C9A84C' }}
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'rgba(201, 168, 76, 0.4)' }}>
              <div>
                <h4 className="text-base font-bold text-[#3D2012]">{activeSpellInfo.name}</h4>
                <div className="text-xs text-[#8B6914]">{activeSpellInfo.nameEn || ''} · {activeSpellInfo.school}</div>
              </div>
              <button
                type="button"
                onClick={() => setActiveSpellInfo(null)}
                className="parchment-remove-btn w-7 h-7 flex items-center justify-center text-sm font-bold"
                title="Закрыть"
              >
                ✕
              </button>
            </div>
            <div className="text-xs space-y-1.5 text-[#5C341F]">
              <div><strong>Время сотворения: </strong>{activeSpellInfo.castingTime}</div>
              <div><strong>Дистанция: </strong>{activeSpellInfo.range}</div>
              <div><strong>Длительность: </strong>{activeSpellInfo.duration}</div>
              <p className="pt-2 text-xs leading-relaxed text-[#3D2012] whitespace-pre-wrap">{activeSpellInfo.description}</p>
            </div>
            <div className="pt-3 border-t text-right" style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}>
              <button
                type="button"
                onClick={() => setActiveSpellInfo(null)}
                className="parchment-btn-secondary text-xs py-1 px-3"
              >
                Понятно
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
