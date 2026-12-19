'use client';

import React, { useState, useCallback, useMemo, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CharacterData, AbilityName, ABILITY_NAMES, ABILITY_FULL, ALL_SKILLS, SKILL_MAP,
  formatModifier, calcModifier, calcProficiencyBonus, getTotalScore, getModifier,
  getSavingThrow, getSkillBonus, getInitiative, getPassivePerception, getAC,
  getCalculatedAC, getAvailableArmorModes, type ArmorModeOption,
  getHPMax, getSpellSaveDC, getSpellAttackBonus, getSpellDamageBonus, getSpellAbilityMod,
  createDefaultCharacter,
  Attack, SpellEntry, LevelUpEntry,
  isStandardASILevel, getMilestonesAtLevel, createEmptyLevelUpEntry,
  applyRaceTemplate, ARMOR_AC_MAP,
  recalculateAttacksOnStatsChange,
  getCarryingCapacity, getJumpDistances, setAttackProficiency,
  normalizeCharacterData, serializeCharacterForExport,
} from '@/lib/dnd-types';
import { createClient } from '@/lib/supabase/client';
import {
  getEffectiveClassId,
  resolveSubclassId,
  resolveTraitCanonicalId,
} from '@/lib/canonical-ids';
import { isNamelessCharacter } from '@/lib/character-validation';
import type { DndSpell } from '@/data/compendium/spells/types';
import { DND_WEAPONS, findWeaponByName, type DndWeapon } from '@/data/dnd-weapons';
import { DND_TRAITS, findTraitByName, type DndTrait } from '@/data/dnd-traits';
import { AutocompleteInput, type AutocompleteItem } from '@/components/compendium/AutocompleteInput';
const SpellDetailModal = dynamic(() => import('@/components/compendium/CompendiumModals').then(mod => mod.SpellDetailModal), { ssr: false });
const WeaponDetailModal = dynamic(() => import('@/components/compendium/CompendiumModals').then(mod => mod.WeaponDetailModal), { ssr: false });
const TraitDetailModal = dynamic(() => import('@/components/compendium/CompendiumModals').then(mod => mod.TraitDetailModal), { ssr: false });
const CharacterGridModal = dynamic(() => import('@/components/tools/CharacterGridModal').then(mod => mod.CharacterGridModal), { ssr: false });
const ShareModal = dynamic(() => import('@/components/tools/ShareModal').then(mod => mod.ShareModal), { ssr: false });
const NameGeneratorModal = dynamic(() => import('@/components/tools/NameGeneratorModal').then(mod => mod.NameGeneratorModal), { ssr: false });
const StatsCalculatorModal = dynamic(() => import('@/components/tools/StatsCalculatorModal').then(mod => mod.StatsCalculatorModal), { ssr: false });
const CharacterCreationWizardModal = dynamic(() => import('@/components/wizard/CharacterCreationWizardModal').then(mod => mod.CharacterCreationWizardModal), { ssr: false });
const ClassSelectorModal = dynamic(() => import('@/components/compendium/ClassSelectorModal').then(mod => mod.ClassSelectorModal), { ssr: false });
const RaceSelectorModal = dynamic(() => import('@/components/compendium/RaceSelectorModal').then(mod => mod.RaceSelectorModal), { ssr: false });
const SubclassSelectorModal = dynamic(() => import('@/components/compendium/SubclassSelectorModal').then(mod => mod.SubclassSelectorModal), { ssr: false });
const ItemDetailModal = dynamic(() => import('@/components/compendium/ItemDetailModal').then(mod => mod.ItemDetailModal), { ssr: false });
const LevelUpModal = dynamic(() => import('@/components/levelup/LevelUpModal').then(mod => mod.LevelUpModal), { ssr: false });
const RestModal = dynamic(() => import('@/components/gameplay/RestModal').then(mod => mod.RestModal), { ssr: false });
const EquipmentPaperDoll = dynamic(() => import('@/components/equipment/EquipmentPaperDoll').then(mod => mod.EquipmentPaperDoll), { ssr: false });
const DndEncyclopediaModal = dynamic(() => import('@/components/encyclopedia/DndEncyclopediaModal').then(mod => mod.DndEncyclopediaModal), { ssr: false });
const InteractiveSheetTour = dynamic(() => import('@/components/encyclopedia/InteractiveSheetTour').then(mod => mod.InteractiveSheetTour), { ssr: false });
import {
  getActiveCharacterAttacks,
  type ActiveAttackOption,
  hasTwoWeaponFightingStyle,
  calculateEquipmentBonuses,
  equipItem,
  toggleMainHandGrip,
  type EquippedItem,
  type EquipmentSlotId,
} from '@/lib/equipment-types';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import { useModalState } from '@/hooks/useModalState';
import { useCombatRolls } from '@/hooks/useCombatRolls';
import { useCloudSync } from '@/hooks/useCloudSync';
import { useAuthActions } from '@/hooks/useAuthActions';
import { useCharacterIO } from '@/hooks/useCharacterIO';
import type { CompendiumRace, CompendiumSubrace } from '@/data/compendium/races';
import type { CompendiumClass, CompendiumSubclass } from '@/data/compendium/classes';
import {
  getClassSubclassLevel,
  normalizeClassName,
} from '@/data/compendium/class-progression';
import { applyLevelUpEntry } from '@/lib/levelup/apply-entry';
import { rollbackLevelUpEntry } from '@/lib/levelup/rollback-entry';
import type { TraitItem } from '@/lib/dnd-types';
import { writeSyncMeta } from '@/lib/cloud-sync-state';
import { levelUpGate, MAX_LEVEL } from '@/lib/xp-thresholds';

import {
  D20Icon, ScrollIcon, SpellbookIcon, ChestIcon, HourglassIcon,
  GoldSealCheckIcon, MysticSpinnerIcon, MysticCloudIcon, PortalIcon,
  QuillIcon, RunedKeyIcon, ArcaneLinkIcon, CrossedSwordsIcon, EngravedShieldIcon,
  UserHeroIcon, SparklesDndIcon, CoinsChestIcon, MasksDramaIcon, BackpackPackIcon,
  CrystalBallDndIcon, CameraPortraitIcon, InfoSealIcon
} from '@/components/dnd-icons';

import {
  CalcBadge,
  rollD20,
  type RollResult,
  RollResultPopup,
  RollBadge,
  StatInput,
  inputClass,
  inputClassCenter,
  textareaClass,
} from '@/components/sheet/SheetUIPrimitives';
import { MainSheetPage } from '@/components/sheet/pages/MainSheetPage';
const DetailsSheetPage = dynamic(() => import('@/components/sheet/pages/DetailsSheetPage').then(mod => mod.DetailsSheetPage), { ssr: false });
const SpellsSheetPage = dynamic(() => import('@/components/sheet/pages/SpellsSheetPage').then(mod => mod.SpellsSheetPage), { ssr: false });
import { SheetHeader } from '@/components/sheet/SheetHeader';
import { SheetNavbar, type SheetTab } from '@/components/sheet/SheetNavbar';
import { SheetFooter } from '@/components/sheet/SheetFooter';
const LevelDownModal = dynamic(() => import('@/components/sheet/modals/SheetModals').then(mod => mod.LevelDownModal), { ssr: false });
const LevelHistoryModal = dynamic(() => import('@/components/sheet/modals/SheetModals').then(mod => mod.LevelHistoryModal), { ssr: false });
const NonClassSpellConfirmModal = dynamic(() => import('@/components/sheet/modals/SheetModals').then(mod => mod.NonClassSpellConfirmModal), { ssr: false });
const TemplateModal = dynamic(() => import('@/components/sheet/modals/SheetModals').then(mod => mod.TemplateModal), { ssr: false });
const AuthModal = dynamic(() => import('@/components/sheet/modals/SheetModals').then(mod => mod.AuthModal), { ssr: false });
const SignOutModal = dynamic(() => import('@/components/sheet/modals/SheetModals').then(mod => mod.SignOutModal), { ssr: false });
const ResetModal = dynamic(() => import('@/components/sheet/modals/SheetModals').then(mod => mod.ResetModal), { ssr: false });
const CreateChoiceModal = dynamic(() => import('@/components/sheet/modals/SheetModals').then(mod => mod.CreateChoiceModal), { ssr: false });

// ── Main Component ──

export default function DnDCharacterSheet() {
  // ── Load initial data from localStorage (before other state) ──
  const [initialChar] = useState<CharacterData>(() => {
    if (typeof window === 'undefined') return createDefaultCharacter();
    try {
      // Priority 1: Character imported from shared link
      const sharedImportRaw = localStorage.getItem('dnd5e_shared_import');
      if (sharedImportRaw) {
        const parsed = JSON.parse(sharedImportRaw);
        if (parsed?.char) {
          return normalizeCharacterData(parsed.char);
        }
      }
      // Priority 2: Character saved locally
      const saved = localStorage.getItem('dnd5e_character');
      if (saved) {
        return normalizeCharacterData(JSON.parse(saved));
      }
    } catch { /* ignore corrupt data */ }
    return createDefaultCharacter();
  });

  const [initialPortrait] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const sharedImportRaw = localStorage.getItem('dnd5e_shared_import');
      if (sharedImportRaw) {
        const parsed = JSON.parse(sharedImportRaw);
        if (parsed?.portraitUrl !== undefined) {
          return parsed.portraitUrl;
        }
      }
      return localStorage.getItem('dnd5e_portrait') || null;
    } catch { return null; }
  });

  const [char, setChar] = useState<CharacterData>(initialChar);
  const [portraitUrl, setPortraitUrl] = useState<string | null>(initialPortrait);
  const [activeTab, setActiveTab] = useState<'page1' | 'page2' | 'page3'>('page1');
  const [traitSearchQuery, setTraitSearchQuery] = useState('');
  const [traitAddSuccess, setTraitAddSuccess] = useState<string | null>(null);
  const [attackSearchQuery, setAttackSearchQuery] = useState('');
  const [toast, setToast] = useState<{ title: string; description: string } | null>(null);

  const showToast = useCallback((title: string, description: string, durationMs = 3000) => {
    setToast({ title, description });
    setTimeout(() => setToast(null), durationMs);
  }, []);

  const weaponAutocompleteItems: AutocompleteItem[] = useMemo(() => {
    return DND_WEAPONS.map(w => ({
      name: w.name,
      badge: `${w.damageDice} ${w.damageType}`,
      secondary: w.category,
      data: w,
    }));
  }, []);

  const traitAutocompleteItems: AutocompleteItem[] = useMemo(() => {
    return DND_TRAITS.map(t => ({
      name: t.name,
      badge: t.source,
      secondary: t.category,
      data: t,
    }));
  }, []);

  const {
    activeSpellModal, setActiveSpellModal,
    activeWeaponModal, setActiveWeaponModal,
    activeTraitModal, setActiveTraitModal,
    pendingForeignSpell, setPendingForeignSpell,
    showLevelUp, setShowLevelUp,
    showLevelDown, setShowLevelDown,
    showHistory, setShowHistory,
    showTemplates, setShowTemplates,
    showClassModal, setShowClassModal,
    showRaceModal, setShowRaceModal,
    showSubclassModal, setShowSubclassModal,
    showNameGenModal, setShowNameGenModal,
    showStatsCalcModal, setShowStatsCalcModal,
    activeItemModal, setActiveItemModal,
    showRestModal, setShowRestModal, closeRestModal,
    showEquipmentModal, setShowEquipmentModal, closeEquipmentModal,
    showAuth, setShowAuth,
    showCloudSaves, setShowCloudSaves,
    showSignOutModal, setShowSignOutModal,
    pendingReplace, setPendingReplace,
    showShareModal, setShowShareModal,
    showCreationWizard, setShowCreationWizard,
    showCreateChoiceModal, setShowCreateChoiceModal,
    showEncyclopedia, setShowEncyclopedia,
    encyclopediaChapterId, encyclopediaSectionId,
    isTourActive, setIsTourActive,
    tourStepIndex, setTourStepIndex,
    showOnboardingPrompt, setShowOnboardingPrompt,
    handleOpenEncyclopedia,
    handleStartTour,
    handleDismissOnboardingPrompt,
  } = useModalState(setActiveTab);

  const supabase = useMemo(() => createClient(), []);

  // ── Auto-save to localStorage on every change ──
  // latestLocalRef — актуальный лист для асинхронных обработчиков (вход, сохранение в облако).
  // cloudAppliedRef — что последним пришло из облака: такая замена не считается локальной правкой.
  const latestLocalRef = React.useRef<{ char: CharacterData; portraitUrl: string | null }>({ char: initialChar, portraitUrl: initialPortrait });
  const cloudAppliedRef = React.useRef<{ char: CharacterData; portraitUrl: string | null } | null>(null);
  const localSaveFailedRef = React.useRef(false);

  useEffect(() => {
    const previous = latestLocalRef.current;
    const changed = previous.char !== char || previous.portraitUrl !== portraitUrl;
    latestLocalRef.current = { char, portraitUrl };

    try {
      localStorage.setItem('dnd5e_character', JSON.stringify(char));
      localSaveFailedRef.current = false;
    } catch (err) {
      // Память браузера заполнена или запрещена (приватный режим): правки останутся только на экране.
      console.error('[Local Save Error]', err);
      if (!localSaveFailedRef.current) {
        localSaveFailedRef.current = true;
        setToast({
          title: 'Лист не сохраняется на устройстве',
          description: 'Память браузера недоступна. Скачайте лист в JSON или войдите в аккаунт, чтобы не потерять правки.',
        });
        setTimeout(() => setToast(null), 8000);
      }
    }
    try {
      if (portraitUrl) localStorage.setItem('dnd5e_portrait', portraitUrl);
      else localStorage.removeItem('dnd5e_portrait');
    } catch { /* ignore */ }

    if (!changed) return;
    const applied = cloudAppliedRef.current;
    const cameFromCloud = applied !== null && applied.char === char && applied.portraitUrl === portraitUrl;
    // Помечаем лист как несинхронизированный: при следующем входе облако его не затрёт.
    if (!cameFromCloud) writeSyncMeta(window.localStorage, { dirty: true });
  }, [char, portraitUrl]);

  // ── Auto-scale weapon attacks when ability modifiers or proficiency bonus change ──
  const prevModifiersRef = React.useRef<{
    mods: Record<AbilityName, number>;
    prof: number;
  }>({
    mods: {
      'СИЛ': getModifier(initialChar, 'СИЛ'),
      'ЛОВ': getModifier(initialChar, 'ЛОВ'),
      'ТЕЛ': getModifier(initialChar, 'ТЕЛ'),
      'ИНТ': getModifier(initialChar, 'ИНТ'),
      'МДР': getModifier(initialChar, 'МДР'),
      'ХАР': getModifier(initialChar, 'ХАР'),
    },
    prof: calcProficiencyBonus(initialChar.level),
  });
  const prevCharIdentityRef = React.useRef<string>(`${initialChar.name}#${initialChar.className}`);

  useEffect(() => {
    const currentMods: Record<AbilityName, number> = {
      'СИЛ': getModifier(char, 'СИЛ'),
      'ЛОВ': getModifier(char, 'ЛОВ'),
      'ТЕЛ': getModifier(char, 'ТЕЛ'),
      'ИНТ': getModifier(char, 'ИНТ'),
      'МДР': getModifier(char, 'МДР'),
      'ХАР': getModifier(char, 'ХАР'),
    };
    const currentProf = calcProficiencyBonus(char.level);
    const currentCharIdentity = `${char.name}#${char.className}`;

    // If character identity changed (switched character in grid / imported), reset baseline without applying deltas
    if (prevCharIdentityRef.current !== currentCharIdentity) {
      prevCharIdentityRef.current = currentCharIdentity;
      prevModifiersRef.current = { mods: currentMods, prof: currentProf };
      return;
    }

    const prev = prevModifiersRef.current;
    let hasDelta = currentProf !== prev.prof;
    if (!hasDelta) {
      for (const ab of ABILITY_NAMES) {
        if (currentMods[ab] !== prev.mods[ab]) {
          hasDelta = true;
          break;
        }
      }
    }

    if (hasDelta) {
      const oldMods = prev.mods;
      const oldProf = prev.prof;
      prevModifiersRef.current = { mods: currentMods, prof: currentProf };

      if (Array.isArray(char.attacks) && char.attacks.length > 0) {
        const updatedAttacks = recalculateAttacksOnStatsChange(
          char.attacks,
          oldMods,
          currentMods,
          oldProf,
          currentProf,
          char
        );
        const isChanged = updatedAttacks.some((atk, idx) => {
          const oldAtk = char.attacks[idx];
          return !oldAtk ||
            atk.attackBonus !== oldAtk.attackBonus ||
            atk.damageAndType !== oldAtk.damageAndType ||
            atk.ability !== oldAtk.ability;
        });
        if (isChanged) {
          setChar(c => ({ ...c, attacks: updatedAttacks }));
        }
      }
    }
  }, [char]);

  // ── Real-time BroadcastChannel sync for active Battle / AI DM sessions ──
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    try {
      const channel = new BroadcastChannel('dnd5e_character_sync');
      const exportPayload = serializeCharacterForExport(char);
      channel.postMessage({
        type: 'CHARACTER_SHEET_UPDATED',
        character: exportPayload,
        timestamp: Date.now(),
      });
      return () => {
        channel.close();
      };
    } catch {
      // Ignore broadcast errors in non-supporting contexts
    }
  }, [char]);

  const isSharedImportRef = React.useRef(
    typeof window !== 'undefined' &&
      (Boolean(localStorage.getItem('dnd5e_shared_import')) || window.location.search.includes('import=shared'))
  );

  const {
    user,
    cloudCharacters,
    cloudSaveStatus,
    cloudSaveError,
    activeCloudCharId,
    activeCampaign,
    activeCampaignRef,
    resetCloudForFreshSheet,
    resetCloudAfterClear,
    clearAuthCloudState,
    handlePortraitUpload,
    handleCloudSave,
    handleSaveAsNew,
    handleCloudLoad,
    loadCloudCharacter,
    deleteCloudCharacter,
    handleShareCharacter,
  } = useCloudSync({
    supabase,
    char,
    portraitUrl,
    latestLocalRef,
    cloudAppliedRef,
    isSharedImportRef,
    setChar,
    setPortraitUrl,
    setShowCloudSaves,
    setShowAuth,
    showToast,
  });

  const {
    rollResult,
    setRollResult,
    handleRoll,
    handleRollAttack,
    handleRollActiveAttack,
    handleRollActiveDamage,
    handleRollDamage,
  } = useCombatRolls({ showToast });

  const {
    authEmail,
    setAuthEmail,
    authPassword,
    setAuthPassword,
    isSignUp,
    setIsSignUp,
    authLoading,
    authError,
    handleAuth,
    handleGoogleAuth,
    handleConfirmSignOut,
    handleSwitchAccount,
  } = useAuthActions({
    supabase,
    setShowAuth,
    setShowSignOutModal,
    showToast,
    onSignedOut: clearAuthCloudState,
  });

  const {
    isExportingPdf,
    confirmReplace,
    performReset,
    handleExport,
    handleExportPdf,
    handleLoadExample,
    handleReset,
    handleApplyTemplate,
    handleSaveJSON,
    handleLoadJSON,
    handleShare,
  } = useCharacterIO({
    char,
    portraitUrl,
    user,
    latestLocalRef,
    setChar,
    setPortraitUrl,
    setPendingReplace,
    setShowTemplates,
    setShowShareModal,
    showToast,
    resetCloudForFreshSheet,
    resetCloudAfterClear,
  });

  const handleDeleteCloudCharacter = useCallback(
    (id: string) => deleteCloudCharacter(id, performReset),
    [deleteCloudCharacter, performReset]
  );

  // Stable callbacks for modal close (prevents re-renders when using React.memo)
  const closeRollResult = useCallback(() => setRollResult(null), [setRollResult]);
  const closeLevelUp = useCallback(() => setShowLevelUp(false), [setShowLevelUp]);
  const closeLevelDown = useCallback(() => setShowLevelDown(false), [setShowLevelDown]);
  const closeHistory = useCallback(() => setShowHistory(false), [setShowHistory]);
  const closeTemplates = useCallback(() => setShowTemplates(false), [setShowTemplates]);
  const closeAuth = useCallback(() => setShowAuth(false), [setShowAuth]);
  const closeCloudSaves = useCallback(() => setShowCloudSaves(false), [setShowCloudSaves]);
  const closeSignOut = useCallback(() => setShowSignOutModal(false), [setShowSignOutModal]);
  const closeShareModal = useCallback(() => setShowShareModal(false), [setShowShareModal]);

  // ── Handle shared character import from /share/[code] ──
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const sharedImportRaw = localStorage.getItem('dnd5e_shared_import');
      if (sharedImportRaw) {
        const parsed = JSON.parse(sharedImportRaw);
        if (parsed?.char) {
          const normalized = normalizeCharacterData(parsed.char);
          setChar(normalized);
          const port = parsed.portraitUrl || null;
          setPortraitUrl(port);
          // Ensure cloud IDs are cleared so this is treated as a separate/new character
          resetCloudForFreshSheet();
          showToast(
            'Свиток открыт для редактирования',
            `Персонаж "${normalized.name || 'Безымянный'}" загружен из ссылки`
          );
        }
        localStorage.removeItem('dnd5e_shared_import');
      }
      if (window.location.search.includes('import=shared')) {
        const cleanUrl = window.location.pathname + window.location.search.replace(/[?&]import=shared(&|$)/, '$1').replace(/\?$/, '');
        window.history.replaceState({}, '', cleanUrl || '/');
      }
    } catch (e) {
      console.error('[Shared Import Error]', e);
    }
  }, [showToast, resetCloudForFreshSheet]);

  const handleApplyRest = useCallback((updatedChar: CharacterData, toastTitle: string, toastDesc: string) => {
    setChar(updatedChar);
    showToast(toastTitle, toastDesc);
  }, [showToast]);

  const handleClearHistory = useCallback(() => {
    setChar(prev => ({ ...prev, levelHistory: [] }));
    showToast('История уровней', 'История прокачки очищена');
  }, [showToast]);

  const handleDeleteHistoryEntry = useCallback((index: number) => {
    setChar(prev => {
      const history = Array.isArray(prev.levelHistory) ? prev.levelHistory : [];
      return {
        ...prev,
        levelHistory: history.filter((_, i) => i !== index),
      };
    });
    showToast('История уровней', 'Запись удалена');
  }, [showToast]);

  const update = useCallback(<K extends keyof CharacterData>(key: K, value: CharacterData[K]) => {
    setChar(prev => ({ ...prev, [key]: value }));
  }, []);

  const updateAbility = useCallback((ability: AbilityName, field: 'abilityScores' | 'abilityBonuses', value: number) => {
    setChar(prev => ({ ...prev, [field]: { ...prev[field], [ability]: value } }));
  }, []);

  const updateSaveProf = useCallback((ability: AbilityName, value: boolean) => {
    setChar(prev => ({ ...prev, savingThrowProficiencies: { ...prev.savingThrowProficiencies, [ability]: value } }));
  }, []);

  const updateSkillProf = useCallback((skill: string, field: 'skillProficiencies' | 'skillExpertise', value: boolean) => {
    setChar(prev => ({ ...prev, [field]: { ...prev[field], [skill]: value } }));
  }, []);

  const handleSelectWeapon = useCallback((index: number, item: AutocompleteItem) => {
    const weapon = item.data as DndWeapon | undefined;
    if (!weapon) return;

    const strScore = char.abilityScores['СИЛ'] + (char.abilityBonuses['СИЛ'] || 0) + (char.asiBonuses['СИЛ'] || 0);
    const dexScore = char.abilityScores['ЛОВ'] + (char.abilityBonuses['ЛОВ'] || 0) + (char.asiBonuses['ЛОВ'] || 0);
    const strMod = calcModifier(strScore);
    const dexMod = calcModifier(dexScore);

    let bestMod = strMod;
    let usedAbility: AbilityName = 'СИЛ';
    if (weapon.category.includes('дальнобойное')) {
      bestMod = dexMod;
      usedAbility = 'ЛОВ';
    } else if (weapon.finesse) {
      if (dexMod >= strMod) {
        bestMod = dexMod;
        usedAbility = 'ЛОВ';
      } else {
        bestMod = strMod;
        usedAbility = 'СИЛ';
      }
    }
    const currentProf = calcProficiencyBonus(char.level);
    const bonusNum = bestMod + currentProf;
    const bonusStr = formatModifier(bonusNum);
    const modSuffix = bestMod !== 0 ? (bestMod > 0 ? `+${bestMod}` : `${bestMod}`) : '';
    const dmgStr = `${weapon.damageDice}${modSuffix} ${weapon.damageType}`;

    setChar(prev => {
      const a = [...prev.attacks];
      a[index] = {
        name: weapon.name,
        attackBonus: bonusStr,
        damageAndType: dmgStr,
        ability: usedAbility,
      };
      return { ...prev, attacks: a };
    });
  }, [char.abilityScores, char.abilityBonuses, char.asiBonuses, char.level]);

  const handleQuickAddWeapon = useCallback((weaponNameOrItem: string | AutocompleteItem) => {
    const name = typeof weaponNameOrItem === 'string' ? weaponNameOrItem.trim() : weaponNameOrItem.name;
    if (!name) return;

    const weaponDef = findWeaponByName(name);
    if (weaponDef) {
      const is2H = (weaponDef.properties || []).some(p => /двуручное|two-handed/i.test(p));
      const targetSlot: EquipmentSlotId = 'mainHand';
      const equipped: EquippedItem = {
        id: `weapon-${Date.now()}-${weaponDef.name}`,
        name: weaponDef.name,
        slot: targetSlot,
        twoHanded: is2H,
        description: `${weaponDef.damageDice} ${weaponDef.damageType}. ${(weaponDef.properties || []).join(', ')}`,
        weight: weaponDef.weight ? parseFloat(weaponDef.weight.replace(/[^\d.]/g, '')) || undefined : undefined,
      };
      setChar(prev => equipItem(prev, targetSlot, equipped));
      showToast('Оружие экипировано', `«${weaponDef.name}» экипирован в основную руку!`);
    } else {
      const newAtk: Attack = {
        name,
        attackBonus: '+0',
        damageAndType: '1d6 урона',
      };
      setChar(prev => ({
        ...prev,
        attacks: [...(prev.attacks || []), newAtk],
      }));
      showToast('Атака добавлена', `Атака «${name}» добавлена в список!`);
    }
    setAttackSearchQuery('');
  }, [showToast]);

  const handleToggleMainHandGrip = useCallback(() => {
    setChar(prev => {
      const updated = toggleMainHandGrip(prev);
      const isNow2H = !!updated.equippedSlots?.mainHand?.twoHandGrip;
      showToast(
        isNow2H ? 'Двуручный хват' : 'Одноручный хват',
        isNow2H
          ? 'Оружие удерживается двумя руками (увеличенный урон, вторая рука занята)'
          : 'Оружие удерживается одной рукой (вторая рука свободна)'
      );
      return updated;
    });
  }, [showToast]);

  const effectiveTraitsList = useMemo<TraitItem[]>(() => {
    let baseList: TraitItem[] = [];
    if (char.traitsList && char.traitsList.length > 0) {
      baseList = [...char.traitsList];
    } else if (char.featuresTraits && char.featuresTraits.trim()) {
      const lines = char.featuresTraits.split('\n').filter(l => l.trim());
      baseList = lines.map((line, idx) => {
        const found = findTraitByName(line.trim());
        return {
          id: `legacy-${idx}`,
          name: line.trim(),
          source: found?.source || 'Умение',
          summary: found?.summary || '',
          description: found?.description || '',
        };
      });
    }

    const eqBonuses = calculateEquipmentBonuses(char);
    if (eqBonuses.itemTraits.length > 0) {
      return [...baseList, ...eqBonuses.itemTraits];
    }
    return baseList;
  }, [char]);

  const updateTraitItem = useCallback((index: number, field: keyof TraitItem, value: string) => {
    setChar(prev => {
      const currentList = prev.traitsList && prev.traitsList.length > 0
        ? [...prev.traitsList]
        : (prev.featuresTraits ? prev.featuresTraits.split('\n').filter(l => l.trim()).map((l, i) => {
            const f = findTraitByName(l.trim());
            return { id: `t-${i}`, name: l.trim(), source: f?.source || 'Умение', summary: f?.summary || '', description: f?.description || '' };
          }) : []);

      if (currentList[index]) {
        currentList[index] = { ...currentList[index], [field]: value };
        if (field === 'name') {
          const matched = findTraitByName(value);
          if (matched) {
            currentList[index].source = matched.source;
            currentList[index].summary = matched.summary;
            currentList[index].description = matched.description;
          }
        }
      }
      const syncText = currentList.map(t => t.name).filter(Boolean).join('\n');
      return { ...prev, traitsList: currentList, featuresTraits: syncText };
    });
  }, []);

  const addTraitItem = useCallback((traitData?: DndTrait, customName?: string) => {
    const name = (traitData?.name || customName || '').trim();
    const matched = traitData || (name ? findTraitByName(name) : undefined);

    setChar(prev => {
      const currentList = prev.traitsList && prev.traitsList.length > 0
        ? [...prev.traitsList]
        : (prev.featuresTraits ? prev.featuresTraits.split('\n').filter(l => l.trim()).map((l, i) => {
            const f = findTraitByName(l.trim());
            return { id: `t-${i}`, name: l.trim(), source: f?.source || 'Умение', summary: f?.summary || '', description: f?.description || '' };
          }) : []);

      const newItem: TraitItem = {
        id: `trait-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        name: matched?.name || name || '',
        source: matched?.source || 'Умение',
        summary: matched?.summary || '',
        description: matched?.description || '',
      };

      const updated = [...currentList, newItem];
      const syncText = updated.map(t => t.name).filter(Boolean).join('\n');
      return { ...prev, traitsList: updated, featuresTraits: syncText };
    });

    if (name) {
      setTraitAddSuccess(`✨ Умение «${name}» добавлено`);
      setTimeout(() => setTraitAddSuccess(null), 2500);
    }
    setTraitSearchQuery('');
  }, []);

  const removeTraitItem = useCallback((index: number) => {
    setChar(prev => {
      const currentList = prev.traitsList && prev.traitsList.length > 0
        ? [...prev.traitsList]
        : (prev.featuresTraits ? prev.featuresTraits.split('\n').filter(l => l.trim()).map((l, i) => ({ id: `t-${i}`, name: l, source: 'Умение', summary: '', description: '' })) : []);

      const updated = currentList.filter((_, i) => i !== index);
      const syncText = updated.map(t => t.name).filter(Boolean).join('\n');
      return { ...prev, traitsList: updated, featuresTraits: syncText };
    });
  }, []);

  const updateAttack = useCallback((index: number, field: keyof Attack, value: string) => {
    setChar(prev => { const a = [...prev.attacks]; a[index] = { ...a[index], [field]: value }; return { ...prev, attacks: a }; });
  }, []);
  const addAttack = useCallback(() => {
    setChar(prev => ({ ...prev, attacks: [...prev.attacks, { name: '', attackBonus: '', damageAndType: '' }] }));
  }, []);
  const removeAttack = useCallback((i: number) => {
    setChar(prev => ({ ...prev, attacks: prev.attacks.filter((_, j) => j !== i) }));
  }, []);

  const updateDeathSave = useCallback((field: 'deathSaveSuccesses' | 'deathSaveFailures', delta: number) => {
    setChar(prev => ({ ...prev, [field]: Math.max(0, Math.min(3, prev[field] + delta)) }));
  }, []);

  const updateCantrip = useCallback((i: number, v: string) => {
    setChar(prev => { const c = [...prev.cantrips]; c[i] = v; return { ...prev, cantrips: c }; });
  }, []);
  const addCantrip = useCallback(() => {
    setChar(prev => ({ ...prev, cantrips: [...prev.cantrips, ''] }));
  }, []);
  const removeCantrip = useCallback((i: number) => {
    setChar(prev => ({ ...prev, cantrips: prev.cantrips.filter((_, j) => j !== i) }));
  }, []);

  const updateSpellSlot = useCallback((level: number, field: 'totalSlots' | 'expendedSlots', value: number) => {
    setChar(prev => ({ ...prev, spellSlots: { ...prev.spellSlots, [level]: { ...prev.spellSlots[level] || { totalSlots: 0, expendedSlots: 0 }, [field]: value } } }));
  }, []);

  const updateSpellEntry = useCallback((level: number, index: number, field: keyof SpellEntry, value: any) => {
    setChar(prev => {
      const s = { ...prev.spellsByLevel };
      const arr = [...(s[level] || [])];
      arr[index] = { ...arr[index], [field]: value };
      s[level] = arr;
      return { ...prev, spellsByLevel: s };
    });
  }, []);
  const addSpell = useCallback((level: number) => {
    setChar(prev => {
      const s = { ...prev.spellsByLevel };
      s[level] = [...(s[level] || []), { name: '', prepared: false }];
      return { ...prev, spellsByLevel: s };
    });
  }, []);
  const removeSpell = useCallback((level: number, index: number) => {
    setChar(prev => {
      const s = { ...prev.spellsByLevel };
      s[level] = s[level].filter((_, i) => i !== index);
      return { ...prev, spellsByLevel: s };
    });
  }, []);

  const profBonus = useMemo(() => calcProficiencyBonus(char.level), [char.level]);
  const carryCap = useMemo(() => getCarryingCapacity(char), [char]);
  const jumpDist = useMemo(() => getJumpDistances(char), [char]);
  const availableArmorModes = useMemo(() => getAvailableArmorModes(char), [char]);
  const calculatedAC = useMemo(() => getCalculatedAC(char), [char]);
  const activeAC = useMemo(() => getAC(char), [char]);
  const activeAttacks = useMemo(() => getActiveCharacterAttacks(char), [char]);
  const displayedAttacks = useMemo(() => {
    if (!attackSearchQuery.trim()) return activeAttacks;
    const q = attackSearchQuery.toLowerCase().trim();
    return activeAttacks.filter(a =>
      a.weaponName.toLowerCase().includes(q) ||
      (a.notes && a.notes.toLowerCase().includes(q))
    );
  }, [activeAttacks, attackSearchQuery]);

  const baseAbilitySum = useMemo(() => {
    return ABILITY_NAMES.reduce((sum, abbr) => sum + (char.abilityScores[abbr] || 0), 0);
  }, [char.abilityScores]);

  const abilityWarnings = useMemo(() => {
    const warnings: string[] = [];
    const maxAllowed = (char.className === 'Варвар' && char.level >= 20) ? 24 : 20;
    for (const abbr of ABILITY_NAMES) {
      const total = getTotalScore(char, abbr);
      if (total > maxAllowed) {
        warnings.push(`${abbr} (${total}) превышает максимум ${maxAllowed}`);
      }
    }
    if (baseAbilitySum > 75) {
      warnings.push(`Сумма базы (${baseAbilitySum}) превышает стандарт D&D (72–75)`);
    }
    return warnings;
  }, [char, baseAbilitySum]);

  const handleResetToStandardScores = useCallback(async () => {
    const { CLASS_TEMPLATES } = await import('@/lib/class-templates');
    const matched = char.className
      ? CLASS_TEMPLATES.find(c =>
          char.className.toLowerCase().includes(c.name.toLowerCase()) ||
          char.className.toLowerCase().includes(c.id.toLowerCase())
        )
      : undefined;
    const scores = matched?.recommendedScores || { 'СИЛ': 15, 'ТЕЛ': 14, 'ЛОВ': 13, 'МДР': 12, 'ХАР': 10, 'ИНТ': 8 };
    setChar(prev => ({
      ...prev,
      abilityScores: { ...scores }
    }));
    showToast('Характеристики', `Установлен стандартный набор (15, 14, 13, 12, 10, 8) для ${matched?.name || char.className || 'класса'}.`);
  }, [char.className, showToast]);

  // ── Level Up ──
  const handleLevelUp = useCallback((entry: LevelUpEntry) => {
    // Версия для кампании повышает уровень только при достаточном опыте (кнопка тоже закрыта).
    if (!levelUpGate(latestLocalRef.current.char, activeCampaignRef.current).allowed) return;
    if (entry.level > MAX_LEVEL) return;
    setChar(prev => applyLevelUpEntry(prev, entry));
    showToast(`${entry.level} уровень!`, `Персонаж успешно повышен до ${entry.level}-го уровня.`);
    setShowLevelUp(false);
  }, [activeCampaignRef, setShowLevelUp, showToast]);

  // ── Level Down ──
  const handleLevelDown = useCallback(() => {
    setChar(prev => rollbackLevelUpEntry(prev));
    setShowLevelDown(false);
    showToast('Откат', `Уровень ${char.level - 1}`);
  }, [char.level, setShowLevelDown, showToast]);

  const handleSelectClass = useCallback((cls: CompendiumClass, applyScores?: boolean) => {
    setShowClassModal(false);
    if (char.level > 1) {
      return;
    }
    // Level 1: class selection
    setChar(prev => {
      const updated = { ...prev };
      updated.className = cls.name;
      updated.classId = cls.id;
      updated.hitDice = `1d${cls.hitDieSize}`;
      const newSaves = { 'СИЛ': false, 'ЛОВ': false, 'ТЕЛ': false, 'ИНТ': false, 'МДР': false, 'ХАР': false };
      for (const prof of cls.savingThrowProfs) {
        newSaves[prof] = true;
      }
      updated.savingThrowProficiencies = newSaves;
      if (cls.spellcasting?.isCaster) {
        updated.spellcastingClass = cls.name;
        updated.spellcastingAbility = cls.spellcasting.ability || '';
      }
      if (applyScores && cls.recommendedScores) {
        updated.abilityScores = { ...cls.recommendedScores };
      }
      if (prev.className !== cls.name || prev.classId !== cls.id) {
        updated.subclass = '';
        updated.subclassId = undefined;
      }
      return updated;
    });
    showToast(cls.name, `Класс «${cls.name}» выбран! Кость хитов: 1d${cls.hitDieSize}.`);

    // If subclass is chosen at level 1 (Cleric, Warlock, Sorcerer), trigger subclass modal immediately
    if (getClassSubclassLevel(cls.name) === 1) {
      setShowSubclassModal(true);
    }
  }, [char.level, setShowClassModal, setShowSubclassModal, showToast]);

  const handleSelectRace = useCallback((race: CompendiumRace, subrace?: CompendiumSubrace) => {
    setShowRaceModal(false);
    if (char.level > 1) {
      return;
    }
    // Level 1: free race selection
    setChar(prev => applyRaceTemplate(prev, race, subrace));
    showToast(race.name, `Раса ${race.name}${subrace ? ` (${subrace.name})` : ''} применена!`);
  }, [char.level, setShowRaceModal, showToast]);

  const handleSelectSubclass = useCallback((subclass: CompendiumSubclass) => {
    setChar(prev => {
      const updated = { ...prev, subclass: subclass.name, subclassId: subclass.id };
      const existingNames = new Set((updated.traitsList || []).map(t => t.name.toLowerCase()));
      const newItems: TraitItem[] = subclass.features
        .filter(f => f.level <= prev.level && !existingNames.has(f.name.toLowerCase()))
        .map(f => {
          const canonicalId = resolveTraitCanonicalId(f.name);
          return {
            id: `subclass-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
            ...(canonicalId ? { canonicalId } : {}),
            kind: 'subclass-feature',
            name: f.name,
            source: `Подкласс: ${subclass.name} (${f.level} ур.)`,
            summary: f.name,
            description: f.description,
          };
        });
      if (newItems.length > 0) {
        updated.traitsList = [...(updated.traitsList || []), ...newItems];
      }
      return updated;
    });
    setShowSubclassModal(false);
    showToast(subclass.name, `Выбран подкласс «${subclass.name}» (${subclass.nameEn})`);
  }, [setShowSubclassModal, showToast]);

  const handleEquipArmor = useCallback((armorName: string) => {
    setChar(prev => ({
      ...prev,
      equippedArmor: armorName === prev.equippedArmor ? '' : armorName,
      armorClass: null,
    }));
    const label = !armorName || armorName === ''
      ? 'Доспех снят (Авторасчёт)'
      : armorName.startsWith('unarmored:')
      ? 'Режим защиты обновлён'
      : `Экипирован: ${armorName}`;
    showToast('Защита', label);
  }, [showToast]);

  const handleToggleShield = useCallback((hasShield: boolean) => {
    setChar(prev => {
      const nextSlots = { ...(prev.equippedSlots || {}) };
      if (!hasShield) {
        if (nextSlots.offHand?.isShield) delete nextSlots.offHand;
        if (nextSlots.mainHand?.isShield) delete nextSlots.mainHand;
      }
      return {
        ...prev,
        equippedShield: hasShield,
        equippedSlots: nextSlots,
        armorClass: null,
      };
    });
    showToast('Щит', hasShield ? 'Щит экипирован (+2 КД)' : 'Щит убран');
  }, [showToast]);

  const handleCreateNewCharacter = useCallback(() => {
    confirmReplace(
      { title: 'Создать нового героя?', message: 'Текущий лист будет заменён пустым. Если он сохранён в облаке, его можно открыть в списке «Мои персонажи».', confirmLabel: 'Создать' },
      () => {
        performReset();
        setShowCloudSaves(false);
        showToast('Новый герой', 'Создан новый пустой лист персонажа');
      },
    );
  }, [confirmReplace, performReset, showToast, setShowCloudSaves]);

  const handleWizardComplete = useCallback((newChar: CharacterData) => {
    setChar(newChar);
    // CRITICAL: Reset cloud character ID so this new character doesn't overwrite a previous character!
    resetCloudForFreshSheet();
    setShowCreationWizard(false);
    setActiveTab('page1');
    showToast(
      'Персонаж успешно создан!',
      `Добро пожаловать в игру, ${newChar.name || 'Герой'}! Все параметры, расовые и классовые особенности занесены в лист.`
    );
  }, [showToast, resetCloudForFreshSheet, setShowCreationWizard]);

  const handleManualCreate = useCallback(() => {
    setShowCreateChoiceModal(false);
    confirmReplace(
      { title: 'Создать чистый лист?', message: 'Текущий лист будет заменён пустым. Если он сохранён в облаке, его можно открыть в списке «Мои персонажи».', confirmLabel: 'Создать' },
      () => {
        performReset();
        setActiveTab('page1');
        showToast('Чистый лист готов', 'Создан новый пустой лист персонажа 1-го уровня для ручного заполнения.');
      },
    );
  }, [confirmReplace, performReset, showToast, setShowCreateChoiceModal]);

  return (
    <div className="parchment-bg">
      {toast && (
        <div className="fixed top-4 right-4 z-[100] parchment-toast px-4 py-3 max-w-xs">
          <p className="font-semibold text-sm" style={{ color: '#3C2415' }}>{toast.title}</p>
          <p className="text-xs" style={{ color: '#8B6914' }}>{toast.description}</p>
        </div>
      )}

      {showLevelUp && (
        <LevelUpModal
          char={char}
          onConfirm={handleLevelUp}
          onCancel={() => setShowLevelUp(false)}
        />
      )}
      {showLevelDown && <LevelDownModal char={char} onConfirm={handleLevelDown} onCancel={closeLevelDown} />}
      {showHistory && (
        <LevelHistoryModal
          char={char}
          onClose={closeHistory}
          onClearHistory={handleClearHistory}
          onDeleteEntry={handleDeleteHistoryEntry}
        />
      )}
      {showTemplates && <TemplateModal onSelect={handleApplyTemplate} onCancel={closeTemplates} />}
      {showRestModal && (
        <RestModal
          char={char}
          onApplyRest={handleApplyRest}
          onClose={closeRestModal}
        />
      )}
      {showEquipmentModal && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-sm overflow-y-auto animate-fade-in"
          // Deliberately no backdrop dismiss to prevent accidental loss of changes
        >
          <div className="w-full max-w-4xl my-auto" onClick={(e) => e.stopPropagation()}>
            <EquipmentPaperDoll
              char={char}
              onChange={(updated) => setChar(updated)}
              onClose={closeEquipmentModal}
              onToggleMainHandGrip={handleToggleMainHandGrip}
            />
          </div>
        </div>
      )}
      {rollResult && <RollResultPopup result={rollResult} onClose={closeRollResult} />}
      {showAuth && <AuthModal onClose={closeAuth} onAuth={handleAuth} onGoogleAuth={handleGoogleAuth} email={authEmail} setEmail={setAuthEmail} password={authPassword} setPassword={setAuthPassword} isSignUp={isSignUp} setIsSignUp={setIsSignUp} loading={authLoading} error={authError} />}
      {showCloudSaves && (
        <CharacterGridModal
          cloudCharacters={cloudCharacters}
          localCharacter={
            (!user || !activeCloudCharId) && !isNamelessCharacter(char.name)
              ? {
                  id: 'local-active',
                  name: char.name.trim(),
                  data: char,
                  portrait_url: portraitUrl,
                  updated_at: new Date().toISOString(),
                  isLocal: true,
                }
              : null
          }
          onLoad={loadCloudCharacter}
          onDelete={handleDeleteCloudCharacter}
          onShare={handleShareCharacter}
          onCreateNew={handleCreateNewCharacter}
          onClose={closeCloudSaves}
        />
      )}
      {pendingReplace && (
        <ResetModal
          title={pendingReplace.title}
          message={pendingReplace.message}
          confirmLabel={pendingReplace.confirmLabel}
          onConfirm={() => { const { run } = pendingReplace; setPendingReplace(null); run(); }}
          onCancel={() => setPendingReplace(null)}
        />
      )}
      {showSignOutModal && <SignOutModal userEmail={user?.email} onConfirmSignOut={handleConfirmSignOut} onSwitchAccount={handleSwitchAccount} onCancel={closeSignOut} />}
      <ShareModal
        isOpen={showShareModal}
        onClose={closeShareModal}
        char={char}
        portraitUrl={portraitUrl}
        onOpenAuth={() => setShowAuth(true)}
        onToast={showToast}
        onExportPdf={handleExportPdf}
        isExportingPdf={isExportingPdf}
      />

      {/* Compendium Detail Modals */}
      {activeSpellModal && (
        <SpellDetailModal
          spell={activeSpellModal.spell}
          customName={activeSpellModal.customName}
          onClose={() => setActiveSpellModal(null)}
        />
      )}
      {activeWeaponModal && (
        <WeaponDetailModal
          weapon={activeWeaponModal.weapon}
          customName={activeWeaponModal.customName}
          customBonus={activeWeaponModal.customBonus}
          customDamage={activeWeaponModal.customDamage}
          onClose={() => setActiveWeaponModal(null)}
        />
      )}
      {activeTraitModal && (
        <TraitDetailModal
          trait={activeTraitModal.trait}
          customName={activeTraitModal.customName}
          customSource={activeTraitModal.customSource}
          customSummary={activeTraitModal.customSummary}
          customDescription={activeTraitModal.customDescription}
          onSaveDescription={desc => {
            if (typeof activeTraitModal.traitIndex === 'number') {
              updateTraitItem(activeTraitModal.traitIndex, 'description', desc);
            }
          }}
          onClose={() => setActiveTraitModal(null)}
        />
      )}

      {showClassModal && (
        <ClassSelectorModal
          currentClass={char.className}
          currentLevel={char.level}
          onSelect={handleSelectClass}
          onClose={() => setShowClassModal(false)}
        />
      )}
      {showRaceModal && (
        <RaceSelectorModal
          currentRace={char.race}
          currentLevel={char.level}
          onSelect={handleSelectRace}
          onClose={() => setShowRaceModal(false)}
        />
      )}
      {showSubclassModal && (
        <SubclassSelectorModal
          classNameString={char.className}
          currentSubclass={char.subclass}
          onSelect={handleSelectSubclass}
          onClose={() => setShowSubclassModal(false)}
        />
      )}
      {showNameGenModal && (
        <NameGeneratorModal
          currentRace={char.race}
          onSelectName={name => update('name', name)}
          onClose={() => setShowNameGenModal(false)}
        />
      )}
      {showStatsCalcModal && (
        <StatsCalculatorModal
          initialScores={char.abilityScores}
          racialBonuses={char.abilityBonuses}
          currentRace={char.race}
          onApply={(scores, customBonuses) => {
            setChar(prev => ({
              ...prev,
              abilityScores: scores as Record<AbilityName, number>,
              ...(customBonuses ? { abilityBonuses: customBonuses as Record<AbilityName, number> } : {}),
            }));
            showToast('Характеристики обновлены', 'Новые значения характеристик сохранены в лист персонажа');
          }}
          onClose={() => setShowStatsCalcModal(false)}
        />
      )}

      {pendingForeignSpell && (
        <NonClassSpellConfirmModal
          char={char}
          spell={pendingForeignSpell.spell}
          onConfirm={() => {
            pendingForeignSpell.callback();
            setPendingForeignSpell(null);
          }}
          onCancel={() => setPendingForeignSpell(null)}
        />
      )}
      {activeItemModal && (
        <ItemDetailModal
          item={activeItemModal}
          onEquipArmor={handleEquipArmor}
          onToggleShield={handleToggleShield}
          onClose={() => setActiveItemModal(null)}
        />
      )}

      {showCreationWizard && (
        <CharacterCreationWizardModal
          isOpen={showCreationWizard}
          onClose={() => setShowCreationWizard(false)}
          onComplete={handleWizardComplete}
        />
      )}

      {showCreateChoiceModal && (
        <CreateChoiceModal
          onClose={() => setShowCreateChoiceModal(false)}
          onSelectWizard={() => {
            setShowCreateChoiceModal(false);
            setShowCreationWizard(true);
          }}
          onSelectManual={handleManualCreate}
        />
      )}

      {showEncyclopedia && (
        <DndEncyclopediaModal
          isOpen={showEncyclopedia}
          onClose={() => setShowEncyclopedia(false)}
          initialChapterId={encyclopediaChapterId}
          initialSectionId={encyclopediaSectionId}
        />
      )}

      {isTourActive && (
        <InteractiveSheetTour
          isActive={isTourActive}
          currentStepIndex={tourStepIndex}
          onStepChange={setTourStepIndex}
          onClose={() => setIsTourActive(false)}
          onOpenEncyclopedia={(chapId, secId) => {
            setIsTourActive(false);
            handleOpenEncyclopedia(chapId, secId);
          }}
        />
      )}

      <SheetHeader
        user={user}
        cloudSaveStatus={cloudSaveStatus}
        cloudSaveError={cloudSaveError}
        isExportingPdf={isExportingPdf}
        onOpenCreateChoice={() => setShowCreateChoiceModal(true)}
        onOpenEquipmentModal={() => setShowEquipmentModal(true)}
        onExportPdf={handleExportPdf}
        onOpenTemplates={() => setShowTemplates(true)}
        onSaveJSON={handleSaveJSON}
        onLoadJSON={handleLoadJSON}
        onSaveAsNew={handleSaveAsNew}
        onReset={handleReset}
        onCloudSave={handleCloudSave}
        onCloudLoad={handleCloudLoad}
        onShare={handleShare}
        onOpenSignOut={() => setShowSignOutModal(true)}
        onOpenAuth={() => setShowAuth(true)}
        onExportDocx={handleExport}
        onStartTour={handleStartTour}
        onOpenEncyclopedia={handleOpenEncyclopedia}
      />

      <main className="max-w-7xl mx-auto px-4 py-6 relative z-10">
        <SheetNavbar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />

        {/* ═══ PAGE 1 ═══ */}
        {/* ═══ PAGE 1 ═══ */}
        {activeTab === 'page1' && (
          <MainSheetPage
            char={char}
            campaign={activeCampaign}
            update={update}
            updateAbility={updateAbility}
            updateSaveProf={updateSaveProf}
            updateSkillProf={updateSkillProf}
            handleRoll={handleRoll}
            handleRollActiveAttack={handleRollActiveAttack}
            handleRollActiveDamage={handleRollActiveDamage}
            updateDeathSave={updateDeathSave}
            handleResetToStandardScores={handleResetToStandardScores}
            baseAbilitySum={baseAbilitySum}
            profBonus={profBonus}
            abilityWarnings={abilityWarnings}
            calculatedAC={calculatedAC}
            activeAC={activeAC}
            carryCap={carryCap}
            jumpDist={jumpDist}
            attackSearchQuery={attackSearchQuery}
            setAttackSearchQuery={setAttackSearchQuery}
            displayedAttacks={displayedAttacks}
            weaponAutocompleteItems={weaponAutocompleteItems}
            handleQuickAddWeapon={handleQuickAddWeapon}
            effectiveTraitsList={effectiveTraitsList}
            traitSearchQuery={traitSearchQuery}
            setTraitSearchQuery={setTraitSearchQuery}
            traitAutocompleteItems={traitAutocompleteItems}
            traitAddSuccess={traitAddSuccess}
            setTraitAddSuccess={setTraitAddSuccess}
            addTraitItem={addTraitItem}
            updateTraitItem={updateTraitItem}
            removeTraitItem={removeTraitItem}
            setShowNameGenModal={setShowNameGenModal}
            setShowClassModal={setShowClassModal}
            setShowRaceModal={setShowRaceModal}
            setShowLevelDown={setShowLevelDown}
            setShowLevelUp={setShowLevelUp}
            setShowHistory={setShowHistory}
            setShowStatsCalcModal={setShowStatsCalcModal}
            setShowEquipmentModal={setShowEquipmentModal}
            setShowRestModal={setShowRestModal}
            setActiveWeaponModal={setActiveWeaponModal}
            setActiveItemModal={setActiveItemModal}
            setActiveTraitModal={setActiveTraitModal}
            showToast={showToast}
            onToggleMainHandGrip={handleToggleMainHandGrip}
            onOpenEncyclopedia={handleOpenEncyclopedia}
          />
        )}

        {/* ═══ PAGE 2 ═══ */}
        {activeTab === 'page2' && (
          <DetailsSheetPage
            char={char}
            update={update}
            portraitUrl={portraitUrl}
            setPortraitUrl={setPortraitUrl}
            handlePortraitUpload={handlePortraitUpload}
          />
        )}

        {/* ═══ PAGE 3 ═══ */}
        {activeTab === 'page3' && (
          <SpellsSheetPage
            char={char}
            update={update}
            updateSpellSlot={updateSpellSlot}
            updateCantrip={updateCantrip}
            addCantrip={addCantrip}
            removeCantrip={removeCantrip}
            updateSpellEntry={updateSpellEntry}
            addSpell={addSpell}
            removeSpell={removeSpell}
            setActiveSpellModal={setActiveSpellModal}
            handleRoll={handleRoll}
            showToast={showToast}
            setPendingForeignSpell={setPendingForeignSpell}
            onOpenEncyclopedia={handleOpenEncyclopedia}
          />
        )}

        <SheetFooter onExportDocx={handleExport} />

        {/* First-time Onboarding Prompt Banner */}
        <AnimatePresence>
          {showOnboardingPrompt && !isTourActive && !showEncyclopedia && (
            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              transition={{ duration: 0.25 }}
              className="fixed bottom-5 right-5 z-[200] max-w-sm rounded-lg p-4 shadow-2xl backdrop-blur-md"
              style={{
                background: 'rgba(251, 240, 220, 0.96)',
                border: '2px solid #C9A84C',
                boxShadow: '0 10px 25px -5px rgba(61, 32, 18, 0.3), 0 0 0 1px rgba(201, 168, 76, 0.4)',
              }}
            >
              <div className="flex items-start gap-3">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    background: 'radial-gradient(circle, #FFE58F 0%, #D4AF37 60%, #8B6914 100%)',
                    border: '1px solid #7A5813',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                  }}
                >
                  <ScrollIcon size={22} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h4 className="font-bold text-sm" style={{ color: '#3D2012', fontFamily: 'Georgia, serif' }}>
                      Впервые в D&D 5e?
                    </h4>
                    <button
                      type="button"
                      onClick={handleDismissOnboardingPrompt}
                      className="text-xs px-1.5 py-0.5 rounded opacity-60 hover:opacity-100 hover:bg-[#E8D3A2]/50 transition-colors cursor-pointer"
                      style={{ color: '#5C341F' }}
                      title="Закрыть подсказку"
                    >
                      ✕
                    </button>
                  </div>
                  <p className="text-xs leading-relaxed mb-3" style={{ color: '#5C341F' }}>
                    Пройдите быстрый интерактивный тур по листу за 1 минуту или изучите Большую Энциклопедию правил с нуля!
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleStartTour}
                      className="parchment-btn text-xs px-3 py-1.5 flex items-center gap-1.5 font-bold shadow-sm"
                    >
                      <D20Icon size={14} />
                      <span>Начать тур</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowOnboardingPrompt(false);
                        try {
                          localStorage.setItem('dnd_sheet_onboarding_shown', 'true');
                        } catch { /* ignore */ }
                        handleOpenEncyclopedia();
                      }}
                      className="parchment-btn-secondary text-xs px-2.5 py-1.5 flex items-center gap-1"
                    >
                      <SpellbookIcon size={14} />
                      <span>Энциклопедия</span>
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
