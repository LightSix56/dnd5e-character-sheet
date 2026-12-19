'use client';

import { useReducer, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  CharacterData,
  LevelUpEntry,
  getTotalScore,
} from '@/lib/dnd-types';
import {
  checkFeatPrerequisites,
  getFeats,
} from '@/data/compendium';
import {
  getLevelUpChoicesConfig,
} from './level-up-choices';
import {
  buildFeatApplicationResult,
  createInitialFeatSelections,
  getFeatChoicesConfig,
  type FeatChoiceSelections,
} from '@/lib/feat-choices-engine';
import {
  buildLevelUpEntry,
  computeLevelUpContext,
  computeLevelUpHp,
  createInitialLevelUpDraft,
  getActiveAutoSpells,
  getAvailableCantrips,
  getAvailableClassSpells,
  getAvailableSpellsForLevel as getAvailableSpellsForLevelPure,
  getBaseKnownSpells,
  getSelectableCantrips,
  getSelectableSpells,
  validateLevelUpDraft,
  type LevelUpDraft,
} from '@/lib/levelup';

type DraftAction =
  | { type: 'SET_FIELD'; field: keyof LevelUpDraft; value: LevelUpDraft[keyof LevelUpDraft] }
  | { type: 'PATCH'; patch: Partial<LevelUpDraft> }
  | { type: 'TOGGLE_FEATURE'; name: string }
  | { type: 'TOGGLE_RACIAL_FEATURE'; name: string }
  | { type: 'ADD_CANTRIP_ROW' }
  | { type: 'REMOVE_CANTRIP_ROW'; index: number }
  | { type: 'UPDATE_CANTRIP_ROW'; index: number; value: string }
  | { type: 'TOGGLE_CUSTOM_CANTRIP'; index: number; isCustom: boolean }
  | { type: 'ADD_SPELL_ROW'; defaultLevel: number }
  | { type: 'REMOVE_SPELL_ROW'; index: number }
  | {
      type: 'UPDATE_SPELL_ROW';
      index: number;
      field: 'level' | 'name' | 'prepared' | 'isCustom';
      value: string | number | boolean;
    };

function draftReducer(state: LevelUpDraft, action: DraftAction): LevelUpDraft {
  switch (action.type) {
    case 'SET_FIELD':
      if (state[action.field] === action.value) return state;
      return { ...state, [action.field]: action.value };
    case 'PATCH':
      return { ...state, ...action.patch };
    case 'TOGGLE_FEATURE':
      return {
        ...state,
        selectedFeatures: {
          ...state.selectedFeatures,
          [action.name]: !state.selectedFeatures[action.name],
        },
      };
    case 'TOGGLE_RACIAL_FEATURE':
      return {
        ...state,
        selectedRacialFeatures: {
          ...state.selectedRacialFeatures,
          [action.name]: !state.selectedRacialFeatures[action.name],
        },
      };
    case 'ADD_CANTRIP_ROW':
      return { ...state, newCantrips: [...state.newCantrips, ''] };
    case 'REMOVE_CANTRIP_ROW': {
      const nextCustom: Record<number, boolean> = {};
      for (const [kStr, val] of Object.entries(state.customCantrips)) {
        const k = Number(kStr);
        if (k < action.index) nextCustom[k] = val;
        else if (k > action.index) nextCustom[k - 1] = val;
      }
      return {
        ...state,
        newCantrips: state.newCantrips.filter((_, j) => j !== action.index),
        customCantrips: nextCustom,
      };
    }
    case 'UPDATE_CANTRIP_ROW': {
      const next = [...state.newCantrips];
      next[action.index] = action.value;
      return { ...state, newCantrips: next };
    }
    case 'TOGGLE_CUSTOM_CANTRIP':
      return {
        ...state,
        customCantrips: { ...state.customCantrips, [action.index]: action.isCustom },
      };
    case 'ADD_SPELL_ROW':
      return {
        ...state,
        newSpells: [
          ...state.newSpells,
          {
            level: action.defaultLevel,
            name: '',
            prepared: true,
            isCustom: false,
          },
        ],
      };
    case 'REMOVE_SPELL_ROW':
      return {
        ...state,
        newSpells: state.newSpells.filter((_, j) => j !== action.index),
      };
    case 'UPDATE_SPELL_ROW': {
      const next = [...state.newSpells];
      next[action.index] = { ...next[action.index], [action.field]: action.value };
      return { ...state, newSpells: next };
    }
    default:
      return state;
  }
}

export function useLevelUpDraft(char: CharacterData) {
  const newLevel = char.level + 1;

  const allFeats = useMemo(
    () => getFeats().sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    []
  );

  const [draft, dispatch] = useReducer(
    draftReducer,
    undefined,
    (): LevelUpDraft => {
      const initialCtx = computeLevelUpContext(char, newLevel);
      const initialAutoSpells = getActiveAutoSpells(
        initialCtx.autoSpells,
        initialCtx.racialFeatures,
        Object.fromEntries(initialCtx.racialFeatures.map(rf => [rf.name, true]))
      );
      const autoCantripsCount = initialAutoSpells.filter(s => s.level === 0 && !s.isRacial).length;
      const selectableCantripsGained = Math.max(0, initialCtx.newCantripsGained - autoCantripsCount);
      const initialChoicesConfig = getLevelUpChoicesConfig(
        char,
        newLevel,
        initialCtx.effectiveSubclass,
        {
          pactBoonOverride:
            initialCtx.normClass === 'Колдун' && newLevel === 3 ? 'blade' : undefined,
          extraCantrips: [],
        }
      );
      return createInitialLevelUpDraft({
        ctx: initialCtx,
        choicesConfig: initialChoicesConfig,
        allFeats,
        selectableCantripsGained,
      });
    }
  );

  const setField = useCallback(
    <K extends keyof LevelUpDraft>(field: K, value: LevelUpDraft[K]) => {
      dispatch({ type: 'SET_FIELD', field, value });
    },
    []
  );

  const patchDraft = useCallback((patch: Partial<LevelUpDraft>) => {
    dispatch({ type: 'PATCH', patch });
  }, []);

  const ctx = useMemo(
    () => computeLevelUpContext(char, newLevel, draft.chosenSubclass),
    [char, newLevel, draft.chosenSubclass]
  );

  const activeAutoSpells = useMemo(
    () => getActiveAutoSpells(ctx.autoSpells, ctx.racialFeatures, draft.selectedRacialFeatures),
    [ctx.autoSpells, ctx.racialFeatures, draft.selectedRacialFeatures]
  );

  const autoCantripsCount = useMemo(
    () => activeAutoSpells.filter(s => s.level === 0 && !s.isRacial).length,
    [activeAutoSpells]
  );

  const selectableCantripsGained = useMemo(
    () => Math.max(0, ctx.newCantripsGained - autoCantripsCount),
    [ctx.newCantripsGained, autoCantripsCount]
  );

  const runtimeExtraCantrips = useMemo(
    () => [
      ...draft.newCantrips.filter(c => c.trim()),
      ...(ctx.normClass === 'Колдун' && newLevel === 3 && draft.selectedPactBoon === 'tome'
        ? draft.selectedTomeCantrips
        : []),
    ],
    [ctx.normClass, newLevel, draft.selectedPactBoon, draft.newCantrips, draft.selectedTomeCantrips]
  );

  const choicesConfig = useMemo(() => {
    return getLevelUpChoicesConfig(char, newLevel, ctx.effectiveSubclass, {
      pactBoonOverride:
        ctx.normClass === 'Колдун' && newLevel === 3 ? draft.selectedPactBoon : undefined,
      extraCantrips: runtimeExtraCantrips,
    });
  }, [char, newLevel, ctx.effectiveSubclass, ctx.normClass, draft.selectedPactBoon, runtimeExtraCantrips]);

  // Keep selectedFeatures synced when subclass changes
  useEffect(() => {
    const next: Record<string, boolean> = {};
    for (const f of ctx.classFeatures) {
      next[f.name] =
        draft.selectedFeatures[f.name] !== undefined ? draft.selectedFeatures[f.name] : true;
    }
    for (const sf of ctx.subclassFeatures) {
      next[sf.name] = true;
    }
    const keys = Object.keys(next);
    const prevKeys = Object.keys(draft.selectedFeatures);
    const changed =
      keys.length !== prevKeys.length ||
      keys.some(k => next[k] !== draft.selectedFeatures[k]);
    if (changed) {
      dispatch({ type: 'SET_FIELD', field: 'selectedFeatures', value: next });
    }
  }, [ctx.classFeatures, ctx.subclassFeatures, draft.selectedFeatures]);

  // Sync single-choice defaults when options list changes
  useEffect(() => {
    if (choicesConfig.savingThrowOptions?.length) {
      setField('selectedSavingThrow', choicesConfig.savingThrowOptions[0]);
    }
  }, [choicesConfig.savingThrowOptions, setField]);

  useEffect(() => {
    if (choicesConfig.feyWandererSkillOptions?.length) {
      setField('selectedFeyWandererSkill', choicesConfig.feyWandererSkillOptions[0]);
    }
  }, [choicesConfig.feyWandererSkillOptions, setField]);

  useEffect(() => {
    if (choicesConfig.giantCantripOptions?.length) {
      setField('selectedGiantCantrip', choicesConfig.giantCantripOptions[0]);
    }
  }, [choicesConfig.giantCantripOptions, setField]);

  useEffect(() => {
    if (choicesConfig.draconicAncestryOptions?.length) {
      setField('selectedDraconicAncestry', choicesConfig.draconicAncestryOptions[0].id);
    }
  }, [choicesConfig.draconicAncestryOptions, setField]);

  useEffect(() => {
    if (choicesConfig.divineAffinityOptions?.length) {
      setField('selectedDivineAffinity', choicesConfig.divineAffinityOptions[0].id);
    }
  }, [choicesConfig.divineAffinityOptions, setField]);

  useEffect(() => {
    if (choicesConfig.bladesingingWeaponOptions?.length) {
      setField('selectedBladesingingWeapon', choicesConfig.bladesingingWeaponOptions[0]);
    }
  }, [choicesConfig.bladesingingWeaponOptions, setField]);

  // Reset subclass-dependent selections when user switches subclass choice
  const prevSubclassRef = useRef<string>(ctx.effectiveSubclass);
  useEffect(() => {
    if (prevSubclassRef.current === ctx.effectiveSubclass) return;
    prevSubclassRef.current = ctx.effectiveSubclass;
    patchDraft({
      selectedFightingStyle: choicesConfig.fightingStyleOptions?.[0]?.id || '',
      selectedHunterChoice: choicesConfig.hunterOptions?.[0]?.id || '',
      selectedTotemChoice: choicesConfig.totemOptions?.[0]?.id || '',
      selectedTotemTigerSkills: [],
      selectedGiantCantrip: choicesConfig.giantCantripOptions?.[0] || 'Искусство друидов',
      selectedManeuvers: [],
      selectedDraconicAncestry: choicesConfig.draconicAncestryOptions?.[0]?.id || 'red',
      selectedDivineAffinity: choicesConfig.divineAffinityOptions?.[0]?.id || 'good',
      selectedBladesingingWeapon: choicesConfig.bladesingingWeaponOptions?.[0] || 'Рапира',
      selectedGenieKind: choicesConfig.genieKindOptions?.[0]?.id || 'dao',
      selectedRunes: [],
      swappedOutRune: '',
      swappedInRune: '',
      selectedArcaneShots: [],
      selectedArcaneArcherSkill: choicesConfig.arcaneArcherSkillOptions?.[0] || 'Магия',
      selectedArcaneArcherCantrip: choicesConfig.arcaneArcherCantripOptions?.[0] || 'Фокусы',
      selectedElementalDisciplines: [],
      swappedOutDiscipline: '',
      swappedInDiscipline: '',
      selectedInvocations: [],
      swappedInInvocation: '',
    });
  }, [ctx.effectiveSubclass, choicesConfig, patchDraft]);

  // Keep selected Warlock invocations valid if Pact Boon, cantrips, or options change
  useEffect(() => {
    const validIds = new Set((choicesConfig.invocationsOptions || []).map(o => o.id));
    const filtered = draft.selectedInvocations.filter(id => validIds.has(id));
    const needInvUpdate = filtered.length !== draft.selectedInvocations.length;
    const needSwapReset = Boolean(
      draft.swappedInInvocation && !validIds.has(draft.swappedInInvocation)
    );
    if (needInvUpdate || needSwapReset) {
      patchDraft({
        ...(needInvUpdate ? { selectedInvocations: filtered } : {}),
        ...(needSwapReset ? { swappedInInvocation: '' } : {}),
      });
    }
  }, [
    choicesConfig.invocationsOptions,
    draft.selectedInvocations,
    draft.swappedInInvocation,
    patchDraft,
  ]);

  useEffect(() => {
    const patch: Partial<LevelUpDraft> = {};
    if (
      choicesConfig.arcaneArcherSkillOptions?.length &&
      !choicesConfig.arcaneArcherSkillOptions.includes(draft.selectedArcaneArcherSkill)
    ) {
      patch.selectedArcaneArcherSkill = choicesConfig.arcaneArcherSkillOptions[0];
    }
    if (
      choicesConfig.arcaneArcherCantripOptions?.length &&
      !choicesConfig.arcaneArcherCantripOptions.includes(draft.selectedArcaneArcherCantrip)
    ) {
      patch.selectedArcaneArcherCantrip = choicesConfig.arcaneArcherCantripOptions[0];
    }
    if (Object.keys(patch).length > 0) {
      patchDraft(patch);
    }
  }, [
    choicesConfig.arcaneArcherSkillOptions,
    choicesConfig.arcaneArcherCantripOptions,
    draft.selectedArcaneArcherSkill,
    draft.selectedArcaneArcherCantrip,
    patchDraft,
  ]);

  // Synchronize cantrip slots when subclass or selectable cantrips change
  useEffect(() => {
    if (selectableCantripsGained > 0 && draft.newCantrips.length === 0) {
      setField('newCantrips', Array(selectableCantripsGained).fill(''));
    } else if (ctx.newCantripsGained === 0 && draft.newCantrips.length > 0) {
      setField('newCantrips', []);
    }
  }, [selectableCantripsGained, ctx.newCantripsGained, draft.newCantrips.length, setField]);

  // Synchronize spell slots when subclass or spells learned change
  useEffect(() => {
    if (ctx.newSpellsLearned > 0 && ctx.maxSlotLevelAtNewLevel > 0) {
      if (draft.newSpells.length === 0) {
        setField(
          'newSpells',
          Array.from({ length: ctx.newSpellsLearned }, () => ({
            level: ctx.defaultSpellLevel,
            name: '',
            prepared: true,
            isCustom: false,
          }))
        );
      }
    } else if (
      (ctx.newSpellsLearned === 0 || ctx.maxSlotLevelAtNewLevel === 0) &&
      draft.newSpells.length > 0
    ) {
      setField('newSpells', []);
    }
  }, [
    ctx.newSpellsLearned,
    ctx.maxSlotLevelAtNewLevel,
    ctx.defaultSpellLevel,
    draft.newSpells.length,
    setField,
  ]);

  // Feats & ASI derived values
  const filteredFeats = useMemo(() => {
    const q = draft.featSearch.trim().toLowerCase();
    if (!q) return allFeats;
    return allFeats.filter(
      f =>
        f.name.toLowerCase().includes(q) ||
        f.nameEn.toLowerCase().includes(q) ||
        (f.prerequisite && f.prerequisite.toLowerCase().includes(q)) ||
        (f.summary && f.summary.toLowerCase().includes(q)) ||
        (f.abilityBonus && f.abilityBonus.toLowerCase().includes(q))
    );
  }, [allFeats, draft.featSearch]);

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

  const selectedFeat = useMemo(
    () => allFeats.find(f => f.id === draft.selectedFeatId),
    [allFeats, draft.selectedFeatId]
  );

  const selectedFeatChoicesConfig = useMemo(() => {
    return getFeatChoicesConfig(selectedFeat, {
      level: newLevel,
      isWarlock: ctx.isWarlockChar,
    });
  }, [selectedFeat, newLevel, ctx.isWarlockChar]);

  const selectFeat = useCallback(
    (featId: string) => {
      const nextFeat = allFeats.find(f => f.id === featId);
      const nextCfg = getFeatChoicesConfig(nextFeat, {
        level: newLevel,
        isWarlock: ctx.isWarlockChar,
      });
      patchDraft({
        selectedFeatId: featId,
        featSelections: createInitialFeatSelections(nextCfg),
      });
    },
    [allFeats, newLevel, ctx.isWarlockChar, patchDraft]
  );

  const setFeatSelections = useCallback(
    (next: FeatChoiceSelections | ((prev: FeatChoiceSelections) => FeatChoiceSelections)) => {
      if (typeof next === 'function') {
        setField('featSelections', next(draft.featSelections));
      } else {
        setField('featSelections', next);
      }
    },
    [draft.featSelections, setField]
  );

  const featApp = useMemo(() => {
    if (!ctx.isASI || draft.asiChoice !== 'feat' || !selectedFeat || !selectedFeatChoicesConfig) {
      return null;
    }
    return buildFeatApplicationResult(selectedFeat, selectedFeatChoicesConfig, draft.featSelections);
  }, [ctx.isASI, draft.asiChoice, selectedFeat, selectedFeatChoicesConfig, draft.featSelections]);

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
      existingFeatIds: (char.traitsList || [])
        .map(t => t.canonicalId)
        .filter((id): id is string => Boolean(id)),
      background: char.background,
      backgroundId: char.backgroundId,
      canCastSpells: ctx.isCasterAtNewLevel,
    });
  }, [char, selectedFeat, newLevel, ctx.isCasterAtNewLevel]);

  const isHalfFeatOverCap = useMemo(() => {
    if (!ctx.isASI || draft.asiChoice !== 'feat' || !featApp?.abilityBonus) return false;
    return getTotalScore(char, featApp.abilityBonus) >= 20;
  }, [ctx.isASI, draft.asiChoice, featApp, char]);

  const canChooseLowerHalfFeatAbility = useMemo(() => {
    if (!isHalfFeatOverCap) return false;
    return Boolean(
      selectedFeatChoicesConfig?.abilityBonus?.options?.some(ab => getTotalScore(char, ab) < 20)
    );
  }, [isHalfFeatOverCap, selectedFeatChoicesConfig, char]);

  // ASI Cap calculation (max 20 per 5e rules)
  const score1 = getTotalScore(char, draft.asiAbility1);
  const score2 = getTotalScore(char, draft.asiAbility2);
  const isSameAbility = draft.asiAbility1 === draft.asiAbility2;
  const nextScore1 = score1 + (isSameAbility ? 2 : 1);
  const nextScore2 = isSameAbility ? nextScore1 : score2 + 1;
  const isScore1OverCap = nextScore1 > 20;
  const isScore2OverCap = nextScore2 > 20;
  const isASIOverCap =
    ctx.isASI && draft.asiChoice === 'stats' && (isScore1OverCap || isScore2OverCap);

  // HP summary
  const hpSummary = useMemo(
    () =>
      computeLevelUpHp({
        char,
        ctx,
        hpMode: draft.hpMode,
        hpRoll: draft.hpRoll,
        asiChoice: draft.asiChoice,
        asiAbility1: draft.asiAbility1,
        asiAbility2: draft.asiAbility2,
        isASIOverCap,
        selectedFeat,
        featApp,
      }),
    [
      char,
      ctx,
      draft.hpMode,
      draft.hpRoll,
      draft.asiChoice,
      draft.asiAbility1,
      draft.asiAbility2,
      isASIOverCap,
      selectedFeat,
      featApp,
    ]
  );

  const rollHpDie = useCallback(() => {
    const rolled = Math.floor(Math.random() * ctx.dieSize) + 1;
    setField('hpRoll', rolled);
  }, [ctx.dieSize, setField]);

  // Spells derived
  const availableClassSpells = useMemo(
    () => getAvailableClassSpells(ctx.charWithEffectiveSubclass, ctx.isCasterAtNewLevel),
    [ctx.charWithEffectiveSubclass, ctx.isCasterAtNewLevel]
  );

  const availableCantrips = useMemo(
    () => getAvailableCantrips(availableClassSpells),
    [availableClassSpells]
  );

  const getAvailableSpellsForLevel = useCallback(
    (lvl: number) => getAvailableSpellsForLevelPure(availableClassSpells, lvl),
    [availableClassSpells]
  );

  const baseKnownSpells = useMemo(
    () =>
      getBaseKnownSpells(
        char,
        activeAutoSpells,
        ctx.racialFeatures,
        draft.selectedRacialFeatures
      ),
    [char, activeAutoSpells, ctx.racialFeatures, draft.selectedRacialFeatures]
  );

  const getSelectableCantripsForIndex = useCallback(
    (index: number, currentName?: string) =>
      getSelectableCantrips({
        availableCantrips,
        baseKnownSpells,
        newCantrips: draft.newCantrips,
        index,
        currentName,
        needsPactBoon: choicesConfig.needsPactBoon,
        selectedPactBoon: draft.selectedPactBoon,
        selectedTomeCantrips: draft.selectedTomeCantrips,
        needsArcaneArcherSkill: choicesConfig.needsArcaneArcherSkill,
        selectedArcaneArcherCantrip: draft.selectedArcaneArcherCantrip,
      }),
    [
      availableCantrips,
      baseKnownSpells,
      draft.newCantrips,
      choicesConfig.needsPactBoon,
      draft.selectedPactBoon,
      draft.selectedTomeCantrips,
      choicesConfig.needsArcaneArcherSkill,
      draft.selectedArcaneArcherCantrip,
    ]
  );

  const getSelectableSpellsForIndex = useCallback(
    (index: number, level: number, currentName?: string) =>
      getSelectableSpells({
        availableClassSpells,
        baseKnownSpells,
        newSpells: draft.newSpells,
        index,
        level,
        currentName,
      }),
    [availableClassSpells, baseKnownSpells, draft.newSpells]
  );

  const validationErrors = useMemo(
    () =>
      validateLevelUpDraft({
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
      }),
    [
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
    ]
  );

  const buildEntry = useCallback(
    (): LevelUpEntry =>
      buildLevelUpEntry({
        char,
        ctx,
        draft,
        choicesConfig,
        activeAutoSpells,
        finalHP: hpSummary.finalHP,
        isASIOverCap,
        selectedFeat,
        featApp,
      }),
    [
      char,
      ctx,
      draft,
      choicesConfig,
      activeAutoSpells,
      hpSummary.finalHP,
      isASIOverCap,
      selectedFeat,
      featApp,
    ]
  );

  const toggleFeature = useCallback((name: string) => {
    dispatch({ type: 'TOGGLE_FEATURE', name });
  }, []);

  const toggleRacialFeature = useCallback((name: string) => {
    dispatch({ type: 'TOGGLE_RACIAL_FEATURE', name });
  }, []);

  const addCantripRow = useCallback(() => {
    dispatch({ type: 'ADD_CANTRIP_ROW' });
  }, []);

  const removeCantripRow = useCallback((index: number) => {
    dispatch({ type: 'REMOVE_CANTRIP_ROW', index });
  }, []);

  const updateCantripRow = useCallback((index: number, value: string) => {
    dispatch({ type: 'UPDATE_CANTRIP_ROW', index, value });
  }, []);

  const toggleCustomCantrip = useCallback((index: number, isCustom: boolean) => {
    dispatch({ type: 'TOGGLE_CUSTOM_CANTRIP', index, isCustom });
  }, []);

  const addSpellRow = useCallback(() => {
    dispatch({ type: 'ADD_SPELL_ROW', defaultLevel: ctx.defaultSpellLevel });
  }, [ctx.defaultSpellLevel]);

  const removeSpellRow = useCallback((index: number) => {
    dispatch({ type: 'REMOVE_SPELL_ROW', index });
  }, []);

  const updateSpellRow = useCallback(
    (
      index: number,
      field: 'level' | 'name' | 'prepared' | 'isCustom',
      value: string | number | boolean
    ) => {
      dispatch({ type: 'UPDATE_SPELL_ROW', index, field, value });
    },
    []
  );

  return {
    draft,
    setField,
    patchDraft,
    ctx,
    choicesConfig,
    activeAutoSpells,
    selectableCantripsGained,
    allFeats,
    filteredFeats,
    existingProficientSkills,
    existingExpertiseSkills,
    selectedFeat,
    selectedFeatChoicesConfig,
    selectFeat,
    setFeatSelections,
    featApp,
    selectedFeatPrereq,
    isHalfFeatOverCap,
    canChooseLowerHalfFeatAbility,
    score1,
    score2,
    isSameAbility,
    nextScore1,
    nextScore2,
    isScore1OverCap,
    isScore2OverCap,
    isASIOverCap,
    hpSummary,
    rollHpDie,
    availableClassSpells,
    availableCantrips,
    getAvailableSpellsForLevel,
    baseKnownSpells,
    getSelectableCantripsForIndex,
    getSelectableSpellsForIndex,
    validationErrors,
    buildEntry,
    toggleFeature,
    toggleRacialFeature,
    addCantripRow,
    removeCantripRow,
    updateCantripRow,
    toggleCustomCantrip,
    addSpellRow,
    removeSpellRow,
    updateSpellRow,
  };
}

export type LevelUpDraftController = ReturnType<typeof useLevelUpDraft>;
