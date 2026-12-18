// Core Character Sheet Type Definitions & Conditions

import { CONDITIONS } from 'dnd-shared/conditions';
import type { AbilityName } from '../dnd-constants';

export interface Attack {
  name: string;
  attackBonus: string;
  damageAndType: string;
  ability?: AbilityName;
  proficient?: boolean;
  isProficient?: boolean;
}

export interface SpellSlotInfo {
  totalSlots: number;
  expendedSlots: number;
}

export interface SpellEntry {
  name: string;
  prepared: boolean;
}

export type TraitKind =
  | 'feat'
  | 'class-feature'
  | 'subclass-feature'
  | 'racial-trait'
  | 'fighting-style'
  | 'invocation'
  | 'maneuver'
  | 'metamagic'
  | 'custom';

// ── Level-up entry: structured data for all changes ──
export interface TraitItem {
  id: string;
  canonicalId?: string;
  kind?: TraitKind;
  name: string;
  source?: string;
  summary?: string;
  description?: string;
}

export interface LevelUpEntry {
  level: number;
  hpGained: number;
  asiAbilities: [AbilityName, AbilityName] | null; // which +1 each, or null if no ASI
  notes: string;             // freeform: subclass, new features, etc. → goes to featuresTraits

  // Structured additions (tracked for level-down rollback)
  selectedFeat?: string;                              // Feat chosen instead of ASI
  selectedFeatId?: string;                            // Canonical feat ID
  featAbilityBonus?: AbilityName;                     // Ability chosen for feat ability score bonus
  newSubclass?: string;                               // Subclass chosen at this level
  newSubclassId?: string;                             // Canonical subclass ID
  selectedFightingStyle?: string;                     // Fighting style chosen at this level
  selectedFightingStyleId?: string;                   // Canonical fighting style ID
  addedTraits?: TraitItem[];                          // Traits added to traitsList
  spellSlotsGained?: Record<number, number>;          // Updated spell slots at this level
  newCantrips: string[];                              // cantrip names added
  newSpells: { level: number; name: string; prepared: boolean }[];  // spells by level
  newSavingThrowProfs: AbilityName[];                 // new saving throw proficiencies
  newSkillProfs: string[];                            // new skill proficiencies
  newSkillExpertise: string[];                        // new skill expertise
  newAttacks: Attack[];                               // new attacks added
  newProficienciesText: string;                       // text to append to otherProficienciesLanguages
  newEquipmentText: string;                           // text to append to equipment

  // Warlock & Class Option Choices
  pactBoon?: string;
  tomeCantrips?: string[];
  warlockInvocations?: string[];
  swappedOutInvocation?: string;
  swappedInInvocation?: string;
  swappedOutTraits?: TraitItem[];
  mysticArcanumSpell?: string;
  fiendResilienceDamageType?: string;
  genieKind?: string;
}

export interface CharacterConcentration {
  spellName: string;
  dc?: number;
  castAtLevel?: number;
}

export interface DndConditionInfo {
  id: string;
  name: string;
  description: string;
  rulesSummary: string[];
}

export const DND_CONDITIONS: DndConditionInfo[] = CONDITIONS.map(
  ({ id, name, description, rulesSummary }) => ({
    id,
    name,
    description,
    rulesSummary,
  })
);

export function isConditionIncapacitating(conditionId: string): boolean {
  if (!conditionId) return false;
  const baseId = conditionId.split(':')[0].toLowerCase().trim();
  return ['incapacitated', 'paralyzed', 'petrified', 'stunned', 'unconscious'].includes(baseId);
}

export function calculateConcentrationDC(damage?: number): number {
  return Math.max(10, Math.floor((damage || 0) / 2));
}

export interface PotionItem {
  id: string;
  name: string;
  nameEn?: string;
  type: 'heal' | 'buff' | 'utility';
  rarity: 'обычное' | 'необычное' | 'редкое' | 'очень редкое' | 'легендарное' | 'артефакт';
  quantity: number;
  formula?: string;
  effectSummary: string;
  description: string;
  actionCost: 'bonus_action';
}

export interface GearItem {
  id: string;
  name: string;
  quantity: number;
  unit: 'шт.' | 'фт.' | 'дн.' | 'фнт.';
}

export interface CharacterData {
  // Conditions & Concentration
  conditions?: string[];
  concentration?: CharacterConcentration | null;

  // Basic Info
  name: string;
  className: string;
  classId?: string;
  level: number;
  background: string;
  backgroundId?: string;
  playerName: string;
  race: string;
  raceId?: string;
  subrace?: string;
  subraceId?: string;
  subclass?: string;
  subclassId?: string;
  alignment: string;
  experiencePoints: number;
  inspiration: boolean;

  // Ability Scores (base)
  abilityScores: Record<AbilityName, number>;
  // Racial / Other bonuses
  abilityBonuses: Record<AbilityName, number>;
  // ASI bonuses (from level-ups)
  asiBonuses: Record<AbilityName, number>;

  // Saving throw proficiencies
  savingThrowProficiencies: Record<AbilityName, boolean>;

  // Skill proficiencies & expertise
  skillProficiencies: Record<string, boolean>;
  skillExpertise: Record<string, boolean>;

  // Combat
  armorClass: number | null;
  equippedArmor?: string;
  equippedShield?: boolean;
  equippedSlots?: Partial<Record<string, any>>;
  customItems?: any[];
  initiativeOverride: number | null;
  speed: number;
  hpMax: number | null;
  hpCurrent: number;
  hpTemp: number;
  hitDice: string;
  hitDiceSpent?: number;

  // Death saves
  deathSaveSuccesses: number;
  deathSaveFailures: number;

  // Attacks
  attacks: Attack[];

  // Currency
  cp: number;
  sp: number;
  ep: number;
  gp: number;
  pp: number;

  // Personality
  personalityTraits: string;
  ideals: string;
  bonds: string;
  flaws: string;

  // Other
  otherProficienciesLanguages: string;
  featuresTraits: string;
  traitsList?: TraitItem[];
  equipment: string;
  potions?: PotionItem[];
  inventoryGear?: GearItem[];

  // Page 2
  gender?: string;
  age: string;
  height: string;
  weight: string;
  eyes: string;
  skin: string;
  hair: string;
  appearance: string;
  alliesOrganizations: string;
  additionalFeaturesTraits: string;
  backstory: string;
  treasure: string;

  // Page 3: Spellcasting
  spellcastingClass: string;
  spellcastingAbility: AbilityName | '';
  spellSlots: Record<number, SpellSlotInfo>;
  cantrips: string[];
  spellsByLevel: Record<number, SpellEntry[]>;

  // Level-up history
  levelHistory: LevelUpEntry[];

  // Portrait (optional URL or Base64)
  portraitUrl?: string | null;
}

export interface CarryingCapacity {
  maxCarry: number;     // STR * 15 (lbs) * multiplier
  pushDragLift: number; // STR * 30 (lbs) * multiplier
  isPowerfulBuild: boolean;
}

export interface JumpDistances {
  longRun: number;       // STR (ft)
  longStanding: number;  // floor(STR / 2) (ft)
  highRun: number;       // max(0, 3 + STR mod) (ft)
  highStanding: number;  // max(0, floor((3 + STR mod) / 2)) (ft)
}

export interface ShortRestOptions {
  diceSpent: number;
  hpHealed: number;
  resetWarlockSlots?: boolean;
}

export type ArmorCategoryType = 'light' | 'medium' | 'heavy' | 'shield' | 'robe';

export interface ArmorModeOption {
  key: string;
  name: string;
  ac: number;
  description: string;
  category: 'unarmored' | 'light' | 'medium' | 'heavy';
}

export type BaseGenderChoice = 'Мужской' | 'Женский' | 'Другой';
