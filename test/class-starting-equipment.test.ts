import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { DND_COMPENDIUM_CLASSES, findClassById } from '../src/data/compendium/classes';
import {
  findWeaponByName,
  detectWeaponCategoryPlaceholder,
  detectConcreteWeaponCount,
  isProficientWithWeapon,
  isProficientWithArmor,
} from '../src/data/dnd-weapons';

describe('Class Starting Equipment Compendium Integrity', () => {
  it('all classes have startingEquipment defined', () => {
    assert.ok(DND_COMPENDIUM_CLASSES.length >= 13, `Expected at least 13 classes, found ${DND_COMPENDIUM_CLASSES.length}`);
    for (const cls of DND_COMPENDIUM_CLASSES) {
      assert.ok(cls.startingEquipment, `Class ${cls.name} (${cls.id}) must have startingEquipment defined`);
      assert.ok(Array.isArray(cls.startingEquipment.choices), `Class ${cls.name} must have choices array`);
      assert.ok(Array.isArray(cls.startingEquipment.fixed), `Class ${cls.name} must have fixed array`);
      assert.ok(cls.startingEquipment.choices.length >= 1, `Class ${cls.name} must have at least 1 equipment choice`);
      for (const choice of cls.startingEquipment.choices) {
        assert.ok(choice.options.length >= 2, `Every choice in ${cls.name} must have at least 2 options`);
      }
    }
  });

  it('verifies specific class choices and fixed items', () => {
    const fighter = findClassById('fighter');
    assert.ok(fighter);
    assert.equal(fighter.startingEquipment?.choices.length, 4);

    const wizard = findClassById('wizard');
    assert.ok(wizard);
    assert.equal(wizard.startingEquipment?.choices.length, 3);
    assert.ok(wizard.startingEquipment?.fixed.some(f => f.includes('Книга заклинаний')));

    const barbarian = findClassById('barbarian');
    assert.ok(barbarian);
    assert.equal(barbarian.startingEquipment?.choices.length, 2);
    assert.ok(barbarian.startingEquipment?.fixed.some(f => f.includes('Набор путешественника')));

    const cleric = findClassById('cleric');
    assert.ok(cleric);
    assert.equal(cleric.startingEquipment?.choices.length, 4);
    assert.ok(cleric.startingEquipment?.fixed.some(f => f.includes('Щит') || f.includes('священный символ')));

    const artificer = findClassById('artificer');
    assert.ok(artificer);
    assert.equal(artificer.startingEquipment?.choices.length, 1);
    assert.ok(artificer.startingEquipment?.fixed.some(f => f.includes('воровские инструменты')));
  });

  it('resolves Russian plural/genitive weapon phrases accurately', () => {
    assert.equal(findWeaponByName('два коротких меча')?.name, 'Короткий меч');
    assert.equal(detectConcreteWeaponCount('два коротких меча'), 2);
    assert.equal(findWeaponByName('пять метательных копий')?.name, 'Метательное копьё');
    assert.equal(findWeaponByName('Набор путешественника и четыре метательных копья')?.name, 'Метательное копьё');
    assert.equal(findWeaponByName('два ручных топора')?.name, 'Ручной топор');
    assert.equal(detectConcreteWeaponCount('два ручных топора'), 2);
  });

  it('detects weapon placeholders in fixed equipment for Warlock and Artificer with exact counts', () => {
    const warlockPh = detectWeaponCategoryPlaceholder('Кожаный доспех, любое простое оружие и два кинжала');
    assert.equal(warlockPh.needed, true);
    assert.equal(warlockPh.category, 'Простое');
    assert.equal(warlockPh.count, 1);

    const artificerPh = detectWeaponCategoryPlaceholder('два простых оружия на ваш выбор');
    assert.equal(artificerPh.needed, true);
    assert.equal(artificerPh.category, 'Простое');
    assert.equal(artificerPh.count, 2);
  });

  it('enforces D&D 5e 2014 weapon & armor proficiencies (Druid, Sorcerer, Cleric)', () => {
    const druid = findClassById('druid');
    assert.ok(druid);
    const scimitar = findWeaponByName('Скимитар')!;
    const lightCrossbow = findWeaponByName('Арбалет, лёгкий')!;
    const handaxe = findWeaponByName('Ручной топор')!;
    assert.equal(isProficientWithWeapon(scimitar, druid.armorWeaponProfs), true);
    assert.equal(isProficientWithWeapon(lightCrossbow, druid.armorWeaponProfs), false);
    assert.equal(isProficientWithWeapon(handaxe, druid.armorWeaponProfs), false);

    const sorcerer = findClassById('sorcerer');
    assert.ok(sorcerer);
    const dagger = findWeaponByName('Кинжал')!;
    const mace = findWeaponByName('Булава')!;
    assert.equal(isProficientWithWeapon(dagger, sorcerer.armorWeaponProfs), true);
    assert.equal(isProficientWithWeapon(lightCrossbow, sorcerer.armorWeaponProfs), true);
    assert.equal(isProficientWithWeapon(mace, sorcerer.armorWeaponProfs), false);

    const cleric = findClassById('cleric');
    assert.ok(cleric);
    assert.equal(isProficientWithArmor('Кольчуга', 'Тяжёлый доспех', cleric.armorWeaponProfs), false);
    assert.equal(isProficientWithArmor('Кольчуга', 'Тяжёлый доспех', `${cleric.armorWeaponProfs}, тяжёлые доспехи`), true);
  });
});
