import { CompendiumFeat } from './feats';
import {
  resolveClassId,
  resolveFeatId,
  resolveRaceId,
  resolveSubraceId,
  stripRaceEditionSuffix,
} from '@/lib/canonical-ids';

export interface CharacterPrereqContext {
  stats?: Record<string, number>;
  level?: number;
  race?: string;
  raceId?: string;
  subrace?: string;
  subraceId?: string;
  className?: string;
  classId?: string;
  armorProficiencies?: string[];
  canCastSpells?: boolean;
  existingFeatNames?: string[];
  existingFeatIds?: string[];
  background?: string;
  backgroundId?: string;
}

export interface PrerequisiteCheckResult {
  satisfied: boolean;
  unmetReason?: string;
  requirementText?: string;
}

/**
 * Checks whether a character satisfies the prerequisites of a feat (D&D 5e official rules).
 * Returns `satisfied: true` if all conditions are met or if the feat has no requirements.
 * Returns `satisfied: false` with a clear human-readable `unmetReason` otherwise.
 */
export function checkFeatPrerequisites(
  feat: CompendiumFeat,
  context: CharacterPrereqContext
): PrerequisiteCheckResult {
  if (!feat.prerequisite || feat.prerequisite.trim() === '') {
    return { satisfied: true };
  }

  const prereq = feat.prerequisite.trim();
  const lowerPrereq = prereq.toLowerCase();

  // Helper stat getters
  const getStat = (nameRu: string, nameEn: string): number => {
    if (!context.stats) return 10;
    return context.stats[nameRu] ?? context.stats[nameEn] ?? context.stats[nameRu.toUpperCase()] ?? 10;
  };

  // 1. Level Check (e.g., "4 уровень", "4 уровень, ...")
  const levelMatch = prereq.match(/(\d+)\s*уровень/i);
  if (levelMatch) {
    const reqLevel = parseInt(levelMatch[1], 10);
    const charLevel = context.level ?? 1;
    if (charLevel < reqLevel) {
      return {
        satisfied: false,
        unmetReason: `Требуется: ${reqLevel}-й уровень (у вас ${charLevel}-й)`,
        requirementText: prereq,
      };
    }
  }

  // 2. Ability Score Requirements
  if (lowerPrereq.includes('сила 13 или выше')) {
    const val = getStat('СИЛ', 'str');
    if (val < 13) {
      return {
        satisfied: false,
        unmetReason: `Требуется: Сила 13+ (у вас ${val})`,
        requirementText: prereq,
      };
    }
  }

  if (lowerPrereq.includes('ловкость 13 или выше')) {
    const val = getStat('ЛОВ', 'dex');
    if (val < 13) {
      return {
        satisfied: false,
        unmetReason: `Требуется: Ловкость 13+ (у вас ${val})`,
        requirementText: prereq,
      };
    }
  }

  if (lowerPrereq.includes('харизма 13 или выше')) {
    const val = getStat('ХАР', 'cha');
    if (val < 13) {
      return {
        satisfied: false,
        unmetReason: `Требуется: Харизма 13+ (у вас ${val})`,
        requirementText: prereq,
      };
    }
  }

  if (lowerPrereq.includes('интеллект или мудрость 13 или выше')) {
    const intVal = getStat('ИНТ', 'int');
    const wisVal = getStat('МДР', 'wis');
    if (intVal < 13 && wisVal < 13) {
      return {
        satisfied: false,
        unmetReason: `Требуется: Интеллект или Мудрость 13+ (у вас ИНТ ${intVal}, МДР ${wisVal})`,
        requirementText: prereq,
      };
    }
  }

  const resolvedClassId = context.classId ?? resolveClassId(context.className);
  const resolvedRaceId = stripRaceEditionSuffix(context.raceId ?? resolveRaceId(context.race));
  const resolvedSubraceId = context.subraceId ?? resolveSubraceId(context.subrace, context.race);

  // 3. Spellcasting Ability
  if (
    lowerPrereq.includes('способность накладывать хотя бы одно заклинание') ||
    lowerPrereq.includes('использование заклинаний') ||
    lowerPrereq.includes('магия договора')
  ) {
    let canCast = context.canCastSpells;
    if (canCast === undefined && (context.classId || context.className)) {
      const charLevel = context.level ?? 1;
      const lvl1Casters = new Set(['wizard', 'sorcerer', 'warlock', 'cleric', 'druid', 'bard', 'artificer']);
      const lvl2Casters = new Set(['paladin', 'ranger']);
      if (resolvedClassId && lvl1Casters.has(resolvedClassId)) {
        canCast = true;
      } else if (resolvedClassId && lvl2Casters.has(resolvedClassId)) {
        canCast = charLevel >= 2;
      } else {
        canCast = false;
      }
    }

    if (canCast === false) {
      return {
        satisfied: false,
        unmetReason: 'Требуется: Способность накладывать хотя бы одно заклинание',
        requirementText: prereq,
      };
    }
  }

  // 4. Armor Proficiencies
  if (lowerPrereq.includes('владение тяжёлыми доспехами')) {
    const profs = context.armorProficiencies || [];
    const hasHeavy = profs.some(p => /(тяж[её]л|все).*доспех|heavy\s*armor|all\s*armor/i.test(p));
    if (!hasHeavy) {
      return {
        satisfied: false,
        unmetReason: 'Требуется: Владение тяжёлыми доспехами',
        requirementText: prereq,
      };
    }
  } else if (lowerPrereq.includes('владение средними доспехами')) {
    const profs = context.armorProficiencies || [];
    const hasMedium = profs.some(p => /(средн|тяж[её]л|все).*доспех|medium\s*armor|heavy\s*armor|all\s*armor/i.test(p));
    if (!hasMedium) {
      return {
        satisfied: false,
        unmetReason: 'Требуется: Владение средними доспехами',
        requirementText: prereq,
      };
    }
  } else if (lowerPrereq.includes('владение лёгкими доспехами')) {
    const profs = context.armorProficiencies || [];
    const hasLight = profs.some(p => /(л[её]гк|средн|тяж[её]л|все).*доспех|light\s*armor|medium\s*armor|heavy\s*armor|all\s*armor/i.test(p));
    if (!hasLight) {
      return {
        satisfied: false,
        unmetReason: 'Требуется: Владение лёгкими доспехами',
        requirementText: prereq,
      };
    }
  }

  // 4.1. Martial Weapon Proficiency
  if (lowerPrereq.includes('воинским оружием') || lowerPrereq.includes('воинское оружие')) {
    const profs = context.armorProficiencies || [];
    const martialClasses = new Set(['fighter', 'paladin', 'ranger', 'barbarian', 'alt-barbarian']);
    const isMartialClass = Boolean(resolvedClassId && martialClasses.has(resolvedClassId));
    const hasMartialInProfs = profs.some(p => /воинск|martial/i.test(p));
    const hasBg = context.background && /великаний подкидыш/i.test(context.background);

    if (!isMartialClass && !hasMartialInProfs && !hasBg) {
      return {
        satisfied: false,
        unmetReason: 'Требуется: Владение воинским оружием',
        requirementText: prereq,
      };
    }
  }

  // 4.2. Campaign / Background / Specific Class Feats
  if (lowerPrereq.includes('посвящённый в высшее волшебство') || lowerPrereq.includes('посвящение в высшее волшебство')) {
    // Already checked under chained feats or level if chained
  }
  if (lowerPrereq.includes('чародей, волшебник или предыстория «маг высшего волшебства»')) {
    const isMage = resolvedClassId === 'sorcerer' || resolvedClassId === 'wizard';
    const bg = (context.background || '').toLowerCase();
    const hasBg = bg.includes('маг высшего волшебства') || bg.includes('mage of high sorcery');
    if (!isMage && !hasBg) {
      return {
        satisfied: false,
        unmetReason: 'Требуется: Чародей, Волшебник или предыстория «Маг Высшего Волшебства»',
        requirementText: prereq,
      };
    }
  }
  if (lowerPrereq.includes('воин или паладин или предыстория «соламнийский рыцарь»')) {
    const isWarrior = resolvedClassId === 'fighter' || resolvedClassId === 'paladin';
    const bg = (context.background || '').toLowerCase();
    const hasBg = bg.includes('соламнийский рыцарь') || bg.includes('knight of solamnia');
    if (!isWarrior && !hasBg) {
      return {
        satisfied: false,
        unmetReason: 'Требуется: Воин, Паладин или предыстория «Соламнийский Рыцарь»',
        requirementText: prereq,
      };
    }
  }

  // 5. Racial Restrictions
  if (context.raceId || context.race) {
    if (lowerPrereq.includes('эльф (дроу)')) {
      if (resolvedSubraceId !== 'drow') {
        return {
          satisfied: false,
          unmetReason: 'Требуется раса: Дроу (тёмный эльф)',
          requirementText: prereq,
        };
      }
    } else if (lowerPrereq.includes('эльф (высший)')) {
      if (resolvedSubraceId !== 'elf-high' && resolvedSubraceId !== 'high-elf') {
        return {
          satisfied: false,
          unmetReason: 'Требуется раса: Высший эльф',
          requirementText: prereq,
        };
      }
    } else if (lowerPrereq.includes('эльф (лесной)')) {
      if (resolvedSubraceId !== 'wood-elf') {
        return {
          satisfied: false,
          unmetReason: 'Требуется раса: Лесной эльф',
          requirementText: prereq,
        };
      }
    } else if (lowerPrereq.includes('эльф или полуэльф')) {
      if (resolvedRaceId !== 'elf' && resolvedRaceId !== 'half-elf' && resolvedRaceId !== 'astral-elf') {
        return {
          satisfied: false,
          unmetReason: 'Требуется раса: Эльф или Полуэльф',
          requirementText: prereq,
        };
      }
    } else if (lowerPrereq.startsWith('эльф') && !lowerPrereq.includes('полуэльф')) {
      if (resolvedRaceId !== 'elf' && resolvedRaceId !== 'astral-elf') {
        return {
          satisfied: false,
          unmetReason: 'Требуется раса: Эльф',
          requirementText: prereq,
        };
      }
    } else if (lowerPrereq.includes('дварф или маленькая раса')) {
      const smallOrDwarfRaces = new Set(['dwarf', 'halfling', 'gnome', 'kobold', 'goblin', 'fairy', 'autognome']);
      if (!smallOrDwarfRaces.has(resolvedRaceId)) {
        return {
          satisfied: false,
          unmetReason: 'Требуется: Дварф или Маленькая раса',
          requirementText: prereq,
        };
      }
    } else if (lowerPrereq.includes('дварф')) {
      if (resolvedRaceId !== 'dwarf') {
        return {
          satisfied: false,
          unmetReason: 'Требуется раса: Дварф',
          requirementText: prereq,
        };
      }
    } else if (lowerPrereq.includes('полурослик')) {
      if (resolvedRaceId !== 'halfling') {
        return {
          satisfied: false,
          unmetReason: 'Требуется раса: Полурослик',
          requirementText: prereq,
        };
      }
    } else if (lowerPrereq.includes('гном (глубинный гном)')) {
      if (resolvedSubraceId !== 'deep-gnome' && resolvedRaceId !== 'deep-gnome') {
        return {
          satisfied: false,
          unmetReason: 'Требуется раса: Глубинный гном (Свирфнеблин)',
          requirementText: prereq,
        };
      }
    } else if (lowerPrereq.includes('гном')) {
      if (resolvedRaceId !== 'gnome' && resolvedRaceId !== 'deep-gnome') {
        return {
          satisfied: false,
          unmetReason: 'Требуется раса: Гном',
          requirementText: prereq,
        };
      }
    } else if (lowerPrereq.includes('драконорождённый')) {
      if (resolvedRaceId !== 'dragonborn') {
        return {
          satisfied: false,
          unmetReason: 'Требуется раса: Драконорождённый',
          requirementText: prereq,
        };
      }
    } else if (lowerPrereq.includes('тифлинг')) {
      if (resolvedRaceId !== 'tiefling') {
        return {
          satisfied: false,
          unmetReason: 'Требуется раса: Тифлинг',
          requirementText: prereq,
        };
      }
    } else if (lowerPrereq.includes('полуэльф, полуорк или человек')) {
      if (resolvedRaceId !== 'half-elf' && resolvedRaceId !== 'half-orc' && resolvedRaceId !== 'human') {
        return {
          satisfied: false,
          unmetReason: 'Требуется: Полуэльф, Полуорк или Человек',
          requirementText: prereq,
        };
      }
    } else if (lowerPrereq.includes('полуорк')) {
      if (resolvedRaceId !== 'half-orc') {
        return {
          satisfied: false,
          unmetReason: 'Требуется раса: Полуорк',
          requirementText: prereq,
        };
      }
    }
  }

  // 6. Chained Feats Check (e.g. "черта «...»")
  const featNameMatch = prereq.match(/черта\s*[«"]([^»"]+)[»"]/i);
  if (featNameMatch && (context.existingFeatIds || context.existingFeatNames)) {
    const requiredFeatName = featNameMatch[1].toLowerCase();
    const requiredFeatId = resolveFeatId(requiredFeatName);
    const hasById = Boolean(
      requiredFeatId &&
      (context.existingFeatIds?.includes(requiredFeatId) ||
        context.existingFeatNames?.some(n => resolveFeatId(n) === requiredFeatId))
    );
    const hasByName = Boolean(
      context.existingFeatNames?.some(
        n => n.toLowerCase().includes(requiredFeatName) || requiredFeatName.includes(n.toLowerCase())
      )
    );
    if (!hasById && !hasByName) {
      return {
        satisfied: false,
        unmetReason: `Требуется: черта «${featNameMatch[1]}»`,
        requirementText: prereq,
      };
    }
  }

  return { satisfied: true, requirementText: prereq };
}
