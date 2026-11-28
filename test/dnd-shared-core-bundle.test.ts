import test from 'node:test';
import assert from 'node:assert/strict';
import { DND_COMPENDIUM_SPELLS, findSpellByName } from '../src/data/compendium/spells';
import { DND_COMPENDIUM_RACES, findRaceByName } from '../src/data/compendium/races';

test('dnd-shared core bundle: spells have >= 525 entries and no combat/master fields', () => {
  assert.ok(
    DND_COMPENDIUM_SPELLS.length >= 525,
    `Expected >= 525 spells, got ${DND_COMPENDIUM_SPELLS.length}`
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
