import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultCharacter, getCalculatedAC, getTotalScore, type CharacterData } from '../src/lib/dnd-types.js';
import { equipItem, unequipItem, formatEffectBadge, type EquippedItem } from '../src/lib/equipment-types.js';

function baseChar(dex = 10, str = 10): CharacterData {
  const char = createDefaultCharacter();
  char.className = 'Воин';
  char.abilityScores = { ...char.abilityScores, 'ЛОВ': dex, 'СИЛ': str };
  char.abilityBonuses = { ...char.abilityBonuses, 'ЛОВ': 0, 'СИЛ': 0 };
  char.asiBonuses = { ...char.asiBonuses, 'ЛОВ': 0, 'СИЛ': 0 };
  char.armorClass = null;
  char.equippedSlots = {};
  char.customItems = [];
  char.equippedArmor = '';
  char.equippedShield = false;
  return char;
}

test('Свой предмет без эффектов остаётся в customItems после снятия', () => {
  const item: EquippedItem = { id: 'custom-1', name: 'Меч деда', slot: 'mainHand' };
  let char = equipItem(baseChar(), 'mainHand', item);
  char = unequipItem(char, 'mainHand');
  assert.equal(char.customItems?.some(i => i.id === 'custom-1'), true);
});

test('Предмет каталога с эффектами не попадает в «мои предметы»', () => {
  const item: EquippedItem = {
    id: 'ring1-preset-0',
    name: 'Кольцо защиты',
    slot: 'ring1',
    effects: [{ id: 'e1', type: 'ac', value: 1 }],
  };
  const char = equipItem(baseChar(), 'ring1', item);
  assert.equal(char.customItems?.length, 0);
});

test('Магический доспех «Кольчуга +1» считается как кольчуга с бонусом', () => {
  const plain = baseChar();
  plain.equippedArmor = 'Кольчуга';
  const magic = baseChar();
  magic.equippedArmor = 'Кольчуга +1';
  assert.equal(getCalculatedAC(plain), 16);
  assert.equal(getCalculatedAC(magic), 17);
});

test('«+N» в названии доспеха не удваивается, если бонус задан эффектом', () => {
  const char = baseChar();
  char.equippedArmor = 'Кольчуга +1';
  char.equippedSlots = {
    armor: { id: 'custom-a', name: 'Кольчуга +1', slot: 'armor', effects: [{ id: 'e', type: 'ac', value: 1 }] },
  };
  assert.equal(getCalculatedAC(char), 17);
});

test('Мантия архимага: 15 + модификатор Ловкости', () => {
  const char = baseChar(14);
  char.equippedArmor = 'Мантия архимага';
  assert.equal(getCalculatedAC(char), 17);
});

test('Магический щит +1 даёт +3 к КД', () => {
  const noShield = getCalculatedAC(baseChar());
  const char = equipItem(baseChar(), 'offHand', {
    id: 'off-shield-plus-1',
    name: 'Щит +1',
    slot: 'offHand',
    isShield: true,
    bonusAC: 3,
  });
  assert.equal(getCalculatedAC(char), noShield + 3);
  const plain = equipItem(baseChar(), 'offHand', { id: 's', name: 'Щит', slot: 'offHand', isShield: true, bonusAC: 2 });
  assert.equal(getCalculatedAC(plain), noShield + 2);
});

test('«Характеристика не ниже N» поднимает низкое значение и не снижает высокое', () => {
  const belt: EquippedItem = {
    id: 'belt-preset-0',
    name: 'Пояс силы великана',
    slot: 'belt',
    effects: [{ id: 'm', type: 'abilityMin', targetAbility: 'СИЛ', value: 21 }],
  };
  const weak = equipItem(baseChar(10, 10), 'belt', belt);
  assert.equal(getTotalScore(weak, 'СИЛ'), 21);
  const strong = equipItem(baseChar(10, 22), 'belt', belt);
  assert.equal(getTotalScore(strong, 'СИЛ'), 22);
  assert.equal(getTotalScore(unequipItem(weak, 'belt'), 'СИЛ'), 10);
});

test('formatEffectBadge корректно форматирует abilityMin и отрицательные значения', () => {
  assert.equal(
    formatEffectBadge({ id: '1', type: 'abilityMin', targetAbility: 'СИЛ', value: 21 }),
    'СИЛ ≥ 21'
  );
  assert.equal(
    formatEffectBadge({ id: '2', type: 'abilityMin', targetAbility: 'ИНТ', value: 19 }),
    'ИНТ ≥ 19'
  );
  assert.equal(
    formatEffectBadge({ id: '3', type: 'ac', value: -1 }),
    '-1 КД'
  );
  assert.equal(
    formatEffectBadge({ id: '4', type: 'savingThrows', value: 1 }),
    '+1 ко всем спасам'
  );
});
