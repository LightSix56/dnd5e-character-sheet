// D&D 5e Items, Armors and Weapons Compendium
// Thin adapter over dnd-shared/items-core
import { CORE_ITEMS, findCoreItem } from 'dnd-shared/items-core';
import { DND_WEAPONS, weaponToCompendiumItem, findWeaponByName, type DndWeapon } from '../dnd-weapons';

export { DND_WEAPONS, findWeaponByName, type DndWeapon };

export interface CompendiumItem {
  name: string;
  nameEn?: string;
  category: 'Оружие' | 'Доспех' | 'Щит' | 'Снаряжение' | 'Зелье' | 'Магический предмет' | 'Инструмент';
  subcategory?: string;
  cost?: string;
  weight?: string;
  description: string;
  weapon?: {
    category: 'Простое рукопашное' | 'Простое дальнобойное' | 'Воинское рукопашное' | 'Воинское дальнобойное';
    damageDice: string;
    damageType: 'колющий' | 'рубящий' | 'дробящий' | 'особое';
    properties: string[];
    finesse?: boolean;
    versatileDice?: string;
    rangeNormal?: number;
    rangeLong?: number;
  };
  armor?: {
    category: 'Лёгкий доспех' | 'Средний доспех' | 'Тяжёлый доспех' | 'Щит';
    baseAC: number;
    dexBonus: boolean;
    maxDexBonus?: number;
    strMinimum?: number;
    stealthDisadvantage?: boolean;
  };
}

export const DND_WEAPON_COMPENDIUM_ITEMS: CompendiumItem[] = DND_WEAPONS.map(weaponToCompendiumItem);

export const DND_COMPENDIUM_ITEMS: CompendiumItem[] = [
  ...CORE_ITEMS,
  ...DND_WEAPON_COMPENDIUM_ITEMS,
];

export function findItemByName(query: string): CompendiumItem | undefined {
  return findCoreItem(query);
}

export function getArmorItems(): CompendiumItem[] {
  return DND_COMPENDIUM_ITEMS.filter(it => it.category === 'Доспех' || it.category === 'Щит');
}

export function getWeaponItems(): CompendiumItem[] {
  return DND_COMPENDIUM_ITEMS.filter(it => it.category === 'Оружие');
}
