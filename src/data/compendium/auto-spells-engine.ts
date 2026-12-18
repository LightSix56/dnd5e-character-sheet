// D&D 5e Auto-Spells Level Progression Engine
// Automatically grants spells unlocked at specific level-ups:
// 1. Subclass expanded / domain / oath / circle / archetype spells
// 2. Innate racial scaling spells (for ALL classes)

import type { CharacterData } from '@/lib/dnd-types';
import { getEffectiveClassId, resolveSubclassId } from '@/lib/canonical-ids';
import { findSpellByName, DND_COMPENDIUM_SPELLS } from './spells';
import { SUBCLASS_EXPANDED_SPELLS } from './class-spells';
import { getRacialFeaturesForLevel } from './race-progression';

export interface AutoGrantedSpell {
  name: string;
  level: number;
  prepared: boolean;
  source: string;
  isRacial?: boolean;
}

/**
 * Returns spells automatically granted to the character upon reaching `newLevel`.
 */
export function getAutoGrantedSpellsForLevel(
  char: CharacterData,
  newLevel: number,
  subclassOverride?: string
): AutoGrantedSpell[] {
  const result: AutoGrantedSpell[] = [];
  const classId = getEffectiveClassId(char);
  const subId =
    (subclassOverride ? resolveSubclassId(subclassOverride, classId) : undefined) ??
    char.subclassId ??
    resolveSubclassId(char.subclass, classId);

  // 1b. Warlock Patron bonus cantrips at level 1
  if (classId === 'warlock' && newLevel === 1) {
    if (subId === 'celestial') {
      result.push({
        name: 'Священное пламя',
        level: 0,
        prepared: true,
        source: 'Покровитель: Небожитель',
      });
      result.push({
        name: 'Свет',
        level: 0,
        prepared: true,
        source: 'Покровитель: Небожитель',
      });
    }
    if (subId === 'undying') {
      result.push({
        name: 'Уход за умирающим',
        level: 0,
        prepared: true,
        source: 'Покровитель: Бессмертный',
      });
    }
  }

  // 1c. Arcane Trickster (Мистический ловкач) level 3: Mage Hand (Волшебная рука)
  if (classId === 'rogue' && newLevel === 3 && subId === 'arcane-trickster') {
    result.push({
      name: 'Волшебная рука',
      level: 0,
      prepared: true,
      source: 'Архетип: Мистический ловкач',
    });
  }

  // 1d. Barbarian Totem Warrior (Путь тотемного воина) ritual spells
  if (classId === 'barbarian' || classId === 'alt-barbarian') {
    if (subId === 'totem-warrior') {
      if (newLevel === 3) {
        result.push({
          name: 'Разговор с животными',
          level: 1,
          prepared: true,
          source: 'Путь тотемного воина: Поиски духа (ритуал)',
        });
        result.push({
          name: 'Животные чувства',
          level: 2,
          prepared: true,
          source: 'Путь тотемного воина: Поиски духа (ритуал)',
        });
      } else if (newLevel === 10) {
        result.push({
          name: 'Общение с природой',
          level: 5,
          prepared: true,
          source: 'Путь тотемного воина: Проводник духов (ритуал)',
        });
      }
    }

    // Path of the Ancestral Guardian: Clairvoyance & Augury at level 10
    if (subId === 'ancestral-guardian' && newLevel === 10) {
      result.push({
        name: 'Подсматривание',
        level: 3,
        prepared: true,
        source: 'Путь предка-хранителя: Совет предков',
      });
      result.push({
        name: 'Гадание',
        level: 2,
        prepared: true,
        source: 'Путь предка-хранителя: Совет предков',
      });
    }

    // Path of Wild Magic: Detect Magic at level 3
    if (subId === 'wild-magic' && newLevel === 3) {
      result.push({
        name: 'Обнаружение магии',
        level: 1,
        prepared: true,
        source: 'Путь дикой магии: Магическое чутьё',
      });
    }
  }

  // 1e. Wizard subclasses (Школа Иллюзии, Школа Некромантии, Школа Преобразования)
  if (classId === 'wizard') {
    // School of Illusion: Minor Illusion at level 2
    if (subId === 'illusion' && newLevel === 2) {
      result.push({
        name: 'Малая иллюзия',
        level: 0,
        prepared: true,
        source: 'Школа Иллюзии: Улучшенная малая иллюзия',
      });
    }

    // School of Necromancy: Animate Dead at level 6
    if (subId === 'necromancy' && newLevel === 6) {
      result.push({
        name: 'Восставший труп',
        level: 3,
        prepared: false,
        source: 'Школа Некромантии: Неживые рабы',
      });
    }

    // School of Transmutation: Polymorph at level 10
    if (subId === 'transmutation' && newLevel === 10) {
      result.push({
        name: 'Превращение',
        level: 4,
        prepared: false,
        source: 'Школа Преобразования: Преобразователь формы',
      });
    }
  }

  // 1e. Ranger archetype bonus cantrips at level 3
  if (classId === 'ranger' && newLevel === 3) {
    if (subId === 'swarmkeeper') {
      result.push({
        name: 'Волшебная рука',
        level: 0,
        prepared: true,
        source: 'Архетип: Хранитель роя',
      });
    }
    if (subId === 'drakewarden') {
      result.push({
        name: 'Чудотворство',
        level: 0,
        prepared: true,
        source: 'Архетип: Наездник на дрейке',
      });
    }
  }

  // 1f. Shadow Magic Sorcerer (Теневая магия) level 3: Darkness (Тьма)
  if (classId === 'sorcerer' && newLevel === 3 && subId === 'shadow-magic') {
    result.push({
      name: 'Тьма',
      level: 2,
      prepared: true,
      source: 'Теневая магия: Глаза тьмы',
    });
  }

  // 2. Subclass expanded spells
  const effectiveSubclass = (subclassOverride || char.subclass || '').trim();
  if (effectiveSubclass || subId) {
    const subLower = effectiveSubclass.toLowerCase();
    let matchedSubKey: string | undefined;
    let bonusSpells: string[] | undefined;

    for (const [key, spells] of Object.entries(SUBCLASS_EXPANDED_SPELLS)) {
      const k = key.toLowerCase();
      if (
        (subLower && (subLower === k || subLower.includes(k) || k.includes(subLower))) ||
        (subId && resolveSubclassId(key, classId) === subId)
      ) {
        matchedSubKey = key;
        bonusSpells = spells;
        break;
      }
    }

    if (bonusSpells && matchedSubKey) {
      let category: 'paladin' | 'cleric' | 'druid' | 'ranger' | 'artificer' | 'sorcerer' | null = null;
      if (
        classId === 'paladin' ||
        classId === 'cleric' ||
        classId === 'druid' ||
        classId === 'ranger' ||
        classId === 'artificer' ||
        classId === 'sorcerer'
      ) {
        category = classId;
      } else {
        // Infer from subclass key
        if (matchedSubKey.startsWith('клятва') || matchedSubKey === 'клятвопреступник') {
          category = 'paladin';
        } else if (matchedSubKey.startsWith('домен')) {
          category = 'cleric';
        } else if (matchedSubKey.startsWith('круг')) {
          category = 'druid';
        } else if (['сумрачный охотник', 'странник горизонта', 'убийца чудовищ', 'странник фей', 'фейский странник', 'хранитель роя'].includes(matchedSubKey)) {
          category = 'ranger';
        } else if (['алхимик', 'бронник', 'артиллерист', 'боевой кузнец'].includes(matchedSubKey)) {
          category = 'artificer';
        }
      }

      let targetCircle = 0;
      let spellNames: string[] = [];

      if (category === 'paladin') {
        if (newLevel === 3) { targetCircle = 1; spellNames = bonusSpells.slice(0, 2); }
        else if (newLevel === 5) { targetCircle = 2; spellNames = bonusSpells.slice(2, 4); }
        else if (newLevel === 9) { targetCircle = 3; spellNames = bonusSpells.slice(4, 6); }
        else if (newLevel === 13) { targetCircle = 4; spellNames = bonusSpells.slice(6, 8); }
        else if (newLevel === 17) { targetCircle = 5; spellNames = bonusSpells.slice(8, 10); }
      } else if (category === 'cleric') {
        if (newLevel === 1) { targetCircle = 1; spellNames = bonusSpells.slice(0, 2); }
        else if (newLevel === 3) { targetCircle = 2; spellNames = bonusSpells.slice(2, 4); }
        else if (newLevel === 5) { targetCircle = 3; spellNames = bonusSpells.slice(4, 6); }
        else if (newLevel === 7) { targetCircle = 4; spellNames = bonusSpells.slice(6, 8); }
        else if (newLevel === 9) { targetCircle = 5; spellNames = bonusSpells.slice(8, 10); }
      } else if (category === 'druid') {
        const isLand = matchedSubKey === 'круг земли';
        const isSpores = matchedSubKey === 'круг спор';
        const isWildfire = matchedSubKey === 'круг дикого огня';
        if (isSpores) {
          if (newLevel === 2) { targetCircle = 0; spellNames = bonusSpells.slice(0, 1); }
          else if (newLevel === 3) { targetCircle = 2; spellNames = bonusSpells.slice(1, 3); }
          else if (newLevel === 5) { targetCircle = 3; spellNames = bonusSpells.slice(3, 5); }
          else if (newLevel === 7) { targetCircle = 4; spellNames = bonusSpells.slice(5, 7); }
          else if (newLevel === 9) { targetCircle = 5; spellNames = bonusSpells.slice(7, 9); }
        } else if (isWildfire) {
          if (newLevel === 2) { targetCircle = 1; spellNames = bonusSpells.slice(0, 2); }
          else if (newLevel === 3) { targetCircle = 2; spellNames = bonusSpells.slice(2, 4); }
          else if (newLevel === 5) { targetCircle = 3; spellNames = bonusSpells.slice(4, 6); }
          else if (newLevel === 7) { targetCircle = 4; spellNames = bonusSpells.slice(6, 8); }
          else if (newLevel === 9) { targetCircle = 5; spellNames = bonusSpells.slice(8, 10); }
        } else {
          if (newLevel === 3) { targetCircle = 2; spellNames = isLand ? bonusSpells.slice(0, 2) : bonusSpells.slice(2, 4); }
          else if (newLevel === 5) { targetCircle = 3; spellNames = bonusSpells.slice(4, 6); }
          else if (newLevel === 7) { targetCircle = 4; spellNames = isLand ? bonusSpells.slice(8, 10) : bonusSpells.slice(6, 8); }
          else if (newLevel === 9) { targetCircle = 5; spellNames = isLand ? bonusSpells.slice(12, 14) : (bonusSpells.length >= 10 ? bonusSpells.slice(8, 10) : bonusSpells.slice(6, 8)); }
        }
      } else if (category === 'ranger') {
        if (newLevel === 3) { targetCircle = 1; spellNames = bonusSpells.slice(0, 1); }
        else if (newLevel === 5) { targetCircle = 2; spellNames = bonusSpells.slice(1, 2); }
        else if (newLevel === 9) { targetCircle = 3; spellNames = bonusSpells.slice(2, 3); }
        else if (newLevel === 13) { targetCircle = 4; spellNames = bonusSpells.slice(3, 4); }
        else if (newLevel === 17) { targetCircle = 5; spellNames = bonusSpells.slice(4, 5); }
      } else if (category === 'artificer') {
        if (newLevel === 3) { targetCircle = 1; spellNames = bonusSpells.slice(0, 2); }
        else if (newLevel === 5) { targetCircle = 2; spellNames = bonusSpells.slice(2, 4); }
        else if (newLevel === 9) { targetCircle = 3; spellNames = bonusSpells.slice(4, 6); }
        else if (newLevel === 13) { targetCircle = 4; spellNames = bonusSpells.slice(6, 8); }
        else if (newLevel === 17) { targetCircle = 5; spellNames = bonusSpells.slice(8, 10); }
      } else if (category === 'sorcerer') {
        const isAberrant = matchedSubKey.includes('аберра') || matchedSubKey.includes('aberrant');
        if (isAberrant) {
          if (newLevel === 1) { targetCircle = 1; spellNames = bonusSpells.slice(0, 3); }
          else if (newLevel === 3) { targetCircle = 2; spellNames = bonusSpells.slice(3, 5); }
          else if (newLevel === 5) { targetCircle = 3; spellNames = bonusSpells.slice(5, 7); }
          else if (newLevel === 7) { targetCircle = 4; spellNames = bonusSpells.slice(7, 9); }
          else if (newLevel === 9) { targetCircle = 5; spellNames = bonusSpells.slice(9, 11); }
        } else {
          if (newLevel === 1) { targetCircle = 1; spellNames = bonusSpells.slice(0, 2); }
          else if (newLevel === 3) { targetCircle = 2; spellNames = bonusSpells.slice(2, 4); }
          else if (newLevel === 5) { targetCircle = 3; spellNames = bonusSpells.slice(4, 6); }
          else if (newLevel === 7) { targetCircle = 4; spellNames = bonusSpells.slice(6, 8); }
          else if (newLevel === 9) { targetCircle = 5; spellNames = bonusSpells.slice(8, 10); }
        }
      }

      for (const sName of spellNames) {
        const sp = findSpellByName(sName);
        const lvl = sp ? sp.level : (sName.toLowerCase().includes('расщепление разума') ? 0 : targetCircle);
        result.push({
          name: sp ? sp.name : sName,
          level: lvl,
          prepared: true,
          source: 'Архетип: ' + effectiveSubclass,
        });
      }
    }
  }

  // 3. Racial scaling spells (runs for ALL characters, including martial)
  if (char.race) {
    const racialFeatures = getRacialFeaturesForLevel(char.race, char.subrace, newLevel);
    for (const rf of racialFeatures) {
      if (rf.spell) {
        result.push({
          name: rf.spell.name,
          level: rf.spell.level,
          prepared: true,
          isRacial: true,
          source: 'Раса: ' + rf.name,
        });
      }
    }
  }

  return result;
}
