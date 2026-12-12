import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { HOMEBREW_RACES } from 'dnd-shared/homebrew';
import {
  DND_COMPENDIUM_CLASSES,
  findClassById,
  findClassByName,
  getSubclassesForClass,
} from '../src/data/compendium/classes';
import {
  DND_CLASS_PROGRESSION,
  FULL_CASTER_SPELL_SLOTS,
  HALF_CASTER_SPELL_SLOTS,
  ARTIFICER_SPELL_SLOTS,
  WARLOCK_PACT_SPELL_SLOTS,
  THIRD_CASTER_SPELL_SLOTS,
  CLASS_CANTRIPS_PROGRESSION,
  WARLOCK_SPELLS_KNOWN,
  SORCERER_SPELLS_KNOWN,
  BARD_SPELLS_KNOWN,
  RANGER_SPELLS_KNOWN,
  THIRD_CASTER_SPELLS_KNOWN,
  normalizeClassName,
  getClassSubclassLevel,
  getClassFeaturesForLevel,
  getSpellSlotsForClassLevel,
  getCantripsKnownForLevel,
  getNewSpellsLearnedForLevel,
} from '../src/data/compendium/class-progression';
import {
  SUBCLASS_EXPANDED_SPELLS,
  SUBCLASS_FULL_CLASS_SPELLS,
  isSpellAllowedForCharacter,
} from '../src/data/compendium/class-spells';
import {
  WARLOCK_INVOCATIONS,
  WARLOCK_PACT_BOONS,
  WARLOCK_PACT_BOONS_LIST,
  GENIE_KINDS,
  GENIE_KINDS_LIST,
  WARLOCK_MYSTIC_ARCANUM_SPELLS,
  isInvocationAvailable,
} from '../src/data/compendium/warlock-choices';
import {
  BARBARIAN_EXPLOITS,
  getExploitsByDegree,
  getExploitById,
} from '../src/data/compendium/barbarian-exploits';
import { DND_COMPENDIUM_RACES, findRaceByName } from '../src/data/compendium/races';
import { createDefaultCharacter } from '../src/lib/dnd-types';

test('dnd-shared stage 2: 14 classes (13 official + alt-barbarian) and zero combat fields', () => {
  assert.equal(DND_COMPENDIUM_CLASSES.length, 14, `Expected 14 classes, got ${DND_COMPENDIUM_CLASSES.length}`);
  assert.ok(findClassById('alt-barbarian'), 'alt-barbarian must exist');
  assert.equal(findClassByName('Воин')?.id, 'fighter');

  for (const cls of DND_COMPENDIUM_CLASSES) {
    const clsRec = cls as unknown as Record<string, unknown>;
    assert.equal('combat' in clsRec, false, `Class ${cls.id} must not contain combat`);
    assert.equal('combatSource' in clsRec, false, `Class ${cls.id} must not contain combatSource`);
    assert.equal('masterRecord' in clsRec, false, `Class ${cls.id} must not contain masterRecord`);

    for (const sub of cls.subclasses) {
      const subRec = sub as unknown as Record<string, unknown>;
      assert.equal('combat' in subRec, false, `Subclass ${cls.id}/${sub.id} must not contain combat`);
      for (const feat of sub.features) {
        const featRec = feat as unknown as Record<string, unknown>;
        assert.equal('combat' in featRec, false, `Feature ${cls.id}/${sub.id}/${feat.name} must not contain combat`);
      }
    }
  }
});

test('dnd-shared stage 2: newly completed 2014 subclasses (banneret, graviturgy, lunar-sorcery)', () => {
  const fighterSubs = getSubclassesForClass('fighter');
  assert.equal(fighterSubs.length, 10, `Expected 10 fighter subclasses, got ${fighterSubs.length}`);
  assert.ok(fighterSubs.some(s => s.id === 'banneret'), 'Fighter must include banneret');

  const wizardSubs = getSubclassesForClass('wizard');
  assert.equal(wizardSubs.length, 13, `Expected 13 wizard subclasses, got ${wizardSubs.length}`);
  assert.ok(wizardSubs.some(s => s.id === 'graviturgy'), 'Wizard must include graviturgy');

  const sorcererSubs = getSubclassesForClass('sorcerer');
  assert.equal(sorcererSubs.length, 8, `Expected 8 sorcerer subclasses, got ${sorcererSubs.length}`);
  assert.ok(sorcererSubs.some(s => s.id === 'lunar-sorcery'), 'Sorcerer must include lunar-sorcery');
});

test('dnd-shared stage 2: progression, spells, warlock choices, and barbarian exploits', () => {
  assert.equal(Object.keys(DND_CLASS_PROGRESSION).length, 14);
  assert.equal(normalizeClassName('alt-barbarian'), 'Альтернативный варвар');
  assert.equal(getClassSubclassLevel('Волшебник'), 2);
  assert.ok(getClassFeaturesForLevel('Альтернативный варвар', 1).length > 0);
  assert.deepEqual(getSpellSlotsForClassLevel('Волшебник', 1), FULL_CASTER_SPELL_SLOTS[1]);
  assert.ok(HALF_CASTER_SPELL_SLOTS[5][2] === 2);
  assert.ok(ARTIFICER_SPELL_SLOTS[1][1] === 2);
  assert.ok(WARLOCK_PACT_SPELL_SLOTS[11][5] === 3);
  assert.ok(THIRD_CASTER_SPELL_SLOTS[19][4] === 1);
  assert.equal(typeof CLASS_CANTRIPS_PROGRESSION['Волшебник'], 'function');
  assert.equal(getCantripsKnownForLevel('Чародей', undefined, 1), 4);
  assert.equal(getNewSpellsLearnedForLevel('Волшебник', undefined, 2), 2);
  assert.equal(WARLOCK_SPELLS_KNOWN[1], 2);
  assert.equal(SORCERER_SPELLS_KNOWN[1], 2);
  assert.equal(BARD_SPELLS_KNOWN[1], 4);
  assert.equal(RANGER_SPELLS_KNOWN[2], 2);
  assert.equal(THIRD_CASTER_SPELLS_KNOWN[3], 3);

  assert.equal(Object.keys(SUBCLASS_EXPANDED_SPELLS).length, 49);
  assert.equal(SUBCLASS_FULL_CLASS_SPELLS['божественная душа'], 'Жрец');
  const cleric = { ...createDefaultCharacter(), className: 'Жрец', level: 1, subclass: 'Домен жизни' };
  assert.equal(isSpellAllowedForCharacter(cleric, 'Благословение').allowed, true);

  assert.equal(WARLOCK_INVOCATIONS.length, 46);
  assert.equal(WARLOCK_PACT_BOONS_LIST.length, 4);
  assert.ok(WARLOCK_PACT_BOONS.blade);
  assert.equal(GENIE_KINDS_LIST.length, 4);
  assert.ok(GENIE_KINDS.dao);
  assert.equal(Object.keys(WARLOCK_MYSTIC_ARCANUM_SPELLS).length, 0);
  const agonizing = WARLOCK_INVOCATIONS.find(i => i.id === 'agonizing-blast')!;
  assert.equal(isInvocationAvailable(agonizing, 2, undefined, ['Мистический заряд']), true);

  assert.equal(BARBARIAN_EXPLOITS.length, 58);
  assert.ok(getExploitsByDegree(1).length > 0);
  assert.ok(getExploitById('bezzhalostnyy-udar'));
});

test('dnd-shared stage 2: homebrew races (scourgeborne, mousefolk, ratfolk) sourced from dnd-shared/homebrew and local-homebrew removed', () => {
  const localHomebrewPath = path.join(process.cwd(), 'src/data/compendium/races/local-homebrew.ts');
  assert.equal(fs.existsSync(localHomebrewPath), false, 'local-homebrew.ts must be deleted');
  assert.equal(DND_COMPENDIUM_RACES.length, 87, `Expected 87 races (84 core + 3 homebrew), got ${DND_COMPENDIUM_RACES.length}`);

  const hbIds = new Set(HOMEBREW_RACES.map(r => r.id));
  assert.deepEqual([...hbIds].sort(), ['mousefolk', 'ratfolk', 'scourgeborne']);

  for (const id of ['scourgeborne', 'mousefolk', 'ratfolk']) {
    const race = DND_COMPENDIUM_RACES.find(r => r.id === id);
    assert.ok(race, `Race ${id} must exist in DND_COMPENDIUM_RACES`);
  }
  assert.equal(findRaceByName('Мышинец')?.id, 'mousefolk');
  assert.equal(findRaceByName('Крысолюд')?.id, 'ratfolk');
});
