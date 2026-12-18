import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultCharacter,
  getAC,
  getCalculatedAC,
  getAvailableArmorModes,
  resolveArmorByName,
  serializeCharacterForExport,
  normalizeCharacterData,
  type CharacterData,
} from '../src/lib/dnd-types.js';
import { calculateWizardAC } from '../src/lib/ac-calculator.js';
import { equipItem, unequipItem, toggleMainHandGrip } from '../src/lib/equipment-types.js';

test('AC Engine: Real-time calculation and manual override', () => {
  const char = createDefaultCharacter();
  char.abilityScores['ЛОВ'] = 14; // DEX mod +2

  // By default, armorClass is null and calculated AC is 10 + 2 = 12
  assert.equal(char.armorClass, null);
  assert.equal(getCalculatedAC(char), 12);
  assert.equal(getAC(char), 12);

  // Changing DEX immediately changes AC in real time
  char.abilityScores['ЛОВ'] = 18; // DEX mod +4
  assert.equal(getCalculatedAC(char), 14);
  assert.equal(getAC(char), 14);

  // When manual override is provided, getAC returns override, but getCalculatedAC still returns live formula
  char.armorClass = 20;
  assert.equal(getAC(char), 20);
  assert.equal(getCalculatedAC(char), 14);

  // Resetting override to null restores live calculation in getAC
  char.armorClass = null;
  assert.equal(getAC(char), 14);
});

test('AC Engine: Class Unarmored Defenses', () => {
  // Barbarian: 10 + DEX + CON (allows shield)
  const barbarian = createDefaultCharacter();
  barbarian.className = 'Варвар';
  barbarian.abilityScores['ЛОВ'] = 14; // +2
  barbarian.abilityScores['ТЕЛ'] = 16; // +3

  assert.equal(getCalculatedAC(barbarian), 15); // 10 + 2 + 3

  barbarian.equippedShield = true;
  assert.equal(getCalculatedAC(barbarian), 17); // 15 + 2

  // Monk: 10 + DEX + WIS (NO shield)
  const monk = createDefaultCharacter();
  monk.className = 'Монах';
  monk.abilityScores['ЛОВ'] = 16; // +3
  monk.abilityScores['МДР'] = 14; // +2

  assert.equal(getCalculatedAC(monk), 15); // 10 + 3 + 2

  // If Monk equips shield, Monk Unarmored Defense is negated (falls back to standard 10 + DEX + Shield)
  monk.equippedShield = true;
  assert.equal(getCalculatedAC(monk), 15); // 10 + 3 + 2 (shield)
});

test('AC Engine: Racial Natural Armors', () => {
  // 1. Tortle (Тортл): Flat 17 base (ignores DEX, cannot use armor, allows shield)
  const tortle = createDefaultCharacter();
  tortle.race = 'Тортл';
  tortle.abilityScores['ЛОВ'] = 8; // -1 DEX, should NOT reduce Tortle AC

  assert.equal(getCalculatedAC(tortle), 17);
  tortle.equippedShield = true;
  assert.equal(getCalculatedAC(tortle), 19); // 17 + 2

  // 2. Thri-kreen (Трикрин): 13 + DEX (allows shield)
  const thrikreen = createDefaultCharacter();
  thrikreen.race = 'Трикрин';
  thrikreen.abilityScores['ЛОВ'] = 16; // +3
  assert.equal(getCalculatedAC(thrikreen), 16); // 13 + 3
  thrikreen.equippedShield = true;
  assert.equal(getCalculatedAC(thrikreen), 18);

  // 3. Lizardfolk (Людоящер): 13 + DEX (allows shield)
  const lizard = createDefaultCharacter();
  lizard.race = 'Людоящер';
  lizard.abilityScores['ЛОВ'] = 14; // +2
  assert.equal(getCalculatedAC(lizard), 15); // 13 + 2
  lizard.equippedShield = true;
  assert.equal(getCalculatedAC(lizard), 17);

  // 4. Loxodon (Локсодон): 12 + CON (ignores DEX, allows shield)
  const loxodon = createDefaultCharacter();
  loxodon.race = 'Локсодон';
  loxodon.abilityScores['ЛОВ'] = 8; // -1
  loxodon.abilityScores['ТЕЛ'] = 16; // +3
  assert.equal(getCalculatedAC(loxodon), 15); // 12 + 3 (ignores DEX)
  loxodon.equippedShield = true;
  assert.equal(getCalculatedAC(loxodon), 17);

  // 5. Autognome (Автогном): 13 + DEX (allows shield)
  const autognome = createDefaultCharacter();
  autognome.race = 'Автогном';
  autognome.abilityScores['ЛОВ'] = 16; // +3
  assert.equal(getCalculatedAC(autognome), 16); // 13 + 3
});

test('AC Engine: Draconic Sorcerer & Mage Armor', () => {
  const sorcerer = createDefaultCharacter();
  sorcerer.className = 'Чародей';
  sorcerer.subclass = 'Драконья кровь';
  sorcerer.abilityScores['ЛОВ'] = 16; // +3
  assert.equal(getCalculatedAC(sorcerer), 16); // 13 + 3

  // Any character selecting Mage Armor as equippedArmor mode: 'unarmored:mage_armor'
  const wizard = createDefaultCharacter();
  wizard.className = 'Волшебник';
  wizard.abilityScores['ЛОВ'] = 14; // +2
  wizard.equippedArmor = 'unarmored:mage_armor';
  assert.equal(getCalculatedAC(wizard), 15); // 13 + 2
});

test('AC Engine: Passive Stackable Modifiers (Warforged & Defense Fighting Style)', () => {
  // Warforged gets +1 AC always
  const warforged = createDefaultCharacter();
  warforged.race = 'Кованый';
  warforged.abilityScores['ЛОВ'] = 14; // +2
  // Unarmored: 10 + 2 + 1 (Warforged) = 13
  assert.equal(getCalculatedAC(warforged), 13);

  // In Leather Armor (11 + 2 + 1) = 14
  warforged.equippedArmor = 'Кожаный доспех';
  assert.equal(getCalculatedAC(warforged), 14);

  // With Shield (14 + 2) = 16
  warforged.equippedShield = true;
  assert.equal(getCalculatedAC(warforged), 16);

  // Fighting Style: Defense gives +1 ONLY when wearing armor
  warforged.traitsList = [{ id: '1', name: 'Боевой стиль: Оборона', source: 'Воин', summary: '+1 КД при ношении доспеха' }];
  assert.equal(getCalculatedAC(warforged), 17); // 11 + 2 + 1(warforged) + 2(shield) + 1(defense)

  // When armor is removed, Defense bonus is NOT applied, but Warforged bonus remains
  warforged.equippedArmor = '';
  assert.equal(getCalculatedAC(warforged), 15); // 10 + 2 + 1(warforged) + 2(shield)
});

test('AC Engine: getAvailableArmorModes returns relevant options for character', () => {
  const char = createDefaultCharacter();
  char.className = 'Варвар';
  char.race = 'Тортл';
  char.abilityScores['ЛОВ'] = 14; // +2
  char.abilityScores['ТЕЛ'] = 16; // +3

  const modes = getAvailableArmorModes(char);
  const modeKeys = modes.map(m => m.key);

  // Should include Tortle natural armor and Barbarian unarmored defense
  assert.ok(modeKeys.includes('unarmored:tortle'), 'Should include Tortle option');
  assert.ok(modeKeys.includes('unarmored:barbarian'), 'Should include Barbarian option');
  assert.ok(modeKeys.includes('unarmored:mage_armor'), 'Should include Mage Armor option');
  assert.ok(modeKeys.includes('unarmored:standard'), 'Should include standard unarmored');

  // Check calculated values in options
  const barbOption = modes.find(m => m.key === 'unarmored:barbarian');
  assert.equal(barbOption?.ac, 15); // 10 + 2 + 3

  const tortleOption = modes.find(m => m.key === 'unarmored:tortle');
  assert.equal(tortleOption?.ac, 17); // flat 17
});

test('AC Engine: Barbarian Kroug AC export and normalization flow', () => {
  const kroug = createDefaultCharacter();
  kroug.name = 'Кроуг';
  kroug.className = 'Варвар';
  kroug.abilityScores['СИЛ'] = 16; // +3
  kroug.abilityScores['ЛОВ'] = 12; // +1
  kroug.abilityScores['ТЕЛ'] = 14; // +2

  // Unarmored Defense: 10 + 1 (DEX) + 2 (CON) = 13
  assert.equal(kroug.armorClass, null);
  assert.equal(getCalculatedAC(kroug), 13);
  assert.equal(getAC(kroug), 13);

  // Serialized for export (JSON/share/combat)
  const exported = serializeCharacterForExport(kroug);
  assert.equal(exported.calculatedAC, 13);
  assert.equal(exported.armorClass, 13);

  // Normalizing back into character sheet keeps armorClass as null so stats remain dynamic
  const restored = normalizeCharacterData(exported);
  assert.equal(restored.armorClass, null);
  assert.equal(getAC(restored), 13);

  // If CON increases to 16 (+3), AC dynamically increases to 14
  restored.abilityScores['ТЕЛ'] = 16;
  assert.equal(getAC(restored), 14);

  // When manual override is explicitly specified (e.g. magic item / house rule)
  kroug.armorClass = 15;
  const manualExported = serializeCharacterForExport(kroug);
  assert.equal(manualExported.armorClass, 15);
  assert.equal(manualExported.calculatedAC, 13);

  const restoredManual = normalizeCharacterData(manualExported);
  assert.equal(restoredManual.armorClass, 15);
});

test('AC Engine (2014 RAW): All 12 PHB armors with positive, zero, and negative DEX (sheet + wizard parity)', () => {
  const cases: Array<{ name: string; type: 'light' | 'medium' | 'heavy'; base: number }> = [
    { name: 'Стеганый доспех', type: 'light', base: 11 },
    { name: 'Кожаный доспех', type: 'light', base: 11 },
    { name: 'Проклепанный кожаный доспех', type: 'light', base: 12 },
    { name: 'Шкурный доспех', type: 'medium', base: 12 },
    { name: 'Кольчужная рубаха', type: 'medium', base: 13 },
    { name: 'Чешуйчатый доспех', type: 'medium', base: 14 },
    { name: 'Кираса', type: 'medium', base: 14 },
    { name: 'Полулаты', type: 'medium', base: 15 },
    { name: 'Колечный доспех', type: 'heavy', base: 14 },
    { name: 'Кольчуга', type: 'heavy', base: 16 },
    { name: 'Наборный доспех', type: 'heavy', base: 17 },
    { name: 'Латы', type: 'heavy', base: 18 },
  ];

  const dexScores = [6, 8, 10, 14, 16, 20]; // mods: -2, -1, 0, +2, +3, +5
  for (const armor of cases) {
    for (const dex of dexScores) {
      const dexMod = Math.floor((dex - 10) / 2);
      const expected =
        armor.type === 'light'
          ? armor.base + dexMod
          : armor.type === 'medium'
          ? armor.base + Math.min(2, dexMod)
          : armor.base;

      const c = createDefaultCharacter();
      c.abilityScores['ЛОВ'] = dex;
      c.equippedArmor = armor.name;

      assert.equal(getCalculatedAC(c), expected, `getCalculatedAC failed for ${armor.name} @ DEX ${dex}`);
      assert.equal(
        calculateWizardAC('Воин', armor.name, false, dexMod, 0, 0),
        expected,
        `calculateWizardAC failed for ${armor.name} @ DEX ${dex}`
      );
    }
  }
});

test('AC Engine (2014 RAW): Thri-kreen compendium spelling (Три-крин) & ё/case armor names', () => {
  const thri = createDefaultCharacter();
  thri.race = 'Три-крин'; // exact name from dnd-shared/data/races-core.json
  thri.abilityScores['ЛОВ'] = 16; // +3
  assert.equal(getCalculatedAC(thri), 16);
  assert.equal(calculateWizardAC('Воин', '', false, 3, 0, 0, { raceName: 'Три-крин' }), 16);
  assert.ok(getAvailableArmorModes(thri).some(m => m.key === 'unarmored:thrikreen'));

  // Armor with ё and aliases
  const c1 = createDefaultCharacter();
  c1.abilityScores['ЛОВ'] = 14; // +2
  c1.equippedArmor = 'Проклёпанный кожаный доспех';
  assert.equal(getCalculatedAC(c1), 14);

  const c2 = createDefaultCharacter();
  c2.abilityScores['ЛОВ'] = 14;
  c2.equippedArmor = 'Кожаная броня';
  assert.equal(getCalculatedAC(c2), 13);

  // Shield must NEVER resolve as body armor
  assert.equal(resolveArmorByName('Щит'), null);
  assert.equal(resolveArmorByName('Shield'), null);
  const c3 = createDefaultCharacter();
  c3.equippedArmor = 'Щит';
  assert.equal(getCalculatedAC(c3), 10);
});

test('AC Engine (2014 RAW): Monk + Shield + Natural Armor value-collision bug', () => {
  // Lizardfolk Monk: 10+2+3 = 15 === 13+2 = 15
  const lizMonk = createDefaultCharacter();
  lizMonk.race = 'Людоящер';
  lizMonk.className = 'Монах';
  lizMonk.abilityScores['ЛОВ'] = 14; // +2
  lizMonk.abilityScores['МДР'] = 16; // +3
  lizMonk.equippedShield = true;
  assert.equal(getCalculatedAC(lizMonk), 17); // 13 + 2 (Lizardfolk) + 2 (shield)

  // Tortle Monk: 10+3+4 = 17 === 17
  const tortleMonk = createDefaultCharacter();
  tortleMonk.race = 'Тортл';
  tortleMonk.className = 'Монах';
  tortleMonk.abilityScores['ЛОВ'] = 16; // +3
  tortleMonk.abilityScores['МДР'] = 18; // +4
  tortleMonk.equippedShield = true;
  assert.equal(getCalculatedAC(tortleMonk), 19); // 17 (Tortle) + 2 (shield)

  // Explicit unarmored:monk with shield falls back to Tortle 17 + 2 = 19
  tortleMonk.equippedArmor = 'unarmored:monk';
  assert.equal(getCalculatedAC(tortleMonk), 19);
});

test('AC Engine (2014 RAW): Tortle & Lizardfolk/Loxodon/Locathah with worn armor + wizard race/class max', () => {
  // Tortle cannot wear armor: stays 17 even if armor string is present
  const tortle = createDefaultCharacter();
  tortle.race = 'Тортл';
  tortle.abilityScores['ЛОВ'] = 10;
  tortle.equippedArmor = 'Кожаный доспех';
  assert.equal(getCalculatedAC(tortle), 17);
  assert.equal(calculateWizardAC('Воин', 'Кольчуга', false, 0, 0, 0, { raceName: 'Тортл' }), 17);

  // Lizardfolk in Leather Armor (11+3=14 < natural 13+3=16) uses natural 16
  const lizard = createDefaultCharacter();
  lizard.race = 'Людоящер';
  lizard.abilityScores['ЛОВ'] = 16; // +3
  lizard.equippedArmor = 'Кожаный доспех';
  assert.equal(getCalculatedAC(lizard), 16);
  assert.equal(calculateWizardAC('Следопыт', 'Кожаный доспех', false, 3, 0, 0, { raceName: 'Людоящер' }), 16);

  // Wizard picks highest of race vs class unarmored formula
  assert.equal(calculateWizardAC('Варвар', '', false, 2, 4, 0, { raceName: 'Людоящер' }), 16); // Barb 10+2+4=16 > Liz 15
  assert.equal(calculateWizardAC('Монах', '', false, 3, 0, 3, { raceName: 'Локата' }), 16); // Monk 10+3+3=16 > Loc 15
  assert.equal(calculateWizardAC('Чародей', '', false, 2, 0, 0, { raceName: 'Локата', isDraconicSorcerer: true }), 15); // Draconic 13+2 > Loc 12+2
});

test('AC Engine (2014 RAW): Shields (single shield, mainHand shield, Monk, 2H grip toggle)', () => {
  // Double shield (mainHand + offHand) grants only +2 (not +4)
  let c = createDefaultCharacter();
  c.abilityScores['ЛОВ'] = 10;
  c = equipItem(c, 'mainHand', { id: 'main-shield', name: 'Щит', slot: 'mainHand', isShield: true, bonusAC: 2 });
  c = equipItem(c, 'offHand', { id: 'off-shield', name: 'Щит', slot: 'offHand', isShield: true, bonusAC: 2 });
  assert.equal(getCalculatedAC(c), 12);

  // Monk with shield in mainHand loses Unarmored Defense
  let monk = createDefaultCharacter();
  monk.className = 'Монах';
  monk.abilityScores['ЛОВ'] = 16; // +3
  monk.abilityScores['МДР'] = 16; // +3
  monk = equipItem(monk, 'mainHand', { id: 'main-shield', name: 'Щит', slot: 'mainHand', isShield: true, bonusAC: 2 });
  assert.equal(monk.equippedShield, true);
  assert.equal(getCalculatedAC(monk), 15); // 10 + 3 + 2, NOT 18

  // Unequipping mainHand shield restores Monk Unarmored Defense
  monk = unequipItem(monk, 'mainHand');
  assert.equal(monk.equippedShield, false);
  assert.equal(getCalculatedAC(monk), 16); // 10 + 3 + 3

  // Versatile weapon switched to 2H grip clears offHand AND equippedShield
  let fighter = createDefaultCharacter();
  fighter.abilityScores['ЛОВ'] = 10;
  fighter = equipItem(fighter, 'mainHand', { id: 'w1', name: 'Длинный меч', slot: 'mainHand' });
  fighter = equipItem(fighter, 'offHand', { id: 'off-shield', name: 'Щит', slot: 'offHand', isShield: true, bonusAC: 2 });
  assert.equal(getCalculatedAC(fighter), 12);
  fighter = toggleMainHandGrip(fighter);
  assert.equal(fighter.equippedShield, false);
  assert.equal(getCalculatedAC(fighter), 10);
});

test('AC Engine (2014 RAW): Magic items (Bracers of Defense, Robe of the Archmagi, duplicate Ring of Protection)', () => {
  // Bracers of Defense: +2 ONLY without armor and shield
  let c = createDefaultCharacter();
  c.abilityScores['ЛОВ'] = 14; // +2
  c = equipItem(c, 'gloves', { id: 'gloves-preset-1', name: 'Наручи защиты', slot: 'gloves', bonusAC: 2 });
  assert.equal(getCalculatedAC(c), 14); // 10 + 2 + 2

  // With Robe of the Archmagi (NOT armor): Bracers still apply!
  c = equipItem(c, 'armor', { id: 'armor-archmage', name: 'Мантия архимага', slot: 'armor', bonusAC: 15 });
  assert.equal(getCalculatedAC(c), 19); // 15 + 2 + 2

  // Defense fighting style does NOT apply to Robe of the Archmagi
  c.traitsList = [{ id: 'def', name: 'Боевой стиль: Оборона', source: 'Воин', summary: '' }];
  assert.equal(getCalculatedAC(c), 19);

  // With Plate Armor: Bracers stop working, Defense applies
  c = equipItem(c, 'armor', { id: 'a1', name: 'Латы', slot: 'armor', bonusAC: 18 });
  assert.equal(getCalculatedAC(c), 19); // 18 + 1 (Defense), NO +2 from Bracers

  // With Shield while unarmored: Bracers stop working
  c = unequipItem(c, 'armor');
  c = equipItem(c, 'offHand', { id: 's1', name: 'Щит', slot: 'offHand', isShield: true, bonusAC: 2 });
  assert.equal(getCalculatedAC(c), 14); // 10 + 2 + 2 (shield), NO +2 from Bracers

  // Two Rings of Protection do NOT stack (DMG attunement rule)
  let r = createDefaultCharacter();
  r.abilityScores['ЛОВ'] = 10;
  r = equipItem(r, 'ring1', { id: 'ring1-preset-0', name: 'Кольцо защиты', slot: 'ring1', effects: [{ id: '1', type: 'ac', value: 1 }] });
  r = equipItem(r, 'ring2', { id: 'ring2-preset-0', name: 'Кольцо защиты', slot: 'ring2', effects: [{ id: '2', type: 'ac', value: 1 }] });
  assert.equal(getCalculatedAC(r), 11); // +1 only, NOT +2

  // Ring of Protection + Cloak of Protection DO stack
  r = equipItem(r, 'cloak', { id: 'cloak-preset-0', name: 'Плащ защиты', slot: 'cloak', effects: [{ id: '3', type: 'ac', value: 1 }] });
  assert.equal(getCalculatedAC(r), 12);
});

test('AC Engine (2014 RAW): False-positive trait traps (Oath of Glory, Simic Hybrid L1 vs L5)', () => {
  // Paladin Oath of Glory "Блестящая оборона" must NOT trigger Defense Fighting Style
  const paladin = createDefaultCharacter();
  paladin.className = 'Паладин';
  paladin.subclass = 'Клятва славы';
  paladin.equippedArmor = 'Латы';
  paladin.traitsList = [{ id: '1', name: 'Блестящая оборона', source: 'Подкласс', summary: '' }];
  assert.equal(getCalculatedAC(paladin), 18);

  // Simic Hybrid L1 with full Животное усиление description in featuresTraits must NOT get Carapace +1
  const simicL1 = createDefaultCharacter();
  simicL1.race = 'Гибрид Симиков';
  simicL1.level = 1;
  simicL1.abilityScores['ЛОВ'] = 14; // +2
  simicL1.traitsList = [{ id: 't1', name: 'Животное усиление', source: 'Гибрид Симиков', summary: '', description: 'На 5-м уровне: • Панцирь.' }];
  simicL1.featuresTraits = '[Гибрид Симиков] Животное усиление: На 5-м уровне: • Панцирь.';
  assert.equal(getCalculatedAC(simicL1), 12);

  // Simic Hybrid L5 WITH Carapace trait gets +1 in unarmored, explicit unarmored:*, light, medium; NOT in heavy
  const simicL5 = createDefaultCharacter();
  simicL5.race = 'Гибрид Симиков';
  simicL5.level = 5;
  simicL5.abilityScores['ЛОВ'] = 14; // +2
  simicL5.traitsList = [{ id: 't2', name: 'Панцирь', source: 'Гибрид Симиков', summary: '+1 КД' }];
  assert.equal(getCalculatedAC(simicL5), 13);
  simicL5.equippedArmor = 'unarmored:standard';
  assert.equal(getCalculatedAC(simicL5), 13);
  simicL5.equippedArmor = 'Кираса';
  assert.equal(getCalculatedAC(simicL5), 17); // 14 + 2 + 1
  simicL5.equippedArmor = 'Латы';
  assert.equal(getCalculatedAC(simicL5), 18); // Heavy armor disables Carapace
});

test('AC Engine (2014 RAW): Compendium feats & subclass passives (Medium Armor Master, Dual Wielder, Dragon Hide, Soul of the Forge)', () => {
  // Medium Armor Master: max DEX +3 in medium armor
  const mam = createDefaultCharacter();
  mam.abilityScores['ЛОВ'] = 16; // +3
  mam.equippedArmor = 'Полулаты';
  mam.traitsList = [{ id: '1', name: 'Черта: Мастер средних доспехов', source: 'Черта', summary: '' }];
  assert.equal(getCalculatedAC(mam), 18); // 15 + 3

  // Dual Wielder: +1 AC only with two separate melee weapons
  let dw = createDefaultCharacter();
  dw.abilityScores['ЛОВ'] = 14; // +2
  dw.traitsList = [{ id: '1', name: 'Черта: Использование двух оружий', source: 'Черта', summary: '' }];
  dw = equipItem(dw, 'mainHand', { id: 'w1', name: 'Длинный меч', slot: 'mainHand' });
  assert.equal(getCalculatedAC(dw), 12); // Only 1 weapon -> no bonus
  dw = equipItem(dw, 'offHand', { id: 'w2', name: 'Короткий меч', slot: 'offHand' });
  assert.equal(getCalculatedAC(dw), 13); // 2 melee weapons -> +1
  dw = equipItem(dw, 'offHand', { id: 't1', name: 'Факел', slot: 'offHand' });
  assert.equal(getCalculatedAC(dw), 12); // Torch is not a melee weapon -> no bonus
  dw = equipItem(dw, 'offHand', { id: 'r1', name: 'Ручной арбалет', slot: 'offHand' });
  assert.equal(getCalculatedAC(dw), 12); // Ranged weapon -> no bonus

  // Dragon Hide: 13 + DEX unarmored (allows shield)
  const dh = createDefaultCharacter();
  dh.race = 'Драконорождённый';
  dh.abilityScores['ЛОВ'] = 14; // +2
  dh.traitsList = [{ id: '1', name: 'Черта: Драконья шкура', source: 'Черта', summary: '' }];
  assert.equal(getCalculatedAC(dh), 15);
  dh.equippedShield = true;
  assert.equal(getCalculatedAC(dh), 17);

  // Forge Cleric L6 Soul of the Forge: +1 in heavy armor only
  const forge = createDefaultCharacter();
  forge.className = 'Жрец';
  forge.subclass = 'Домен Кузни';
  forge.level = 6;
  forge.equippedArmor = 'Латы';
  assert.equal(getCalculatedAC(forge), 19); // 18 + 1
  forge.equippedArmor = 'Кираса';
  assert.equal(getCalculatedAC(forge), 14); // Medium armor -> no Soul of the Forge bonus
  forge.level = 5;
  forge.equippedArmor = 'Латы';
  assert.equal(getCalculatedAC(forge), 18); // Below level 6 -> no bonus
});
