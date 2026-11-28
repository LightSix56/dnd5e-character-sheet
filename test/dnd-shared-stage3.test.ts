import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CORE_WEAPONS,
  CORE_ITEMS,
  CORE_POTIONS,
} from 'dnd-shared/items-core';
import {
  DND_WEAPONS,
  weaponToCompendiumItem,
  findWeaponByName,
  detectWeaponCategoryPlaceholder,
  getDefaultWeaponForCategory,
  getWeaponsByCategory,
  canToggleWeaponGrip,
  getWeaponDamageDiceForGrip,
} from '../src/data/dnd-weapons';
import {
  DND_WEAPON_COMPENDIUM_ITEMS,
  DND_COMPENDIUM_ITEMS,
  findItemByName,
  getArmorItems,
  getWeaponItems,
} from '../src/data/compendium/items';
import { OFFICIAL_POTIONS } from '../src/data/compendium/potions-data';
import {
  HealingPotion,
  BuffPotion,
  UtilityPotion,
  PotionItemModel,
  itemRegistry,
} from '../src/lib/inventory';

test('dnd-shared/items-core has zero combat, masterRecord, or monsters fields', () => {
  for (const w of CORE_WEAPONS) {
    const rec = w as unknown as Record<string, unknown>;
    assert.equal('combat' in rec, false, `Weapon ${w.name} must not contain combat`);
    assert.equal('combatSource' in rec, false, `Weapon ${w.name} must not contain combatSource`);
    assert.equal('masterRecord' in rec, false, `Weapon ${w.name} must not contain masterRecord`);
    assert.equal('monsters' in rec, false, `Weapon ${w.name} must not contain monsters`);
  }

  for (const item of CORE_ITEMS) {
    const rec = item as unknown as Record<string, unknown>;
    assert.equal('combat' in rec, false, `Item ${item.name} must not contain combat`);
    assert.equal('combatSource' in rec, false, `Item ${item.name} must not contain combatSource`);
    assert.equal('masterRecord' in rec, false, `Item ${item.name} must not contain masterRecord`);
    assert.equal('monsters' in rec, false, `Item ${item.name} must not contain monsters`);
  }

  for (const potion of CORE_POTIONS) {
    const rec = potion as unknown as Record<string, unknown>;
    assert.equal('combat' in rec, false, `Potion ${potion.id} must not contain combat`);
    assert.equal('combatSource' in rec, false, `Potion ${potion.id} must not contain combatSource`);
    assert.equal('masterRecord' in rec, false, `Potion ${potion.id} must not contain masterRecord`);
    assert.equal('monsters' in rec, false, `Potion ${potion.id} must not contain monsters`);
  }
});

test('dnd-shared stage 3: dnd-weapons.ts adapts CORE_WEAPONS (37) and preserves all helpers', () => {
  assert.equal(DND_WEAPONS.length, 37);
  assert.strictEqual(DND_WEAPONS, CORE_WEAPONS, 'DND_WEAPONS must be sourced directly from CORE_WEAPONS');

  const dndWeaponsSrc = fs.readFileSync(path.join(process.cwd(), 'src/data/dnd-weapons.ts'), 'utf8');
  assert.match(dndWeaponsSrc, /from\s+['"]dnd-shared\/items-core['"]/);

  const lance = findWeaponByName('лэнс');
  assert.ok(lance);
  assert.equal(lance.name, 'Длинное копьё');
  assert.equal(canToggleWeaponGrip(lance), true);

  const longsword = findWeaponByName('Длинный меч');
  assert.ok(longsword);
  assert.equal(canToggleWeaponGrip(longsword), true);
  assert.equal(getWeaponDamageDiceForGrip(longsword, false), '1d8');
  assert.equal(getWeaponDamageDiceForGrip(longsword, true), '1d10');

  const compItem = weaponToCompendiumItem(longsword);
  assert.equal(compItem.category, 'Оружие');
  assert.equal(compItem.weapon?.damageDice, '1d8');

  assert.equal(detectWeaponCategoryPlaceholder('любое воинское рукопашное оружие').category, 'Воинское рукопашное');
  assert.equal(getDefaultWeaponForCategory('Воинское рукопашное'), 'Длинный меч');
  assert.ok(getWeaponsByCategory('Воинское').length > 0);
});

test('dnd-shared stage 3: items.ts adapts CORE_ITEMS (24) + DND_WEAPON_COMPENDIUM_ITEMS (37) = 61', () => {
  assert.equal(CORE_ITEMS.length, 24);
  assert.equal(DND_WEAPON_COMPENDIUM_ITEMS.length, 37);
  assert.equal(DND_COMPENDIUM_ITEMS.length, 61);

  const itemsSrc = fs.readFileSync(path.join(process.cwd(), 'src/data/compendium/items.ts'), 'utf8');
  assert.match(itemsSrc, /from\s+['"]dnd-shared\/items-core['"]/);

  for (const coreItem of CORE_ITEMS) {
    assert.ok(
      DND_COMPENDIUM_ITEMS.includes(coreItem),
      `DND_COMPENDIUM_ITEMS must reference CORE_ITEMS entry ${coreItem.name}`
    );
  }

  assert.equal(getWeaponItems().length, 37);
  assert.equal(getArmorItems().length, 13);
  assert.equal(findItemByName('Латы')?.armor?.baseAC, 18);
  assert.equal(findItemByName('кувалда')?.name, 'Молот');
});

test('dnd-shared stage 3: potions-data.ts maps CORE_POTIONS to OOP instances and registers them', () => {
  assert.equal(CORE_POTIONS.length, 37);
  assert.equal(OFFICIAL_POTIONS.length, CORE_POTIONS.length);

  const potionsSrc = fs.readFileSync(path.join(process.cwd(), 'src/data/compendium/potions-data.ts'), 'utf8');
  assert.match(potionsSrc, /from\s+['"]dnd-shared\/items-core['"]/);

  for (let i = 0; i < CORE_POTIONS.length; i++) {
    const spec = CORE_POTIONS[i];
    const potion = OFFICIAL_POTIONS[i];
    assert.ok(potion instanceof PotionItemModel);
    assert.equal(potion.id, spec.id);
    assert.equal(potion.name, spec.name);
    assert.equal(potion.nameEn, spec.nameEn);
    assert.equal(potion.rarity, spec.rarity);
    assert.equal(potion.cost, spec.cost);
    assert.equal(potion.weight, spec.weight);

    if (spec.kind === 'healing') {
      assert.ok(potion instanceof HealingPotion, `${spec.id} must be HealingPotion`);
    } else if (spec.kind === 'buff') {
      assert.ok(potion instanceof BuffPotion, `${spec.id} must be BuffPotion`);
    } else if (spec.kind === 'utility') {
      assert.ok(potion instanceof UtilityPotion, `${spec.id} must be UtilityPotion`);
    }

    assert.strictEqual(itemRegistry.getPotion(spec.id), potion, `${spec.id} must be registered in itemRegistry`);
  }
});
