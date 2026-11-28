import { CORE_POTIONS, type PotionSpec } from 'dnd-shared/items-core';
import {
  PotionItemModel,
  HealingPotion,
  BuffPotion,
  UtilityPotion,
  itemRegistry,
  type ItemRarity,
} from '../../lib/inventory';

function createPotionModel(spec: PotionSpec): PotionItemModel {
  const base = {
    id: spec.id,
    name: spec.name,
    nameEn: spec.nameEn,
    rarity: spec.rarity as ItemRarity,
    effectSummary: spec.effectSummary,
    description: spec.description,
    cost: spec.cost,
    weight: spec.weight,
  };

  if (spec.kind === 'healing') {
    return new HealingPotion({
      ...base,
      formula: spec.formula,
      fixedHeal: spec.fixedHeal,
    });
  }

  if (spec.kind === 'buff') {
    return new BuffPotion({
      ...base,
      tempHp: spec.tempHp,
      buffApplied: spec.buffApplied,
    });
  }

  return new UtilityPotion({
    ...base,
    utilityEffect: spec.utilityEffect,
  });
}

export const OFFICIAL_POTIONS: PotionItemModel[] = CORE_POTIONS.map(createPotionModel);

// Автоматическая регистрация всех официальных зелий в реестре при импорте
for (const potion of OFFICIAL_POTIONS) {
  itemRegistry.registerPotion(potion);
}
