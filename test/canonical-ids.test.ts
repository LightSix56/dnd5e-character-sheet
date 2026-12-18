import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyClassTemplate,
  applyRaceTemplate,
  applyShortRest,
  createDefaultCharacter,
  getCalculatedAC,
  getEffectiveSpeed,
  getInitiative,
  getPassivePerception,
  getPreparedSpellsLimit,
  getSavingThrow,
  hasPowerfulBuild,
  isStandardASILevel,
  normalizeCharacterData,
} from '../src/lib/dnd-types';
import {
  hasFeat,
  hasTrait,
  isClass,
  isRace,
  isSubclass,
  resolveClassId,
  resolveFeatId,
  resolveRaceId,
  resolveSubclassId,
  resolveSubraceId,
} from '../src/lib/canonical-ids';
import { checkFeatPrerequisites } from '../src/data/compendium/feat-prerequisites';
import { getAutoGrantedSpellsForLevel } from '../src/data/compendium/auto-spells-engine';
import { DND_COMPENDIUM_FEATS } from '../src/data/compendium/feats';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

describe('Canonical IDs: Resolvers, Backfill, and Display-Name Resilience', () => {
  it('resolves Russian/English names, ё/е variants, and legacy aliases accurately', () => {
    assert.equal(resolveClassId('Воин'), 'fighter');
    assert.equal(resolveClassId('Альтернативный варвар'), 'alt-barbarian');
    assert.equal(resolveClassId('Варвар'), 'barbarian');
    assert.equal(resolveClassId('Колдун'), 'warlock');

    assert.equal(resolveSubclassId('Головорез', 'rogue'), 'swashbuckler');
    assert.equal(resolveSubclassId('Дуэлянт', 'rogue'), 'swashbuckler');
    assert.equal(resolveSubclassId('Мастер интриг', 'rogue'), 'mastermind');
    assert.equal(resolveSubclassId('Домен Кузни', 'cleric'), 'forge');
    assert.equal(resolveSubclassId('Домен Кузницы', 'cleric'), 'forge');
    assert.equal(resolveSubclassId('Коллегия шепотов', 'bard'), 'whispers');

    // Half-Orc must NEVER resolve to Orc
    assert.equal(resolveRaceId('Полуорк'), 'half-orc');
    assert.equal(resolveRaceId('Орк'), 'orc');
    assert.equal(resolveRaceId('Драконорожденный'), 'dragonborn'); // without ё
    assert.equal(resolveRaceId('Дворф (Горный)'), 'dwarf');
    assert.equal(resolveSubraceId('', 'Дворф (Горный)'), 'mountain-dwarf');
    assert.equal(resolveSubraceId('Темный эльф (дроу)'), 'drow'); // without ё

    // Old vs new feat translations
    assert.equal(resolveFeatId('Крепкий'), 'tough');
    assert.equal(resolveFeatId('Живучий'), 'tough');
    assert.equal(resolveFeatId('Одаренный'), 'skilled'); // without ё
    assert.equal(resolveFeatId('Посвященный в магию'), 'magic-initiate'); // without ё
  });

  it('backfills canonical IDs on legacy Russian-only character via normalizeCharacterData', () => {
    const legacy = normalizeCharacterData({
      name: 'Старый герой',
      className: 'Плут',
      subclass: 'Головорез',
      race: 'Дворф (Горный)',
      level: 5,
      traitsList: [
        { id: 'feat-4-abc123', name: 'Живучий', source: 'Черта (4 ур.)' },
        { id: 'style-1', name: 'Боевой стиль: Оборона', source: 'Воин (1 ур.)' },
        { id: 'obs-1', name: 'Наблюдательный', source: 'Черта' },
      ],
      levelHistory: [
        {
          level: 3,
          hpGained: 6,
          asiAbilities: null,
          notes: '',
          newSubclass: 'Головорез',
          newCantrips: [],
          newSpells: [],
          newSavingThrowProfs: [],
          newSkillProfs: [],
          newSkillExpertise: [],
          newAttacks: [],
          newProficienciesText: '',
          newEquipmentText: '',
        },
        {
          level: 4,
          hpGained: 6,
          asiAbilities: null,
          notes: '',
          selectedFeat: 'Живучий',
          selectedFightingStyle: 'Оборона',
          newCantrips: [],
          newSpells: [],
          newSavingThrowProfs: [],
          newSkillProfs: [],
          newSkillExpertise: [],
          newAttacks: [],
          newProficienciesText: '',
          newEquipmentText: '',
        },
      ],
    });

    assert.equal(legacy.classId, 'rogue');
    assert.equal(legacy.subclassId, 'swashbuckler');
    assert.equal(legacy.raceId, 'dwarf');
    assert.equal(legacy.subraceId, 'mountain-dwarf');

    assert.equal(legacy.traitsList?.[0]?.canonicalId, 'tough');
    assert.equal(legacy.traitsList?.[0]?.kind, 'feat');
    assert.equal(legacy.traitsList?.[1]?.canonicalId, 'fighting-style-defense');
    assert.equal(legacy.traitsList?.[1]?.kind, 'fighting-style');
    assert.equal(legacy.traitsList?.[2]?.canonicalId, 'observant');

    assert.equal(legacy.levelHistory[0]?.newSubclassId, 'swashbuckler');
    assert.equal(legacy.levelHistory[1]?.selectedFeatId, 'tough');
    assert.equal(legacy.levelHistory[1]?.selectedFightingStyleId, 'fighting-style-defense');

    assert.equal(hasFeat(legacy, 'tough'), true);
    assert.equal(hasTrait(legacy, 'fighting-style-defense'), true);
    assert.equal(isClass(legacy, 'rogue'), true);
    assert.equal(isSubclass(legacy, 'swashbuckler'), true);
    assert.equal(isRace(legacy, 'dwarf'), true);
  });

  it('preserves all rule calculations when display strings are renamed', () => {
    const char = normalizeCharacterData({
      className: 'Странник-отступник', // renamed display string
      classId: 'paladin',
      subclass: 'Обет Звезд', // renamed display string
      subclassId: 'swashbuckler', // artificial combo to test subclass initiative
      race: 'Дитя Горы', // renamed display string
      raceId: 'goliath-mpmm',
      level: 6,
      speed: 30,
      abilityScores: { 'СИЛ': 16, 'ЛОВ': 14, 'ТЕЛ': 14, 'ИНТ': 10, 'МДР': 12, 'ХАР': 16 },
      equippedArmor: 'Кольчуга',
      traitsList: [
        { id: 't1', canonicalId: 'fighting-style-defense', kind: 'fighting-style', name: 'Стойка щита' },
        { id: 't2', canonicalId: 'alert', kind: 'feat', name: 'Шестое чувство' },
        { id: 't3', canonicalId: 'observant', kind: 'feat', name: 'Зоркий глаз' },
        { id: 't4', canonicalId: 'mobile', kind: 'feat', name: 'Быстрый шаг' },
      ],
    });

    // AC: Chain Mail (16) + Defense style (+1) = 17
    assert.equal(getCalculatedAC(char), 17);
    // Initiative: DEX (+2) + Alert (+5) + Swashbuckler CHA (+3) = 10
    assert.equal(getInitiative(char), 10);
    // Passive Perception: 10 + WIS (+1) + Observant (+5) = 16
    assert.equal(getPassivePerception(char), 16);
    // Saving throw: Paladin 6 Aura of Protection adds CHA (+3)
    assert.equal(getSavingThrow(char, 'СИЛ'), 3 + 3);
    // Effective speed: 30 + Mobile (+10) = 40
    assert.equal(getEffectiveSpeed(char), 40);
    // Powerful build via goliath-mpmm raceId
    assert.equal(hasPowerfulBuild(char), true);
    // Prepared spells limit: Paladin 6 => CHA (+3) + floor(6/2) = 6
    assert.equal(getPreparedSpellsLimit(char), 6);
  });

  it('respects Half-Orc vs Orc Powerful Build and Warlock Short Rest via canonical IDs', () => {
    const halfOrc = normalizeCharacterData({ race: 'Полуорк' });
    assert.equal(halfOrc.raceId, 'half-orc');
    assert.equal(hasPowerfulBuild(halfOrc), false);

    const fullOrc = normalizeCharacterData({ race: 'Орк' });
    assert.equal(fullOrc.raceId, 'orc');
    assert.equal(hasPowerfulBuild(fullOrc), true);

    const warlock = normalizeCharacterData({
      className: 'Слуга Бездны',
      classId: 'warlock',
      spellSlots: { 2: { totalSlots: 2, expendedSlots: 2 } },
    });
    const rested = applyShortRest(warlock, { diceSpent: 0, hpHealed: 0, resetWarlockSlots: true });
    assert.equal(rested.spellSlots[2].expendedSlots, 0);
  });

  it('supports canonical IDs in applyClassTemplate, applyRaceTemplate, ASI, feat prerequisites, and auto-spells', () => {
    const fighter = applyClassTemplate('fighter');
    assert.equal(fighter.classId, 'fighter');
    assert.equal(isStandardASILevel(6, fighter.classId), true);

    const withRace = applyRaceTemplate(
      createDefaultCharacter(),
      { id: 'warforged', name: 'Кованый', speed: 30, traits: [{ name: 'Встроенная защита', description: '+1 КД' }] }
    );
    assert.equal(withRace.raceId, 'warforged');
    assert.equal(withRace.traitsList?.[0]?.canonicalId, 'integrated-protection');
    assert.equal(withRace.traitsList?.[0]?.kind, 'racial-trait');

    const elvenAccuracy = DND_COMPENDIUM_FEATS.find(f => f.id === 'elven-accuracy');
    assert.ok(elvenAccuracy);
    assert.equal(
      checkFeatPrerequisites(elvenAccuracy, { race: 'Лесной дух', raceId: 'elf' }).satisfied,
      true
    );
    assert.equal(
      checkFeatPrerequisites(elvenAccuracy, { race: 'Лесной дух', raceId: 'human' }).satisfied,
      false
    );

    const illusionist = normalizeCharacterData({
      className: 'Тайновидец',
      classId: 'wizard',
      subclass: 'Мастер миражей',
      subclassId: 'illusion',
      level: 1,
    });
    const autoSpells = getAutoGrantedSpellsForLevel(illusionist, 2);
    assert.ok(autoSpells.some(s => s.name === 'Малая иллюзия'));
  });

  it('keeps canonical-ids.ts lightweight with zero heavy compendium imports', () => {
    const src = fs.readFileSync(path.resolve(rootDir, 'src/lib/canonical-ids.ts'), 'utf8');
    assert.doesNotMatch(src, /dnd-shared\/(classes|races|feats|spells|backgrounds)-core/);
    assert.doesNotMatch(src, /data\/compendium/);
  });
});
