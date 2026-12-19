import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyClassTemplate,
  createDefaultCharacter,
  getTotalScore,
} from '../src/lib/dnd-types';
import { getFeats } from '../src/data/compendium';
import { getLevelUpChoicesConfig } from '../src/components/levelup/level-up-choices';
import {
  buildFeatApplicationResult,
  createInitialFeatSelections,
  getFeatChoicesConfig,
} from '../src/lib/feat-choices-engine';
import {
  applyLevelUpEntry,
  buildLevelUpEntry,
  computeLevelUpContext,
  computeLevelUpHp,
  createInitialLevelUpDraft,
  getActiveAutoSpells,
  getAvailableCantrips,
  getAvailableClassSpells,
  getBaseKnownSpells,
  getSelectableCantrips,
  getSelectableSpells,
  rollbackLevelUpEntry,
  validateLevelUpDraft,
} from '../src/lib/levelup';

test('LevelUp Engine: Fighter -> Eldritch Knight (lvl 3) build -> apply -> rollback cycle', () => {
  const baseFighter = {
    ...applyClassTemplate('fighter'),
    level: 2,
    hpMax: 20,
    hpCurrent: 20,
    hitDice: '2d10',
  };

  const ctx = computeLevelUpContext(baseFighter, 3, 'Мистический рыцарь');
  assert.equal(ctx.isSubclassChoice, true);
  assert.equal(ctx.isThirdCaster, true);
  assert.equal(ctx.isCasterAtNewLevel, true);
  assert.equal(ctx.unlockedCircle, 1);
  assert.deepEqual(ctx.newSpellSlots, { 1: 2 });

  const choicesConfig = getLevelUpChoicesConfig(baseFighter, 3, ctx.effectiveSubclass);
  const allFeats = getFeats();
  const draft = createInitialLevelUpDraft({
    ctx,
    choicesConfig,
    allFeats,
    selectableCantripsGained: ctx.newCantripsGained,
  });
  draft.chosenSubclass = 'Мистический рыцарь';
  draft.newCantrips = ['Огненный снаряд', 'Фокусы'];
  draft.newSpells = [
    { level: 1, name: 'Щит', prepared: true },
    { level: 1, name: 'Волшебная стрела', prepared: true },
  ];

  const hpSummary = computeLevelUpHp({
    char: baseFighter,
    ctx,
    hpMode: 'average',
    hpRoll: 10,
    asiChoice: 'stats',
    asiAbility1: 'СИЛ',
    asiAbility2: 'ТЕЛ',
    isASIOverCap: false,
    featApp: null,
  });

  const activeAutoSpells = getActiveAutoSpells(
    ctx.autoSpells,
    ctx.racialFeatures,
    draft.selectedRacialFeatures
  );
  const entry = buildLevelUpEntry({
    char: baseFighter,
    ctx,
    draft,
    choicesConfig,
    activeAutoSpells,
    finalHP: hpSummary.finalHP,
    isASIOverCap: false,
    featApp: null,
  });

  assert.equal(entry.level, 3);
  assert.equal(entry.newSubclass, 'Мистический рыцарь');
  assert.equal(entry.newSubclassId, 'eldritch-knight');
  assert.deepEqual(entry.spellSlotsGained, { 1: 2 });

  const leveled = applyLevelUpEntry(baseFighter, entry);
  assert.equal(leveled.level, 3);
  assert.equal(leveled.subclass, 'Мистический рыцарь');
  assert.equal(leveled.subclassId, 'eldritch-knight');
  assert.equal(leveled.spellcastingAbility, 'ИНТ');
  assert.equal(leveled.hitDice, '3d10');
  assert.equal(leveled.hpMax, 20 + hpSummary.finalHP);
  assert.equal(leveled.spellSlots[1]?.totalSlots, 2);
  assert.ok(leveled.cantrips.includes('Огненный снаряд'));
  assert.ok(leveled.spellsByLevel[1]?.some(s => s.name === 'Щит'));
  assert.equal(leveled.levelHistory.length, 1);

  const rolledBack = rollbackLevelUpEntry(leveled);
  assert.equal(rolledBack.level, 2);
  assert.equal(rolledBack.hpMax, 20);
  assert.equal(rolledBack.hitDice, '2d10');
  assert.equal(rolledBack.subclass, '');
  assert.equal(rolledBack.subclassId, undefined);
  assert.equal(rolledBack.spellcastingAbility, '');
  assert.equal(rolledBack.spellSlots[1], undefined);
  assert.ok(!rolledBack.cantrips.includes('Огненный снаряд'));
  assert.ok(!(rolledBack.spellsByLevel[1] || []).some(s => s.name === 'Щит'));
  assert.equal(rolledBack.levelHistory.length, 0);
});

test('LevelUp Engine: ASI with Tough feat adds retroactive HP and rolls back cleanly', () => {
  const wizard = {
    ...applyClassTemplate('wizard'),
    level: 3,
    hpMax: 18,
    hpCurrent: 18,
    hitDice: '3d6',
  };

  const ctx = computeLevelUpContext(wizard, 4);
  assert.equal(ctx.isASI, true);
  assert.equal(ctx.hasTough, false);

  const allFeats = getFeats();
  const toughFeat = allFeats.find(f => f.id === 'tough');
  assert.ok(toughFeat, 'Tough feat must exist in compendium');

  const featCfg = getFeatChoicesConfig(toughFeat, { level: 4, isWarlock: false });
  const featSelections = createInitialFeatSelections(featCfg);
  const featApp = buildFeatApplicationResult(toughFeat, featCfg, featSelections);

  const hpSummary = computeLevelUpHp({
    char: wizard,
    ctx,
    hpMode: 'average',
    hpRoll: 6,
    asiChoice: 'feat',
    asiAbility1: 'ИНТ',
    asiAbility2: 'ИНТ',
    isASIOverCap: false,
    selectedFeat: toughFeat,
    featApp,
  });

  // Retroactive Tough bonus: 2 * 3 = 6, plus +2 for level 4
  assert.equal(hpSummary.isPickingToughNow, true);
  assert.equal(hpSummary.retroToughHP, 6);
  assert.equal(hpSummary.toughBonus, 2);

  const choicesConfig = getLevelUpChoicesConfig(wizard, 4, ctx.effectiveSubclass);
  const draft = createInitialLevelUpDraft({
    ctx,
    choicesConfig,
    allFeats,
    selectableCantripsGained: ctx.newCantripsGained,
  });
  draft.asiChoice = 'feat';
  draft.selectedFeatId = toughFeat.id;
  draft.featSelections = featSelections;

  const entry = buildLevelUpEntry({
    char: wizard,
    ctx,
    draft,
    choicesConfig,
    activeAutoSpells: [],
    finalHP: hpSummary.finalHP,
    isASIOverCap: false,
    selectedFeat: toughFeat,
    featApp,
  });

  assert.equal(entry.selectedFeatId, 'tough');
  assert.ok((entry.addedTraits || []).some(t => t.canonicalId === 'tough' && t.kind === 'feat'));

  const leveled = applyLevelUpEntry(wizard, entry);
  assert.equal(leveled.level, 4);
  assert.equal(leveled.hpMax, 18 + hpSummary.finalHP);

  const rolledBack = rollbackLevelUpEntry(leveled);
  assert.equal(rolledBack.level, 3);
  assert.equal(rolledBack.hpMax, 18);
  assert.ok(!(rolledBack.traitsList || []).some(t => t.canonicalId === 'tough'));
});

test('LevelUp Engine: spell filtering excludes known and duplicate spells, validation catches duplicates', () => {
  const wizard = {
    ...createDefaultCharacter(),
    className: 'Волшебник',
    classId: 'wizard',
    level: 1,
    cantrips: ['Огненный снаряд'],
    spellsByLevel: {
      1: [{ name: 'Щит', prepared: true }],
    },
  };

  const ctx = computeLevelUpContext(wizard, 2, 'Школа воплощения');
  const classSpells = getAvailableClassSpells(ctx.charWithEffectiveSubclass, ctx.isCasterAtNewLevel);
  const cantrips = getAvailableCantrips(classSpells);
  const baseKnown = getBaseKnownSpells(wizard, [], [], {});

  const selectableC = getSelectableCantrips({
    availableCantrips: cantrips,
    baseKnownSpells: baseKnown,
    newCantrips: [''],
    index: 0,
  });
  assert.ok(!selectableC.some(s => s.name === 'Огненный снаряд'));

  const selectableS = getSelectableSpells({
    availableClassSpells: classSpells,
    baseKnownSpells: baseKnown,
    newSpells: [{ level: 1, name: '', prepared: true }],
    index: 0,
    level: 1,
  });
  assert.ok(!selectableS.some(s => s.name === 'Щит'));

  const choicesConfig = getLevelUpChoicesConfig(wizard, 2, ctx.effectiveSubclass);
  const draft = createInitialLevelUpDraft({
    ctx,
    choicesConfig,
    allFeats: getFeats(),
    selectableCantripsGained: 0,
  });
  draft.chosenSubclass = 'Школа воплощения';
  draft.newSpells = [
    { level: 1, name: 'Щит', prepared: true },
    { level: 1, name: 'Волшебная стрела', prepared: true },
  ];

  const errs = validateLevelUpDraft({
    ctx,
    draft,
    choicesConfig,
    isASIOverCap: false,
    selectedFeatPrereq: { satisfied: true },
    canChooseLowerHalfFeatAbility: false,
    featApp: null,
    selectedFeatChoicesConfig: null,
    existingProficientSkills: [],
    existingExpertiseSkills: [],
    baseKnownSpells: baseKnown,
  });
  assert.ok(errs.some(e => e.includes('уже известно персонажу')));
});

test('LevelUp Engine: ASI stats +1/+1 updates asiBonuses and rolls back', () => {
  const fighter = {
    ...applyClassTemplate('fighter'),
    level: 3,
    hpMax: 28,
    hpCurrent: 28,
    hitDice: '3d10',
  };
  const strBefore = getTotalScore(fighter, 'СИЛ');
  const ctx = computeLevelUpContext(fighter, 4);
  const choicesConfig = getLevelUpChoicesConfig(fighter, 4, ctx.effectiveSubclass);
  const draft = createInitialLevelUpDraft({
    ctx,
    choicesConfig,
    allFeats: getFeats(),
    selectableCantripsGained: 0,
  });
  draft.asiChoice = 'stats';
  draft.asiAbility1 = 'СИЛ';
  draft.asiAbility2 = 'СИЛ';

  const hpSummary = computeLevelUpHp({
    char: fighter,
    ctx,
    hpMode: 'average',
    hpRoll: 10,
    asiChoice: 'stats',
    asiAbility1: 'СИЛ',
    asiAbility2: 'СИЛ',
    isASIOverCap: false,
    featApp: null,
  });

  const entry = buildLevelUpEntry({
    char: fighter,
    ctx,
    draft,
    choicesConfig,
    activeAutoSpells: [],
    finalHP: hpSummary.finalHP,
    isASIOverCap: false,
    featApp: null,
  });

  const leveled = applyLevelUpEntry(fighter, entry);
  assert.equal(getTotalScore(leveled, 'СИЛ'), strBefore + 2);

  const rolledBack = rollbackLevelUpEntry(leveled);
  assert.equal(getTotalScore(rolledBack, 'СИЛ'), strBefore);
});
