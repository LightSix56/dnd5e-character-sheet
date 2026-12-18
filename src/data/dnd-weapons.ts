import { CORE_WEAPONS, findCoreWeapon } from 'dnd-shared/items-core';

export interface DndWeapon {
  name: string;
  nameEn?: string;
  aliases?: string[];
  category: 'Простое рукопашное' | 'Простое дальнобойное' | 'Воинское рукопашное' | 'Воинское дальнобойное';
  damageDice: string;
  damageType: 'колющий' | 'рубящий' | 'дробящий' | 'особое';
  properties: string[];
  rangeNormal?: number;
  rangeLong?: number;
  finesse?: boolean;
  versatileDice?: string;
  weight?: string;
  cost?: string;
  description?: string;
  specialGrip?: 'lance';
}

export const DND_WEAPONS: DndWeapon[] = CORE_WEAPONS;

export function weaponToCompendiumItem(w: DndWeapon) {
  return {
    name: w.name,
    nameEn: w.nameEn,
    category: 'Оружие' as const,
    subcategory: w.category,
    cost: w.cost,
    weight: w.weight,
    description: w.description || `${w.name} (${w.category}). Урон: ${w.damageDice} ${w.damageType}.${w.properties.length ? ' Свойства: ' + w.properties.join(', ') : ''}`,
    weapon: {
      category: w.category,
      damageDice: w.damageDice,
      damageType: w.damageType,
      properties: w.properties,
      finesse: w.finesse,
      versatileDice: w.versatileDice,
      rangeNormal: w.rangeNormal,
      rangeLong: w.rangeLong,
    },
  };
}

const RUSSIAN_WEAPON_PHRASE_PATTERNS: Array<{ re: RegExp; canonical: string }> = [
  { re: /метательн[а-яё]*\s+коп/i, canonical: 'Метательное копьё' },
  { re: /длинн[а-яё]*\s+коп/i, canonical: 'Длинное копьё' },
  { re: /коротк[а-яё]*\s+меч/i, canonical: 'Короткий меч' },
  { re: /длинн[а-яё]*\s+меч/i, canonical: 'Длинный меч' },
  { re: /двуручн[а-яё]*\s+меч/i, canonical: 'Двуручный меч' },
  { re: /ручн[а-яё]*\s+топор/i, canonical: 'Ручной топор' },
  { re: /боев[а-яё]*\s+топор/i, canonical: 'Боевой топор' },
  { re: /боев[а-яё]*\s+молот/i, canonical: 'Боевой молот' },
  { re: /л[её]гк[а-яё]*\s+молот/i, canonical: 'Лёгкий молот' },
  { re: /боев[а-яё]*\s+посох/i, canonical: 'Боевой посох' },
  { re: /л[её]гк[а-яё]*\s+арбалет/i, canonical: 'Арбалет, лёгкий' },
  { re: /тяж[её]л[а-яё]*\s+арбалет/i, canonical: 'Арбалет, тяжёлый' },
  { re: /ручн[а-яё]*\s+арбалет/i, canonical: 'Арбалет, ручной' },
  { re: /длинн[а-яё]*\s+лук/i, canonical: 'Длинный лук' },
  { re: /коротк[а-яё]*\s+лук/i, canonical: 'Короткий лук' },
  { re: /кинжал/i, canonical: 'Кинжал' },
  { re: /дротик/i, canonical: 'Дротик' },
  { re: /скимитар/i, canonical: 'Скимитар' },
  { re: /рапир/i, canonical: 'Рапира' },
  { re: /секир/i, canonical: 'Секира' },
  { re: /булав/i, canonical: 'Булава' },
];

export function findWeaponByName(name: string): DndWeapon | undefined {
  const clean = name.toLowerCase().replace(/ё/g, 'е').trim();
  if (!clean) return undefined;

  const exact = DND_WEAPONS.find(
    w =>
      w.name.toLowerCase().replace(/ё/g, 'е') === clean ||
      (w.nameEn && w.nameEn.toLowerCase() === clean) ||
      (w.aliases || []).some(a => a.toLowerCase().replace(/ё/g, 'е') === clean)
  );
  if (exact) return exact;

  for (const { re, canonical } of RUSSIAN_WEAPON_PHRASE_PATTERNS) {
    if (re.test(name)) {
      const matched = findCoreWeapon(canonical);
      if (matched) return matched;
    }
  }

  return findCoreWeapon(name);
}

/** Detects whether a concrete starting equipment option grants two copies of the same weapon (e.g. "два коротких меча"). */
export function detectConcreteWeaponCount(text: string): number {
  const clean = text.toLowerCase().replace(/ё/g, 'е').trim();
  if (/(?:^|[\s,(])(?:два|две|двух)\s+(?!прост|воинск|любых)/i.test(clean)) {
    return 2;
  }
  return 1;
}

export interface WeaponCategoryPlaceholder {
  needed: boolean;
  category?: 'Простое рукопашное' | 'Простое дальнобойное' | 'Воинское рукопашное' | 'Воинское дальнобойное' | 'Простое' | 'Воинское' | 'Любое';
  hasShield?: boolean;
  count: number;
}

export function detectWeaponCategoryPlaceholder(text: string): WeaponCategoryPlaceholder {
  const clean = text.toLowerCase().replace(/ё/g, 'е').trim();
  const hasShield = clean.includes('щит');
  const isTwo = /(?:^|[\s,(])(?:два|двух|две)\s+(?:любых\s+)?(?:прост|воинск)/i.test(clean);
  const count = isTwo ? 2 : 1;

  if (clean.includes('воинск') && clean.includes('рукопашн')) {
    return { needed: true, category: 'Воинское рукопашное', hasShield, count };
  }
  if (clean.includes('прост') && clean.includes('рукопашн')) {
    return { needed: true, category: 'Простое рукопашное', hasShield, count };
  }
  if (clean.includes('воинск') && clean.includes('дальнобойн')) {
    return { needed: true, category: 'Воинское дальнобойное', hasShield, count };
  }
  if (clean.includes('прост') && clean.includes('дальнобойн')) {
    return { needed: true, category: 'Простое дальнобойное', hasShield, count };
  }
  if (clean.includes('воинск') && (clean.includes('оружи') || clean.includes('любое'))) {
    return { needed: true, category: 'Воинское', hasShield, count };
  }
  if (clean.includes('прост') && (clean.includes('оружи') || clean.includes('любое') || clean.includes('одно'))) {
    return { needed: true, category: 'Простое', hasShield, count };
  }

  return { needed: false, count: 0 };
}

const INDIVIDUAL_WEAPON_PROF_PATTERNS: Record<string, RegExp> = {
  'боевой посох': /боев[а-яё]*\s+посох/i,
  'булава': /булав/i,
  'дротик': /дротик/i,
  'дубинка': /дубинк/i,
  'кинжал': /кинжал/i,
  'копье': /(?:^|[^\wа-яё])копь/i,
  'метательное копье': /метательн[а-яё]*\s+коп/i,
  'праща': /пращ/i,
  'серп': /серп/i,
  'скимитар': /скимитар/i,
  'короткий меч': /коротк[а-яё]*\s+меч/i,
  'длинный меч': /длинн[а-яё]*\s+меч/i,
  'рапира': /рапир/i,
  'арбалет, ручной': /ручн[а-яё]*\s+арбалет|арбалет,\s*ручн/i,
  'арбалет, легкий': /л[её]гк[а-яё]*\s+арбалет|арбалет,\s*л[её]гк/i,
  'арбалет, тяжелый': /тяж[её]л[а-яё]*\s+арбалет|арбалет,\s*тяж[её]л/i,
  'длинный лук': /длинн[а-яё]*\s+лук/i,
  'короткий лук': /коротк[а-яё]*\s+лук/i,
  'боевой топор': /боев[а-яё]*\s+топор/i,
  'ручной топор': /ручн[а-яё]*\s+топор/i,
  'легкий молот': /л[её]гк[а-яё]*\s+молот/i,
  'боевой молот': /боев[а-яё]*\s+молот/i,
};

/** Checks whether proficiency text (class + race + feats) grants proficiency with the given weapon. */
export function isProficientWithWeapon(weapon: DndWeapon, profText: string): boolean {
  const norm = (profText || '').toLowerCase().replace(/ё/g, 'е').trim();
  if (!norm) return true;

  const isSimple = weapon.category.startsWith('Простое');
  const isMartial = weapon.category.startsWith('Воинское');

  if (norm.includes('все оружие')) return true;
  if (isSimple && (norm.includes('простое оружие') || norm.includes('простое и воинское'))) return true;
  if (isMartial && (norm.includes('воинское оружие') || norm.includes('простое и воинское'))) return true;

  const wNorm = weapon.name.toLowerCase().replace(/ё/g, 'е');
  if (norm.includes(wNorm)) return true;

  const specificRe = INDIVIDUAL_WEAPON_PROF_PATTERNS[wNorm];
  if (specificRe && specificRe.test(norm)) return true;

  return false;
}

/** Checks whether proficiency text grants proficiency with the given armor or shield. */
export function isProficientWithArmor(
  itemName: string,
  armorCategory: string | undefined,
  profText: string,
  isShield = false
): boolean {
  const norm = (profText || '').toLowerCase().replace(/ё/g, 'е').trim();
  if (!norm) return true;

  const nameNorm = (itemName || '').toLowerCase().replace(/ё/g, 'е');
  if (nameNorm.includes('одежда') || nameNorm.includes('мантия')) return true;

  if (isShield || armorCategory === 'Щит' || nameNorm.includes('щит')) {
    return /щит/i.test(norm);
  }

  if (norm.includes('все доспехи') || norm.includes('любые доспехи')) return true;

  const catNorm = (armorCategory || '').toLowerCase().replace(/ё/g, 'е');
  if (catNorm.includes('тяжел')) return /тяжел[а-яё]*\s+доспех/i.test(norm);
  if (catNorm.includes('средн')) return /средн[а-яё]*.*доспех/i.test(norm);
  if (catNorm.includes('легк')) return /легк[а-яё]*.*доспех/i.test(norm);

  return true;
}

export function getDefaultWeaponForCategory(category?: string, slotIndex = 0): string {
  if (category === 'Воинское рукопашное') {
    return slotIndex === 1 ? 'Короткий меч' : 'Длинный меч';
  }
  if (category === 'Воинское дальнобойное') {
    return 'Длинный лук';
  }
  if (category === 'Воинское') {
    return slotIndex === 1 ? 'Короткий меч' : 'Длинный меч';
  }
  if (category === 'Простое рукопашное') {
    return slotIndex === 1 ? 'Ручной топор' : 'Копьё';
  }
  if (category === 'Простое дальнобойное') {
    return 'Короткий лук';
  }
  if (category === 'Простое') {
    return slotIndex === 1 ? 'Ручной топор' : 'Кинжал';
  }
  return 'Кинжал';
}

export function getWeaponsByCategory(category?: string): DndWeapon[] {
  if (!category || category === 'Любое') return DND_WEAPONS;
  if (category === 'Воинское') {
    return DND_WEAPONS.filter(w => w.category.startsWith('Воинское'));
  }
  if (category === 'Простое') {
    return DND_WEAPONS.filter(w => w.category.startsWith('Простое'));
  }
  return DND_WEAPONS.filter(w => w.category === category);
}

/**
 * Checks whether a weapon supports toggling between 1-handed (1H) and 2-handed (2H) grips.
 * Data-driven: returns true for versatile weapons and special weapons (e.g. Lance).
 * Strictly two-handed weapons or strictly one-handed non-versatile weapons return false.
 */
export function canToggleWeaponGrip(weaponDef?: DndWeapon): boolean {
  if (!weaponDef) return false;
  // Strictly two-handed weapons cannot be toggled
  if ((weaponDef.properties || []).some(p => /двуручное|two-handed/i.test(p))) {
    return false;
  }
  // Versatile weapons can be toggled
  if (weaponDef.versatileDice || (weaponDef.properties || []).some(p => /универсальное|versatile/i.test(p))) {
    return true;
  }
  // Special grip weapons: Lance (2H on foot, 1H mounted)
  if (weaponDef.specialGrip === 'lance' || (weaponDef.properties || []).some(p => /особое/i.test(p) && /верховом|mounted/i.test(weaponDef.description || ''))) {
    return true;
  }
  return false;
}

/**
 * Returns damage dice based on weapon definition and current grip (1H vs 2H).
 * Versatile weapons return versatileDice when twoHandGrip is true.
 */
export function getWeaponDamageDiceForGrip(weaponDef?: DndWeapon, twoHandGrip?: boolean): string {
  if (!weaponDef) return '1d6';
  if (twoHandGrip && weaponDef.versatileDice) {
    return weaponDef.versatileDice;
  }
  return weaponDef.damageDice || '1d6';
}
