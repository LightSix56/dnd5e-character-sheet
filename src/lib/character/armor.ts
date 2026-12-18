// Armor Class & Effective Speed Engine (D&D 5e 2014 RAW)

import { findWeaponByName } from '@/data/dnd-weapons';
import { hasFeat, hasTrait, isClass, isRace, isSubclass } from '../canonical-ids';
import { formatModifier, getCharacterExhaustionLevel, getModifier } from './stats';
import type { ArmorCategoryType, ArmorModeOption, CharacterData } from './types';

export { calculateWizardAC } from '../ac-calculator';

export const ARMOR_AC_MAP: Record<string, { baseAC: number; type: ArmorCategoryType; maxDex?: number }> = {
  'Стеганый доспех': { baseAC: 11, type: 'light' },
  'Кожаный доспех': { baseAC: 11, type: 'light' },
  'Кожаная броня': { baseAC: 11, type: 'light' },
  'Проклепанный кожаный доспех': { baseAC: 12, type: 'light' },
  'Проклепанная кожа': { baseAC: 12, type: 'light' },
  'Шкурный доспех': { baseAC: 12, type: 'medium', maxDex: 2 },
  'Кольчужная рубаха': { baseAC: 13, type: 'medium', maxDex: 2 },
  'Чешуйчатый доспех': { baseAC: 14, type: 'medium', maxDex: 2 },
  'Кираса': { baseAC: 14, type: 'medium', maxDex: 2 },
  'Полулаты': { baseAC: 15, type: 'medium', maxDex: 2 },
  'Колечный доспех': { baseAC: 14, type: 'heavy' },
  'Кольчуга': { baseAC: 16, type: 'heavy' },
  'Наборный доспех': { baseAC: 17, type: 'heavy' },
  'Латы': { baseAC: 18, type: 'heavy' },
  'Мантия архимага': { baseAC: 15, type: 'robe' },
  'Robe of the Archmagi': { baseAC: 15, type: 'robe' },
  'Щит': { baseAC: 2, type: 'shield' },
  'Padded Armor': { baseAC: 11, type: 'light' },
  'Leather Armor': { baseAC: 11, type: 'light' },
  'Studded Leather Armor': { baseAC: 12, type: 'light' },
  'Hide Armor': { baseAC: 12, type: 'medium', maxDex: 2 },
  'Chain Shirt': { baseAC: 13, type: 'medium', maxDex: 2 },
  'Scale Mail': { baseAC: 14, type: 'medium', maxDex: 2 },
  'Breastplate': { baseAC: 14, type: 'medium', maxDex: 2 },
  'Half Plate Armor': { baseAC: 15, type: 'medium', maxDex: 2 },
  'Half Plate': { baseAC: 15, type: 'medium', maxDex: 2 },
  'Ring Mail': { baseAC: 14, type: 'heavy' },
  'Chain Mail': { baseAC: 16, type: 'heavy' },
  'Splint Armor': { baseAC: 17, type: 'heavy' },
  'Plate Armor': { baseAC: 18, type: 'heavy' },
  'Shield': { baseAC: 2, type: 'shield' },
};

type ArmorStats = { baseAC: number; type: ArmorCategoryType; maxDex?: number };

function normAcKey(s: string): string {
  return s.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');
}

const ARMOR_AC_NORMALIZED_MAP: Record<string, ArmorStats> = Object.fromEntries(
  Object.entries(ARMOR_AC_MAP).map(([k, v]) => [normAcKey(k), v])
);

/**
 * Доспех по названию. Понимает регистр, ё/е и магический вариант с суффиксом «+N» («Кольчуга +1»).
 * Щиты намеренно не возвращаются как нательный доспех.
 */
export function resolveArmorByName(name: string): { armor: ArmorStats; magicBonus: number } | null {
  const key = normAcKey(name);
  if (!key) return null;
  const exact = ARMOR_AC_NORMALIZED_MAP[key];
  if (exact) {
    if (exact.type === 'shield') return null;
    return { armor: exact, magicBonus: 0 };
  }
  const m = key.match(/^(.+?)\s*\+\s*(\d+)$/);
  if (!m) return null;
  const base = ARMOR_AC_NORMALIZED_MAP[m[1].trim()];
  if (!base || base.type === 'shield') return null;
  return { armor: base, magicBonus: Number(m[2]) };
}

function isBracersOfDefense(name: string): boolean {
  const n = normAcKey(name);
  return n.includes('наручи защиты') || n.includes('bracers of defense');
}

function getUniqueAttunementAcItemKey(name: string): string | null {
  const n = normAcKey(name);
  if (n.includes('кольцо защиты') || n.includes('ring of protection')) return 'ring_of_protection';
  if (n.includes('плащ защиты') || n.includes('cloak of protection')) return 'cloak_of_protection';
  if (n.includes('наручи защиты') || n.includes('bracers of defense')) return 'bracers_of_defense';
  return null;
}

function isMeleeWeaponForDualWielder(item: { name: string; isShield?: boolean; twoHanded?: boolean; twoHandGrip?: boolean }): boolean {
  if (item.isShield) return false;
  const n = normAcKey(item.name);
  if (!n || n.includes('факел') || n.includes('torch') || n.includes('фонар') || n.includes('lantern')) {
    return false;
  }
  const def = findWeaponByName(item.name);
  if (def) {
    return !def.category.toLowerCase().includes('дальнобой');
  }
  if (/лук|арбалет|праща|духов[а-я]*\s+труб|bow|crossbow|sling|blowgun/i.test(n)) {
    return false;
  }
  return true;
}

function detectAcFeatures(char: CharacterData) {
  const isWarforged =
    isRace(char, 'warforged') ||
    hasTrait(char, 'integrated-protection');

  // Боевой стиль «Оборона» (не путать с «Блестящая оборона» паладина Клятвы славы и «Unarmored Defense»)
  const hasDefenseStyle = hasTrait(char, 'fighting-style-defense');

  // Гибрид Симиков: Панцирь выбирается на 5 уровне (не срабатывать на описание «Животное усиление» на 1 ур.)
  const isSimic = isRace(char, 'simic-hybrid');
  const hasSimicCarapace = isSimic && hasTrait(char, 'simic-carapace');

  const hasMediumArmorMaster = hasFeat(char, 'medium-armor-master');
  const hasDualWielder = hasFeat(char, 'dual-wielder');
  const hasDragonHide = hasFeat(char, 'dragon-hide');

  const hasSoulOfTheForge =
    hasTrait(char, 'soul-of-the-forge') ||
    (isClass(char, 'cleric') && isSubclass(char, 'forge') && (char.level || 1) >= 6);

  const isBarbarian = isClass(char, 'barbarian') || isClass(char, 'alt-barbarian');
  const isMonk = isClass(char, 'monk');
  const isDraconicSorcerer = isClass(char, 'sorcerer') && isSubclass(char, 'draconic');

  const isTortle = isRace(char, 'tortle') || hasTrait(char, 'natural-armor-tortle');
  const isThrikreen = isRace(char, 'thri-kreen');
  const isLizardfolk = isRace(char, 'lizardfolk');
  const isLoxodon = isRace(char, 'loxodon');
  const isAutognome = isRace(char, 'autognome');
  const isLocathah = isRace(char, 'locathah');

  return {
    isWarforged,
    hasDefenseStyle,
    hasSimicCarapace,
    hasMediumArmorMaster,
    hasDualWielder,
    hasDragonHide,
    hasSoulOfTheForge,
    isBarbarian,
    isMonk,
    isDraconicSorcerer,
    isTortle,
    isThrikreen,
    isLizardfolk,
    isLoxodon,
    isAutognome,
    isLocathah,
  };
}

export function getCalculatedAC(char: CharacterData): number {
  const dexMod = getModifier(char, 'ЛОВ');
  const conMod = getModifier(char, 'ТЕЛ');
  const wisMod = getModifier(char, 'МДР');

  const f = detectAcFeatures(char);
  const warforgedBonus = f.isWarforged ? 1 : 0;

  const equipped = (char.equippedArmor || '').trim();
  const resolvedArmor = equipped ? resolveArmorByName(equipped) : null;
  const isRobeOfArchmagi = resolvedArmor?.armor.type === 'robe';
  // Тортл по правилам 2014 не может носить доспехи; Мантия архимага также не считается доспехом.
  const isWearingStandardArmor = Boolean(
    resolvedArmor &&
    !isRobeOfArchmagi &&
    !f.isTortle
  );

  // Щит: правило D&D 5e — бонус даёт максимум ОДИН щит (даже если надеть щиты в обе руки).
  const mainShield = char.equippedSlots?.mainHand?.isShield ? char.equippedSlots.mainHand : undefined;
  const offShield = char.equippedSlots?.offHand?.isShield ? char.equippedSlots.offHand : undefined;
  const hasShield = Boolean(char.equippedShield || mainShield || offShield);

  let shieldMagicBonus = 0;
  if (hasShield) {
    for (const sh of [mainShield, offShield]) {
      if (!sh) continue;
      const hasAcEff = Boolean(sh.effects?.some((e: any) => e && e.type === 'ac'));
      if (hasAcEff) continue; // Бонус придёт через effects ниже
      if (typeof sh.bonusAC === 'number' && sh.bonusAC > 2) {
        shieldMagicBonus = Math.max(shieldMagicBonus, sh.bonusAC - 2);
      } else {
        const m = normAcKey(sh.name).match(/\+\s*(\d+)$/);
        if (m) {
          shieldMagicBonus = Math.max(shieldMagicBonus, Number(m[1]));
        }
      }
    }
  }
  const shieldBonus = hasShield ? 2 + shieldMagicBonus : 0;

  // Черта «Использование двух оружий»: +1 КД, когда в каждой руке отдельное рукопашное оружие
  const mainItem = char.equippedSlots?.mainHand;
  const offItem = char.equippedSlots?.offHand;
  const dualWielderBonus =
    f.hasDualWielder &&
    mainItem &&
    offItem &&
    !mainItem.twoHanded &&
    !mainItem.twoHandGrip &&
    isMeleeWeaponForDualWielder(mainItem) &&
    isMeleeWeaponForDualWielder(offItem)
      ? 1
      : 0;

  // Бонусы аксессуаров и магических предметов (с учётом условий Наручей защиты и запрета дублирования настройки)
  let accessoryAcBonus = 0;
  const seenUniqueItems = new Set<string>();
  let shieldEffectApplied = false;

  if (char.equippedSlots) {
    for (const [slotId, item] of Object.entries(char.equippedSlots)) {
      if (!item) continue;

      // Наручи защиты работают ТОЛЬКО без доспеха и без щита
      if (isBracersOfDefense(item.name) && (isWearingStandardArmor || hasShield)) {
        continue;
      }

      // Нельзя настроиться на две копии одного и того же магического предмета (напр. два Кольца защиты)
      const uniqueKey = getUniqueAttunementAcItemKey(item.name);
      if (uniqueKey) {
        if (seenUniqueItems.has(uniqueKey)) continue;
        seenUniqueItems.add(uniqueKey);
      }

      // Не суммируем эффекты от двух щитов одновременно
      if (item.isShield) {
        if (!hasShield) continue;
        if (item.effects && Array.isArray(item.effects)) {
          const shieldEffSum = item.effects
            .filter((e: any) => e && e.type === 'ac')
            .reduce((s: number, e: any) => s + (Number(e.value) || 0), 0);
          if (shieldEffSum !== 0 && !shieldEffectApplied) {
            accessoryAcBonus += shieldEffSum;
            shieldEffectApplied = true;
          }
        }
        continue;
      }

      if (item.effects && Array.isArray(item.effects)) {
        for (const eff of item.effects) {
          if (eff && eff.type === 'ac') {
            accessoryAcBonus += Number(eff.value) || 0;
          }
        }
      }
      if (slotId !== 'armor' && slotId !== 'offHand' && typeof item.bonusAC === 'number') {
        accessoryAcBonus += item.bonusAC;
      }
    }
  }

  // 1. Надет стандартный доспех (лёгкий / средний / тяжёлый) — и персонаж не Тортл
  if (isWearingStandardArmor && resolvedArmor) {
    const armor = resolvedArmor.armor;
    let base = armor.baseAC;
    if (armor.type === 'light') {
      base += dexMod;
    } else if (armor.type === 'medium') {
      // PHB 2014: отрицательный модификатор ЛОВ вычитается; Мастер средних доспехов поднимает лимит до +3
      const maxDex = f.hasMediumArmorMaster ? Math.max(armor.maxDex ?? 2, 3) : (armor.maxDex ?? 2);
      base += Math.min(maxDex, dexMod);
    }

    // «+N» из названия считаем, только если игрок не задал тот же бонус эффектом предмета (иначе он удвоится).
    const armorItem = char.equippedSlots?.armor;
    const armorHasAcEffect = Boolean(armorItem?.effects?.some((e: any) => e && e.type === 'ac'));
    const magicArmorBonus = armorHasAcEffect ? 0 : resolvedArmor.magicBonus;
    let effectiveArmorBase = base + magicArmorBonus;

    // Людоящер, Локсодон и Локата по правилам могут использовать природный доспех, если доспех даёт меньше КД
    if (f.isLizardfolk) {
      effectiveArmorBase = Math.max(effectiveArmorBase, 13 + dexMod);
    }
    if (f.isLoxodon) {
      effectiveArmorBase = Math.max(effectiveArmorBase, 12 + conMod);
    }
    if (f.isLocathah) {
      effectiveArmorBase = Math.max(effectiveArmorBase, 12 + dexMod);
    }

    let total = effectiveArmorBase + shieldBonus + warforgedBonus + dualWielderBonus;
    if (f.hasDefenseStyle) {
      total += 1;
    }
    if (f.hasSoulOfTheForge && armor.type === 'heavy') {
      total += 1;
    }
    if (f.hasSimicCarapace && armor.type !== 'heavy') {
      total += 1;
    }
    return total + accessoryAcBonus;
  }

  // Пассивные бонусы, действующие без тяжёлого доспеха (включая все режимы без доспехов и Мантию архимага)
  const unarmoredPassiveBonus =
    warforgedBonus +
    (f.hasSimicCarapace ? 1 : 0) +
    dualWielderBonus +
    accessoryAcBonus;

  // 2. Явно выбранный режим без доспехов
  const isTortleMode = equipped === 'unarmored:tortle';
  const isThrikreenMode = equipped === 'unarmored:thrikreen';
  const isLizardfolkMode = equipped === 'unarmored:lizardfolk';
  const isLoxodonMode = equipped === 'unarmored:loxodon';
  const isAutognomeMode = equipped === 'unarmored:autognome';
  const isLocathahMode = equipped === 'unarmored:locathah';
  const isDraconicMode = equipped === 'unarmored:draconic';
  const isDragonHideMode = equipped === 'unarmored:dragon_hide';
  const isMageArmorMode = equipped === 'unarmored:mage_armor';
  const isBarbarianMode = equipped === 'unarmored:barbarian';
  const isMonkMode = equipped === 'unarmored:monk';
  const isStandardUnarmoredMode = equipped === 'unarmored:standard';

  if (isTortleMode) {
    return 17 + shieldBonus + unarmoredPassiveBonus;
  }
  if (isThrikreenMode || isLizardfolkMode || isAutognomeMode || isDraconicMode || isDragonHideMode || isMageArmorMode) {
    return 13 + dexMod + shieldBonus + unarmoredPassiveBonus;
  }
  if (isLoxodonMode) {
    return 12 + conMod + shieldBonus + unarmoredPassiveBonus;
  }
  if (isLocathahMode) {
    return 12 + dexMod + shieldBonus + unarmoredPassiveBonus;
  }
  if (isBarbarianMode) {
    return 10 + dexMod + conMod + shieldBonus + unarmoredPassiveBonus;
  }
  if (isMonkMode) {
    if (!hasShield) {
      return 10 + dexMod + wisMod + unarmoredPassiveBonus;
    }
    // Со щитом Защита без доспехов монаха не работает — откатываемся к лучшей доступной не-монашеской формуле
  }
  if (isStandardUnarmoredMode) {
    return 10 + dexMod + shieldBonus + unarmoredPassiveBonus;
  }

  // 3. Автоматический выбор лучшей доступной формулы без доспехов (включая Мантию архимага и Тортла)
  const candidates: number[] = [10 + dexMod];

  if (isRobeOfArchmagi) {
    const armorItem = char.equippedSlots?.armor;
    const armorHasAcEffect = Boolean(armorItem?.effects?.some((e: any) => e && e.type === 'ac'));
    const robeMagic = armorHasAcEffect ? 0 : (resolvedArmor?.magicBonus ?? 0);
    candidates.push(15 + dexMod + robeMagic);
  }
  if (f.isTortle) {
    candidates.push(17);
  }
  if (f.isLoxodon) {
    candidates.push(12 + conMod);
  }
  if (f.isThrikreen || f.isLizardfolk || f.isAutognome || f.isDraconicSorcerer || f.hasDragonHide) {
    candidates.push(13 + dexMod);
  }
  if (f.isLocathah) {
    candidates.push(12 + dexMod);
  }
  if (f.isBarbarian) {
    candidates.push(10 + dexMod + conMod);
  }
  if (f.isMonk && !hasShield) {
    candidates.push(10 + dexMod + wisMod);
  }

  const bestBase = Math.max(...candidates);
  return bestBase + shieldBonus + unarmoredPassiveBonus;
}

export function getAC(char: CharacterData): number {
  if (typeof char.armorClass === 'number' && char.armorClass > 0) {
    return char.armorClass;
  }
  return getCalculatedAC(char);
}

export function getEffectiveSpeed(char: CharacterData): number {
  const exhaustLevel = getCharacterExhaustionLevel(char);
  if (exhaustLevel >= 5) return 0;

  let speedBonus = 0;
  if (char.equippedSlots) {
    for (const item of Object.values(char.equippedSlots)) {
      if (!item) continue;
      if (item.effects && Array.isArray(item.effects)) {
        for (const eff of item.effects) {
          if (eff && eff.type === 'speed') {
            speedBonus += Number(eff.value) || 0;
          }
        }
      }
      if (typeof item.bonusSpeed === 'number') {
        speedBonus += item.bonusSpeed;
      }
    }
  }

  // Черта «Подвижный» (Mobile): +10 фт.
  if (hasFeat(char, 'mobile')) {
    speedBonus += 10;
  }

  const lvl = char.level || 1;
  const armorName = char.equippedSlots?.armor?.name || char.equippedArmor || '';
  const resolvedArmor = armorName && !armorName.startsWith('unarmored:') ? resolveArmorByName(armorName) : null;
  const isWearingStandardArmor = Boolean(resolvedArmor && resolvedArmor.armor.type !== 'robe');
  const hasShield = Boolean(char.equippedSlots?.offHand?.isShield || char.equippedShield);

  // Варвар 5+ ур.: Быстрое передвижение (+10 фт., если не в тяжёлом доспехе)
  if ((isClass(char, 'barbarian') || isClass(char, 'alt-barbarian')) && lvl >= 5) {
    if (!resolvedArmor || resolvedArmor.armor.type !== 'heavy') {
      speedBonus += 10;
    }
  }

  // Монах 2+ ур.: Движение без доспехов (без доспеха и щита)
  if (isClass(char, 'monk') && lvl >= 2 && !isWearingStandardArmor && !hasShield) {
    if (lvl >= 18) speedBonus += 30;
    else if (lvl >= 14) speedBonus += 25;
    else if (lvl >= 10) speedBonus += 20;
    else if (lvl >= 6) speedBonus += 15;
    else speedBonus += 10;
  }

  const total = Math.max(0, (char.speed || 30) + speedBonus);
  return exhaustLevel >= 2 ? Math.floor(total / 2) : total;
}

export function getAvailableArmorModes(char: CharacterData): ArmorModeOption[] {
  const dexMod = getModifier(char, 'ЛОВ');
  const conMod = getModifier(char, 'ТЕЛ');
  const wisMod = getModifier(char, 'МДР');

  const f = detectAcFeatures(char);
  const passiveBonus = (f.isWarforged ? 1 : 0) + (f.hasSimicCarapace ? 1 : 0);

  const options: ArmorModeOption[] = [];

  // 1. Standard Unarmored
  options.push({
    key: 'unarmored:standard',
    name: 'Без доспехов (Стандартная)',
    ac: 10 + dexMod + passiveBonus,
    description: `10 + ЛОВ (${formatModifier(dexMod)})`,
    category: 'unarmored',
  });

  // 2. Class Unarmored
  if (f.isBarbarian) {
    options.push({
      key: 'unarmored:barbarian',
      name: 'Защита без доспехов (Варвар)',
      ac: 10 + dexMod + conMod + passiveBonus,
      description: `10 + ЛОВ (${formatModifier(dexMod)}) + ТЕЛ (${formatModifier(conMod)})`,
      category: 'unarmored',
    });
  }

  if (f.isMonk) {
    options.push({
      key: 'unarmored:monk',
      name: 'Защита без доспехов (Монах)',
      ac: 10 + dexMod + wisMod + passiveBonus,
      description: `10 + ЛОВ (${formatModifier(dexMod)}) + МДР (${formatModifier(wisMod)}) [без щита]`,
      category: 'unarmored',
    });
  }

  // 3. Racial Natural Armor
  if (f.isTortle) {
    options.push({
      key: 'unarmored:tortle',
      name: 'Природный панцирь (Тортл)',
      ac: 17 + passiveBonus,
      description: '17 (фиксированный базовый КД, без ЛОВ)',
      category: 'unarmored',
    });
  }

  if (f.isThrikreen) {
    options.push({
      key: 'unarmored:thrikreen',
      name: 'Панцирь-хамелеон (Три-крин)',
      ac: 13 + dexMod + passiveBonus,
      description: `13 + ЛОВ (${formatModifier(dexMod)})`,
      category: 'unarmored',
    });
  }

  if (f.isLizardfolk) {
    options.push({
      key: 'unarmored:lizardfolk',
      name: 'Чешуйчатая кожа (Людоящер)',
      ac: 13 + dexMod + passiveBonus,
      description: `13 + ЛОВ (${formatModifier(dexMod)})`,
      category: 'unarmored',
    });
  }

  if (f.isLoxodon) {
    options.push({
      key: 'unarmored:loxodon',
      name: 'Толстая кожа (Локсодон)',
      ac: 12 + conMod + passiveBonus,
      description: `12 + ТЕЛ (${formatModifier(conMod)}) [без ЛОВ]`,
      category: 'unarmored',
    });
  }

  if (f.isAutognome) {
    options.push({
      key: 'unarmored:autognome',
      name: 'Усиленный каркас (Автогном)',
      ac: 13 + dexMod + passiveBonus,
      description: `13 + ЛОВ (${formatModifier(dexMod)})`,
      category: 'unarmored',
    });
  }

  if (f.isLocathah) {
    options.push({
      key: 'unarmored:locathah',
      name: 'Природная чешуя (Локата)',
      ac: 12 + dexMod + passiveBonus,
      description: `12 + ЛОВ (${formatModifier(dexMod)})`,
      category: 'unarmored',
    });
  }

  if (f.isDraconicSorcerer) {
    options.push({
      key: 'unarmored:draconic',
      name: 'Драконья устойчивость (Чародей)',
      ac: 13 + dexMod + passiveBonus,
      description: `13 + ЛОВ (${formatModifier(dexMod)})`,
      category: 'unarmored',
    });
  }

  if (f.hasDragonHide) {
    options.push({
      key: 'unarmored:dragon_hide',
      name: 'Драконья шкура (Черта)',
      ac: 13 + dexMod + passiveBonus,
      description: `13 + ЛОВ (${formatModifier(dexMod)})`,
      category: 'unarmored',
    });
  }

  // 4. Magic / Spells
  options.push({
    key: 'unarmored:mage_armor',
    name: 'Доспехи мага (Mage Armor)',
    ac: 13 + dexMod + passiveBonus,
    description: `13 + ЛОВ (${formatModifier(dexMod)})`,
    category: 'unarmored',
  });

  return options;
}
