import {
  ABILITY_FULL,
  AbilityName,
  CharacterData,
  LevelUpEntry,
  TraitItem,
  getTotalScore,
} from '@/lib/dnd-types';
import {
  getEffectiveClassId,
  resolveFightingStyleId,
  resolveSubclassId,
} from '@/lib/canonical-ids';
import type { CompendiumFeat } from '@/data/compendium';
import type { AutoGrantedSpell } from '@/data/compendium/auto-spells-engine';
import {
  ARTIFICER_INFUSIONS,
  BATTLE_MASTER_MANEUVERS,
  DIVINE_AFFINITY_OPTIONS,
  DRACONIC_ANCESTRY_OPTIONS,
  FIGHTER_ARCANE_SHOTS,
  FIGHTER_RUNES,
  METAMAGIC_OPTIONS,
  MONK_ELEMENTAL_DISCIPLINES,
  normalizeSpellName,
  type LevelUpChoicesConfig,
} from '@/components/levelup/level-up-choices';
import { MAX_LEVEL } from '@/lib/xp-thresholds';
import { BARBARIAN_EXPLOITS } from '@/data/compendium/barbarian-exploits';
import {
  GENIE_KINDS_LIST,
  WARLOCK_INVOCATIONS,
  WARLOCK_PACT_BOONS_LIST,
} from '@/data/compendium/warlock-choices';
import {
  createInitialFeatSelections,
  getFeatChoicesConfig,
  validateFeatChoices,
  type FeatApplicationResult,
  type FeatChoiceSelections,
  type FeatChoicesConfig,
} from '@/lib/feat-choices-engine';
import { FIGHTING_STYLES } from '@/components/wizard/wizard-helpers';
import type { LevelUpContext } from './context';
import type { NewSpellDraft } from './spells';

export interface LevelUpDraft {
  chosenSubclass: string;
  hpMode: 'average' | 'roll';
  hpRoll: number;
  selectedFeatures: Record<string, boolean>;
  selectedRacialFeatures: Record<string, boolean>;
  selectedPactBoon: string;
  selectedTomeCantrips: string[];
  newCantrips: string[];
  customCantrips: Record<number, boolean>;
  newSpells: NewSpellDraft[];
  selectedFightingStyle: string;
  selectedExpertise: string[];
  selectedMetamagic: string[];
  selectedInvocations: string[];
  selectedHunterChoice: string;
  selectedTotemChoice: string;
  selectedManeuvers: string[];
  selectedExploits: string[];
  exploitDegreeFilter: number | 'all';
  exploitSearchQuery: string;
  selectedInfusions: string[];
  swappedOutInfusion: string;
  swappedInInfusion: string;
  selectedRunes: string[];
  swappedOutRune: string;
  swappedInRune: string;
  selectedArcaneShots: string[];
  selectedArcaneArcherSkill: string;
  selectedArcaneArcherCantrip: string;
  selectedElementalDisciplines: string[];
  swappedOutDiscipline: string;
  swappedInDiscipline: string;
  swappedOutInvocation: string;
  swappedInInvocation: string;
  selectedArcanumSpell: string;
  selectedFiendResilience: string;
  selectedGenieKind: string;
  selectedSavingThrow: AbilityName;
  selectedFeyWandererSkill: string;
  selectedTotemTigerSkills: string[];
  selectedGiantCantrip: string;
  selectedGiantLanguage: string;
  selectedPrimalKnowledgeSkill: string;
  selectedDraconicAncestry: string;
  selectedDivineAffinity: string;
  selectedBladesingingWeapon: string;
  selectedSpellMastery1: string;
  selectedSpellMastery2: string;
  selectedSignatureSpell1: string;
  selectedSignatureSpell2: string;
  asiChoice: 'stats' | 'feat';
  asiAbility1: AbilityName;
  asiAbility2: AbilityName;
  featSearch: string;
  selectedFeatId: string;
  featSelections: FeatChoiceSelections;
  notes: string;
}

export function createInitialLevelUpDraft(params: {
  ctx: LevelUpContext;
  choicesConfig: LevelUpChoicesConfig;
  allFeats: CompendiumFeat[];
  selectableCantripsGained: number;
}): LevelUpDraft {
  const { ctx, choicesConfig, allFeats, selectableCantripsGained } = params;

  const selectedFeatures: Record<string, boolean> = {};
  for (const f of ctx.classFeatures) selectedFeatures[f.name] = true;
  for (const sf of ctx.subclassFeatures) selectedFeatures[sf.name] = true;

  const selectedRacialFeatures: Record<string, boolean> = {};
  for (const rf of ctx.racialFeatures) selectedRacialFeatures[rf.name] = true;

  const firstFeat = allFeats[0];

  return {
    chosenSubclass: ctx.availableSubclasses[0]?.name || '',
    hpMode: 'average',
    hpRoll: ctx.dieSize,
    selectedFeatures,
    selectedRacialFeatures,
    selectedPactBoon: 'blade',
    selectedTomeCantrips: [],
    newCantrips: selectableCantripsGained > 0 ? Array(selectableCantripsGained).fill('') : [],
    customCantrips: {},
    newSpells:
      ctx.newSpellsLearned > 0 && ctx.maxSlotLevelAtNewLevel > 0
        ? Array.from({ length: ctx.newSpellsLearned }, () => ({
            level: ctx.defaultSpellLevel,
            name: '',
            prepared: true,
            isCustom: false,
          }))
        : [],
    selectedFightingStyle: choicesConfig.fightingStyleOptions?.[0]?.id || '',
    selectedExpertise: [],
    selectedMetamagic: [],
    selectedInvocations: [],
    selectedHunterChoice: choicesConfig.hunterOptions?.[0]?.id || '',
    selectedTotemChoice: choicesConfig.totemOptions?.[0]?.id || '',
    selectedManeuvers: [],
    selectedExploits: [],
    exploitDegreeFilter: 'all',
    exploitSearchQuery: '',
    selectedInfusions: [],
    swappedOutInfusion: '',
    swappedInInfusion: '',
    selectedRunes: [],
    swappedOutRune: '',
    swappedInRune: '',
    selectedArcaneShots: [],
    selectedArcaneArcherSkill: choicesConfig.arcaneArcherSkillOptions?.[0] || 'Магия',
    selectedArcaneArcherCantrip: choicesConfig.arcaneArcherCantripOptions?.[0] || 'Фокусы',
    selectedElementalDisciplines: [],
    swappedOutDiscipline: '',
    swappedInDiscipline: '',
    swappedOutInvocation: '',
    swappedInInvocation: '',
    selectedArcanumSpell: choicesConfig.arcanumOptions?.[0] || '',
    selectedFiendResilience: choicesConfig.fiendResilienceOptions?.[0] || 'огонь',
    selectedGenieKind: choicesConfig.genieKindOptions?.[0]?.id || 'dao',
    selectedSavingThrow: choicesConfig.savingThrowOptions?.[0] || 'МДР',
    selectedFeyWandererSkill: choicesConfig.feyWandererSkillOptions?.[0] || 'Обман',
    selectedTotemTigerSkills: [],
    selectedGiantCantrip: choicesConfig.giantCantripOptions?.[0] || 'Искусство друидов',
    selectedGiantLanguage: 'Великаний',
    selectedPrimalKnowledgeSkill: '',
    selectedDraconicAncestry: choicesConfig.draconicAncestryOptions?.[0]?.id || 'red',
    selectedDivineAffinity: choicesConfig.divineAffinityOptions?.[0]?.id || 'good',
    selectedBladesingingWeapon: choicesConfig.bladesingingWeaponOptions?.[0] || 'Рапира',
    selectedSpellMastery1: '',
    selectedSpellMastery2: '',
    selectedSignatureSpell1: '',
    selectedSignatureSpell2: '',
    asiChoice: 'stats',
    asiAbility1: 'СИЛ',
    asiAbility2: 'ЛОВ',
    featSearch: '',
    selectedFeatId: firstFeat?.id || 'alert',
    featSelections: createInitialFeatSelections(
      getFeatChoicesConfig(firstFeat, {
        level: ctx.newLevel,
        isWarlock: ctx.isWarlockChar,
      })
    ),
    notes: '',
  };
}

export interface ValidateLevelUpDraftInput {
  ctx: LevelUpContext;
  draft: LevelUpDraft;
  choicesConfig: LevelUpChoicesConfig;
  isASIOverCap: boolean;
  selectedFeat?: CompendiumFeat;
  selectedFeatPrereq: { satisfied: boolean; unmetReason?: string };
  canChooseLowerHalfFeatAbility: boolean;
  featApp: FeatApplicationResult | null;
  selectedFeatChoicesConfig: FeatChoicesConfig | null;
  existingProficientSkills: string[];
  existingExpertiseSkills: string[];
  baseKnownSpells: Set<string>;
}

export function validateLevelUpDraft(input: ValidateLevelUpDraftInput): string[] {
  const {
    ctx,
    draft,
    choicesConfig,
    isASIOverCap,
    selectedFeat,
    selectedFeatPrereq,
    canChooseLowerHalfFeatAbility,
    featApp,
    selectedFeatChoicesConfig,
    existingProficientSkills,
    existingExpertiseSkills,
    baseKnownSpells,
  } = input;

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

  const errs: string[] = [];
  if (ctx.isAboveMaxLevel) {
    errs.push(`Максимальный уровень персонажа в текущем этапе развития — ${MAX_LEVEL}.`);
  }
  if (isASIOverCap) {
    errs.push('Значение характеристики не может превышать 20 при стандартном ASI.');
  }
  if (
    ctx.isSubclassChoice &&
    ctx.availableSubclasses.length > 0 &&
    !draft.chosenSubclass.trim()
  ) {
    errs.push('Необходимо выбрать архетип / специализацию.');
  }
  if (choicesConfig.needsFightingStyle && !draft.selectedFightingStyle) {
    errs.push('Необходимо выбрать боевой стиль.');
  }
  if (
    choicesConfig.needsExpertise &&
    draft.selectedExpertise.length < requiredExpertiseCount
  ) {
    errs.push(
      `Выберите ${requiredExpertiseCount} навыка для Компетентности (выбрано: ${draft.selectedExpertise.length}).`
    );
  }
  if (
    choicesConfig.needsMetamagic &&
    draft.selectedMetamagic.length < requiredMetamagicCount
  ) {
    errs.push(
      `Выберите ${requiredMetamagicCount} варианта Метамагии (выбрано: ${draft.selectedMetamagic.length}).`
    );
  }
  if (
    choicesConfig.needsInvocations &&
    draft.selectedInvocations.length < requiredInvocationsCount
  ) {
    errs.push(
      `Выберите ${requiredInvocationsCount} воззвания (выбрано: ${draft.selectedInvocations.length}).`
    );
  }
  if (
    choicesConfig.needsInfusions &&
    draft.selectedInfusions.length < requiredInfusionsCount
  ) {
    errs.push(
      `Выберите ${requiredInfusionsCount} инфузии (выбрано: ${draft.selectedInfusions.length}).`
    );
  }
  if (choicesConfig.canSwapInfusion && draft.swappedOutInfusion && !draft.swappedInInfusion) {
    errs.push(`Выберите новую инфузию взамен «${draft.swappedOutInfusion}».`);
  }
  if (choicesConfig.needsRunes && draft.selectedRunes.length < requiredRunesCount) {
    errs.push(
      `Выберите ${requiredRunesCount} руны (выбрано: ${draft.selectedRunes.length}).`
    );
  }
  if (choicesConfig.canSwapRune && draft.swappedOutRune && !draft.swappedInRune) {
    errs.push(`Выберите новую руну взамен «${draft.swappedOutRune}».`);
  }
  if (
    choicesConfig.needsArcaneShots &&
    draft.selectedArcaneShots.length < requiredArcaneShotsCount
  ) {
    errs.push(
      `Выберите ${requiredArcaneShotsCount} магических выстрела (выбрано: ${draft.selectedArcaneShots.length}).`
    );
  }
  if (
    choicesConfig.needsArcaneArcherSkill &&
    (!draft.selectedArcaneArcherSkill || !draft.selectedArcaneArcherCantrip)
  ) {
    errs.push('Выберите навык и заговор Мистического лучника.');
  }
  if (
    choicesConfig.needsElementalDisciplines &&
    draft.selectedElementalDisciplines.length < requiredDisciplinesCount
  ) {
    errs.push(
      `Выберите ${requiredDisciplinesCount} стихийную практику (выбрано: ${draft.selectedElementalDisciplines.length}).`
    );
  }
  if (
    choicesConfig.canSwapElementalDiscipline &&
    draft.swappedOutDiscipline &&
    !draft.swappedInDiscipline
  ) {
    errs.push(`Выберите новую стихийную практику взамен «${draft.swappedOutDiscipline}».`);
  }
  if (choicesConfig.needsHunterChoice && !draft.selectedHunterChoice) {
    errs.push(`Выберите опцию: ${choicesConfig.hunterChoiceTitle || 'Охотник'}.`);
  }
  if (choicesConfig.needsTotemChoice && !draft.selectedTotemChoice) {
    errs.push(`Выберите дух тотема: ${choicesConfig.totemChoiceTitle || 'Тотем'}.`);
  }
  if (
    choicesConfig.needsTotemChoice &&
    draft.selectedTotemChoice === 'tiger' &&
    choicesConfig.tigerSkillsOptions &&
    draft.selectedTotemTigerSkills.length < 2
  ) {
    errs.push(
      `Выберите 2 навыка для духа Тигра (выбрано: ${draft.selectedTotemTigerSkills.length}).`
    );
  }
  if (choicesConfig.needsGiantChoice && !draft.selectedGiantCantrip) {
    errs.push(
      'Необходимо выбрать заговор для Силы великана (Искусство друидов или Чудотворство).'
    );
  }
  if (
    choicesConfig.needsManeuvers &&
    draft.selectedManeuvers.length < requiredManeuversCount
  ) {
    errs.push(
      `Выберите ${requiredManeuversCount} маневра (выбрано: ${draft.selectedManeuvers.length}).`
    );
  }
  if (
    choicesConfig.needsBarbarianExploits &&
    draft.selectedExploits.length < requiredExploitsCount
  ) {
    errs.push(
      `Выберите ${requiredExploitsCount} боевых приёма (выбрано: ${draft.selectedExploits.length}).`
    );
  }
  if (choicesConfig.needsPactBoon && !draft.selectedPactBoon) {
    errs.push('Необходимо выбрать Предмет договора (Клинок, Гримуар, Цепь или Талисман).');
  }
  if (
    choicesConfig.needsPactBoon &&
    draft.selectedPactBoon === 'tome' &&
    draft.selectedTomeCantrips.length < 3
  ) {
    errs.push(
      `Выберите 3 заговора для Книги Теней (выбрано: ${draft.selectedTomeCantrips.length}).`
    );
  }
  if (choicesConfig.needsMysticArcanum && !draft.selectedArcanumSpell) {
    errs.push(
      `Необходимо выбрать заклинание для Таинственного арканума (${choicesConfig.arcanumCircle || 6} круг).`
    );
  }
  if (choicesConfig.needsFiendResilience && !draft.selectedFiendResilience) {
    errs.push('Необходимо выбрать тип урона для Стойкости исчадия.');
  }
  if (choicesConfig.needsGenieKind && !draft.selectedGenieKind) {
    errs.push('Необходимо выбрать вид джинна-покровителя.');
  }
  if (
    choicesConfig.canSwapInvocation &&
    draft.swappedOutInvocation &&
    !draft.swappedInInvocation
  ) {
    errs.push(`Выберите новое воззвание взамен «${draft.swappedOutInvocation}».`);
  }
  if (choicesConfig.needsDraconicAncestry && !draft.selectedDraconicAncestry) {
    errs.push('Необходимо выбрать вид драконьего предка.');
  }
  if (choicesConfig.needsDivineAffinity && !draft.selectedDivineAffinity) {
    errs.push(
      'Необходимо выбрать мировоззренческий источник силы (Божественное проявление).'
    );
  }

  // Spells and cantrips duplication validation
  for (let i = 0; i < draft.newSpells.length; i++) {
    const s = draft.newSpells[i];
    if (s.name.trim()) {
      const norm = normalizeSpellName(s.name);
      if (baseKnownSpells.has(norm)) {
        errs.push(`Заклинание «${s.name}» уже известно персонажу.`);
      }
      for (let j = i + 1; j < draft.newSpells.length; j++) {
        if (normalizeSpellName(draft.newSpells[j].name) === norm) {
          errs.push(`Заклинание «${s.name}» выбрано более одного раза.`);
          break;
        }
      }
    }
  }

  const tomeCantripSet = new Set(
    (choicesConfig.needsPactBoon && draft.selectedPactBoon === 'tome'
      ? draft.selectedTomeCantrips
      : []
    )
      .filter(Boolean)
      .map(normalizeSpellName)
  );
  const archerCantripNorm =
    choicesConfig.needsArcaneArcherSkill && draft.selectedArcaneArcherCantrip
      ? normalizeSpellName(draft.selectedArcaneArcherCantrip)
      : '';

  for (let i = 0; i < draft.newCantrips.length; i++) {
    const c = draft.newCantrips[i];
    if (c.trim()) {
      const norm = normalizeSpellName(c);
      if (baseKnownSpells.has(norm)) {
        errs.push(`Заговор «${c}» уже известен персонажу.`);
      } else if (tomeCantripSet.has(norm)) {
        errs.push(`Заговор «${c}» уже выбран для Книги Теней.`);
      } else if (archerCantripNorm && norm === archerCantripNorm) {
        errs.push(`Заговор «${c}» уже выбран для Мистического лучника.`);
      }
      for (let j = i + 1; j < draft.newCantrips.length; j++) {
        if (normalizeSpellName(draft.newCantrips[j]) === norm) {
          errs.push(`Заговор «${c}» выбран более одного раза.`);
          break;
        }
      }
    }
  }

  if (choicesConfig.needsPactBoon && draft.selectedPactBoon === 'tome') {
    for (const tc of draft.selectedTomeCantrips) {
      if (baseKnownSpells.has(normalizeSpellName(tc))) {
        errs.push(`Заговор «${tc}» для Книги Теней уже известен персонажу.`);
      }
    }
  }

  if (ctx.isASI && draft.asiChoice === 'feat') {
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
        draft.featSelections,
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
}

export interface BuildLevelUpEntryInput {
  char: CharacterData;
  ctx: LevelUpContext;
  draft: LevelUpDraft;
  choicesConfig: LevelUpChoicesConfig;
  activeAutoSpells: AutoGrantedSpell[];
  finalHP: number;
  isASIOverCap: boolean;
  selectedFeat?: CompendiumFeat;
  featApp: FeatApplicationResult | null;
}

export function buildLevelUpEntry(input: BuildLevelUpEntryInput): LevelUpEntry {
  const {
    char,
    ctx,
    draft,
    choicesConfig,
    activeAutoSpells,
    finalHP,
    isASIOverCap,
    selectedFeat,
    featApp,
  } = input;

  const {
    newLevel,
    normClass,
    classFeatures,
    subclassFeatures,
    racialFeatures,
    isASI,
    isSubclassChoice,
    effectiveSubclass,
    currentSubclassObj,
    newSpellSlots,
  } = ctx;

  const addedTraits: TraitItem[] = [];
  const swappedOutTraits: TraitItem[] = [];

  // Class features
  for (const f of classFeatures) {
    if (draft.selectedFeatures[f.name]) {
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
    if (isSubclassChoice || draft.selectedFeatures[sf.name] !== false) {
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
    if (draft.selectedRacialFeatures[rf.name]) {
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
  if (choicesConfig.needsFightingStyle && draft.selectedFightingStyle) {
    const fs = (choicesConfig.fightingStyleOptions || FIGHTING_STYLES).find(
      f => f.id === draft.selectedFightingStyle
    );
    if (fs) {
      const canonicalStyleId =
        resolveFightingStyleId(fs.id) ??
        resolveFightingStyleId(fs.name) ??
        `fighting-style-${fs.id}`;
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
  if (choicesConfig.needsMetamagic && draft.selectedMetamagic.length > 0) {
    for (const mId of draft.selectedMetamagic) {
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
  if (choicesConfig.needsDraconicAncestry && draft.selectedDraconicAncestry) {
    const opt = (choicesConfig.draconicAncestryOptions || DRACONIC_ANCESTRY_OPTIONS).find(
      o => o.id === draft.selectedDraconicAncestry
    );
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
  if (choicesConfig.needsDivineAffinity && draft.selectedDivineAffinity) {
    const opt = (choicesConfig.divineAffinityOptions || DIVINE_AFFINITY_OPTIONS).find(
      o => o.id === draft.selectedDivineAffinity
    );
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
  if (choicesConfig.needsBladesingingWeapon && draft.selectedBladesingingWeapon) {
    addedTraits.push({
      id: `bladesinging-weapon-${draft.selectedBladesingingWeapon.toLowerCase()}`,
      name: `Песнь клинка: ${draft.selectedBladesingingWeapon}`,
      source: `Волшебник: Песнь клинка (${newLevel} ур.)`,
      summary: `Владение: Лёгкие доспехи, ${draft.selectedBladesingingWeapon}, навык «Выступление».`,
      description: `Тренировка войны и песни: вы получаете владение лёгкими доспехами, одноручным рукопашным оружием (${draft.selectedBladesingingWeapon}) и навыком Выступление.`,
    });
  }

  // Wizard Spell Mastery (Level 18)
  if (choicesConfig.needsSpellMastery) {
    const sp1 = draft.selectedSpellMastery1.trim();
    const sp2 = draft.selectedSpellMastery2.trim();
    addedTraits.push({
      id: 'wizard-spell-mastery',
      name: 'Мастерство заклинаний',
      source: `Волшебник (${newLevel} ур.)`,
      summary:
        sp1 || sp2
          ? `1 круг: ${sp1 || '—'}, 2 круг: ${sp2 || '—'}`
          : 'Сотворение 1 заклинания 1-го круга и 1 заклинания 2-го круга без траты ячеек.',
      description: `Мастерство заклинаний: вы можете накладывать выбранное заклинание 1-го круга (${sp1 || 'не выбрано'}) и 2-го круга (${sp2 || 'не выбрано'}) наименьшим кругом без траты ячейки заклинания.`,
    });
  }

  // Wizard Signature Spells (Level 20)
  if (choicesConfig.needsSignatureSpells) {
    const sig1 = draft.selectedSignatureSpell1.trim();
    const sig2 = draft.selectedSignatureSpell2.trim();
    addedTraits.push({
      id: 'wizard-signature-spells',
      name: 'Превосходство заклинаний',
      source: `Волшебник (${newLevel} ур.)`,
      summary:
        sig1 || sig2
          ? `3 круг: ${sig1 || '—'}, ${sig2 || '—'}`
          : 'Два заклинания 3-го круга всегда подготовлены и творятся 1/отдых бесплатно.',
      description: `Превосходство заклинаний: выберите два заклинания 3-го круга (${sig1 || '—'}, ${sig2 || '—'}). Они всегда подготовлены, не учитываются в лимите подготовленных, и каждое можно наложить 3-м кругом 1 раз без траты ячейки заклинания за короткий или длинный отдых.`,
    });
  }

  // Warlock Pact Boon trait (Level 3)
  if (choicesConfig.needsPactBoon && draft.selectedPactBoon) {
    const pb = (choicesConfig.pactBoonOptions || WARLOCK_PACT_BOONS_LIST).find(
      b => b.id === draft.selectedPactBoon
    );
    if (pb) {
      addedTraits.push({
        id: `pact-boon-${pb.id}`,
        name: pb.name,
        source: `Колдун (${newLevel} ур.)`,
        summary: pb.description,
        description: `${pb.name} (${pb.nameEn}): ${pb.description}\n${pb.features.map(f => `• ${f}`).join('\n')}${draft.selectedPactBoon === 'tome' && draft.selectedTomeCantrips.length > 0 ? `\n\nВыбранные заговоры Книги Теней: ${draft.selectedTomeCantrips.join(', ')}` : ''}`,
      });
    }
  }

  // Invocations traits
  if (choicesConfig.needsInvocations && draft.selectedInvocations.length > 0) {
    for (const invId of draft.selectedInvocations) {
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
  if (choicesConfig.canSwapInvocation && draft.swappedOutInvocation && draft.swappedInInvocation) {
    const inv = WARLOCK_INVOCATIONS.find(
      opt => opt.id === draft.swappedInInvocation || opt.name === draft.swappedInInvocation
    );
    if (inv) {
      const prereq =
        'prerequisiteDescription' in inv && inv.prerequisiteDescription
          ? ` [${inv.prerequisiteDescription}]`
          : '';
      addedTraits.push({
        id: `invocation-${inv.id}`,
        name: `Таинственное воззвание: ${inv.name}`,
        source: `Колдун (${newLevel} ур., замена: ${draft.swappedOutInvocation})`,
        summary: inv.description,
        description: `${inv.name}${prereq}: ${inv.description} (заменено вместо «${draft.swappedOutInvocation}»)`,
      });
    }
  }

  // Mystic Arcanum trait (Levels 11, 13, 15, 17)
  if (choicesConfig.needsMysticArcanum && draft.selectedArcanumSpell) {
    const circle =
      choicesConfig.arcanumCircle ||
      (newLevel === 11 ? 6 : newLevel === 13 ? 7 : newLevel === 15 ? 8 : 9);
    addedTraits.push({
      id: `mystic-arcanum-${circle}`,
      name: `Таинственный арканум (${circle} круг): ${draft.selectedArcanumSpell}`,
      source: `Колдун (${newLevel} ур.)`,
      summary: `1 раз в день без ячейки заклинаний сотворяет «${draft.selectedArcanumSpell}».`,
      description: `Вы можете сотворить это заклинание арканума один раз без траты ячейки заклинаний. Вы должны окончить продолжительный отдых, чтобы сделать это снова.`,
    });
  }

  // Fiend Resilience (Level 10 Fiend)
  if (choicesConfig.needsFiendResilience && draft.selectedFiendResilience) {
    addedTraits.push({
      id: 'fiendish-resilience',
      name: `Стойкость исчадия (Сопротивление: ${draft.selectedFiendResilience})`,
      source: `Колдун: Исчадие (${newLevel} ур.)`,
      summary: `Сопротивление урону типа «${draft.selectedFiendResilience}».`,
      description: `Вы выбираете один тип урона при окончании короткого или продолжительного отдыха. Вы получаете сопротивление этому типу урона.`,
    });
  }

  // Genie Kind (Level 1 or missing)
  if (choicesConfig.needsGenieKind && draft.selectedGenieKind) {
    const g = (choicesConfig.genieKindOptions || GENIE_KINDS_LIST).find(
      k => k.id === draft.selectedGenieKind
    );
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
  if (choicesConfig.needsHunterChoice && draft.selectedHunterChoice) {
    const hOpt = choicesConfig.hunterOptions?.find(o => o.id === draft.selectedHunterChoice);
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
  if (choicesConfig.needsTotemChoice && draft.selectedTotemChoice) {
    const tOpt = choicesConfig.totemOptions?.find(o => o.id === draft.selectedTotemChoice);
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
  if (choicesConfig.needsManeuvers && draft.selectedManeuvers.length > 0) {
    for (const mId of draft.selectedManeuvers) {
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
  if (choicesConfig.needsBarbarianExploits && draft.selectedExploits.length > 0) {
    for (const expId of draft.selectedExploits) {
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
  if (choicesConfig.needsInfusions && draft.selectedInfusions.length > 0) {
    for (const infId of draft.selectedInfusions) {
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
  if (choicesConfig.canSwapInfusion && draft.swappedOutInfusion && draft.swappedInInfusion) {
    const oldTrait = (char.traitsList || []).find(
      t =>
        t.name.replace(/^Инфузия:\s*/i, '').trim().toLowerCase() ===
        draft.swappedOutInfusion.trim().toLowerCase()
    );
    if (oldTrait) swappedOutTraits.push(oldTrait);
    const inf = ARTIFICER_INFUSIONS.find(opt => opt.id === draft.swappedInInfusion);
    if (inf) {
      addedTraits.push({
        id:
          inf.id === 'kopiya-magicheskogo-predmeta'
            ? `infusion-${inf.id}-${newLevel}-swap`
            : `infusion-${inf.id}`,
        name: `Инфузия: ${inf.name}`,
        source: `Изобретатель (${newLevel} ур., замена: ${draft.swappedOutInfusion})`,
        summary: inf.description,
        description: `${inf.name}: ${inf.description} (заменено вместо «${draft.swappedOutInfusion}»)`,
      });
    }
  }

  // Fighter Rune Knight Runes traits & optional swap
  if (choicesConfig.needsRunes && draft.selectedRunes.length > 0) {
    for (const runeId of draft.selectedRunes) {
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
  if (choicesConfig.canSwapRune && draft.swappedOutRune && draft.swappedInRune) {
    const oldTrait = (char.traitsList || []).find(
      t =>
        t.name.replace(/^Руна:\s*/i, '').trim().toLowerCase() ===
        draft.swappedOutRune.trim().toLowerCase()
    );
    if (oldTrait) swappedOutTraits.push(oldTrait);
    const rune = FIGHTER_RUNES.find(opt => opt.id === draft.swappedInRune);
    if (rune) {
      addedTraits.push({
        id: `rune-${rune.id}`,
        name: `Руна: ${rune.name}`,
        source: `Воин: Рунный рыцарь (${newLevel} ур., замена: ${draft.swappedOutRune})`,
        summary: rune.description,
        description: `${rune.name}: ${rune.description} (заменено вместо «${draft.swappedOutRune}»)`,
      });
    }
  }

  // Fighter Arcane Archer Shots traits
  if (choicesConfig.needsArcaneShots && draft.selectedArcaneShots.length > 0) {
    for (const shotId of draft.selectedArcaneShots) {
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
  if (choicesConfig.needsElementalDisciplines && draft.selectedElementalDisciplines.length > 0) {
    for (const dId of draft.selectedElementalDisciplines) {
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
  if (
    choicesConfig.canSwapElementalDiscipline &&
    draft.swappedOutDiscipline &&
    draft.swappedInDiscipline
  ) {
    const oldTrait = (char.traitsList || []).find(
      t =>
        t.name.replace(/^Стихийная практика:\s*/i, '').trim().toLowerCase() ===
        draft.swappedOutDiscipline.trim().toLowerCase()
    );
    if (oldTrait) swappedOutTraits.push(oldTrait);
    const d = MONK_ELEMENTAL_DISCIPLINES.find(opt => opt.id === draft.swappedInDiscipline);
    if (d) {
      addedTraits.push({
        id: `discipline-${d.id}`,
        name: `Стихийная практика: ${d.name}`,
        source: `Монах: Путь четырёх стихий (${newLevel} ур., замена: ${draft.swappedOutDiscipline})`,
        summary: d.description,
        description: `${d.name}: ${d.description} (заменено вместо «${draft.swappedOutDiscipline}»)`,
      });
    }
  }

  // Feat trait & choices (cap half-feat stat bonus at 20)
  let featName: string | undefined = undefined;
  let featBonusStat: AbilityName | undefined = undefined;
  if (isASI && draft.asiChoice === 'feat' && selectedFeat && featApp) {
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

  if (choicesConfig.needsDivineAffinity && draft.selectedDivineAffinity) {
    const opt = (choicesConfig.divineAffinityOptions || DIVINE_AFFINITY_OPTIONS).find(
      o => o.id === draft.selectedDivineAffinity
    );
    if (opt && opt.spell) {
      pushLeveledOrCantrip(opt.spell, 1, true);
    }
  }

  for (const rf of racialFeatures) {
    if (draft.selectedRacialFeatures[rf.name] && rf.spell) {
      pushLeveledOrCantrip(rf.spell.name, rf.spell.level, true);
    }
  }

  for (const ls of draft.newSpells) {
    pushLeveledOrCantrip(ls.name, ls.level, ls.prepared);
  }

  if (featApp) {
    for (const fsp of featApp.spells) {
      pushLeveledOrCantrip(fsp.name, fsp.level, fsp.prepared);
    }
  }

  // Construct enriched notes
  let fullNotes = draft.notes.trim();
  const extraNotes: string[] = [];
  if (choicesConfig.needsFightingStyle && draft.selectedFightingStyle) {
    const fs = (choicesConfig.fightingStyleOptions || FIGHTING_STYLES).find(
      f => f.id === draft.selectedFightingStyle
    );
    if (fs) extraNotes.push(`[Боевой стиль]: ${fs.name}`);
  }
  if (choicesConfig.needsExpertise && draft.selectedExpertise.length > 0) {
    extraNotes.push(`[Компетентность]: ${draft.selectedExpertise.join(', ')}`);
  }
  if (choicesConfig.needsMetamagic && draft.selectedMetamagic.length > 0) {
    const names = draft.selectedMetamagic
      .map(id => METAMAGIC_OPTIONS.find(m => m.id === id)?.name || id)
      .join(', ');
    extraNotes.push(`[Метамагия]: ${names}`);
  }
  if (choicesConfig.needsDraconicAncestry && draft.selectedDraconicAncestry) {
    const opt = (choicesConfig.draconicAncestryOptions || DRACONIC_ANCESTRY_OPTIONS).find(
      o => o.id === draft.selectedDraconicAncestry
    );
    if (opt) extraNotes.push(`[Драконий предок]: ${opt.name} (${opt.damageType})`);
  }
  if (choicesConfig.needsDivineAffinity && draft.selectedDivineAffinity) {
    const opt = (choicesConfig.divineAffinityOptions || DIVINE_AFFINITY_OPTIONS).find(
      o => o.id === draft.selectedDivineAffinity
    );
    if (opt) extraNotes.push(`[Божественное проявление]: ${opt.name} (${opt.spell})`);
  }
  if (choicesConfig.needsInvocations && draft.selectedInvocations.length > 0) {
    const names = draft.selectedInvocations
      .map(id => WARLOCK_INVOCATIONS.find(i => i.id === id)?.name || id)
      .join(', ');
    extraNotes.push(`[Воззвания]: ${names}`);
  }
  if (choicesConfig.needsHunterChoice && draft.selectedHunterChoice) {
    const hOpt = choicesConfig.hunterOptions?.find(o => o.id === draft.selectedHunterChoice);
    if (hOpt) {
      extraNotes.push(`[${choicesConfig.hunterChoiceTitle || 'Охотник'}]: ${hOpt.name}`);
    }
  }
  if (choicesConfig.needsTotemChoice && draft.selectedTotemChoice) {
    const tOpt = choicesConfig.totemOptions?.find(o => o.id === draft.selectedTotemChoice);
    if (tOpt) {
      extraNotes.push(`[${choicesConfig.totemChoiceTitle || 'Тотем'}]: ${tOpt.name}`);
    }
  }
  if (choicesConfig.needsManeuvers && draft.selectedManeuvers.length > 0) {
    const names = draft.selectedManeuvers
      .map(id => BATTLE_MASTER_MANEUVERS.find(m => m.id === id)?.name || id)
      .join(', ');
    extraNotes.push(`[Маневры]: ${names}`);
  }
  if (choicesConfig.needsBarbarianExploits && draft.selectedExploits.length > 0) {
    const expNames = draft.selectedExploits
      .map(id => BARBARIAN_EXPLOITS.find(e => e.id === id)?.name || id)
      .join(', ');
    extraNotes.push(`[Боевые приёмы]: ${expNames}`);
  }
  if (choicesConfig.needsInfusions && draft.selectedInfusions.length > 0) {
    const infNames = draft.selectedInfusions
      .map(id => ARTIFICER_INFUSIONS.find(i => i.id === id)?.name || id)
      .join(', ');
    extraNotes.push(`[Инфузии изобретателя]: ${infNames}`);
  }
  if (choicesConfig.canSwapInfusion && draft.swappedOutInfusion && draft.swappedInInfusion) {
    const inf = ARTIFICER_INFUSIONS.find(i => i.id === draft.swappedInInfusion);
    extraNotes.push(
      `[Замена инфузии]: «${draft.swappedOutInfusion}» ➔ «${inf?.name || draft.swappedInInfusion}»`
    );
  }
  if (choicesConfig.needsRunes && draft.selectedRunes.length > 0) {
    const runeNames = draft.selectedRunes
      .map(id => FIGHTER_RUNES.find(r => r.id === id)?.name || id)
      .join(', ');
    extraNotes.push(`[Руны]: ${runeNames}`);
  }
  if (choicesConfig.canSwapRune && draft.swappedOutRune && draft.swappedInRune) {
    const rune = FIGHTER_RUNES.find(r => r.id === draft.swappedInRune);
    extraNotes.push(
      `[Замена руны]: «${draft.swappedOutRune}» ➔ «${rune?.name || draft.swappedInRune}»`
    );
  }
  if (choicesConfig.needsArcaneShots && draft.selectedArcaneShots.length > 0) {
    const shotNames = draft.selectedArcaneShots
      .map(id => FIGHTER_ARCANE_SHOTS.find(s => s.id === id)?.name || id)
      .join(', ');
    extraNotes.push(`[Магические выстрелы]: ${shotNames}`);
  }
  if (choicesConfig.needsElementalDisciplines && draft.selectedElementalDisciplines.length > 0) {
    const discNames = draft.selectedElementalDisciplines
      .map(id => MONK_ELEMENTAL_DISCIPLINES.find(d => d.id === id)?.name || id)
      .join(', ');
    extraNotes.push(`[Стихийные практики]: ${discNames}`);
  }
  if (
    choicesConfig.canSwapElementalDiscipline &&
    draft.swappedOutDiscipline &&
    draft.swappedInDiscipline
  ) {
    const disc = MONK_ELEMENTAL_DISCIPLINES.find(d => d.id === draft.swappedInDiscipline);
    extraNotes.push(
      `[Замена стихийной практики]: «${draft.swappedOutDiscipline}» ➔ «${disc?.name || draft.swappedInDiscipline}»`
    );
  }
  if (choicesConfig.needsPactBoon && draft.selectedPactBoon) {
    const pb = (choicesConfig.pactBoonOptions || WARLOCK_PACT_BOONS_LIST).find(
      b => b.id === draft.selectedPactBoon
    );
    if (pb) extraNotes.push(`[Предмет договора]: ${pb.name}`);
    if (draft.selectedPactBoon === 'tome' && draft.selectedTomeCantrips.length > 0) {
      extraNotes.push(`[Заговоры Книги Теней]: ${draft.selectedTomeCantrips.join(', ')}`);
    }
  }
  if (choicesConfig.needsMysticArcanum && draft.selectedArcanumSpell) {
    extraNotes.push(
      `[Таинственный арканум (${choicesConfig.arcanumCircle || 6} круг)]: ${draft.selectedArcanumSpell}`
    );
  }
  if (choicesConfig.canSwapInvocation && draft.swappedOutInvocation && draft.swappedInInvocation) {
    const inv = WARLOCK_INVOCATIONS.find(
      opt => opt.id === draft.swappedInInvocation || opt.name === draft.swappedInInvocation
    );
    extraNotes.push(
      `[Замена воззвания]: «${draft.swappedOutInvocation}» ➔ «${inv?.name || draft.swappedInInvocation}»`
    );
  }
  if (choicesConfig.needsFiendResilience && draft.selectedFiendResilience) {
    extraNotes.push(`[Стойкость исчадия]: сопротивление «${draft.selectedFiendResilience}»`);
  }
  if (choicesConfig.needsGenieKind && draft.selectedGenieKind) {
    const g = (choicesConfig.genieKindOptions || GENIE_KINDS_LIST).find(
      k => k.id === draft.selectedGenieKind
    );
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
    extraNotes.push(
      '[Мастер выживания]: Владение и компетентность в навыках «Природа» и «Выживание»'
    );
  }

  // Saving Throw Proficiencies (Gloom Stalker Iron Mind, Rogue Slippery Mind, Monk Diamond Soul)
  const calculatedNewSavingThrowProfs: AbilityName[] = [];
  if (choicesConfig.needsSavingThrowProficiency && draft.selectedSavingThrow) {
    calculatedNewSavingThrowProfs.push(draft.selectedSavingThrow);
    extraNotes.push(
      `[Владение спасброском (${choicesConfig.savingThrowTitle || 'Умение'})]: ${ABILITY_FULL[draft.selectedSavingThrow] || draft.selectedSavingThrow}`
    );
  }
  if (normClass === 'Плут' && newLevel === 15) {
    if (
      !char.savingThrowProficiencies?.['МДР'] &&
      !calculatedNewSavingThrowProfs.includes('МДР')
    ) {
      calculatedNewSavingThrowProfs.push('МДР');
      extraNotes.push('[Скользкий разум]: Владение спасбросками Мудрости');
    }
  }
  if (normClass === 'Монах' && newLevel === 14) {
    const allAbilities: AbilityName[] = ['СИЛ', 'ЛОВ', 'ТЕЛ', 'ИНТ', 'МДР', 'ХАР'];
    for (const a of allAbilities) {
      if (
        !char.savingThrowProficiencies?.[a] &&
        !calculatedNewSavingThrowProfs.includes(a)
      ) {
        calculatedNewSavingThrowProfs.push(a);
      }
    }
    extraNotes.push('[Алмазная душа]: Владение всеми спасбросками');
  }

  // Fey Wanderer Level 3: Otherworldly Glamour
  const feyWandererSkillProfs: string[] = [];
  if (choicesConfig.needsFeyWandererSkill && draft.selectedFeyWandererSkill) {
    if (!char.skillProficiencies?.[draft.selectedFeyWandererSkill]) {
      feyWandererSkillProfs.push(draft.selectedFeyWandererSkill);
    }
    extraNotes.push(
      `[Потустороннее очарование]: Владение навыком «${draft.selectedFeyWandererSkill}»`
    );
  }

  // Barbarian Totem Warrior Aspect of the Beast: Tiger skills (lvl 6)
  const totemTigerSkillProfs: string[] = [];
  if (
    choicesConfig.needsTotemChoice &&
    draft.selectedTotemChoice === 'tiger' &&
    choicesConfig.tigerSkillsOptions &&
    draft.selectedTotemTigerSkills.length > 0
  ) {
    for (const s of draft.selectedTotemTigerSkills) {
      if (!char.skillProficiencies?.[s]) {
        totemTigerSkillProfs.push(s);
      }
    }
    extraNotes.push(
      `[Аспект зверя: Тигр]: Владение навыками «${draft.selectedTotemTigerSkills.join(', ')}»`
    );
  }

  // Barbarian Primal Knowledge: optional skill (lvl 3 & 10)
  const primalKnowledgeSkillProfs: string[] = [];
  if (choicesConfig.needsPrimalKnowledge && draft.selectedPrimalKnowledgeSkill) {
    if (!char.skillProficiencies?.[draft.selectedPrimalKnowledgeSkill]) {
      primalKnowledgeSkillProfs.push(draft.selectedPrimalKnowledgeSkill);
    }
    extraNotes.push(
      `[Первобытное знание]: Владение навыком «${draft.selectedPrimalKnowledgeSkill}»`
    );
  }

  // Warlock Beguiling Influence: Deception and Persuasion skills
  const warlockInvocationSkillProfs: string[] = [];
  if (
    (choicesConfig.needsInvocations &&
      draft.selectedInvocations.includes('beguiling-influence')) ||
    (choicesConfig.canSwapInvocation && draft.swappedInInvocation === 'beguiling-influence')
  ) {
    for (const s of ['Обман', 'Убеждение']) {
      if (!char.skillProficiencies?.[s]) {
        warlockInvocationSkillProfs.push(s);
      }
    }
    extraNotes.push(
      '[Таинственное воззвание: Обманчивое влияние]: Владение навыками «Обман» и «Убеждение»'
    );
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
    if (draft.selectedGiantCantrip) {
      giantCantrips.push(draft.selectedGiantCantrip);
      extraNotes.push(`[Сила великана]: Заговор «${draft.selectedGiantCantrip}» (Мудрость)`);
    }
    if (draft.selectedGiantLanguage) {
      giantProfText = `Язык: ${draft.selectedGiantLanguage}`;
      extraNotes.push(`[Сила великана]: Язык «${draft.selectedGiantLanguage}»`);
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
  if (choicesConfig.needsBladesingingWeapon && draft.selectedBladesingingWeapon) {
    if (!char.skillProficiencies?.['Выступление']) {
      bladesingerSkillProfs.push('Выступление');
    }
    bladesingerProfText = `Доспехи: Лёгкие доспехи. Оружие: ${draft.selectedBladesingingWeapon}. Навык: Выступление.`;
    extraNotes.push(
      `[Песнь клинка]: Владение лёгкими доспехами, оружием «${draft.selectedBladesingingWeapon}», навыком «Выступление»`
    );
  }

  if (choicesConfig.needsSpellMastery) {
    const sp1 = draft.selectedSpellMastery1.trim();
    const sp2 = draft.selectedSpellMastery2.trim();
    if (sp1 || sp2) {
      extraNotes.push(
        `[Мастерство заклинаний]: 1 круг: «${sp1 || '—'}», 2 круг: «${sp2 || '—'}»`
      );
    }
  }
  if (choicesConfig.needsSignatureSpells) {
    const sig1 = draft.selectedSignatureSpell1.trim();
    const sig2 = draft.selectedSignatureSpell2.trim();
    if (sig1 || sig2) {
      extraNotes.push(
        `[Превосходство заклинаний]: 3 круг: «${sig1 || '—'}», «${sig2 || '—'}»`
      );
    }
  }

  const featProfLines: string[] = [];
  if (featApp) {
    for (const ab of featApp.savingThrowProfs) {
      if (
        !char.savingThrowProficiencies?.[ab] &&
        !calculatedNewSavingThrowProfs.includes(ab)
      ) {
        calculatedNewSavingThrowProfs.push(ab);
      }
    }
    if (featApp.languages.length > 0)
      featProfLines.push(`Языки (черта): ${featApp.languages.join(', ')}`);
    if (featApp.tools.length > 0)
      featProfLines.push(`Инструменты (черта): ${featApp.tools.join(', ')}`);
    if (featApp.weapons.length > 0)
      featProfLines.push(`Оружие (черта): ${featApp.weapons.join(', ')}`);
    if (featApp.otherProficiencies.length > 0)
      featProfLines.push(`Владения черты: ${featApp.otherProficiencies.join(', ')}`);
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
    extraNotes.push(
      '[Рунный рыцарь]: Владение инструментами кузнеца и Великаньим языком'
    );
  }

  // Fighter Arcane Archer Level 3: Skill & Cantrip
  const arcaneArcherSkillProfs: string[] = [];
  const arcaneArcherCantrips: string[] = [];
  if (choicesConfig.needsArcaneArcherSkill) {
    if (
      draft.selectedArcaneArcherSkill &&
      !char.skillProficiencies?.[draft.selectedArcaneArcherSkill]
    ) {
      arcaneArcherSkillProfs.push(draft.selectedArcaneArcherSkill);
    }
    if (draft.selectedArcaneArcherCantrip) {
      arcaneArcherCantrips.push(draft.selectedArcaneArcherCantrip);
    }
    extraNotes.push(
      `[Предание Мистического лучника]: Навык «${draft.selectedArcaneArcherSkill}», заговор «${draft.selectedArcaneArcherCantrip}»`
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
    fullNotes = fullNotes ? `${fullNotes}\n${extraNotes.join('\n')}` : extraNotes.join('\n');
  }

  const cantripSeen = new Set<string>();
  const allNewCantrips: string[] = [];
  for (const c of [
    ...draft.newCantrips.filter(x => x.trim()),
    ...(choicesConfig.needsPactBoon && draft.selectedPactBoon === 'tome'
      ? draft.selectedTomeCantrips
      : []),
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
      isASI && draft.asiChoice === 'stats' && !isASIOverCap
        ? [draft.asiAbility1, draft.asiAbility2]
        : null,
    selectedFeat: featName,
    selectedFeatId:
      isASI && draft.asiChoice === 'feat' && selectedFeat ? selectedFeat.id : undefined,
    featAbilityBonus: isASI && draft.asiChoice === 'feat' ? featBonusStat : undefined,
    newSubclass: isSubclassChoice && draft.chosenSubclass ? draft.chosenSubclass : undefined,
    newSubclassId:
      isSubclassChoice && draft.chosenSubclass
        ? (currentSubclassObj?.id ??
          resolveSubclassId(draft.chosenSubclass, getEffectiveClassId(char)))
        : undefined,
    selectedFightingStyle:
      choicesConfig.needsFightingStyle && draft.selectedFightingStyle
        ? draft.selectedFightingStyle
        : featApp?.fightingStyleId || undefined,
    selectedFightingStyleId:
      choicesConfig.needsFightingStyle && draft.selectedFightingStyle
        ? (resolveFightingStyleId(draft.selectedFightingStyle) ??
          `fighting-style-${draft.selectedFightingStyle}`)
        : featApp?.fightingStyleId
          ? (resolveFightingStyleId(featApp.fightingStyleId) ??
            `fighting-style-${featApp.fightingStyleId}`)
          : undefined,
    addedTraits,
    swappedOutTraits: swappedOutTraits.length > 0 ? swappedOutTraits : undefined,
    spellSlotsGained: newSpellSlots || undefined,
    notes: fullNotes,
    newCantrips: allNewCantrips,
    newSpells: combinedSpells,
    newSavingThrowProfs: calculatedNewSavingThrowProfs,
    newSkillProfs: Array.from(
      new Set([
        ...scoutSkillProfs,
        ...feyWandererSkillProfs,
        ...totemTigerSkillProfs,
        ...primalKnowledgeSkillProfs,
        ...warlockInvocationSkillProfs,
        ...bladesingerSkillProfs,
        ...arcaneArcherSkillProfs,
        ...featSkillProfs,
      ])
    ),
    newSkillExpertise: Array.from(
      new Set([
        ...(choicesConfig.needsExpertise ? draft.selectedExpertise : []),
        ...scoutSkillExpertise,
        ...featExpertise,
      ])
    ),
    newAttacks: [],
    newProficienciesText: combinedProfText,
    newEquipmentText: '',
    pactBoon: choicesConfig.needsPactBoon ? draft.selectedPactBoon : undefined,
    tomeCantrips:
      choicesConfig.needsPactBoon && draft.selectedPactBoon === 'tome'
        ? draft.selectedTomeCantrips
        : undefined,
    warlockInvocations: choicesConfig.needsInvocations
      ? draft.selectedInvocations
      : undefined,
    swappedOutInvocation:
      choicesConfig.canSwapInvocation &&
      draft.swappedOutInvocation &&
      draft.swappedInInvocation
        ? draft.swappedOutInvocation
        : undefined,
    swappedInInvocation:
      choicesConfig.canSwapInvocation &&
      draft.swappedOutInvocation &&
      draft.swappedInInvocation
        ? draft.swappedInInvocation
        : undefined,
    mysticArcanumSpell: choicesConfig.needsMysticArcanum
      ? draft.selectedArcanumSpell
      : undefined,
    fiendResilienceDamageType: choicesConfig.needsFiendResilience
      ? draft.selectedFiendResilience
      : undefined,
    genieKind: choicesConfig.needsGenieKind ? draft.selectedGenieKind : undefined,
  };
}
