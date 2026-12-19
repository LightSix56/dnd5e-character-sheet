import {
  CharacterData,
  getHitDieAverage,
  getHitDieSize,
  getHitDiceNotation,
  getModifier,
} from '@/lib/dnd-types';
import {
  getEffectiveClassId,
  resolveSubclassId,
} from '@/lib/canonical-ids';
import { getSpellSlotsForClassLevel } from '@/data/compendium/class-progression';
import { getThirdCasterSpellSlots } from '@/components/levelup/level-up-choices';
import { WARLOCK_INVOCATIONS } from '@/data/compendium/warlock-choices';

export function rollbackLevelUpEntry(prev: CharacterData): CharacterData {
  const newLevel = Math.max(1, prev.level - 1);
  const history = Array.isArray(prev.levelHistory) ? prev.levelHistory : [];
  const last = history[history.length - 1];

  let newHP = prev.hpMax || 0;
  if (last) {
    newHP = Math.max(1, newHP - last.hpGained);
  } else {
    const avg = (prev.hitDice ? getHitDieAverage(prev.hitDice) : 5) + getModifier(prev, 'ТЕЛ');
    newHP = Math.max(1, newHP - Math.max(1, avg));
  }

  const newAsi = { ...prev.asiBonuses };
  if (last?.asiAbilities && last.asiAbilities.length > 0) {
    newAsi[last.asiAbilities[0]] = Math.max(0, (newAsi[last.asiAbilities[0]] || 0) - 1);
    if (last.asiAbilities[1]) {
      newAsi[last.asiAbilities[1]] = Math.max(0, (newAsi[last.asiAbilities[1]] || 0) - 1);
    }
  }
  if (last?.featAbilityBonus) {
    newAsi[last.featAbilityBonus] = Math.max(0, (newAsi[last.featAbilityBonus] || 0) - 1);
  }

  let newHitDice = prev.hitDice;
  if (newHitDice) {
    const dieSize = getHitDieSize(newHitDice);
    const notation = getHitDiceNotation(newHitDice);
    newHitDice = `${newLevel}${notation}${dieSize}`;
  }

  // Revert added traits
  let updatedTraits = [...(prev.traitsList || [])];
  if (last?.addedTraits && last.addedTraits.length > 0) {
    const addedIds = new Set(last.addedTraits.map(t => t.id));
    const addedNames = new Set(last.addedTraits.map(t => t.name.toLowerCase()));
    updatedTraits = updatedTraits.filter(
      t => !addedIds.has(t.id) && !addedNames.has(t.name.toLowerCase())
    );
  }

  // If an invocation or option trait was swapped out at this level, restore the original one
  if (last?.swappedOutTraits && last.swappedOutTraits.length > 0) {
    for (const orig of last.swappedOutTraits) {
      if (
        !updatedTraits.some(
          t => t.id === orig.id || t.name.toLowerCase() === orig.name.toLowerCase()
        )
      ) {
        updatedTraits.push(orig);
      }
    }
  } else if (last?.swappedOutInvocation) {
    const inv = WARLOCK_INVOCATIONS.find(
      opt => opt.name.toLowerCase() === last.swappedOutInvocation?.toLowerCase()
    );
    if (inv) {
      updatedTraits.push({
        id: `invocation-${inv.id}`,
        name: `Таинственное воззвание: ${inv.name}`,
        source: `Колдун (${newLevel} ур.)`,
        summary: inv.description,
        description: `${inv.name}${inv.prerequisiteDescription ? ` [${inv.prerequisiteDescription}]` : ''}: ${inv.description}`,
      });
    }
  }

  // Revert subclass if set at this level
  let updatedSubclass = prev.subclass;
  let updatedSubclassId = prev.subclassId;
  let updatedSpellcastingAbility = prev.spellcastingAbility;
  let updatedSpellcastingClass = prev.spellcastingClass;
  if (last?.newSubclass && prev.subclass === last.newSubclass) {
    updatedSubclass = '';
    updatedSubclassId = undefined;
    const revertedSubId =
      last.newSubclassId ?? resolveSubclassId(last.newSubclass, getEffectiveClassId(prev));
    if (
      (revertedSubId === 'eldritch-knight' || revertedSubId === 'arcane-trickster') &&
      prev.spellcastingAbility === 'ИНТ'
    ) {
      updatedSpellcastingAbility = '';
      updatedSpellcastingClass = '';
    }
  }

  // Revert spell slots
  const prevSubId = prev.subclassId ?? resolveSubclassId(prev.subclass, getEffectiveClassId(prev));
  const isThirdCaster = prevSubId === 'eldritch-knight' || prevSubId === 'arcane-trickster';
  const prevSlots = isThirdCaster
    ? getThirdCasterSpellSlots(newLevel)
    : getSpellSlotsForClassLevel(prev.className, newLevel);
  const updatedSpellSlots = { ...prev.spellSlots };
  if (prevSlots) {
    for (let l = 1; l <= 9; l++) {
      if (prevSlots[l]) {
        updatedSpellSlots[l] = {
          totalSlots: prevSlots[l],
          expendedSlots: Math.min(prevSlots[l], prev.spellSlots?.[l]?.expendedSlots || 0),
        };
      } else {
        delete updatedSpellSlots[l];
      }
    }
  } else if (isThirdCaster || last?.newSubclass) {
    for (let l = 1; l <= 9; l++) {
      delete updatedSpellSlots[l];
    }
  }

  // Remove notes from features
  let newFeatures = prev.featuresTraits;
  if (last?.notes) {
    newFeatures = newFeatures.replace(last.notes, '').replace(/\n{2,}/g, '\n').trim();
  }
  if (last?.selectedFeat) {
    const featNote = `[Черта ${prev.level} ур.]: ${last.selectedFeat}`;
    newFeatures = newFeatures.replace(featNote, '').replace(/\n{2,}/g, '\n').trim();
  }

  // Remove cantrips added at this level (including any level-0 spells from legacy entries)
  let updatedCantrips = [...prev.cantrips];
  const cantripsToRemove = new Set<string>([
    ...(last?.newCantrips || []).map(c => c.trim().toLowerCase()),
    ...(last?.newSpells || [])
      .filter(s => s.level === 0)
      .map(s => s.name.trim().toLowerCase()),
  ]);
  if (cantripsToRemove.size > 0) {
    updatedCantrips = updatedCantrips.filter(
      c => !cantripsToRemove.has(c.trim().toLowerCase())
    );
  }

  // Remove spells added at this level
  const updatedSpells = { ...prev.spellsByLevel };
  if (last?.newSpells) {
    for (const spell of last.newSpells) {
      const lvl = spell.level;
      if (updatedSpells[lvl]) {
        updatedSpells[lvl] = updatedSpells[lvl].filter(
          s => s.name.toLowerCase() !== spell.name.toLowerCase()
        );
      }
    }
  }

  // Remove saving throw proficiencies
  const updatedSaveProfs = { ...prev.savingThrowProficiencies };
  if (last?.newSavingThrowProfs) {
    for (const ability of last.newSavingThrowProfs) {
      updatedSaveProfs[ability] = false;
    }
  }

  // Remove skill proficiencies
  const updatedSkillProfs = { ...prev.skillProficiencies };
  if (last?.newSkillProfs) {
    for (const skill of last.newSkillProfs) {
      updatedSkillProfs[skill] = false;
    }
  }
  const updatedSkillExpertise = { ...prev.skillExpertise };
  if (last?.newSkillExpertise) {
    for (const skill of last.newSkillExpertise) {
      updatedSkillExpertise[skill] = false;
    }
  }

  // Remove attacks added at this level
  let updatedAttacks = [...prev.attacks];
  if (last?.newAttacks) {
    const removeNames = new Set(last.newAttacks.map(a => a.name));
    updatedAttacks = updatedAttacks.filter(a => !removeNames.has(a.name));
  }

  // Remove proficiencies text
  let updatedProfText = prev.otherProficienciesLanguages;
  if (last?.newProficienciesText) {
    updatedProfText = updatedProfText
      .replace(last.newProficienciesText, '')
      .replace(/\n{2,}/g, '\n')
      .trim();
  }

  // Remove equipment text
  let updatedEquipText = prev.equipment;
  if (last?.newEquipmentText) {
    updatedEquipText = updatedEquipText
      .replace(last.newEquipmentText, '')
      .replace(/\n{2,}/g, '\n')
      .trim();
  }

  // Preserve dynamic AC calculation (prev.armorClass === null recalculates automatically from updatedTraits)
  const updatedArmorClass = prev.armorClass;

  return {
    ...prev,
    level: newLevel,
    armorClass: updatedArmorClass,
    hpMax: newHP,
    hpCurrent: Math.min(prev.hpCurrent, newHP),
    hitDice: newHitDice,
    subclass: updatedSubclass,
    subclassId: updatedSubclassId,
    spellcastingAbility: updatedSpellcastingAbility,
    spellcastingClass: updatedSpellcastingClass,
    asiBonuses: newAsi,
    traitsList: updatedTraits,
    spellSlots: updatedSpellSlots,
    featuresTraits: newFeatures,
    cantrips: updatedCantrips,
    spellsByLevel: updatedSpells,
    savingThrowProficiencies: updatedSaveProfs,
    skillProficiencies: updatedSkillProfs,
    skillExpertise: updatedSkillExpertise,
    attacks: updatedAttacks,
    otherProficienciesLanguages: updatedProfText,
    equipment: updatedEquipText,
    levelHistory: history.slice(0, -1),
  };
}
