import {
  CharacterData,
  LevelUpEntry,
  getHitDieSize,
  getHitDiceNotation,
} from '@/lib/dnd-types';
import {
  getEffectiveClassId,
  isClass,
  resolveSubclassId,
} from '@/lib/canonical-ids';

export function applyLevelUpEntry(
  prev: CharacterData,
  entry: LevelUpEntry
): CharacterData {
  const newHP = (prev.hpMax || 0) + entry.hpGained;
  const newAsi = { ...prev.asiBonuses };
  if (entry.asiAbilities) {
    newAsi[entry.asiAbilities[0]] = (newAsi[entry.asiAbilities[0]] || 0) + 1;
    newAsi[entry.asiAbilities[1]] = (newAsi[entry.asiAbilities[1]] || 0) + 1;
  }
  if (entry.featAbilityBonus) {
    newAsi[entry.featAbilityBonus] = (newAsi[entry.featAbilityBonus] || 0) + 1;
  }

  // Update hit dice count (preserve user's notation: d or к)
  let newHitDice = prev.hitDice;
  if (newHitDice) {
    const dieSize = getHitDieSize(newHitDice);
    const notation = getHitDiceNotation(newHitDice);
    newHitDice = `${prev.level + 1}${notation}${dieSize}`;
  }

  // Add traits to traitsList
  let updatedTraits = [...(prev.traitsList || [])];

  // If an invocation or option trait was swapped out, remove it from traits
  if (entry.swappedOutInvocation) {
    const swapName = entry.swappedOutInvocation.trim().toLowerCase();
    updatedTraits = updatedTraits.filter(t => !t.name.toLowerCase().includes(swapName));
  }
  if (entry.swappedOutTraits && entry.swappedOutTraits.length > 0) {
    const swapIds = new Set(entry.swappedOutTraits.map(t => t.id));
    const swapNames = new Set(entry.swappedOutTraits.map(t => t.name.toLowerCase()));
    updatedTraits = updatedTraits.filter(
      t => !swapIds.has(t.id) && !swapNames.has(t.name.toLowerCase())
    );
  }

  if (entry.addedTraits && entry.addedTraits.length > 0) {
    updatedTraits = [...updatedTraits, ...entry.addedTraits];
  }

  // Set subclass if chosen
  let updatedSubclass = prev.subclass;
  let updatedSubclassId = prev.subclassId;
  if (entry.newSubclass) {
    updatedSubclass = entry.newSubclass;
    updatedSubclassId =
      entry.newSubclassId ?? resolveSubclassId(entry.newSubclass, getEffectiveClassId(prev));
  }

  // Third-casters (Eldritch Knight / Arcane Trickster) unlock INT spellcasting at level 3
  let updatedSpellcastingAbility = prev.spellcastingAbility;
  let updatedSpellcastingClass = prev.spellcastingClass;
  const effectiveSubId =
    updatedSubclassId ?? resolveSubclassId(updatedSubclass, getEffectiveClassId(prev));
  const isThirdCasterSub =
    effectiveSubId === 'eldritch-knight' || effectiveSubId === 'arcane-trickster';
  if (isThirdCasterSub && !updatedSpellcastingAbility) {
    updatedSpellcastingAbility = 'ИНТ';
    if (!updatedSpellcastingClass) {
      updatedSpellcastingClass = prev.className || updatedSubclass || '';
    }
  }

  // Update spell slots if caster
  let updatedSpellSlots = { ...prev.spellSlots };
  const isWarlockClass = isClass(prev, 'warlock');
  if (entry.spellSlotsGained) {
    if (isWarlockClass) {
      // Warlock pact magic slots all upgrade together into a single circle
      updatedSpellSlots = {};
      for (const [lvlStr, count] of Object.entries(entry.spellSlotsGained)) {
        const l = Number(lvlStr);
        updatedSpellSlots[l] = {
          totalSlots: count,
          expendedSlots: 0,
        };
      }
    } else {
      for (const [lvlStr, count] of Object.entries(entry.spellSlotsGained)) {
        const l = Number(lvlStr);
        updatedSpellSlots[l] = {
          totalSlots: count,
          expendedSlots: prev.spellSlots?.[l]?.expendedSlots || 0,
        };
      }
    }
  }

  // Add notes to features
  let newFeatures = prev.featuresTraits;
  if (entry.notes) {
    newFeatures = newFeatures ? newFeatures + '\n' + entry.notes : entry.notes;
  }
  if (entry.selectedFeat) {
    const featNote = `[Черта ${entry.level} ур.]: ${entry.selectedFeat}`;
    newFeatures = newFeatures ? newFeatures + '\n' + featNote : featNote;
  }

  // Add cantrips (from newCantrips and any level-0 entries in newSpells, deduplicated case-insensitively)
  const knownCantripSet = new Set(prev.cantrips.map(c => c.trim().toLowerCase()));
  const updatedCantrips = [...prev.cantrips];
  const pushCantrip = (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    const norm = clean.toLowerCase();
    if (!knownCantripSet.has(norm)) {
      knownCantripSet.add(norm);
      updatedCantrips.push(clean);
    }
  };
  for (const c of entry.newCantrips || []) {
    pushCantrip(c);
  }

  // Add spells (circle >= 1 into spellsByLevel; circle 0 goes into cantrips)
  const updatedSpells = { ...prev.spellsByLevel };
  for (const spell of entry.newSpells || []) {
    if (!spell.name.trim()) continue;
    if (spell.level === 0) {
      pushCantrip(spell.name);
      continue;
    }
    const lvl = spell.level;
    const existing = updatedSpells[lvl] || [];
    if (!existing.some(s => s.name.toLowerCase() === spell.name.toLowerCase())) {
      updatedSpells[lvl] = [...existing, { name: spell.name, prepared: spell.prepared }];
    }
  }

  // Add saving throw proficiencies
  const updatedSaveProfs = { ...prev.savingThrowProficiencies };
  for (const ability of entry.newSavingThrowProfs || []) {
    updatedSaveProfs[ability] = true;
  }

  // Add skill proficiencies
  const updatedSkillProfs = { ...prev.skillProficiencies };
  for (const skill of entry.newSkillProfs || []) {
    updatedSkillProfs[skill] = true;
  }
  const updatedSkillExpertise = { ...prev.skillExpertise };
  for (const skill of entry.newSkillExpertise || []) {
    updatedSkillExpertise[skill] = true;
  }

  // Add attacks
  const addAttacks = (entry.newAttacks || []).filter(a => a.name.trim());
  const updatedAttacks = [...prev.attacks, ...addAttacks];

  // Add proficiencies text
  let updatedProfText = prev.otherProficienciesLanguages;
  if (entry.newProficienciesText) {
    updatedProfText = updatedProfText
      ? updatedProfText + '\n' + entry.newProficienciesText
      : entry.newProficienciesText;
  }

  // Add equipment text
  let updatedEquipText = prev.equipment;
  if (entry.newEquipmentText) {
    updatedEquipText = updatedEquipText
      ? updatedEquipText + '\n' + entry.newEquipmentText
      : entry.newEquipmentText;
  }

  // Preserve dynamic AC calculation (prev.armorClass === null uses getCalculatedAC, which detects Defense style from traitsList)
  const updatedArmorClass = prev.armorClass;

  return {
    ...prev,
    level: entry.level,
    armorClass: updatedArmorClass,
    hpMax: newHP,
    hpCurrent: newHP,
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
    levelHistory: [...(Array.isArray(prev.levelHistory) ? prev.levelHistory : []), entry],
  };
}
