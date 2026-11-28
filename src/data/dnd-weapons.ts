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

export function findWeaponByName(name: string): DndWeapon | undefined {
  return findCoreWeapon(name);
}

export interface WeaponCategoryPlaceholder {
  needed: boolean;
  category?: 'Простое рукопашное' | 'Простое дальнобойное' | 'Воинское рукопашное' | 'Воинское дальнобойное' | 'Простое' | 'Воинское' | 'Любое';
  hasShield?: boolean;
  count: number;
}

export function detectWeaponCategoryPlaceholder(text: string): WeaponCategoryPlaceholder {
  const clean = text.toLowerCase().trim();
  const hasShield = clean.includes('щит');
  const isTwo = clean.includes('два') || clean.includes('двух') || clean.includes('две');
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
