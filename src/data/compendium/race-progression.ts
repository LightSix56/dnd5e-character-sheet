// D&D 5e Race & Subrace Level-Scaling Progression Database
// Derived from dnd-shared/races-core with backward-compatible subrace/name normalization.
import { CORE_RACES as SHARED_CORE_RACES, type CoreRace } from 'dnd-shared/races-core';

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

function resolveSubraceName(race: CoreRace, subraceId?: string): string | null {
  if (!subraceId) return null;
  if (SUBRACE_PROGRESSION_NAME_MAP[subraceId]) {
    return SUBRACE_PROGRESSION_NAME_MAP[subraceId];
  }
  const found = race.subraces.find(sr => sr.id === subraceId);
  return found ? found.name.replace(/\s*\([^)]+\)\s*$/, '').trim() : subraceId;
}

const legacyRaceNames = new Set(
  SHARED_CORE_RACES.filter(r => r.editionVariant !== 'mpmm').map(r => r.name)
);

export const DND_RACE_PROGRESSION: RaceProgressionFeature[] = SHARED_CORE_RACES.flatMap(race => {
  if (!race.progression || race.progression.length === 0) return [];
  const raceLabel =
    race.editionVariant === 'mpmm' && legacyRaceNames.has(race.name)
      ? `${race.name} (MPMM)`
      : race.name;

  return race.progression.map(item => {
    const subrace = resolveSubraceName(race, item.subraceId);
    const compatName =
      !item.subraceId || item.subraceId === 'drow'
        ? (FEATURE_NAME_COMPAT[item.name] ?? item.name)
        : item.name;

    return {
      race: raceLabel,
      subrace,
      level: item.level,
      name: compatName,
      description: item.description,
      spell: item.spell
        ? { name: item.spell.name, level: item.spell.level, prepared: true }
        : null,
    };
  });
});

export function getRacialHPBonusPerLevel(raceName: string, subraceName?: string): number {
  if (!raceName) return 0;
  const r = raceName.toLowerCase();
  const sr = (subraceName || '').toLowerCase();
  // Hill Dwarf (Холмовой дворф): +1 HP per level
  if (r.includes('дворф') && (sr.includes('холм') || sr.includes('hill'))) {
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
  const r = raceName.trim().toLowerCase().replace(/ё/g, 'е');
  const sr = (subraceName || '').trim().toLowerCase().replace(/ё/g, 'е');

  const matched = DND_RACE_PROGRESSION.filter(feat => {
    if (feat.level !== level) return false;

    const featRace = feat.race.toLowerCase().replace(/ё/g, 'е');
    const raceMatch = r.includes(featRace) || featRace.includes(r);
    if (!raceMatch) return false;

    if (feat.subrace) {
      if (!sr) return false;
      const featSub = feat.subrace.toLowerCase().replace(/ё/g, 'е');
      return sr.includes(featSub) || featSub.includes(sr);
    }

    return true;
  });

  const seen = new Set<string>();
  return matched.filter(feat => {
    const key = `${feat.level}:${(feat.spell?.name ?? feat.name).toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
