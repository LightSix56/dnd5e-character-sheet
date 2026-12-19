import type { CharacterData } from '@/lib/dnd-types';
import {
  getAvailableSpellsForCharacter,
  getRacialFeaturesForLevel,
} from '@/data/compendium';
import type { AutoGrantedSpell } from '@/data/compendium/auto-spells-engine';
import { DND_COMPENDIUM_SPELLS, type DndSpell } from '@/data/compendium/spells';
import {
  filterAvailableSpells,
  getKnownSpellNames,
  normalizeSpellName,
} from '@/components/levelup/level-up-choices';

type RacialFeatureItem = ReturnType<typeof getRacialFeaturesForLevel>[number];

export interface NewSpellDraft {
  level: number;
  name: string;
  prepared: boolean;
  isCustom?: boolean;
}

export function getAvailableClassSpells(
  charWithEffectiveSubclass: CharacterData,
  isCasterAtNewLevel: boolean
): DndSpell[] {
  if (!isCasterAtNewLevel) return [];
  return getAvailableSpellsForCharacter(charWithEffectiveSubclass);
}

export function getAvailableCantrips(availableClassSpells: DndSpell[]): DndSpell[] {
  const list = availableClassSpells.filter(s => s.level === 0);
  const effectiveList = list.length > 0 ? list : DND_COMPENDIUM_SPELLS.filter(s => s.level === 0);
  return [...effectiveList].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}

export function getAvailableSpellsForLevel(
  availableClassSpells: DndSpell[],
  lvl: number
): DndSpell[] {
  const list = availableClassSpells.filter(s => s.level === lvl);
  const effectiveList = list.length > 0 ? list : DND_COMPENDIUM_SPELLS.filter(s => s.level === lvl);
  return [...effectiveList].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}

export function getActiveAutoSpells(
  autoSpells: AutoGrantedSpell[],
  racialFeatures: RacialFeatureItem[],
  selectedRacialFeatures: Record<string, boolean>
): AutoGrantedSpell[] {
  return autoSpells.filter(as => {
    if (!as.isRacial) return true;
    const matchingRf = racialFeatures.find(
      rf => rf.spell && normalizeSpellName(rf.spell.name) === normalizeSpellName(as.name)
    );
    return matchingRf ? Boolean(selectedRacialFeatures[matchingRf.name]) : true;
  });
}

export function getBaseKnownSpells(
  char: CharacterData,
  activeAutoSpells: AutoGrantedSpell[],
  racialFeatures: RacialFeatureItem[],
  selectedRacialFeatures: Record<string, boolean>
): Set<string> {
  const additional = [
    ...activeAutoSpells.map(s => s.name),
    ...racialFeatures
      .filter(rf => selectedRacialFeatures[rf.name] && rf.spell)
      .map(rf => rf.spell!.name),
  ];
  return getKnownSpellNames(char, additional);
}

export function getSelectableCantrips(params: {
  availableCantrips: DndSpell[];
  baseKnownSpells: Set<string>;
  newCantrips: string[];
  index: number;
  currentName?: string;
  needsPactBoon?: boolean;
  selectedPactBoon?: string;
  selectedTomeCantrips?: string[];
  needsArcaneArcherSkill?: boolean;
  selectedArcaneArcherCantrip?: string;
}): DndSpell[] {
  const {
    availableCantrips,
    baseKnownSpells,
    newCantrips,
    index,
    currentName,
    needsPactBoon,
    selectedPactBoon,
    selectedTomeCantrips = [],
    needsArcaneArcherSkill,
    selectedArcaneArcherCantrip,
  } = params;

  const otherSelected = newCantrips
    .filter((c, idx) => idx !== index && c.trim())
    .map(normalizeSpellName);
  const otherTome =
    needsPactBoon && selectedPactBoon === 'tome'
      ? selectedTomeCantrips.map(normalizeSpellName)
      : [];
  const otherArcher =
    needsArcaneArcherSkill && selectedArcaneArcherCantrip
      ? [normalizeSpellName(selectedArcaneArcherCantrip)]
      : [];
  const excludeSet = new Set([
    ...baseKnownSpells,
    ...otherSelected,
    ...otherTome,
    ...otherArcher,
  ]);
  return filterAvailableSpells(availableCantrips, excludeSet, currentName);
}

export function getSelectableSpells(params: {
  availableClassSpells: DndSpell[];
  baseKnownSpells: Set<string>;
  newSpells: NewSpellDraft[];
  index: number;
  level: number;
  currentName?: string;
}): DndSpell[] {
  const { availableClassSpells, baseKnownSpells, newSpells, index, level, currentName } = params;
  const otherSelected = newSpells
    .filter((s, idx) => idx !== index && s.name.trim())
    .map(s => normalizeSpellName(s.name));
  const excludeSet = new Set([...baseKnownSpells, ...otherSelected]);
  const classSpells = getAvailableSpellsForLevel(availableClassSpells, level);
  return filterAvailableSpells(classSpells, excludeSet, currentName);
}
