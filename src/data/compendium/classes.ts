// D&D 5e Full Classes & Subclasses Compendium
// Thin adapter over dnd-shared/classes-core and dnd-shared/homebrew (no combat fields)

import {
  CORE_CLASSES,
  type CoreClass,
  type CoreSubclass,
} from 'dnd-shared/classes-core';
import { HOMEBREW_CLASSES } from 'dnd-shared/homebrew';

export interface CompendiumSubclass {
  id: string;
  name: string;
  nameEn: string;
  source?: string;
  description: string;
  features: { level: number; name: string; description: string }[];
}

export interface ClassEquipmentChoice {
  options: string[];
  defaultIndex?: number;
}

export interface ClassStartingEquipmentData {
  choices: ClassEquipmentChoice[];
  fixed: string[];
}

export interface CompendiumClass {
  id: string;
  name: string;
  nameEn: string;
  emoji: string;
  role: string;
  hitDieSize: number;
  primaryAbility: string;
  savingThrowProfs: ('СИЛ' | 'ЛОВ' | 'ТЕЛ' | 'ИНТ' | 'МДР' | 'ХАР')[];
  armorWeaponProfs: string;
  subclassLevel: number;
  subclassTitle: string;
  description: string;
  featuresAt1: string;
  startingEquipment?: ClassStartingEquipmentData;
  equipmentDefault: string;
  recommendedScores: Record<'СИЛ' | 'ЛОВ' | 'ТЕЛ' | 'ИНТ' | 'МДР' | 'ХАР', number>;
  spellcasting?: {
    ability: 'СИЛ' | 'ЛОВ' | 'ТЕЛ' | 'ИНТ' | 'МДР' | 'ХАР' | '';
    isCaster: boolean;
    isPactMagic: boolean;
    cantripsKnown: number;
    cantrips: string[];
    spellsAt1: string[];
  };
  subclasses: CompendiumSubclass[];
}

function mapCoreSubclass(sub: CoreSubclass): CompendiumSubclass {
  return {
    id: sub.id,
    name: sub.name,
    nameEn: sub.nameEn,
    ...(sub.source !== undefined ? { source: sub.source } : {}),
    description: sub.description,
    features: sub.features.map(f => ({
      level: f.level,
      name: f.name,
      description: f.description,
    })),
  };
}

const DRUID_2014_PROFS =
  'Лёгкие и средние неметаллические доспехи, неметаллические щиты, боевые посохи, булавы, дротики, дубинки, кинжалы, копья, метательные копья, пращи, серпы, скимитары';

function mapCoreClass(cls: CoreClass): CompendiumClass {
  return {
    id: cls.id,
    name: cls.name,
    nameEn: cls.nameEn,
    emoji: cls.emoji,
    role: cls.role,
    hitDieSize: cls.hitDieSize,
    primaryAbility: cls.primaryAbility,
    savingThrowProfs: [...cls.savingThrowProfs],
    armorWeaponProfs: cls.id === 'druid' ? DRUID_2014_PROFS : cls.armorWeaponProfs,
    subclassLevel: cls.subclassLevel,
    subclassTitle: cls.subclassTitle,
    description: cls.description,
    featuresAt1: cls.featuresAt1,
    ...(cls.startingEquipment
      ? {
          startingEquipment: {
            choices: cls.startingEquipment.choices.map(ch => ({
              options: [...ch.options],
              ...(ch.defaultIndex !== undefined ? { defaultIndex: ch.defaultIndex } : {}),
            })),
            fixed: [...cls.startingEquipment.fixed],
          },
        }
      : {}),
    equipmentDefault: cls.equipmentDefault,
    recommendedScores: { ...cls.recommendedScores },
    ...(cls.spellcasting
      ? {
          spellcasting: {
            ability: cls.spellcasting.ability,
            isCaster: cls.spellcasting.isCaster,
            isPactMagic: cls.spellcasting.isPactMagic,
            cantripsKnown: cls.spellcasting.cantripsKnown,
            cantrips: [...cls.spellcasting.cantrips],
            spellsAt1: [...cls.spellcasting.spellsAt1],
          },
        }
      : {}),
    subclasses: cls.subclasses.map(mapCoreSubclass),
  };
}

export const DND_COMPENDIUM_CLASSES: CompendiumClass[] = [
  ...CORE_CLASSES.map(mapCoreClass),
  ...HOMEBREW_CLASSES.map(mapCoreClass),
];

export function findClassById(id: string): CompendiumClass | undefined {
  return DND_COMPENDIUM_CLASSES.find(c => c.id === id);
}

export function findClassByName(name: string): CompendiumClass | undefined {
  if (!name) return undefined;
  const q = name.trim().toLowerCase();
  return DND_COMPENDIUM_CLASSES.find(
    c => c.name.toLowerCase() === q || c.nameEn.toLowerCase() === q
  );
}

export function getSubclassesForClass(classIdOrName: string): CompendiumSubclass[] {
  const cls = findClassById(classIdOrName) || findClassByName(classIdOrName);
  return cls ? cls.subclasses : [];
}
