// D&D 5e Race & Subrace Level-Scaling Progression Database
// Derived from dnd-shared/races-core with backward-compatible subrace/name normalization.
import {
  CORE_RACES as SHARED_CORE_RACES,
  findCoreRace,
  type CoreRace,
  type RaceProgressionItem,
} from 'dnd-shared/races-core';

export interface RaceProgressionFeature {
  race: string;
  subrace: string | null;
  level: number;
  name: string;
  description: string;
  spell?: { name: string; level: number; prepared: boolean } | null;
}

const SUBRACE_PROGRESSION_NAME_MAP: Record<string, string> = {
  'protector-aasimar': 'Защитник',
  'scourge-aasimar': 'Каратель',
  'fallen-aasimar': 'Падший',
  'drow': 'Дроу',
};

const FEATURE_NAME_COMPAT: Record<string, string> = {
  'Дьявольское наследие (Адское возмездие)': 'Адское возмездие (Адское наследие)',
  'Дьявольское наследие (Тьма)': 'Тьма (Адское наследие)',
  'Магия дроу (Огонь фей)': 'Огонь фей (Магия дроу)',
  'Магия дроу (Тьма)': 'Тьма (Магия дроу)',
};

const legacyRaceNames = new Set(
  SHARED_CORE_RACES.filter(r => r.editionVariant !== 'mpmm').map(r => r.name)
);

function getRaceLabel(race: CoreRace): string {
  return race.editionVariant === 'mpmm' && legacyRaceNames.has(race.name)
    ? `${race.name} (MPMM)`
    : race.name;
}

function resolveSubraceName(race: CoreRace, subraceId?: string): string | null {
  if (!subraceId) return null;
  if (SUBRACE_PROGRESSION_NAME_MAP[subraceId]) {
    return SUBRACE_PROGRESSION_NAME_MAP[subraceId];
  }
  const found = race.subraces.find(sr => sr.id === subraceId);
  return found ? found.name.replace(/\s*\([^)]+\)\s*$/, '').trim() : subraceId;
}

function mapProgressionItem(race: CoreRace, item: RaceProgressionItem): RaceProgressionFeature {
  const subrace = resolveSubraceName(race, item.subraceId);
  const compatName =
    !item.subraceId || item.subraceId === 'drow'
      ? (FEATURE_NAME_COMPAT[item.name] ?? item.name)
      : item.name;

  return {
    race: getRaceLabel(race),
    subrace,
    level: item.level,
    name: compatName,
    description: item.description,
    spell: item.spell
      ? { name: item.spell.name, level: item.spell.level, prepared: true }
      : null,
  };
}

function resolveCoreRaceForProgression(raceName: string, subraceName?: string) {
  // Normalize legacy Cyrillic spelling "Гитьянки" (soft sign) -> "Гитъянки" (hard sign) used in dnd-shared
  const normalizedRace = raceName.replace(/гитьянки/gi, 'Гитъянки');
  const normalizedSubrace = subraceName?.replace(/гитьянки/gi, 'Гитъянки');
  return findCoreRace(normalizedRace, normalizedSubrace);
}

export const DND_RACE_PROGRESSION: RaceProgressionFeature[] = SHARED_CORE_RACES.flatMap(race => {
  if (!race.progression || race.progression.length === 0) return [];
  return race.progression.map(item => mapProgressionItem(race, item));
});

export function getRacialHPBonusPerLevel(raceName: string, subraceName?: string): number {
  if (!raceName) return 0;
  const resolved = resolveCoreRaceForProgression(raceName, subraceName);
  // Hill Dwarf (Холмовой дварф / Холмовой дворф): +1 HP per level
  if (
    (resolved?.race.id === 'dwarf' && resolved?.subrace?.id === 'hill-dwarf') ||
    (/дворф|дварф/i.test(raceName) && /холм|hill/i.test(subraceName || ''))
  ) {
    return 1;
  }
  return 0;
}

export function getRacialFeaturesForLevel(
  raceName: string,
  subraceName: string | undefined,
  level: number
): RaceProgressionFeature[] {
  if (!raceName) return [];
  const resolved = resolveCoreRaceForProgression(raceName, subraceName);
  if (!resolved?.race.progression?.length) return [];

  const matched = resolved.race.progression
    .filter(p => p.level === level && (!p.subraceId || p.subraceId === resolved.subrace?.id))
    .map(p => mapProgressionItem(resolved.race, p));

  const seen = new Set<string>();
  return matched.filter(feat => {
    const key = `${feat.level}:${(feat.spell?.name ?? feat.name).toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
