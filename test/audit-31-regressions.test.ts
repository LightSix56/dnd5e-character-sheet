import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultCharacter, type CharacterData } from '../src/lib/dnd-types';
import { MAX_LEVEL } from '../src/lib/xp-thresholds';
import {
  getLevelUpChoicesConfig,
  ARTIFICER_INFUSIONS,
  FIGHTER_RUNES,
  FIGHTER_ARCANE_SHOTS,
  MONK_ELEMENTAL_DISCIPLINES,
  METAMAGIC_OPTIONS,
  BATTLE_MASTER_MANEUVERS,
} from '../src/components/levelup/level-up-choices';
import {
  FIGHTING_STYLES,
  getFightingStylesForClass,
  getRacialChoicesConfig,
  getClassLevel1ChoicesConfig,
  resolveBackgroundSkills,
} from '../src/components/wizard/wizard-helpers';
import { getAutoGrantedSpellsForLevel } from '../src/data/compendium/auto-spells-engine';
import { isSpellAllowedForCharacter } from '../src/data/compendium/class-spells';
import { getClassFeaturesForLevel } from '../src/data/compendium/class-progression';
import { DND_COMPENDIUM_RACES } from '../src/data/compendium/races';

test('CRITICAL #1: MAX_LEVEL is 10 and L11+ level-up choices do not deadlock Warlock', () => {
  assert.equal(MAX_LEVEL, 10);
  const warlock10: CharacterData = {
    ...createDefaultCharacter(),
    className: 'Колдун',
    subclass: 'Исчадие',
    level: 10,
  };
  const cfg11 = getLevelUpChoicesConfig(warlock10, 11);
  assert.equal(cfg11.needsMysticArcanum, undefined);
  assert.deepEqual(cfg11, {});
});

test('CRITICAL #2: Warlock Genie Kind is NOT re-prompted at L2-10 when saved as warlock-genie-kind', () => {
  const genieWarlock: CharacterData = {
    ...createDefaultCharacter(),
    className: 'Колдун',
    subclass: 'Гений',
    level: 1,
    traitsList: [
      {
        id: 'warlock-genie-kind',
        name: 'Покровитель: Джинн (Дао (Земля))',
        source: 'Колдун (Гений)',
        summary: 'Дао',
        description: 'Дао',
      },
    ],
  };
  for (let lv = 2; lv <= 10; lv++) {
    genieWarlock.level = lv - 1;
    const cfg = getLevelUpChoicesConfig(genieWarlock, lv);
    assert.equal(cfg.needsGenieKind, undefined, `Genie kind must not re-trigger at L${lv}`);
  }
});

test('CRITICAL #4: Paladin L2 does NOT auto-grant hidden Божественная кара as a spell', () => {
  const paladin: CharacterData = {
    ...createDefaultCharacter(),
    className: 'Паладин',
    level: 1,
  };
  const spells = getAutoGrantedSpellsForLevel(paladin, 2);
  assert.equal(spells.some(s => s.name === 'Божественная кара'), false);
});

test('HIGH #5 & #15: Warlock invocations filter pactReq/cantripReq/duplicates and Hexblade does not fake Pact of the Blade', () => {
  const hexbladeNoPact: CharacterData = {
    ...createDefaultCharacter(),
    className: 'Колдун',
    subclass: 'Ведьмовской клинок',
    level: 4,
    cantrips: ['Волшебная рука'],
    traitsList: [
      { id: 'subclass-hexblade-warrior', name: 'Воин Ведьмовского клинка', source: 'Колдун' },
      { id: 'invocation-devils-sight', name: 'Таинственное воззвание: Дьявольский взгляд', source: 'Колдун' },
    ],
  };
  const cfg5 = getLevelUpChoicesConfig(hexbladeNoPact, 5);
  assert.equal(cfg5.invocationsOptions?.some(i => i.id === 'thirsting-blade'), false, 'Hexblade without Pact of the Blade must not get Thirsting Blade');
  assert.equal(cfg5.invocationsOptions?.some(i => i.id === 'agonizing-blast'), false, 'Without Eldritch Blast must not get Agonizing Blast');
  assert.equal(cfg5.invocationsOptions?.some(i => i.id === 'devils-sight'), false, 'Already-known invocation must be excluded');

  // With Eldritch Blast + Pact of the Blade via runtime override
  const cfg5Eligible = getLevelUpChoicesConfig(hexbladeNoPact, 5, undefined, {
    pactBoonOverride: 'blade',
    extraCantrips: ['Мистический заряд'],
  });
  assert.equal(cfg5Eligible.invocationsOptions?.some(i => i.id === 'thirsting-blade'), true);
  assert.equal(cfg5Eligible.invocationsOptions?.some(i => i.id === 'agonizing-blast'), true);
});

test('HIGH #6: Rogue Комбинатор (Mastermind) receives L3 bonus proficiencies', () => {
  const rogue: CharacterData = {
    ...createDefaultCharacter(),
    className: 'Плут',
    subclass: 'Комбинатор',
    level: 2,
  };
  const cfg3 = getLevelUpChoicesConfig(rogue, 3);
  assert.equal(cfg3.needsRogueTools, true);
  assert.ok(cfg3.rogueToolsText?.includes('Набор для грима'));
});

test('HIGH #7: CLASS_OPTIONS pickers (TCE styles, Metamagic, Maneuvers, Infusions, Runes, Arcane Shots, Monk Disciplines)', () => {
  assert.equal(FIGHTING_STYLES.length, 13);
  assert.equal(getFightingStylesForClass('fighter').length, 11);
  assert.equal(getFightingStylesForClass('paladin').length, 7);
  assert.equal(getFightingStylesForClass('ranger').length, 7);
  assert.equal(METAMAGIC_OPTIONS.length, 10);
  assert.equal(BATTLE_MASTER_MANEUVERS.length, 23);
  assert.ok(ARTIFICER_INFUSIONS.length >= 15);
  const boots = ARTIFICER_INFUSIONS.find(i => i.id === 'sapogi-izvilistogo-puti');
  assert.equal(boots?.levelReq, 6, 'Сапоги извилистого пути must require level 6');
  assert.equal(FIGHTER_RUNES.length, 6);
  assert.equal(FIGHTER_ARCANE_SHOTS.length, 8);
  assert.equal(MONK_ELEMENTAL_DISCIPLINES.length, 10);

  // Artificer L2 -> 4 infusions, L3 -> swap
  const art: CharacterData = { ...createDefaultCharacter(), className: 'Изобретатель', level: 1 };
  const art2 = getLevelUpChoicesConfig(art, 2);
  assert.equal(art2.needsInfusions, true);
  assert.equal(art2.infusionCount, 4);
  assert.equal(art2.infusionOptions?.some(i => i.id === 'sapogi-izvilistogo-puti'), false);

  // Rune Knight L3 -> 2 runes, L4 -> swap
  const rk: CharacterData = {
    ...createDefaultCharacter(),
    className: 'Воин',
    subclass: 'Рунный рыцарь',
    level: 2,
  };
  const rk3 = getLevelUpChoicesConfig(rk, 3);
  assert.equal(rk3.needsRunes, true);
  assert.equal(rk3.runeCount, 2);
  assert.equal(rk3.runeOptions?.length, 6);

  // Arcane Archer L3 -> 2 shots + skill + cantrip
  const aa: CharacterData = {
    ...createDefaultCharacter(),
    className: 'Воин',
    subclass: 'Мистический лучник',
    level: 2,
  };
  const aa3 = getLevelUpChoicesConfig(aa, 3);
  assert.equal(aa3.needsArcaneShots, true);
  assert.equal(aa3.arcaneShotCount, 2);
  assert.equal(aa3.needsArcaneArcherSkill, true);

  // Monk Way of the Four Elements L3 -> 1 discipline excluding auto-granted rodstvo-so-stihiey
  const monk: CharacterData = {
    ...createDefaultCharacter(),
    className: 'Монах',
    subclass: 'Путь четырёх стихий',
    level: 2,
  };
  const m3 = getLevelUpChoicesConfig(monk, 3);
  assert.equal(m3.needsElementalDisciplines, true);
  assert.equal(m3.elementalDisciplineCount, 1);
  assert.equal(m3.elementalDisciplineOptions?.some(d => d.id === 'rodstvo-so-stihiey'), false);
});

test('HIGH #11: Progression levels Rogue 6, Ranger 6, Monk 9, Sorcerer 10 are non-empty', () => {
  assert.ok(getClassFeaturesForLevel('Плут', 6).length > 0);
  assert.ok(getClassFeaturesForLevel('Следопыт', 6).length > 0);
  assert.ok(getClassFeaturesForLevel('Монах', 9).length > 0);
  assert.ok(getClassFeaturesForLevel('Чародей', 10).length > 0);
});

test('HIGH #17: Divine Soul affinity config and Genie Warlock kind-specific spell access', () => {
  const dsCfg = getClassLevel1ChoicesConfig('Чародей', 'divine-soul');
  assert.equal(dsCfg.needsDivineAffinity, true);

  const efreetiWarlock: CharacterData = {
    ...createDefaultCharacter(),
    className: 'Колдун',
    subclass: 'Гений',
    level: 1,
    traitsList: [{ id: 'warlock-genie-kind', name: 'Покровитель: Джинн (Ифрит (Огонь))', source: 'Колдун' }],
  };
  assert.equal(isSpellAllowedForCharacter(efreetiWarlock, 'Огненные ладони').allowed, true);
});

test('HIGH #19: resolveBackgroundSkills rejects replacement colliding with another background skill or duplicate replacement', () => {
  const res = resolveBackgroundSkills({
    background: {
      id: 'soldier',
      name: 'Солдат',
      skillProficiencies: ['Атлетика', 'Запугивание'],
    } as any,
    selectedChoices: [],
    existingSkills: ['Атлетика'],
    replacements: { 'Атлетика': 'Запугивание' },
  });
  assert.equal(res.isValid, false);
});

test('HIGH #22 & MEDIUM #28: Kobold MPMM cantrip config and Autognome 2 tools config', () => {
  const kobold = DND_COMPENDIUM_RACES.find(r => r.id === 'kobold-mpmm');
  assert.ok(kobold);
  const kCfg = getRacialChoicesConfig(kobold);
  assert.equal(kCfg.needsCantrip, true);
  assert.ok(kCfg.cantripConfig?.class);

  const autognome = DND_COMPENDIUM_RACES.find(r => r.id === 'autognome');
  if (autognome) {
    const aCfg = getRacialChoicesConfig(autognome);
    assert.equal(aCfg.needsTool, true);
    assert.equal(aCfg.toolCount, 2);
  }
});
