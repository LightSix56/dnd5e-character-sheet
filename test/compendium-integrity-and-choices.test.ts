import test from 'node:test';
import assert from 'node:assert/strict';
import { DND_COMPENDIUM_CLASSES } from '../src/data/compendium/classes';
import { DND_CLASS_PROGRESSION } from '../src/data/compendium/class-progression';
import { DND_COMPENDIUM_RACES } from '../src/data/compendium/races/index';
import { findSpellByName } from '../src/data/compendium/spells/index';
import { SUBCLASS_EXPANDED_SPELLS, isSpellAllowedForCharacter } from '../src/data/compendium/class-spells';
import { getAutoGrantedSpellsForLevel } from '../src/data/compendium/auto-spells-engine';
import { WARLOCK_MYSTIC_ARCANUM_SPELLS } from '../src/data/compendium/warlock-choices';
import { DIVINE_AFFINITY_OPTIONS, getLevelUpChoicesConfig } from '../src/components/levelup/level-up-choices';
import { getClassLevel1ChoicesConfig, getRacialChoicesConfig } from '../src/components/wizard/wizard-helpers';
import { createDefaultCharacter } from '../src/lib/dnd-types';

test('Compendium Integrity: every spell in SUBCLASS_EXPANDED_SPELLS, Mystic Arcanum, L1 spellcasting & Divine Affinity resolves', () => {
  for (const [subKey, spells] of Object.entries(SUBCLASS_EXPANDED_SPELLS)) {
    for (const sp of spells) {
      assert.ok(findSpellByName(sp), `SUBCLASS_EXPANDED_SPELLS[${subKey}]: unresolved "${sp}"`);
    }
  }

  for (const circle of [6, 7, 8, 9] as const) {
    for (const sp of WARLOCK_MYSTIC_ARCANUM_SPELLS[circle]) {
      const found = findSpellByName(sp);
      assert.ok(found, `WARLOCK_MYSTIC_ARCANUM_SPELLS[${circle}]: unresolved "${sp}"`);
      assert.equal(found.level, circle, `Mystic Arcanum L${circle} "${sp}" has wrong level ${found.level}`);
    }
  }

  for (const cls of DND_COMPENDIUM_CLASSES) {
    if (!cls.spellcasting) continue;
    for (const sp of [...cls.spellcasting.cantrips, ...cls.spellcasting.spellsAt1]) {
      assert.ok(findSpellByName(sp), `${cls.id}.spellcasting: unresolved "${sp}"`);
    }
  }

  for (const opt of DIVINE_AFFINITY_OPTIONS) {
    assert.ok(findSpellByName(opt.spell), `DIVINE_AFFINITY_OPTIONS[${opt.id}]: unresolved "${opt.spell}"`);
  }
});

test('Compendium Integrity: all 14 classes & 137 subclasses simulate L1->L20 with zero errors and resolved auto-spells', () => {
  for (const cls of DND_COMPENDIUM_CLASSES) {
    const prog = DND_CLASS_PROGRESSION[cls.name];
    assert.ok(prog, `Missing progression for ${cls.name}`);
    assert.equal(cls.subclassLevel, prog.subclassLevel, `subclassLevel mismatch for ${cls.name}`);
    for (let lv = 1; lv <= 20; lv++) {
      assert.ok(prog.featuresByLevel[String(lv)], `${cls.name}: missing progression level ${lv}`);
    }

    getClassLevel1ChoicesConfig(cls.name, cls.subclassLevel === 1 ? cls.subclasses[0]?.name : undefined);

    for (const sub of cls.subclasses) {
      const ch = createDefaultCharacter();
      ch.className = cls.name;
      ch.subclass = cls.subclassLevel === 1 ? sub.name : '';

      for (let lv = 2; lv <= 20; lv++) {
        ch.level = lv - 1;
        const effSub = lv >= cls.subclassLevel ? sub.name : '';
        getLevelUpChoicesConfig(ch, lv, effSub);
        const granted = getAutoGrantedSpellsForLevel(ch, lv, effSub);
        for (const gs of granted) {
          assert.ok(findSpellByName(gs.name), `Auto-granted unresolved spell: ${cls.name}/${sub.name} L${lv} -> "${gs.name}"`);
        }
        if (lv >= cls.subclassLevel) ch.subclass = sub.name;
      }
    }
  }
});

test('Previously missing/broken subclass spells now grant and validate via isSpellAllowedForCharacter', () => {
  const cases: { className: string; subclass: string; level: number; expectedMin: number }[] = [
    { className: 'Жрец', subclass: 'Домен Знаний', level: 1, expectedMin: 2 },
    { className: 'Жрец', subclass: 'Домен Магии', level: 1, expectedMin: 2 },
    { className: 'Жрец', subclass: 'Домен Мира', level: 1, expectedMin: 2 },
    { className: 'Жрец', subclass: 'Домен Порядка', level: 1, expectedMin: 2 },
    { className: 'Изобретатель', subclass: 'Бронник', level: 3, expectedMin: 2 },
    { className: 'Друид', subclass: 'Круг Спор', level: 2, expectedMin: 1 },
    { className: 'Друид', subclass: 'Круг Спор', level: 3, expectedMin: 2 },
    { className: 'Друид', subclass: 'Круг Дикого Огня', level: 2, expectedMin: 2 },
    { className: 'Следопыт', subclass: 'Странник Фей', level: 3, expectedMin: 1 },
    { className: 'Чародей', subclass: 'Аберрантный разум', level: 1, expectedMin: 3 },
    { className: 'Чародей', subclass: 'Заводная душа', level: 1, expectedMin: 2 },
  ];

  for (const tc of cases) {
    const ch = createDefaultCharacter();
    ch.className = tc.className;
    ch.subclass = tc.subclass;
    ch.level = tc.level;

    const granted = getAutoGrantedSpellsForLevel(ch, tc.level, tc.subclass);
    assert.ok(
      granted.length >= tc.expectedMin,
      `${tc.className}/${tc.subclass} L${tc.level}: expected >= ${tc.expectedMin} spells, got ${granted.length}`
    );

    for (const gs of granted) {
      const check = isSpellAllowedForCharacter(ch, gs.name);
      assert.equal(check.allowed, true, `${tc.className}/${tc.subclass} L${tc.level}: "${gs.name}" rejected: ${check.reason}`);
    }
  }

  // Chronurgy wizard dunamancy access
  const chrono = createDefaultCharacter();
  chrono.className = 'Волшебник';
  chrono.subclass = 'Хронургия';
  chrono.level = 3;
  assert.equal(isSpellAllowedForCharacter(chrono, 'Дар готовности').allowed, true);
});

test('Ranger Gloom Stalker does not receive Hunter choices, while Hunter does', () => {
  const gloom = createDefaultCharacter();
  gloom.className = 'Следопыт';
  gloom.subclass = 'Сумрачный охотник';
  for (const lv of [3, 7, 11, 15]) {
    gloom.level = lv - 1;
    const cfg = getLevelUpChoicesConfig(gloom, lv);
    assert.ok(!cfg.needsHunterChoice, `Gloom Stalker must not get Hunter choice at level ${lv}`);
  }

  const hunter = createDefaultCharacter();
  hunter.className = 'Следопыт';
  hunter.subclass = 'Охотник';
  for (const lv of [3, 7, 11, 15]) {
    hunter.level = lv - 1;
    const cfg = getLevelUpChoicesConfig(hunter, lv);
    assert.equal(cfg.needsHunterChoice, true, `Hunter must get Hunter choice at level ${lv}`);
  }
});

test('Fighter Battle Master gains maneuvers at levels 3 (3), 7 (2), 10 (2), 15 (2) without duplicates', () => {
  const bm = createDefaultCharacter();
  bm.className = 'Воин';
  bm.subclass = 'Мастер боевых искусств';
  bm.traitsList = [
    { id: 'maneuver-parry', name: 'Маневр: Парирование', source: 'Воин', summary: '' },
    { id: 'maneuver-riposte', name: 'Маневр: Ответный удар', source: 'Воин', summary: '' },
    { id: 'maneuver-trip-attack', name: 'Маневр: Сбивание с ног', source: 'Воин', summary: '' },
  ];

  const cfg7 = getLevelUpChoicesConfig({ ...bm, level: 6 }, 7);
  assert.equal(cfg7.needsManeuvers, true);
  assert.equal(cfg7.maneuverCount, 2);
  assert.equal(cfg7.maneuverOptions?.length, 13);
  assert.ok(!cfg7.maneuverOptions?.some(m => m.id === 'parry'));

  const cfg10 = getLevelUpChoicesConfig({ ...bm, level: 9 }, 10);
  assert.equal(cfg10.needsManeuvers, true);
  assert.equal(cfg10.maneuverCount, 2);

  const cfg15 = getLevelUpChoicesConfig({ ...bm, level: 14 }, 15);
  assert.equal(cfg15.needsManeuvers, true);
  assert.equal(cfg15.maneuverCount, 2);
});

test('All races have non-empty descriptions and valid wizard choice configs', () => {
  for (const race of DND_COMPENDIUM_RACES) {
    assert.ok(race.description && race.description.trim().length > 0, `Race ${race.id} has empty description`);
    getRacialChoicesConfig(race, undefined);
    for (const sr of race.subraces) {
      getRacialChoicesConfig(race, sr);
    }
  }
});
