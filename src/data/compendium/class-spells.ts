// D&D 5e Class & Subclass Spell Access Rules and Verification
// Accurately enforces spell lists for all 13 classes, subclasses (Domains, Patrons, Oaths, Circles, etc.),
// as well as Feats (Magic Initiate, Fey Touched, Shadow Touched, Ritual Caster) and Races.

import type { CharacterData } from '@/lib/dnd-types';
import {
  SUBCLASS_EXPANDED_SPELLS,
  SUBCLASS_FULL_CLASS_SPELLS,
} from 'dnd-shared/classes-core';
import { DND_COMPENDIUM_SPELLS, findSpellByName, type DndSpell } from './spells';
import { getRacialFeaturesForLevel } from './race-progression';
import { getSpellSlotsForClassLevel } from './class-progression';
import { GENIE_KINDS, type GenieKindId } from './warlock-choices';

export { SUBCLASS_EXPANDED_SPELLS, SUBCLASS_FULL_CLASS_SPELLS };

export interface SpellCheckResult {
  allowed: boolean;
  source: 'class' | 'subclass' | 'feat' | 'race' | 'universal' | 'other';
  sourceLabel: string;
  reason?: string;
}

/**
 * Checks if a spell is allowed for a character by their class, subclass, feats, or race.
 */
export function isSpellAllowedForCharacter(char: CharacterData, spell: DndSpell | string): SpellCheckResult {
  const spellObj = typeof spell === 'string' ? findSpellByName(spell) : spell;
  if (!spellObj) {
    return { allowed: true, source: 'other', sourceLabel: 'Пользовательское' };
  }

  const charClass = (char.className || char.spellcastingClass || '').trim().toLowerCase();
  const charSubclass = (char.subclass || '').trim().toLowerCase();

  // 1. Check primary class spell list
  const spellClasses = (spellObj.classes || []).map(c => c.toLowerCase());
  if (charClass && spellClasses.includes(charClass)) {
    const rawClass = spellObj.classes?.find(c => c.toLowerCase() === charClass) || char.className || 'Класс';
    return {
      allowed: true,
      source: 'class',
      sourceLabel: rawClass
    };
  }

  // 1b. Check Bard Magical Secrets (Тайны магии: 10, 14, 18 levels, or Lore Bard at level 6)
  if (charClass.includes('бард') || charClass.includes('bard')) {
    const isLore = charSubclass.includes('знан') || charSubclass.includes('lore');
    if ((char.level || 1) >= 10 || (isLore && (char.level || 1) >= 6)) {
      return {
        allowed: true,
        source: 'class',
        sourceLabel: 'Бард (Тайны магии)'
      };
    }
  }

  // 2. Check full-class inherited subclasses (e.g. Divine Soul -> Cleric, Eldritch Knight -> Wizard, Arcane Trickster -> Wizard)
  if (charSubclass && SUBCLASS_FULL_CLASS_SPELLS[charSubclass]) {
    const inheritedClass = SUBCLASS_FULL_CLASS_SPELLS[charSubclass].toLowerCase();
    if (spellClasses.includes(inheritedClass)) {
      return {
        allowed: true,
        source: 'subclass',
        sourceLabel: `${char.subclass || ''} (${SUBCLASS_FULL_CLASS_SPELLS[charSubclass]})`
      };
    }
  }

  // 2b. Chronurgy / Graviturgy Dunamancy spells (Explorer's Guide to Wildemount)
  if (
    charSubclass &&
    (charSubclass.includes('хронург') || charSubclass.includes('chronurg') || charSubclass.includes('гравитург') || charSubclass.includes('graviturg')) &&
    spellClasses.length === 0
  ) {
    return {
      allowed: true,
      source: 'subclass',
      sourceLabel: `${char.subclass || ''} (Дюнамантия)`
    };
  }

  // 3. Check Subclass Expanded Spells (Domains, Patrons, Oaths, Circles, etc.)
  if (charSubclass) {
    // 3a. Warlock Genie Kind-specific expanded spells (Dao, Djinni, Efreeti, Marid)
    if (charSubclass.includes('джинн') || charSubclass.includes('гений') || charSubclass.includes('genie')) {
      const explicitGenie = (
        (char as unknown as { genieKind?: string }).genieKind ||
        (char.levelHistory || []).find(h => h.genieKind)?.genieKind ||
        ''
      )
        .trim()
        .toLowerCase();
      let kindId: GenieKindId | undefined =
        explicitGenie && explicitGenie in GENIE_KINDS ? (explicitGenie as GenieKindId) : undefined;

      if (!kindId) {
        for (const t of char.traitsList || []) {
          const tid = (t.id || '').toLowerCase();
          const tname = (t.name || '').toLowerCase();
          if (tid.startsWith('genie-')) {
            const candidate = tid.replace('genie-', '') as GenieKindId;
            if (candidate in GENIE_KINDS) {
              kindId = candidate;
              break;
            }
          }
          if (
            tid === 'warlock-genie-kind' ||
            tname.includes('вид джинна') ||
            tname.includes('покровитель: джинн')
          ) {
            if (tname.includes('дао') || tname.includes('dao') || tname.includes('земля')) kindId = 'dao';
            else if (tname.includes('ифрит') || tname.includes('efreet') || tname.includes('огонь')) kindId = 'efreeti';
            else if (tname.includes('марид') || tname.includes('marid') || tname.includes('вода')) kindId = 'marid';
            else if (
              tname.includes('воздух') ||
              tname.includes('djinni') ||
              tname.includes('(джинн') ||
              tname.includes(': джинн')
            ) {
              kindId = 'djinni';
            }
            if (kindId) break;
          }
        }
      }

      if (kindId && GENIE_KINDS[kindId]) {
        const kind = GENIE_KINDS[kindId];
        const genieSpells = Object.values(kind.spells).flat();
        const foundGenie = genieSpells.some(s => {
          if (s.toLowerCase() === spellObj.name.toLowerCase()) return true;
          if (spellObj.nameEn && s.toLowerCase() === spellObj.nameEn.toLowerCase()) return true;
          const resolved = findSpellByName(s);
          return Boolean(
            resolved &&
              (resolved.id === spellObj.id || resolved.name.toLowerCase() === spellObj.name.toLowerCase())
          );
        });
        if (foundGenie) {
          return {
            allowed: true,
            source: 'subclass',
            sourceLabel: `${char.subclass || 'Гений'} (${kind.name})`,
          };
        }
      }
    }

    for (const [subKey, bonusSpells] of Object.entries(SUBCLASS_EXPANDED_SPELLS)) {
      if (charSubclass.includes(subKey) || subKey.includes(charSubclass)) {
        const found = bonusSpells.some(s => {
          if (s.toLowerCase() === spellObj.name.toLowerCase()) return true;
          if (spellObj.nameEn && s.toLowerCase() === spellObj.nameEn.toLowerCase()) return true;
          const resolved = findSpellByName(s);
          return Boolean(resolved && (resolved.id === spellObj.id || resolved.name.toLowerCase() === spellObj.name.toLowerCase()));
        });
        if (found) {
          return {
            allowed: true,
            source: 'subclass',
            sourceLabel: char.subclass || 'Подкласс'
          };
        }
      }
    }
  }

  // 4. Check Feat sources (Magic Initiate, Fey Touched, Shadow Touched, Ritual Caster)
  const traits = char.traitsList || [];
  const traitNames = traits.map(t => `${t.id || ''} ${t.name || ''}`.toLowerCase().replace(/ё/g, 'е'));

  // Fey Touched (Затронутый феями / Прикосновение фей: Туманный шаг + 1st level Divination/Enchantment)
  if (
    traitNames.some(
      t =>
        t.includes('затронутый феями') ||
        t.includes('прикосновение фей') ||
        t.includes('фейский') ||
        t.includes('fey touched') ||
        t.includes('fey-touched')
    )
  ) {
    if (
      spellObj.name.toLowerCase() === 'туманный шаг' ||
      (spellObj.level === 1 && (spellObj.school === 'Прорицание' || spellObj.school === 'Очарование'))
    ) {
      return { allowed: true, source: 'feat', sourceLabel: 'Черта: Затронутый феями' };
    }
  }

  // Shadow Touched (Затронутый тенью / Прикосновение теней: Невидимость + 1st level Illusion/Necromancy)
  if (
    traitNames.some(
      t =>
        t.includes('затронутый тенью') ||
        t.includes('прикосновение теней') ||
        t.includes('теневой') ||
        t.includes('shadow touched') ||
        t.includes('shadow-touched')
    )
  ) {
    if (
      spellObj.name.toLowerCase() === 'невидимость' ||
      (spellObj.level === 1 && (spellObj.school === 'Иллюзия' || spellObj.school === 'Некромантия'))
    ) {
      return { allowed: true, source: 'feat', sourceLabel: 'Черта: Затронутый тенью' };
    }
  }

  // Magic Initiate (Посвящённый в магию: cantrips & 1st level spells of any class)
  if (
    traitNames.some(
      t =>
        t.includes('посвященный в магию') ||
        t.includes('magic initiate') ||
        t.includes('magic-initiate')
    )
  ) {
    if (spellObj.level <= 1) {
      return { allowed: true, source: 'feat', sourceLabel: 'Черта: Посвящённый в магию' };
    }
  }

  // Ritual Caster (Ритуальный заклинатель: ritual spells)
  if (
    traitNames.some(
      t =>
        t.includes('ритуальный') ||
        t.includes('ritual caster') ||
        t.includes('ritual-caster')
    )
  ) {
    if (spellObj.ritual) {
      return { allowed: true, source: 'feat', sourceLabel: 'Черта: Ритуальный заклинатель' };
    }
  }

  // 5. Check Racial sources (Innate spells e.g. Tiefling, Drow, Genasi, Triton)
  for (let lvl = 1; lvl <= (char.level || 1); lvl++) {
    const racialFeats = getRacialFeaturesForLevel(char.race, char.subrace, lvl);
    for (const rf of racialFeats) {
      if (rf.spell && rf.spell.name.toLowerCase() === spellObj.name.toLowerCase()) {
        return { allowed: true, source: 'race', sourceLabel: `Раса: ${char.race}` };
      }
    }
  }

  // If character has no spellcasting class selected yet, treat as open
  if (!charClass) {
    return { allowed: true, source: 'other', sourceLabel: 'Общее' };
  }

  // Not allowed without an external source
  const primaryClassesText = spellObj.classes && spellObj.classes.length > 0 
    ? spellObj.classes.join(', ') 
    : 'Другой класс';

  return {
    allowed: false,
    source: 'other',
    sourceLabel: `⚠️ ${primaryClassesText}`,
    reason: `Заклинание «${spellObj.name}» доступно классам: ${primaryClassesText}. Класс персонажа: «${char.className || 'Без класса'}»${char.subclass ? ` (${char.subclass})` : ''}.`
  };
}

/**
 * Returns the highest spell slot level currently available to the character (1-9), or 0 if no slots.
 */
export function getMaxAvailableSpellSlotLevel(char: CharacterData, customLevel?: number): number {
  let maxSlot = 0;
  // 1. Check char.spellSlots from sheet
  for (let lvl = 1; lvl <= 9; lvl++) {
    if (char.spellSlots && char.spellSlots[lvl] && char.spellSlots[lvl].totalSlots > 0) {
      maxSlot = Math.max(maxSlot, lvl);
    }
  }
  // 2. Also check class progression table for char.className / spellcastingClass and level
  const effectiveClass = char.className || char.spellcastingClass || '';
  const level = customLevel || char.level || 1;
  if (effectiveClass) {
    const classSlots = getSpellSlotsForClassLevel(effectiveClass, level, char.subclass);
    if (classSlots) {
      for (const [lvlStr, count] of Object.entries(classSlots)) {
        if (count > 0) {
          maxSlot = Math.max(maxSlot, Number(lvlStr));
        }
      }
    }
    // Warlock Mystic Arcanum: Warlocks get 6th circle at 11, 7th at 13, 8th at 15, 9th at 17
    const cleanClass = effectiveClass.trim().toLowerCase();
    if (cleanClass.includes('колдун') || cleanClass.includes('warlock')) {
      if (level >= 17) maxSlot = Math.max(maxSlot, 9);
      else if (level >= 15) maxSlot = Math.max(maxSlot, 8);
      else if (level >= 13) maxSlot = Math.max(maxSlot, 7);
      else if (level >= 11) maxSlot = Math.max(maxSlot, 6);
    }

    // Third casters: Eldritch Knight (Мистический рыцарь) / Arcane Trickster (Мистический ловкач)
    const sub = (char.subclass || '').toLowerCase();
    if (sub.includes('мистический рыцарь') || sub.includes('eldritch knight') || sub.includes('мистический ловкач') || sub.includes('arcane trickster')) {
      if (level >= 19) maxSlot = Math.max(maxSlot, 4);
      else if (level >= 13) maxSlot = Math.max(maxSlot, 3);
      else if (level >= 7) maxSlot = Math.max(maxSlot, 2);
      else if (level >= 3) maxSlot = Math.max(maxSlot, 1);
    }
  }
  return maxSlot;
}

/**
 * Checks if a spell level is supported by the character's available spell slots.
 * Cantrips (level 0) are always allowed.
 * Leveled spells (1-9) require spell slots of that level or higher.
 */
export function isSpellLevelAllowedForCharacter(char: CharacterData, spellLevel: number, customLevel?: number): {
  allowed: boolean;
  maxSlot: number;
  reason?: string;
} {
  if (spellLevel === 0) {
    return { allowed: true, maxSlot: getMaxAvailableSpellSlotLevel(char, customLevel) };
  }
  const maxSlot = getMaxAvailableSpellSlotLevel(char, customLevel);
  if (spellLevel > maxSlot) {
    return {
      allowed: false,
      maxSlot,
      reason: `Заклинание требует ячейки ${spellLevel}-го уровня. У вашего персонажа доступны ячейки только до ${maxSlot || '0 (нет ячеек)'}-го уровня.`
    };
  }
  return { allowed: true, maxSlot };
}

/**
 * Returns filtered list of spells suitable for this character's class, subclass, feats, and race.
 * Optionally also filters strictly by available spell slots.
 */
export function getAvailableSpellsForCharacter(
  char: CharacterData,
  options?: { checkSlots?: boolean; customLevel?: number }
): DndSpell[] {
  const maxSlot = options?.checkSlots ? getMaxAvailableSpellSlotLevel(char, options.customLevel) : 9;
  return DND_COMPENDIUM_SPELLS.filter(s => {
    if (options?.checkSlots && s.level > maxSlot) {
      return false;
    }
    return isSpellAllowedForCharacter(char, s).allowed;
  });
}
