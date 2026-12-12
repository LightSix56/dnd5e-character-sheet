import test from 'node:test';
import assert from 'node:assert/strict';
import { DND_COMPENDIUM_SPELLS, findSpellByName } from '../src/data/compendium/spells';
import { DND_COMPENDIUM_RACES, findRaceByName } from '../src/data/compendium/races';
import {
  getRacialFeaturesForLevel,
  getRacialHPBonusPerLevel,
} from '../src/data/compendium/race-progression';

test('dnd-shared core bundle: spells have 402 active entries (0-5 circles) and no combat/master fields', () => {
  assert.ok(
    DND_COMPENDIUM_SPELLS.length >= 402,
    `Expected >= 402 active spells, got ${DND_COMPENDIUM_SPELLS.length}`
  );
  assert.ok(
    DND_COMPENDIUM_SPELLS.every(s => s.level <= 5),
    'Active spells must be 0-5 circles only'
  );

  for (const s of DND_COMPENDIUM_SPELLS) {
    const rec = s as unknown as Record<string, unknown>;
    assert.equal('combat' in rec, false, `Spell ${s.id || s.name} must not contain combat`);
    assert.equal('combatSource' in rec, false, `Spell ${s.id || s.name} must not contain combatSource`);
    assert.equal('masterRecord' in rec, false, `Spell ${s.id || s.name} must not contain masterRecord`);
  }
});

test('dnd-shared core bundle: races have >= 85 entries, no combat traits, and findRaceByName resolves MPMM', () => {
  assert.ok(
    DND_COMPENDIUM_RACES.length >= 85,
    `Expected >= 85 races, got ${DND_COMPENDIUM_RACES.length}`
  );

  for (const r of DND_COMPENDIUM_RACES) {
    for (const t of r.traits) {
      const rec = t as unknown as Record<string, unknown>;
      assert.equal('combat' in rec, false, `Race ${r.id} trait ${t.name} must not contain combat`);
    }
    for (const sr of r.subraces) {
      for (const t of sr.traits) {
        const rec = t as unknown as Record<string, unknown>;
        assert.equal('combat' in rec, false, `Subrace ${sr.id} trait ${t.name} must not contain combat`);
      }
    }
  }

  assert.equal(findRaceByName('Аасимар (MPMM)')?.id, 'aasimar-mpmm');
});

test('dnd-shared core bundle: findSpellByName resolves canonical Рассеивание магии and alias развеять магию', () => {
  assert.equal(findSpellByName('развеять магию')?.name, 'Рассеивание магии');
  assert.equal(findSpellByName('рассеивание магии')?.id, '301-dispel-magic');
});

test('race-progression: legacy spellings and zero cross-edition/cross-race leakage', () => {
  assert.equal(getRacialHPBonusPerLevel('Дварф', 'Холмовой дварф'), 1);
  assert.equal(getRacialHPBonusPerLevel('Дворф', 'Холмовой дворф'), 1);

  const duergar3 = getRacialFeaturesForLevel('Дворф', 'Дуэргар', 3);
  const duergar5 = getRacialFeaturesForLevel('Дворф', 'Дуэргар', 5);
  assert.ok(duergar3.length > 0, 'Expected Дворф/Дуэргар level 3 features');
  assert.ok(duergar5.length > 0, 'Expected Дворф/Дуэргар level 5 features');

  const fireGenasi3 = getRacialFeaturesForLevel('Генази', 'Генази огня', 3);
  assert.ok(fireGenasi3.length > 0, 'Expected Генази/Генази огня level 3 features');

  const githyanki3 = getRacialFeaturesForLevel('Гитьянки', undefined, 3);
  const githyanki5 = getRacialFeaturesForLevel('Гитьянки', undefined, 5);
  assert.ok(githyanki3.length > 0, 'Expected Гитьянки level 3 features');
  assert.ok(githyanki5.length > 0, 'Expected Гитьянки level 5 features');
  assert.ok(githyanki3.some(f => f.spell?.name === 'Прыжок' && f.spell.prepared));
  assert.ok(githyanki5.some(f => f.spell?.name === 'Туманный шаг' && f.spell.prepared));

  const tritonLegacy5 = getRacialFeaturesForLevel('Тритон', undefined, 5);
  const tritonMpmm5 = getRacialFeaturesForLevel('Тритон (MPMM)', undefined, 5);
  assert.equal(tritonLegacy5.length, 1);
  assert.equal(tritonMpmm5.length, 1);
  assert.equal(tritonLegacy5[0].spell?.name, 'Водяная стена');
  assert.equal(tritonMpmm5[0].spell?.name, 'Хождение по воде');

  const aasimarProtector3 = getRacialFeaturesForLevel('Аасимар', 'Защитник', 3);
  assert.equal(aasimarProtector3.length, 1);
  assert.ok(aasimarProtector3[0].name.startsWith('Сияющая душа'));

  const githzerai3 = getRacialFeaturesForLevel('Гит', 'Гитцерай', 3);
  assert.equal(githzerai3.length, 1);
  assert.ok(githzerai3[0].name.includes('Щит'));
  assert.equal(githzerai3[0].spell?.name, 'Щит');

  const yuanTiMpmm3 = getRacialFeaturesForLevel('Юань-ти (MPMM)', undefined, 3);
  assert.equal(yuanTiMpmm3.length, 1);
  assert.ok(yuanTiMpmm3[0].name.startsWith('Змеиные заклинания'));
});
