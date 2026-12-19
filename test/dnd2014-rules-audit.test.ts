import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createDefaultCharacter,
  applyClassTemplate,
  applyLongRest,
  hasPowerfulBuild,
  getSavingThrow,
  getSkillBonus,
  getInitiative,
  getPassivePerception,
  getEffectiveSpeed,
  getPreparedSpellsLimit,
  resolveAttackAbility,
  recalculateSingleAttack,
  CLASS_TEMPLATES,
} from '../src/lib/dnd-types';
import { isSpellAllowedForCharacter } from '../src/data/compendium/class-spells';
import { checkFeatPrerequisites, findFeatByName } from '../src/data/compendium/feats';

test('hasPowerfulBuild: Half-Orc does NOT get Powerful Build, full Orc and Goliath DO', () => {
  const halfOrc = createDefaultCharacter();
  halfOrc.race = 'Полуорк';
  assert.equal(hasPowerfulBuild(halfOrc), false);

  const halfOrcEn = createDefaultCharacter();
  halfOrcEn.race = 'Half-Orc';
  assert.equal(hasPowerfulBuild(halfOrcEn), false);

  const fullOrc = createDefaultCharacter();
  fullOrc.race = 'Орк';
  assert.equal(hasPowerfulBuild(fullOrc), true);

  const goliath = createDefaultCharacter();
  goliath.race = 'Голиаф';
  assert.equal(hasPowerfulBuild(goliath), true);
});

test('applyLongRest: reduces exhaustion level by 1 (and removes level 1)', () => {
  const char = createDefaultCharacter();
  char.hpMax = 30;
  char.hpCurrent = 10;
  char.conditions = ['poisoned', 'exhaustion:3'];

  const rested1 = applyLongRest(char);
  assert.deepEqual(rested1.conditions, ['poisoned', 'exhaustion:2']);

  rested1.conditions = ['exhaustion:1'];
  const rested2 = applyLongRest(rested1);
  assert.deepEqual(rested2.conditions, []);
});

test('isSpellAllowedForCharacter: matches dnd.su Russian names for Fey Touched, Shadow Touched, and Magic Initiate', () => {
  const fighter = createDefaultCharacter();
  fighter.className = 'Воин';
  fighter.level = 4;
  fighter.traitsList = [
    { id: 'feat-fey-touched', name: 'Черта: Затронутый феями' },
  ];
  const mistyStep = isSpellAllowedForCharacter(fighter, 'Туманный шаг');
  assert.equal(mistyStep.allowed, true);
  assert.equal(mistyStep.source, 'feat');

  fighter.traitsList = [
    { id: 'feat-shadow-touched', name: 'Черта: Затронутый тенью' },
  ];
  const invis = isSpellAllowedForCharacter(fighter, 'Невидимость');
  assert.equal(invis.allowed, true);
  assert.equal(invis.source, 'feat');

  fighter.traitsList = [
    { id: 'feat-magic-initiate', name: 'Черта: Посвящённый в магию' },
  ];
  const shield = isSpellAllowedForCharacter(fighter, 'Щит');
  assert.equal(shield.allowed, true);
  assert.equal(shield.source, 'feat');
});

test('feat prerequisites: level 1 Paladin and Ranger cannot take spellcasting-required feats', () => {
  const warCaster = findFeatByName('Боевой заклинатель');
  assert.ok(warCaster, 'War Caster feat should exist');

  assert.equal(
    checkFeatPrerequisites(warCaster, { className: 'Паладин', level: 1 }).satisfied,
    false
  );
  assert.equal(
    checkFeatPrerequisites(warCaster, { className: 'Паладин', level: 2 }).satisfied,
    true
  );
  assert.equal(
    checkFeatPrerequisites(warCaster, { className: 'Следопыт', level: 1 }).satisfied,
    false
  );
  assert.equal(
    checkFeatPrerequisites(warCaster, { className: 'Следопыт', level: 2 }).satisfied,
    true
  );
});

test('passive 2014 bonuses: Jack of All Trades, Alert, Observant, Aura of Protection, Speed & Exhaustion, Prepared limit', () => {
  const bard = createDefaultCharacter();
  bard.className = 'Бард';
  bard.level = 5; // PB = 3 -> JoAT = +1
  bard.abilityScores['ЛОВ'] = 14; // +2
  assert.equal(getSkillBonus(bard, 'Акробатика'), 3); // 2 + 1 JoAT
  assert.equal(getInitiative(bard), 3); // 2 + 1 JoAT

  bard.traitsList = [
    { id: 'alert', name: 'Бдительный' },
    { id: 'observant', name: 'Внимательный' },
    { id: 'mobile', name: 'Подвижный' },
  ];
  assert.equal(getInitiative(bard), 8); // 2 + 5 Alert + 1 JoAT
  assert.equal(getPassivePerception(bard), 16); // 10 + 1 JoAT + 5 Observant
  assert.equal(getEffectiveSpeed(bard), 40); // 30 + 10 Mobile

  // Exhaustion level 2 halves speed, level 5 sets speed to 0
  bard.conditions = ['exhaustion:2'];
  assert.equal(getEffectiveSpeed(bard), 20);
  bard.conditions = ['exhaustion:5'];
  assert.equal(getEffectiveSpeed(bard), 0);

  // Paladin level 6 Aura of Protection (+CHA, min +1)
  const paladin = createDefaultCharacter();
  paladin.className = 'Паладин';
  paladin.level = 6;
  paladin.abilityScores['ХАР'] = 16; // +3
  assert.equal(getSavingThrow(paladin, 'ЛОВ'), 3);
  assert.equal(getPreparedSpellsLimit(paladin), 6); // +3 CHA + floor(6/2) = 6

  // Barbarian level 5 Fast Movement (+10 without heavy armor)
  const barb = createDefaultCharacter();
  barb.className = 'Варвар';
  barb.level = 5;
  assert.equal(getEffectiveSpeed(barb), 40);
  barb.equippedArmor = 'Латы';
  assert.equal(getEffectiveSpeed(barb), 30);

  // Monk level 6 Unarmored Movement (+15 without armor/shield)
  const monk = createDefaultCharacter();
  monk.className = 'Монах';
  monk.level = 6;
  assert.equal(getEffectiveSpeed(monk), 45);
  monk.equippedShield = true;
  assert.equal(getEffectiveSpeed(monk), 30);
});

test('resolveAttackAbility uses getTotalScore (including Belt of Giant Strength) and recalculateSingleAttack supports Cyrillic к', () => {
  const char = createDefaultCharacter();
  char.abilityScores['СИЛ'] = 10;
  char.abilityScores['ЛОВ'] = 16; // +3
  char.equippedSlots = {
    belt: {
      id: 'belt-giant',
      name: 'Пояс силы великана',
      effects: [{ type: 'abilityMin', targetAbility: 'СИЛ', value: 21 }], // +5
    },
  };
  const rapier = { name: 'Рапира', attackBonus: '+5', damageAndType: '1d8+3 колющий' };
  assert.equal(resolveAttackAbility(rapier, char), 'СИЛ');

  const updated = recalculateSingleAttack(
    { name: 'Длинный меч', attackBonus: '+2', damageAndType: '1к8 рубящий', ability: 'СИЛ' },
    { 'СИЛ': 0, 'ЛОВ': 0, 'ТЕЛ': 0, 'ИНТ': 0, 'МДР': 0, 'ХАР': 0 },
    { 'СИЛ': 3, 'ЛОВ': 0, 'ТЕЛ': 0, 'ИНТ': 0, 'МДР': 0, 'ХАР': 0 },
    2,
    2,
    char
  );
  assert.equal(updated.damageAndType, '1к8+3 рубящий');
});

test('CLASS_TEMPLATES and LevelUpModal Tough check follow 2014 PHB rules', () => {
  const fighter = CLASS_TEMPLATES.find(c => c.id === 'fighter')!;
  assert.ok(fighter.skillOptions.includes('Проницательность'));
  assert.ok(!fighter.skillOptions.includes('Анализ'));

  const rogue = CLASS_TEMPLATES.find(c => c.id === 'rogue')!;
  assert.ok(rogue.skillOptions.includes('Убеждение'));

  const bard = CLASS_TEMPLATES.find(c => c.id === 'bard')!;
  assert.equal(bard.startingGold, '5d4 × 10 зм');

  const cleric = CLASS_TEMPLATES.find(c => c.id === 'cleric')!;
  assert.equal(cleric.startingGold, '5d4 × 10 зм');

  const druid = CLASS_TEMPLATES.find(c => c.id === 'druid')!;
  assert.equal(druid.startingGold, '2d4 × 10 зм');
  assert.ok(!druid.spellcasting.cantripList?.includes('Опутывание'));

  const wizardChar = applyClassTemplate('wizard');
  assert.equal(wizardChar.armorClass, null);

  // Verify level-up context uses canonical hasFeat(char, 'tough') check (which covers Крепкий / Живучий / Tough)
  const levelUpContextSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/lib/levelup/context.ts'),
    'utf8'
  );
  assert.ok(
    levelUpContextSrc.includes("hasFeat(char, 'tough')"),
    'Level-up context must detect Крепкий (Tough) feat via canonical hasFeat'
  );
});
