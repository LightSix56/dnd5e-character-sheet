import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASS_TEMPLATES, applyClassTemplate } from '../src/lib/dnd-types';
import { DND_COMPENDIUM_CLASSES } from '../src/data/compendium/classes';

test('CLASS_TEMPLATES derives every class strictly from DND_COMPENDIUM_CLASSES (dnd-shared)', () => {
  assert.equal(
    CLASS_TEMPLATES.length,
    DND_COMPENDIUM_CLASSES.length,
    'CLASS_TEMPLATES must have a 1-to-1 entry for every class in DND_COMPENDIUM_CLASSES'
  );

  for (const cls of DND_COMPENDIUM_CLASSES) {
    const tpl = CLASS_TEMPLATES.find(t => t.id === cls.id);
    assert.ok(tpl, `Missing template for class id=${cls.id}`);
    assert.equal(tpl.name, cls.name, `${cls.id}: name must match dnd-shared`);
    assert.equal(tpl.hitDieSize, cls.hitDieSize, `${cls.id}: hitDieSize must match dnd-shared`);
    assert.equal(tpl.primaryAbility, cls.primaryAbility, `${cls.id}: primaryAbility must match dnd-shared`);
    assert.deepEqual(tpl.savingThrowProfs, cls.savingThrowProfs, `${cls.id}: savingThrowProfs must match dnd-shared`);
    assert.equal(tpl.armorWeaponProfs, cls.armorWeaponProfs, `${cls.id}: armorWeaponProfs must match dnd-shared`);
    assert.equal(tpl.features, cls.featuresAt1, `${cls.id}: features must match dnd-shared featuresAt1`);
    assert.equal(tpl.equipment, cls.equipmentDefault, `${cls.id}: equipment must match dnd-shared equipmentDefault`);
    assert.deepEqual(tpl.recommendedScores, cls.recommendedScores, `${cls.id}: recommendedScores must match dnd-shared`);

    if (cls.spellcasting?.isCaster) {
      assert.equal(tpl.spellcasting.isCaster, true, `${cls.id}: must be caster`);
      assert.equal(tpl.spellcasting.ability, cls.spellcasting.ability, `${cls.id}: spellcasting ability must match`);
      assert.equal(tpl.spellcasting.isPactMagic, cls.spellcasting.isPactMagic, `${cls.id}: isPactMagic must match`);
      assert.equal(tpl.spellcasting.cantripsKnown, cls.spellcasting.cantripsKnown, `${cls.id}: cantripsKnown must match`);
      assert.deepEqual(tpl.spellcasting.cantripList, cls.spellcasting.cantrips, `${cls.id}: cantripList must match`);
      assert.deepEqual(tpl.spellcasting.spellListAt1, cls.spellcasting.spellsAt1, `${cls.id}: spellListAt1 must match`);
    }
  }
});

test('applyClassTemplate produces valid level-1 characters for every class in dnd-shared', () => {
  for (const cls of DND_COMPENDIUM_CLASSES) {
    const char = applyClassTemplate(cls.id);
    assert.equal(char.level, 1);
    assert.equal(char.className, cls.name);
    assert.equal(char.hitDice, `1d${cls.hitDieSize}`);
    assert.equal(char.armorClass, null, `${cls.id}: armorClass must stay null for dynamic AC`);
    for (const save of cls.savingThrowProfs) {
      assert.equal(char.savingThrowProficiencies[save], true, `${cls.id}: save ${save} must be proficient`);
    }
  }
});
