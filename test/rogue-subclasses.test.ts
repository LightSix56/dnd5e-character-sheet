import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getSubclassesForClass } from '../src/data/compendium/classes';
import {
  getClassFeaturesForLevel,
  getSpellSlotsForClassLevel,
  getNewCantripsGainedForLevel,
  getNewSpellsLearnedForLevel,
  isClassASILevel,
} from '../src/data/compendium/class-progression';

describe('Rogue (Плут) Subclasses & Progression', () => {
  describe('Batch 1: Core PHB Subclasses (Thief, Assassin, Arcane Trickster)', () => {
    const subclasses = getSubclassesForClass('Плут');

    it('contains Thief (Вор) with active milestone features at levels 3 and 9', () => {
      const thief = subclasses.find(s => s.name === 'Вор' || s.nameEn === 'Thief');
      assert.ok(thief, 'Thief subclass must exist');
      const featureLevels = (thief.features || []).map(f => f.level);
      assert.ok(featureLevels.includes(3), 'Must have Level 3 features');
      assert.ok(featureLevels.includes(9), 'Must have Level 9 features');

      const names = (thief.features || []).map(f => f.name);
      assert.ok(names.some(n => n.includes('Быстрые руки')), 'Must have Быстрые руки');
      assert.ok(names.some(n => n.includes('Форточник') || n.includes('Второе дыхание карманника')), 'Must have Second-Story Work');
      assert.ok(names.some(n => n.includes('Высокая скрытность') || n.includes('Бесшумные шаги')), 'Must have Supreme Sneak');
    });

    it('contains Assassin (Убийца) with active milestone features at levels 3 and 9', () => {
      const assassin = subclasses.find(s => s.name === 'Убийца' || s.nameEn === 'Assassin');
      assert.ok(assassin, 'Assassin subclass must exist');
      const featureLevels = (assassin.features || []).map(f => f.level);
      assert.ok(featureLevels.includes(3), 'Must have Level 3 features');
      assert.ok(featureLevels.includes(9), 'Must have Level 9 features');

      const names = (assassin.features || []).map(f => f.name);
      assert.ok(names.some(n => n.includes('Ликвидация')), 'Must have Ликвидация');
      assert.ok(names.some(n => n.includes('Дополнительные владения') || n.includes('Бонусные владения')), 'Must have bonus proficiencies');
      assert.ok(names.some(n => n.includes('Мастер проникновения') || n.includes('Инфильтрация')), 'Must have Infiltration Expertise');
    });

    it('contains Arcane Trickster (Мистический ловкач) with spellcasting and active features at levels 3 and 9', () => {
      const trickster = subclasses.find(s => s.name === 'Мистический ловкач' || s.nameEn === 'Arcane Trickster');
      assert.ok(trickster, 'Arcane Trickster subclass must exist');
      const featureLevels = (trickster.features || []).map(f => f.level);
      assert.ok(featureLevels.includes(3), 'Must have Level 3 features');
      assert.ok(featureLevels.includes(9), 'Must have Level 9 features');

      const names = (trickster.features || []).map(f => f.name);
      assert.ok(names.some(n => n.includes('Использование заклинаний')), 'Must have spellcasting');
      assert.ok(names.some(n => n.includes('Улучшенная волшебная рука') || n.includes('Ловкость рук волшебной рукой')), 'Must have Mage Hand Legerdemain');
      assert.ok(names.some(n => n.includes('Магическая засада')), 'Must have Magical Ambush');
    });

    it('Arcane Trickster progression grants 1/3 caster spell slots and cantrips', () => {
      // Level 3: 3 cantrips (including Mage Hand), 3 spells known, 2 1st-level slots
      assert.strictEqual(getNewCantripsGainedForLevel('Плут', 'Мистический ловкач', 3), 3);
      assert.strictEqual(getNewSpellsLearnedForLevel('Плут', 'Мистический ловкач', 3), 3);
      const slots3 = getSpellSlotsForClassLevel('Плут', 3, 'Мистический ловкач');
      assert.deepStrictEqual(slots3, { 1: 2 });

      // Level 4: 1 new spell learned
      assert.strictEqual(getNewSpellsLearnedForLevel('Плут', 'Мистический ловкач', 4), 1);
      const slots4 = getSpellSlotsForClassLevel('Плут', 4, 'Мистический ловкач');
      assert.deepStrictEqual(slots4, { 1: 3 });

      // Level 7: unlocks 2nd-circle spells
      const slots7 = getSpellSlotsForClassLevel('Плут', 7, 'Мистический ловкач');
      assert.deepStrictEqual(slots7, { 1: 4, 2: 2 });

      // Level 10: gains 4th cantrip
      assert.strictEqual(getNewCantripsGainedForLevel('Плут', 'Мистический ловкач', 10), 1);
    });

    it('Arcane Trickster automatically gets Mage Hand (Волшебная рука) at level 3', async () => {
      const { getAutoGrantedSpellsForLevel } = await import('../src/data/compendium/auto-spells-engine');
      const mockChar = {
        name: 'Trickster Test',
        className: 'Плут',
        level: 2,
        subclass: 'Мистический ловкач',
      } as any;
      const granted = getAutoGrantedSpellsForLevel(mockChar, 3, 'Мистический ловкач');
      assert.ok(
        granted.some(s => s.name === 'Волшебная рука' && s.level === 0),
        'Must auto-grant Волшебная рука at level 3'
      );
    });

    it('Rogue has active ASIs at levels 4, 8, and 10 (L1-10)', () => {
      const asiLevels = [4, 8, 10];
      for (let lvl = 1; lvl <= 10; lvl++) {
        assert.strictEqual(
          isClassASILevel('Плут', lvl),
          asiLevels.includes(lvl),
          `Level ${lvl} ASI mismatch for Rogue`
        );
      }
    });
  });

  describe('Batch 2: XGtE / SCAG Subclasses (Swashbuckler, Mastermind, Scout)', () => {
    const subclasses = getSubclassesForClass('Плут');

    it('contains Swashbuckler (Дуэлянт) with active milestone features at levels 3 and 9', () => {
      const swashbuckler = subclasses.find(
        s => s.name.includes('Головорез') || s.nameEn === 'Swashbuckler' || s.name.includes('Дуэлянт')
      );
      assert.ok(swashbuckler, 'Swashbuckler subclass must exist');
      const featureLevels = (swashbuckler.features || []).map(f => f.level);
      assert.ok(featureLevels.includes(3), 'Must have Level 3 features');
      assert.ok(featureLevels.includes(9), 'Must have Level 9 features');

      const names = (swashbuckler.features || []).map(f => f.name);
      assert.ok(names.some(n => n.includes('Ловкое маневрирование') || n.includes('Дерзкая удаль')), 'Must have Fancy Footwork');
      assert.ok(names.some(n => n.includes('Лихая удаль') || n.includes('Удалая храбрость')), 'Must have Rakish Audacity');
      assert.ok(names.some(n => n.includes('Щегольство') || n.includes('Панаш')), 'Must have Panache');
    });

    it('contains Mastermind (Комбинатор) with active milestone features at levels 3 and 9', () => {
      const mastermind = subclasses.find(
        s => s.name === 'Мастер интриг' || s.name === 'Комбинатор' || s.nameEn === 'Mastermind'
      );
      assert.ok(mastermind, 'Mastermind subclass must exist');
      const featureLevels = (mastermind.features || []).map(f => f.level);
      assert.ok(featureLevels.includes(3), 'Must have Level 3 features');
      assert.ok(featureLevels.includes(9), 'Must have Level 9 features');

      const names = (mastermind.features || []).map(f => f.name);
      assert.ok(names.some(n => n.includes('Интриган') || n.includes('Мастер интриг')), 'Must have Master of Intrigue');
      assert.ok(names.some(n => n.includes('Мастер тактики')), 'Must have Master of Tactics');
      assert.ok(names.some(n => n.includes('Проницательный манипулятор')), 'Must have Insightful Manipulator');
    });

    it('contains Scout (Скаут) with active milestone features at levels 3 and 9', () => {
      const scout = subclasses.find(s => s.name === 'Скаут' || s.nameEn === 'Scout');
      assert.ok(scout, 'Scout subclass must exist');
      const featureLevels = (scout.features || []).map(f => f.level);
      assert.ok(featureLevels.includes(3), 'Must have Level 3 features');
      assert.ok(featureLevels.includes(9), 'Must have Level 9 features');

      const names = (scout.features || []).map(f => f.name);
      assert.ok(names.some(n => n.includes('Выживальщик') || n.includes('Мастер выживания')), 'Must have Survivalist');
      assert.ok(names.some(n => n.includes('Зачинщик') || n.includes('Застрельщик')), 'Must have Skirmisher');
      assert.ok(names.some(n => n.includes('Превосходная мобильность')), 'Must have Superior Mobility');
    });
  });

  describe('Batch 3: Specialized / TCoE Subclasses (Inquisitive, Phantom, Soulknife)', () => {
    const subclasses = getSubclassesForClass('Плут');

    it('contains Inquisitive (Сыщик) with active milestone features at levels 3 and 9', () => {
      const inquisitive = subclasses.find(
        s => s.name === 'Сыщик' || s.nameEn === 'Inquisitive'
      );
      assert.ok(inquisitive, 'Inquisitive subclass must exist');
      const featureLevels = (inquisitive.features || []).map(f => f.level);
      assert.ok(featureLevels.includes(3), 'Must have Level 3 features');
      assert.ok(featureLevels.includes(9), 'Must have Level 9 features');

      const names = (inquisitive.features || []).map(f => f.name);
      assert.ok(names.some(n => n.includes('Проницательный бой')), 'Must have Insightful Fighting');
      assert.ok(names.some(n => n.includes('Слух на обман') || n.includes('Внимательный взгляд')), 'Must have Ear for Deceit');
      assert.ok(names.some(n => n.includes('Неторопливый взгляд') || n.includes('Верный глаз')), 'Must have Steady Eye');
    });

    it('contains Phantom (Фантом) with active milestone features at levels 3 and 9', () => {
      const phantom = subclasses.find(s => s.name === 'Фантом' || s.nameEn === 'Phantom');
      assert.ok(phantom, 'Phantom subclass must exist');
      const featureLevels = (phantom.features || []).map(f => f.level);
      assert.ok(featureLevels.includes(3), 'Must have Level 3 features');
      assert.ok(featureLevels.includes(9), 'Must have Level 9 features');

      const names = (phantom.features || []).map(f => f.name);
      assert.ok(names.some(n => n.includes('Шёпот мёртвых') || n.includes('Шёпоты мертвецов')), 'Must have Whispers of the Dead');
      assert.ok(names.some(n => n.includes('Могильные вопли') || n.includes('Загробные вопли')), 'Must have Wails from the Grave');
      assert.ok(names.some(n => n.includes('Частица души усопшего') || n.includes('Жетоны душ')), 'Must have Tokens of the Departed');
    });

    it('contains Soulknife (Клинок души) with active milestone features at levels 3 and 9', () => {
      const soulknife = subclasses.find(
        s => s.name === 'Клинок души' || s.nameEn === 'Soulknife'
      );
      assert.ok(soulknife, 'Soulknife subclass must exist');
      const featureLevels = (soulknife.features || []).map(f => f.level);
      assert.ok(featureLevels.includes(3), 'Must have Level 3 features');
      assert.ok(featureLevels.includes(9), 'Must have Level 9 features');

      const names = (soulknife.features || []).map(f => f.name);
      assert.ok(names.some(n => n.includes('Псионическая сила') || n.includes('Псионические клинки') || n.includes('Психические клинки')), 'Must have Psionic Power / Psychic Blades');
      assert.ok(names.some(n => n.includes('Поражающие душу клинки') || n.includes('Клинки души') || n.includes('Телепортация')), 'Must have Soul Blades');
    });
  });

  describe('Comprehensive Verification across all 9 Rogue Subclasses', () => {
    const subclasses = getSubclassesForClass('Плут');

    it('has exactly 9 official Rogue subclasses from dnd.su', () => {
      assert.strictEqual(subclasses.length, 9, `Expected 9 subclasses, got ${subclasses.length}`);
    });

    it('every subclass has features for active milestone levels [3, 9]', () => {
      const milestones = [3, 9];
      for (const sub of subclasses) {
        const levels = new Set((sub.features || []).map(f => f.level));
        for (const m of milestones) {
          assert.ok(
            levels.has(m),
            `Subclass "${sub.name}" (${sub.nameEn}) is missing level ${m} feature`
          );
        }
      }
    });

    it('can resolve features for active levels 1 to 10 for any Rogue subclass', () => {
      for (const sub of subclasses) {
        for (let lvl = 1; lvl <= 10; lvl++) {
          const classFeats = getClassFeaturesForLevel('Плут', lvl);
          assert.ok(Array.isArray(classFeats), `Failed getting class features for level ${lvl}`);
          const subFeats = (sub.features || []).filter(f => f.level === lvl);
          if ([3, 9].includes(lvl)) {
            assert.ok(subFeats.length > 0, `Subclass ${sub.name} must have features at level ${lvl}`);
          }
        }
      }
    });
  });
});


