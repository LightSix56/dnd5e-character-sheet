import { CORE_RACES as SHARED_CORE_RACES, findCoreRace, type CoreRace, type CoreSubrace } from 'dnd-shared/races-core';
import { HOMEBREW_RACES } from 'dnd-shared/homebrew';
import type { CompendiumRace, CompendiumSubrace } from './types';
import { LOCAL_HOMEBREW_RACES } from './local-homebrew';

export * from './types';

// Preserve legacy subrace IDs expected by existing saved sheets and wizard helpers
const SUBRACE_ID_COMPAT: Record<string, string> = {
  'variant-human': 'human-variant',
  'high-elf': 'elf-high',
};

function mapCoreSubrace(sr: CoreSubrace): CompendiumSubrace {
  return {
    id: SUBRACE_ID_COMPAT[sr.id] ?? sr.id,
    name: sr.name,
    nameEn: sr.nameEn,
    description: sr.description,
    abilityBonuses: (sr.abilityBonuses ?? {}) as CompendiumSubrace['abilityBonuses'],
    traits: sr.traits.map(t => ({ name: t.name, description: t.description })),
    ...(sr.speeds?.walk !== undefined ? { speed: sr.speeds.walk } : {}),
    ...(sr.choices ? { choices: sr.choices } : {}),
  };
}

function mapCoreRace(r: CoreRace): CompendiumRace {
  return {
    id: r.id,
    name: r.name,
    nameEn: r.nameEn,
    source: r.source,
    category: r.category,
    description: r.description,
    abilityBonuses: (r.abilityBonuses ?? {}) as CompendiumRace['abilityBonuses'],
    speed: r.speeds?.walk ?? 30,
    size: r.size === 'Средний или Маленький' ? 'Средний' : r.size,
    darkvision: r.darkvision ?? 0,
    languages: r.languages,
    traits: r.traits.map(t => ({ name: t.name, description: t.description })),
    subraces: (r.subraces ?? []).map(mapCoreSubrace),
    ...(r.choices ? { choices: r.choices } : {}),
    ...(r.aliases && r.aliases.length > 0 ? { aliases: r.aliases } : {}),
  };
}

const mappedOfficial: CompendiumRace[] = SHARED_CORE_RACES.map(mapCoreRace);
const mappedHomebrew: CompendiumRace[] = (HOMEBREW_RACES as unknown as CoreRace[]).map(
  r => mapCoreRace(r) as unknown as CompendiumRace
);

export const CORE_RACES: CompendiumRace[] = mappedOfficial.filter(
  r => r.category === 'core' || r.id === 'custom-lineage'
);

export const MULTIVERSE_RACES: CompendiumRace[] = mappedOfficial.filter(
  r => r.category === 'multiverse'
);

export const SUPPLEMENT_RACES: CompendiumRace[] = [
  ...mappedOfficial.filter(
    r => r.category !== 'core' && r.category !== 'multiverse' && r.id !== 'custom-lineage'
  ),
  ...mappedHomebrew,
  ...LOCAL_HOMEBREW_RACES,
];

export const DND_COMPENDIUM_RACES: CompendiumRace[] = [
  ...mappedOfficial,
  ...mappedHomebrew,
  ...LOCAL_HOMEBREW_RACES,
];

const raceById = new Map(DND_COMPENDIUM_RACES.map(r => [r.id, r]));

export function findRaceByName(name: string): CompendiumRace | undefined {
  if (!name) return undefined;
  const n = name.trim().toLowerCase();
  if (!n) return undefined;

  const coreMatch = findCoreRace(name, undefined, { fuzzy: true });
  if (coreMatch) {
    const mapped = raceById.get(coreMatch.race.id);
    if (mapped) return mapped;
  }

  return DND_COMPENDIUM_RACES.find(
    r =>
      r.id.toLowerCase() === n ||
      r.name.toLowerCase() === n ||
      r.nameEn.toLowerCase() === n ||
      (r.aliases && r.aliases.some(a => a.toLowerCase() === n || n.includes(a.toLowerCase()))) ||
      n.startsWith(r.name.toLowerCase()) ||
      n.startsWith(r.nameEn.toLowerCase())
  );
}
