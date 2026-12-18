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
  createDefaultCharacter, createExampleWarrior, createExampleWizard,
  Attack, SpellEntry, LevelUpEntry,
  getHitDieSize, getHitDieAverage, getHitDiceNotation, isStandardASILevel, getMilestonesAtLevel, createEmptyLevelUpEntry,
  applyRaceTemplate, ARMOR_AC_MAP,
  recalculateAttacksOnStatsChange,
  getCarryingCapacity, getJumpDistances, setAttackProficiency,
  normalizeCharacterData, serializeCharacterForExport,
} from '@/lib/dnd-types';
import { createClient } from '@/lib/supabase/client';
import {
  getEffectiveClassId,
  isClass,
  resolveSubclassId,
  resolveTraitCanonicalId,
} from '@/lib/canonical-ids';
import { copyToClipboard } from '@/lib/utils';
import { isNamelessCharacter } from '@/lib/character-validation';
import type { User } from '@supabase/supabase-js';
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
import type { CompendiumItem } from '@/data/compendium/items';
import type { CompendiumRace, CompendiumSubrace } from '@/data/compendium/races';
import type { CompendiumClass, CompendiumSubclass } from '@/data/compendium/classes';
import {
  getClassSubclassLevel,
  getSpellSlotsForClassLevel,
  normalizeClassName,
} from '@/data/compendium/class-progression';
import { WARLOCK_INVOCATIONS } from '@/data/compendium/warlock-choices';
import type { TraitItem } from '@/lib/dnd-types';
import { readSyncMeta, writeSyncMeta, resolveLoginSync } from '@/lib/cloud-sync-state';
import { mergeServerGameState } from '@/lib/campaign-merge';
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
  getThirdCasterSpellSlots,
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
  const [activeTab, setActiveTab] = useState<'page1' | 'page2' | 'page3'>('page1');
  const [activeSpellModal, setActiveSpellModal] = useState<{ spell: DndSpell | null; customName?: string } | null>(null);
  const [activeWeaponModal, setActiveWeaponModal] = useState<{ weapon: DndWeapon | null; customName?: string; customBonus?: string; customDamage?: string } | null>(null);
  const [activeTraitModal, setActiveTraitModal] = useState<{ trait: DndTrait | null; customName?: string; customSource?: string; customSummary?: string; customDescription?: string; traitIndex?: number } | null>(null);
  const [traitSearchQuery, setTraitSearchQuery] = useState('');
  const [traitAddSuccess, setTraitAddSuccess] = useState<string | null>(null);
  const [pendingForeignSpell, setPendingForeignSpell] = useState<{ spell: DndSpell; level: number; callback: () => void } | null>(null);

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
  const [toast, setToast] = useState<{ title: string; description: string } | null>(null);
  const [showLevelUp, setShowLevelUp] = useState(false);
  const [showLevelDown, setShowLevelDown] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showClassModal, setShowClassModal] = useState(false);
  const [showRaceModal, setShowRaceModal] = useState(false);
  const [showSubclassModal, setShowSubclassModal] = useState(false);
  const [showNameGenModal, setShowNameGenModal] = useState(false);
  const [showStatsCalcModal, setShowStatsCalcModal] = useState(false);
  const [activeItemModal, setActiveItemModal] = useState<CompendiumItem | null>(null);
  const [showRestModal, setShowRestModal] = useState(false);
  const [showEquipmentModal, setShowEquipmentModal] = useState(false);
  const [attackSearchQuery, setAttackSearchQuery] = useState('');

  const [rollResult, setRollResult] = useState<RollResult | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [showCloudSaves, setShowCloudSaves] = useState(false);
  const [cloudCharacters, setCloudCharacters] = useState<any[]>([]);
  const [portraitUrl, setPortraitUrl] = useState<string | null>(initialPortrait);
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  // Подтверждение перед тем, как заменить текущий лист другим (сброс, импорт файла, шаблон).
  const [pendingReplace, setPendingReplace] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    run: () => void;
  } | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showCreationWizard, setShowCreationWizard] = useState(false);
  const [showCreateChoiceModal, setShowCreateChoiceModal] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // ── Newbie Onboarding & D&D Encyclopedia State ──
  const [showEncyclopedia, setShowEncyclopedia] = useState(false);
  const [encyclopediaChapterId, setEncyclopediaChapterId] = useState<string | undefined>(undefined);
  const [encyclopediaSectionId, setEncyclopediaSectionId] = useState<string | undefined>(undefined);
  const [isTourActive, setIsTourActive] = useState(false);
  const [tourStepIndex, setTourStepIndex] = useState(0);
  const [showOnboardingPrompt, setShowOnboardingPrompt] = useState(false);

  useEffect(() => {
    try {
      const shown = localStorage.getItem('dnd_sheet_onboarding_shown');
      if (!shown) {
        setShowOnboardingPrompt(true);
      }
    } catch { /* ignore */ }
  }, []);

  const handleOpenEncyclopedia = useCallback((chapterId?: string, sectionId?: string) => {
    setEncyclopediaChapterId(chapterId);
    setEncyclopediaSectionId(sectionId);
    setShowEncyclopedia(true);
  }, []);

  const handleStartTour = useCallback(() => {
    setActiveTab('page1');
    setTourStepIndex(0);
    setIsTourActive(true);
    setShowOnboardingPrompt(false);
    try {
      localStorage.setItem('dnd_sheet_onboarding_shown', 'true');
    } catch { /* ignore */ }
  }, []);

  const handleDismissOnboardingPrompt = useCallback(() => {
    setShowOnboardingPrompt(false);
    try {
      localStorage.setItem('dnd_sheet_onboarding_shown', 'true');
    } catch { /* ignore */ }
  }, []);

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

  // ── Auto-save to cloud (debounced 400ms with instant saving status) when logged in ──
  const cloudSaveTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCloudSaveRef = React.useRef<string>('');
  const [cloudSaveStatus, setCloudSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('saved');
  const [cloudSaveError, setCloudSaveError] = useState<string | null>(null);
  const cloudCharIdRef = React.useRef<string | null>(null);
  const [activeCloudCharId, setActiveCloudCharId] = useState<string | null>(null);
  // Ревизия облачной строки, с которой работает лист: уходит на сервер при сохранении,
  // чтобы не затереть то, что за это время записал сайт мастера.
  const cloudRevisionRef = React.useRef<number | null>(null);
  // Лист, каким он был при последней синхронизации с облаком (загрузка или удачное сохранение).
  // По нему при конфликте видно, какие поля игрок менял сам, а какие — нет.
  const cloudBaseRef = React.useRef<CharacterData | null>(null);
  const saveConflictRetriesRef = React.useRef(0);
  // Заполнено, когда открыт не оригинал, а версия персонажа для кампании.
  const [activeCampaign, setActiveCampaign] = useState<{ campaignId: string; campaignName: string | null } | null>(null);
  const activeCampaignRef = React.useRef(activeCampaign);
  useEffect(() => { activeCampaignRef.current = activeCampaign; }, [activeCampaign]);
  const cloudSaveInProgressRef = React.useRef(false);
  const pendingCloudSaveRef = React.useRef(false);
  const isCloudSyncingRef = React.useRef(false);
  // Увеличивается, когда после входа нужно отправить в облако сохранённые локальные правки.
  const [cloudSyncEpoch, setCloudSyncEpoch] = useState(0);
  const saveToCloudRef = React.useRef<((forcedNew?: boolean) => Promise<{ ok: boolean; error?: string; id?: string; busy?: boolean }>) | null>(null);

  // Лист из облака заменил локальный: запоминаем связь и снимаем отметку о несохранённых правках.
  const markCloudApplied = useCallback((
    appliedChar: CharacterData,
    appliedPortrait: string | null,
    cloudChar: { id: string; updated_at?: string | null; revision?: number | null; campaign_id?: string | null; campaign_name?: string | null },
    ownerId: string | null,
  ) => {
    cloudAppliedRef.current = { char: appliedChar, portraitUrl: appliedPortrait };
    cloudBaseRef.current = appliedChar;
    const revision = typeof cloudChar.revision === 'number' ? cloudChar.revision : null;
    cloudRevisionRef.current = revision;
    saveConflictRetriesRef.current = 0;
    setActiveCampaign(cloudChar.campaign_id
      ? { campaignId: cloudChar.campaign_id, campaignName: cloudChar.campaign_name ?? null }
      : null);
    writeSyncMeta(window.localStorage, {
      dirty: false,
      cloudId: cloudChar.id,
      cloudUpdatedAt: cloudChar.updated_at ?? null,
      userId: ownerId,
      cloudRevision: revision,
    });
  }, []);

  // Локальный лист больше не связан с облачной записью (новый герой, сброс, импорт, удаление).
  const unlinkCloudCharacter = useCallback(() => {
    cloudCharIdRef.current = null;
    setActiveCloudCharId(null);
    cloudRevisionRef.current = null;
    cloudBaseRef.current = null;
    saveConflictRetriesRef.current = 0;
    setActiveCampaign(null);
    writeSyncMeta(window.localStorage, { cloudId: null, cloudUpdatedAt: null, cloudRevision: null });
  }, []);

  const isSharedImportRef = React.useRef(
    typeof window !== 'undefined' &&
      (Boolean(localStorage.getItem('dnd5e_shared_import')) || window.location.search.includes('import=shared'))
  );

  // Helper: extract active JWT session token for Authorization header
  const getAuthHeaders = useCallback(async () => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`;
      }
    } catch { /* ignore */ }
    return headers;
  }, [supabase]);

  // Helper: save to cloud (POST with id = upsert, server handles update/insert)
  const saveToCloud = useCallback(async (forcedNew = false): Promise<{ ok: boolean; error?: string; id?: string; busy?: boolean }> => {
    // Forbid saving nameless characters
    if (isNamelessCharacter(char.name)) {
      setCloudSaveStatus('idle');
      return { ok: false, error: 'Персонаж должен иметь имя для сохранения в облаке' };
    }

    // If a save is already in progress, mark as pending and skip
    if (cloudSaveInProgressRef.current) {
      pendingCloudSaveRef.current = true;
      return { ok: false, error: 'Сохранение уже выполняется', busy: true };
    }
    cloudSaveInProgressRef.current = true;
    try {
      const headers = await getAuthHeaders();
      const targetId = forcedNew ? undefined : (cloudCharIdRef.current || undefined);
      const res = await fetch('/api/characters', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          id: targetId,
          name: char.name.trim(),
          data: serializeCharacterForExport(char),
          portrait_url: portraitUrl,
          // Только при обновлении существующей записи и только если ревизия известна.
          ...(targetId && cloudRevisionRef.current !== null ? { expectedRevision: cloudRevisionRef.current } : {}),
        }),
      });
      const result = await res.json().catch(() => ({}));

      if (res.status === 409 && result.conflict && result.character?.data) {
        // Лист за это время изменили на сервере (мастер записал итоги боя или опыт).
        // Берём с сервера игровое состояние, которое игрок сам не менял, свои правки оставляем
        // и сохраняем заново.
        saveConflictRetriesRef.current += 1;
        if (saveConflictRetriesRef.current <= 3) {
          const serverSheet = normalizeCharacterData(result.character.data);
          const serverRevision = typeof result.character.revision === 'number' ? result.character.revision : null;
          cloudRevisionRef.current = serverRevision;
          writeSyncMeta(window.localStorage, {
            cloudRevision: serverRevision,
            cloudUpdatedAt: result.character.updated_at ?? null,
          });
          const latest = latestLocalRef.current.char;
          const merged = mergeServerGameState(latest, serverSheet, cloudBaseRef.current, {
            serverOwnsExperience: Boolean(result.character.campaign_id),
          });
          // Новая точка отсчёта — серверный лист: следующие конфликты сравниваются с ним
          cloudBaseRef.current = serverSheet;
          setChar(merged);
          pendingCloudSaveRef.current = true;
          return { ok: false, error: 'Лист обновлён с сервера, сохраняем заново', busy: true };
        }
        // Три конфликта подряд: показываем обычную ошибку. Ревизию не двигаем — иначе следующее
        // сохранение прошло бы «вслепую» и затёрло серверные изменения. Счётчик сбрасываем,
        // чтобы следующая правка снова попробовала слить изменения.
        saveConflictRetriesRef.current = 0;
      }

      if (res.ok && result.character) {
        saveConflictRetriesRef.current = 0;
        cloudBaseRef.current = char;
        cloudRevisionRef.current = typeof result.character.revision === 'number' ? result.character.revision : null;
        setActiveCampaign(result.character.campaign_id
          ? { campaignId: result.character.campaign_id, campaignName: result.character.campaign_name ?? null }
          : null);
        cloudCharIdRef.current = result.character.id;
        setActiveCloudCharId(result.character.id);
        // Отметку о несохранённых правках снимаем, только если за время запроса лист не изменился.
        const latestLocal = latestLocalRef.current;
        const stillCurrent = latestLocal.char === char && latestLocal.portraitUrl === portraitUrl;
        writeSyncMeta(window.localStorage, {
          cloudId: result.character.id,
          cloudUpdatedAt: result.character.updated_at ?? null,
          userId: user?.id ?? null,
          cloudRevision: cloudRevisionRef.current,
          ...(stillCurrent ? { dirty: false } : {}),
        });
        setCloudSaveError(null);
        setCloudSaveStatus('saved');
        setCloudCharacters(prev => {
          const idx = prev.findIndex((c: any) => c.id === result.character.id);
          const updatedEntry = { ...result.character, data: serializeCharacterForExport(char) };
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = updatedEntry;
            return next;
          }
          return [updatedEntry, ...prev];
        });
        return { ok: true, id: result.character.id };
      }

      const errorMsg = result.error || `Ошибка сервера (HTTP ${res.status})`;
      console.error('[Cloud Save Error]', res.status, errorMsg);
      setCloudSaveError(errorMsg);
      setCloudSaveStatus('error');
      return { ok: false, error: errorMsg };
    } catch (err: any) {
      console.error('[Cloud Save Network Exception]', err);
      const msg = err.message || 'Сетевая ошибка при сохранении';
      setCloudSaveError(msg);
      setCloudSaveStatus('error');
      return { ok: false, error: msg };
    } finally {
      cloudSaveInProgressRef.current = false;
      // If changes happened while we were saving, trigger another save
      if (pendingCloudSaveRef.current) {
        pendingCloudSaveRef.current = false;
        // Через ref, а не через замыкание: иначе повторное сохранение отправило бы устаревший лист.
        setTimeout(() => { void saveToCloudRef.current?.(); }, 100);
      }
    }
  }, [char, portraitUrl, getAuthHeaders, user]);

  useEffect(() => {
    saveToCloudRef.current = saveToCloud;
  }, [saveToCloud]);

  useEffect(() => {
    if (!user || isCloudSyncingRef.current) return;

    // Do NOT auto-save characters without a valid name or with placeholder names
    if (isNamelessCharacter(char.name)) {
      if (cloudSaveTimerRef.current) clearTimeout(cloudSaveTimerRef.current);
      setCloudSaveStatus('idle');
      return;
    }

    const snapshot = JSON.stringify({ ...char, _portraitUrl: portraitUrl });
    // Skip if data hasn't actually changed since last save
    if (snapshot === lastCloudSaveRef.current) return;

    // Immediately reflect saving status on first keystroke/change
    setCloudSaveStatus('saving');

    if (cloudSaveTimerRef.current) clearTimeout(cloudSaveTimerRef.current);
    cloudSaveTimerRef.current = setTimeout(async () => {
      if (isCloudSyncingRef.current) return;
      const res = await saveToCloud();
      if (res.ok) {
        lastCloudSaveRef.current = snapshot;
        setCloudSaveStatus('saved');
      } else if (!res.busy) {
        // Do NOT lock lastCloudSaveRef to snapshot on error so future edits retry.
        // busy — не ошибка: идущее сохранение само запустит повторное с актуальным листом.
        setCloudSaveStatus('error');
      }
    }, 400);
    return () => { if (cloudSaveTimerRef.current) clearTimeout(cloudSaveTimerRef.current); };
  }, [user, char, portraitUrl, saveToCloud, cloudSyncEpoch]);

  // ── Повтор после неудачного автосохранения ──
  // Без него после сетевого сбоя лист не уходил в облако, пока игрок не внесёт новую правку.
  // Повторяем с нарастающей паузой (5, 10, 20, 40, 80 с) и сразу, когда вернулась сеть.
  const retryAttemptRef = React.useRef(0);
  const [retryTick, setRetryTick] = useState(0);
  useEffect(() => {
    if (cloudSaveStatus !== 'error') {
      retryAttemptRef.current = 0;
      return;
    }
    if (!user || retryAttemptRef.current >= 5) return;
    const delay = 5000 * 2 ** retryAttemptRef.current;
    const timer = setTimeout(async () => {
      retryAttemptRef.current += 1;
      const res = await saveToCloudRef.current?.();
      // Успех сам переводит статус в 'saved'; при неудаче запускаем следующую попытку.
      if (!res?.ok) setRetryTick(t => t + 1);
    }, delay);
    return () => clearTimeout(timer);
  }, [user, cloudSaveStatus, retryTick]);

  useEffect(() => {
    const onOnline = () => {
      retryAttemptRef.current = 0;
      setRetryTick(t => t + 1);
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  // ── Закрытие вкладки, пока правки не дошли до облака ──
  useEffect(() => {
    if (!user || (cloudSaveStatus !== 'saving' && cloudSaveStatus !== 'error')) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [user, cloudSaveStatus]);

  useEffect(() => {
    // Rely solely on onAuthStateChange which fires INITIAL_SESSION synchronously from cookies.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      const newUser = session?.user ?? null;
      setUser(newUser);
      // On login / page load with existing session: load latest cloud save (cloud > localStorage)
      if (newUser && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) {
        if (isSharedImportRef.current) {
          // If a shared character was just imported for editing, do NOT overwrite it with latest cloud character!
          isSharedImportRef.current = false;
          return;
        }
        isCloudSyncingRef.current = true;
        try {
          const headers: Record<string, string> = {};
          if (session?.access_token) {
            headers['Authorization'] = `Bearer ${session.access_token}`;
          }
          const res = await fetch('/api/characters', { headers });
          const data = await res.json();
          const validCharacters = (data.characters || []).filter((c: any) => !isNamelessCharacter(c.name));
          const decision = resolveLoginSync<any>({
            meta: readSyncMeta(window.localStorage),
            localName: latestLocalRef.current.char.name,
            userId: newUser.id,
            cloudCharacters: validCharacters,
          });

          if (decision.action === 'keep-local') {
            // На устройстве есть правки, не попавшие в облако, — оставляем их и отправляем.
            // При конфликте (облачную версию меняли с другого устройства) пишем отдельной копией.
            cloudCharIdRef.current = decision.cloudId;
            setActiveCloudCharId(decision.cloudId);
            const linkedRow = decision.cloudId
              ? validCharacters.find((c: any) => c.id === decision.cloudId) ?? null
              : null;
            cloudRevisionRef.current = typeof linkedRow?.revision === 'number' ? linkedRow.revision : null;
            setActiveCampaign(linkedRow?.campaign_id
              ? { campaignId: linkedRow.campaign_id, campaignName: linkedRow.campaign_name ?? null }
              : null);
            if (decision.mergeFrom?.data) {
              // Версию кампании успел изменить мастер: его хиты, ячейки и опыт — поверх наших правок.
              setChar(prev => mergeServerGameState(prev, normalizeCharacterData(decision.mergeFrom.data)));
            }
            if (!decision.cloudId) {
              writeSyncMeta(window.localStorage, { cloudId: null, cloudUpdatedAt: null, userId: newUser.id, cloudRevision: null });
            }
            lastCloudSaveRef.current = '';
            setCloudSyncEpoch(epoch => epoch + 1);
            setToast(decision.conflict
              ? { title: 'Сохранено отдельной копией', description: 'В облаке есть более новая версия с другого устройства — она не тронута' }
              : { title: 'Локальные правки сохранены', description: 'Несинхронизированные изменения отправляются в облако' });
            setTimeout(() => setToast(null), 5000);
          } else if (validCharacters.length > 0) {
            const latest = validCharacters[0];
            if (latest.data) {
              const normalized = normalizeCharacterData(latest.data);
              markCloudApplied(normalized, latest.portrait_url || null, latest, newUser.id);
              setChar(normalized);
              if (latest.portrait_url) setPortraitUrl(latest.portrait_url);
              else setPortraitUrl(null);
              // Remember the cloud character ID for auto-save updates
              cloudCharIdRef.current = latest.id;
              setActiveCloudCharId(latest.id);
              lastCloudSaveRef.current = JSON.stringify({ ...normalized, _portraitUrl: latest.portrait_url || null });
              setCloudSaveStatus('saved');
              setCloudSaveError(null);
            }
          } else {
            // No valid named characters in cloud yet
            lastCloudSaveRef.current = JSON.stringify({ ...createDefaultCharacter(), _portraitUrl: null });
            setCloudSaveStatus('idle');
          }
        } catch {
          /* keep localStorage version */
        } finally {
          isCloudSyncingRef.current = false;
        }
      } else if (!newUser) {
        isCloudSyncingRef.current = false;
      }
    });
    return () => subscription.unsubscribe();
  }, [supabase, markCloudApplied]);

  // Stable callbacks for modal close (prevents re-renders when using React.memo)
  const closeRollResult = useCallback(() => setRollResult(null), []);
  const closeLevelUp = useCallback(() => setShowLevelUp(false), []);
  const closeLevelDown = useCallback(() => setShowLevelDown(false), []);
  const closeHistory = useCallback(() => setShowHistory(false), []);
  const closeTemplates = useCallback(() => setShowTemplates(false), []);
  const closeAuth = useCallback(() => setShowAuth(false), []);
  const closeCloudSaves = useCallback(() => setShowCloudSaves(false), []);
  const closeSignOut = useCallback(() => setShowSignOutModal(false), []);
  const closeShareModal = useCallback(() => setShowShareModal(false), []);

  const showToast = useCallback((title: string, description: string) => {
    setToast({ title, description });
    setTimeout(() => setToast(null), 3000);
  }, []);

  // ── Игрок вернулся на вкладку: мастер мог записать в лист итоги боя и опыт ──
  // Если локальных несохранённых правок нет, подтягиваем свежую строку. Если есть —
  // ничего не трогаем: ближайшее сохранение само получит конфликт и сольёт изменения.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const refreshFromCloud = async () => {
      if (document.visibilityState !== 'visible') return;
      const cloudId = cloudCharIdRef.current;
      if (!cloudId || isCloudSyncingRef.current || cloudSaveInProgressRef.current) return;
      if (readSyncMeta(window.localStorage).dirty) return;
      try {
        const headers = await getAuthHeaders();
        const res = await fetch(`/api/characters?id=${encodeURIComponent(cloudId)}`, { headers });
        if (!res.ok) return;
        const { character: row } = await res.json();
        if (cancelled || !row?.data || cloudCharIdRef.current !== cloudId) return;
        if (typeof row.revision !== 'number' || row.revision === cloudRevisionRef.current) return;
        // За время запроса игрок мог начать править лист — тогда не перебиваем.
        if (readSyncMeta(window.localStorage).dirty) return;
        const normalized = normalizeCharacterData(row.data);
        markCloudApplied(normalized, row.portrait_url || null, row, user.id);
        lastCloudSaveRef.current = JSON.stringify({ ...normalized, _portraitUrl: row.portrait_url || null });
        setChar(normalized);
        setPortraitUrl(row.portrait_url || null);
        showToast('Лист обновлён после игры', 'Подтянуты хиты, ячейки заклинаний и опыт');
      } catch {
        /* сеть недоступна — останемся на текущей версии */
      }
    };
    document.addEventListener('visibilitychange', refreshFromCloud);
    window.addEventListener('focus', refreshFromCloud);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', refreshFromCloud);
      window.removeEventListener('focus', refreshFromCloud);
    };
  }, [user, getAuthHeaders, markCloudApplied, showToast]);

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
          unlinkCloudCharacter();
          lastCloudSaveRef.current = '';
          setCloudSaveStatus('idle');
          setCloudSaveError(null);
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
  }, [showToast, unlinkCloudCharacter]);

  const handleRoll = useCallback((result: RollResult) => {
    setRollResult(result);
  }, []);

  const handleRollAttack = useCallback((atk: Attack) => {
    const match = (atk.attackBonus || '').trim().match(/^([+-]?\d+)$/);
    const modifier = match ? parseInt(match[1], 10) : 0;
    const dieResult = rollD20();
    const total = dieResult + modifier;
    handleRoll({
      dieResult,
      modifier,
      total,
      label: `Атака: ${atk.name || 'Оружие'}`,
    });
  }, [handleRoll]);

  const parseAndRollDamageFormula = useCallback((text: string): {
    success: boolean;
    total: number;
    sumDice: number;
    modifier: number;
    typeLabel: string;
    breakdown: string;
  } => {
    const trimmed = (text || '').trim();
    if (!trimmed) return { success: false, total: 0, sumDice: 0, modifier: 0, typeLabel: '', breakdown: '' };

    // Flat damage (e.g. "3 дроб." or "1 дроб.")
    const flatMatch = trimmed.match(/^(\d+)(?:\s+([а-яёa-z\.]+))?$/i);
    if (flatMatch) {
      const val = parseInt(flatMatch[1], 10);
      const type = flatMatch[2] ? ` (${flatMatch[2]})` : '';
      return {
        success: true,
        total: val,
        sumDice: val,
        modifier: 0,
        typeLabel: type,
        breakdown: `${val}`,
      };
    }

    const diceMatch = trimmed.match(/(\d+)\s*[dкDК]\s*(\d+)(?:\s*([+-])\s*(\d+))?/i);
    if (!diceMatch) {
      return { success: false, total: 0, sumDice: 0, modifier: 0, typeLabel: '', breakdown: '' };
    }

    const numDice = Math.min(50, Math.max(1, parseInt(diceMatch[1], 10)));
    const dieSides = Math.min(100, Math.max(2, parseInt(diceMatch[2], 10)));
    const sign = diceMatch[3] || '+';
    const modVal = diceMatch[4] ? parseInt(diceMatch[4], 10) : 0;
    const modifier = sign === '-' ? -modVal : modVal;

    const rolls: number[] = [];
    let sumDice = 0;
    for (let d = 0; d < numDice; d++) {
      const arr = new Uint32Array(1);
      const maxSafe = Math.floor(0xffffffff / dieSides) * dieSides;
      let val: number;
      do {
        crypto.getRandomValues(arr);
        val = arr[0];
      } while (val >= maxSafe);
      const r = (val % dieSides) + 1;
      rolls.push(r);
      sumDice += r;
    }

    const total = Math.max(0, sumDice + modifier);
    const remaining = trimmed.replace(diceMatch[0], '').replace(/[,\.]/g, '').trim();
    const typeLabel = remaining ? ` (${remaining})` : '';
    const breakdown = `${numDice}d${dieSides} [${rolls.join(', ')}]${modifier !== 0 ? ` ${modifier > 0 ? '+' : ''}${modifier}` : ''}`;

    return {
      success: true,
      total,
      sumDice,
      modifier,
      typeLabel,
      breakdown,
    };
  }, []);

  const handleRollActiveAttack = useCallback((atk: ActiveAttackOption) => {
    if (atk.source === 'dual') {
      const mainBonusStr = atk.dualDetails?.mainAtkBonus || atk.attackBonus.split('/')[0] || '+0';
      const offBonusStr = atk.dualDetails?.offAtkBonus || atk.attackBonus.split('/')[1] || '+0';
      const mainMod = parseInt(mainBonusStr.trim(), 10) || 0;
      const offMod = parseInt(offBonusStr.trim(), 10) || 0;

      const dieMain = rollD20();
      const dieOff = rollD20();
      const totalMain = dieMain + mainMod;
      const totalOff = dieOff + offMod;

      handleRoll({
        dieResult: Math.max(dieMain, dieOff),
        modifier: 0,
        total: totalMain,
        customTotal: `${totalMain} / ${totalOff}`,
        label: `⚔️ Парная атака`,
        breakdown: `[${atk.dualDetails?.mainWeapon || 'Осн. рука'}]: d20 (${dieMain}) ${formatModifier(mainMod)} = ${totalMain} | [${atk.dualDetails?.offWeapon || 'Доп. рука'}]: d20 (${dieOff}) ${formatModifier(offMod)} = ${totalOff}`,
      });
      return;
    }

    const match = (atk.attackBonus || '').trim().match(/^([+-]?\d+)$/);
    const modifier = match ? parseInt(match[1], 10) : 0;
    const dieResult = rollD20();
    const total = dieResult + modifier;
    handleRoll({
      dieResult,
      modifier,
      total,
      label: `Атака: ${atk.weaponName || 'Оружие'}`,
    });
  }, [handleRoll]);

  const handleRollActiveDamage = useCallback((atk: ActiveAttackOption) => {
    if (atk.source === 'dual') {
      const mainFormula = atk.dualDetails?.mainDmg || '';
      const offFormula = atk.dualDetails?.offDmg || '';

      const mainRes = parseAndRollDamageFormula(mainFormula);
      const offRes = parseAndRollDamageFormula(offFormula);

      if (!mainRes.success || !offRes.success) {
        showToast('Бросок урона', 'Не удалось рассчитать урон для парной атаки');
        return;
      }

      const totalCombined = mainRes.total + offRes.total;
      handleRoll({
        dieResult: totalCombined,
        modifier: 0,
        total: totalCombined,
        label: `🎲 Парный урон: ${atk.dualDetails?.mainWeapon || 'Осн.'} + ${atk.dualDetails?.offWeapon || 'Доп.'}`,
        breakdown: `[${atk.dualDetails?.mainWeapon || 'Осн.'}]: ${mainRes.breakdown}${mainRes.typeLabel} = ${mainRes.total} | [${atk.dualDetails?.offWeapon || 'Доп.'}]: ${offRes.breakdown}${offRes.typeLabel} = ${offRes.total} ➔ Всего: ${totalCombined}`,
      });
      return;
    }

    const res = parseAndRollDamageFormula(atk.damageAndType);
    if (!res.success) {
      showToast('Бросок урона', 'Не удалось распознать формулу урона');
      return;
    }

    handleRoll({
      dieResult: res.sumDice,
      modifier: res.modifier,
      total: res.total,
      label: `Урон: ${atk.weaponName || 'Оружие'}${res.typeLabel}`,
      breakdown: res.breakdown,
    });
  }, [handleRoll, parseAndRollDamageFormula, showToast]);

  const handleRollDamage = useCallback((atk: Attack) => {
    const res = parseAndRollDamageFormula(atk.damageAndType || '');
    if (!res.success) {
      showToast('Бросок урона', 'Не удалось распознать формулу урона (например, 1d8+3)');
      return;
    }

    handleRoll({
      dieResult: res.sumDice,
      modifier: res.modifier,
      total: res.total,
      label: `Урон: ${atk.name || 'Оружие'}${res.typeLabel}`,
      breakdown: res.breakdown,
    });
  }, [handleRoll, parseAndRollDamageFormula, showToast]);

  const handleApplyRest = useCallback((updatedChar: CharacterData, toastTitle: string, toastDesc: string) => {
    setChar(updatedChar);
    showToast(toastTitle, toastDesc);
  }, [showToast]);

  const closeRestModal = useCallback(() => setShowRestModal(false), []);
  const closeEquipmentModal = useCallback(() => setShowEquipmentModal(false), []);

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
    setChar(prev => {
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
        updatedTraits = updatedTraits.filter(t => !swapIds.has(t.id) && !swapNames.has(t.name.toLowerCase()));
      }

      if (entry.addedTraits && entry.addedTraits.length > 0) {
        updatedTraits = [...updatedTraits, ...entry.addedTraits];
      }

      // Set subclass if chosen
      let updatedSubclass = prev.subclass;
      let updatedSubclassId = prev.subclassId;
      if (entry.newSubclass) {
        updatedSubclass = entry.newSubclass;
        updatedSubclassId = entry.newSubclassId ?? resolveSubclassId(entry.newSubclass, getEffectiveClassId(prev));
      }

      // Third-casters (Eldritch Knight / Arcane Trickster) unlock INT spellcasting at level 3
      let updatedSpellcastingAbility = prev.spellcastingAbility;
      let updatedSpellcastingClass = prev.spellcastingClass;
      const effectiveSubId = updatedSubclassId ?? resolveSubclassId(updatedSubclass, getEffectiveClassId(prev));
      const isThirdCasterSub = effectiveSubId === 'eldritch-knight' || effectiveSubId === 'arcane-trickster';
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
      for (const c of (entry.newCantrips || [])) {
        pushCantrip(c);
      }
      // Add spells (circle >= 1 into spellsByLevel; circle 0 goes into cantrips)
      const updatedSpells = { ...prev.spellsByLevel };
      for (const spell of (entry.newSpells || [])) {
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
      for (const ability of (entry.newSavingThrowProfs || [])) {
        updatedSaveProfs[ability] = true;
      }
      // Add skill proficiencies
      const updatedSkillProfs = { ...prev.skillProficiencies };
      for (const skill of (entry.newSkillProfs || [])) {
        updatedSkillProfs[skill] = true;
      }
      const updatedSkillExpertise = { ...prev.skillExpertise };
      for (const skill of (entry.newSkillExpertise || [])) {
        updatedSkillExpertise[skill] = true;
      }
      // Add attacks
      const addAttacks = (entry.newAttacks || []).filter(a => a.name.trim());
      const updatedAttacks = [...prev.attacks, ...addAttacks];
      // Add proficiencies text
      let updatedProfText = prev.otherProficienciesLanguages;
      if (entry.newProficienciesText) {
        updatedProfText = updatedProfText ? updatedProfText + '\n' + entry.newProficienciesText : entry.newProficienciesText;
      }
      // Add equipment text
      let updatedEquipText = prev.equipment;
      if (entry.newEquipmentText) {
        updatedEquipText = updatedEquipText ? updatedEquipText + '\n' + entry.newEquipmentText : entry.newEquipmentText;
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
    });

    showToast(`${entry.level} уровень!`, `Персонаж успешно повышен до ${entry.level}-го уровня.`);
    setShowLevelUp(false);
  }, [showToast]);

  // ── Level Down ──
  const handleLevelDown = useCallback(() => {
    setChar(prev => {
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
        updatedTraits = updatedTraits.filter(t => !addedIds.has(t.id) && !addedNames.has(t.name.toLowerCase()));
      }

      // If an invocation or option trait was swapped out at this level, restore the original one
      if (last?.swappedOutTraits && last.swappedOutTraits.length > 0) {
        for (const orig of last.swappedOutTraits) {
          if (!updatedTraits.some(t => t.id === orig.id || t.name.toLowerCase() === orig.name.toLowerCase())) {
            updatedTraits.push(orig);
          }
        }
      } else if (last?.swappedOutInvocation) {
        const inv = WARLOCK_INVOCATIONS.find(opt => opt.name.toLowerCase() === last.swappedOutInvocation?.toLowerCase());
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
        const revertedSubId = last.newSubclassId ?? resolveSubclassId(last.newSubclass, getEffectiveClassId(prev));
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
      const prevSlots = isThirdCaster ? getThirdCasterSpellSlots(newLevel) : getSpellSlotsForClassLevel(prev.className, newLevel);
      let updatedSpellSlots = { ...prev.spellSlots };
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
        ...(last?.newSpells || []).filter(s => s.level === 0).map(s => s.name.trim().toLowerCase()),
      ]);
      if (cantripsToRemove.size > 0) {
        updatedCantrips = updatedCantrips.filter(c => !cantripsToRemove.has(c.trim().toLowerCase()));
      }
      // Remove spells added at this level
      const updatedSpells = { ...prev.spellsByLevel };
      if (last?.newSpells) {
        for (const spell of last.newSpells) {
          const lvl = spell.level;
          if (updatedSpells[lvl]) {
            updatedSpells[lvl] = updatedSpells[lvl].filter(s => s.name.toLowerCase() !== spell.name.toLowerCase());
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
        updatedProfText = updatedProfText.replace(last.newProficienciesText, '').replace(/\n{2,}/g, '\n').trim();
      }
      // Remove equipment text
      let updatedEquipText = prev.equipment;
      if (last?.newEquipmentText) {
        updatedEquipText = updatedEquipText.replace(last.newEquipmentText, '').replace(/\n{2,}/g, '\n').trim();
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
    });
    setShowLevelDown(false);
    showToast('Откат', `Уровень ${char.level - 1}`);
  }, [char.level, showToast]);

  // ── Export ──
  const handleExport = useCallback(async () => {
    try {
      const r = await fetch('/api/export-docx', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...char, _portraitUrl: portraitUrl }) });
      if (!r.ok) throw new Error('Ошибка');
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `DnD5e_${char.name || 'Персонаж'}.docx`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Экспорт', 'DOCX сохранён');
    } catch (err: any) { showToast('Ошибка', err.message); }
  }, [char, portraitUrl, showToast]);

  const handleExportPdf = useCallback(async () => {
    setIsExportingPdf(true);
    try {
      showToast('Генерация PDF', 'Заполняем интерактивный бланк D&D 5e…');
      const r = await fetch('/api/export-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(char),
      });
      if (!r.ok) {
        const errJson = await r.json().catch(() => ({}));
        throw new Error(errJson?.error || 'Сбой формирования PDF');
      }
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const cleanName = (char.name || 'Персонаж').replace(/[\\/:*?"<>|]/g, '_');
      const className = char.className || 'Герой';
      const level = char.level || 1;
      a.href = url;
      a.download = `DnD5e_${cleanName}_${className}${level}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Печать PDF', 'Интерактивный бланк (5 стр.) скачан');
    } catch (err: any) {
      console.error('PDF export error:', err);
      showToast('Ошибка PDF', err.message || 'Не удалось сформировать PDF');
    } finally {
      setIsExportingPdf(false);
    }
  }, [char, showToast]);

  // Заменить текущий лист другим можно только после подтверждения: у гостя копии нигде нет,
  // а у вошедшего в аккаунт лист связан с облачной записью, которую автосохранение перезапишет.
  // Пустой нетронутый лист терять нечего — спрашивать не нужно.
  const confirmReplace = useCallback((
    cfg: { title: string; message: string; confirmLabel?: string },
    run: () => void,
  ) => {
    const current = latestLocalRef.current.char;
    const untouched = JSON.stringify(current) === JSON.stringify(createDefaultCharacter());
    if (untouched) {
      run();
      return;
    }
    setPendingReplace({ title: cfg.title, message: cfg.message, confirmLabel: cfg.confirmLabel ?? 'Заменить', run });
  }, []);

  // Новый лист не должен перезаписывать облачную запись предыдущего героя.
  const startFreshSheet = useCallback((next: CharacterData, portrait: string | null) => {
    setChar(next);
    setPortraitUrl(portrait);
    unlinkCloudCharacter();
    lastCloudSaveRef.current = '';
    setCloudSaveStatus('idle');
    setCloudSaveError(null);
  }, [unlinkCloudCharacter]);

  const handleLoadExample = useCallback((type: 'warrior' | 'wizard') => {
    confirmReplace(
      { title: 'Заменить текущий лист примером?', message: 'Текущий лист будет заменён готовым примером. Облачная копия текущего героя не изменится.' },
      () => {
        startFreshSheet(type === 'warrior' ? createExampleWarrior() : createExampleWizard(), null);
        showToast('Загружено', type === 'warrior' ? 'Воин 5 ур.' : 'Волшебник 5 ур.');
      },
    );
  }, [showToast, confirmReplace, startFreshSheet]);

  const performReset = useCallback(() => {
    const defaultChar = createDefaultCharacter();
    setChar(defaultChar);
    setPortraitUrl(null);
    localStorage.removeItem('dnd5e_portrait');
    unlinkCloudCharacter();
    lastCloudSaveRef.current = JSON.stringify({ ...defaultChar, _portraitUrl: null });
    setCloudSaveStatus('idle');
    setCloudSaveError(null);
    if (cloudSaveTimerRef.current) clearTimeout(cloudSaveTimerRef.current);
    showToast('Сброшено', 'Данные очищены');
  }, [showToast, unlinkCloudCharacter]);

  const handleReset = useCallback(() => {
    confirmReplace(
      {
        title: 'Очистить лист персонажа?',
        message: user
          ? 'Лист будет сброшен к чистому 1-му уровню. Сохранённая в облаке копия героя останется в списке «Мои персонажи».'
          : 'Лист будет сброшен к чистому 1-му уровню. Вы не вошли в аккаунт, поэтому вернуть его будет нельзя — сначала скачайте JSON, если он нужен.',
        confirmLabel: 'Сбросить',
      },
      performReset,
    );
  }, [confirmReplace, performReset, user]);

  const handleApplyTemplate = useCallback(async (templateId: string) => {
    const { CLASS_TEMPLATES, applyClassTemplate } = await import('@/lib/class-templates');
    const template = CLASS_TEMPLATES.find(t => t.id === templateId);
    setShowTemplates(false);
    confirmReplace(
      { title: 'Применить шаблон?', message: 'Текущий лист будет заменён шаблоном 1-го уровня. Облачная копия текущего героя не изменится.', confirmLabel: 'Применить' },
      () => {
        startFreshSheet(applyClassTemplate(templateId), null);
        showToast(`${template?.emoji || ''} ${template?.name || ''}`, 'Шаблон применён — 1 уровень');
      },
    );
  }, [showToast, confirmReplace, startFreshSheet]);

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
  }, [char.level, showToast]);

  const handleSelectRace = useCallback((race: CompendiumRace, subrace?: CompendiumSubrace) => {
    setShowRaceModal(false);
    if (char.level > 1) {
      return;
    }
    // Level 1: free race selection
    setChar(prev => applyRaceTemplate(prev, race, subrace));
    showToast(race.name, `Раса ${race.name}${subrace ? ` (${subrace.name})` : ''} применена!`);
  }, [char.level, showToast]);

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
  }, [showToast]);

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

  // ── Auth / Cloud handlers ──
  const handleAuth = useCallback(async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const redirectUrl = `${window.location.origin}/api/auth/callback`;
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({
          email: authEmail,
          password: authPassword,
          options: { emailRedirectTo: redirectUrl },
        });
        if (error) throw error;
        setAuthError('Проверьте почту для подтверждения!');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: authEmail, password: authPassword });
        if (error) throw error;
        setShowAuth(false);
      }
    } catch (err: any) {
      setAuthError(err.message || 'Ошибка авторизации');
    } finally {
      setAuthLoading(false);
    }
  }, [supabase, authEmail, authPassword, isSignUp]);

  const handleGoogleAuth = useCallback(async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/api/auth/callback`,
          queryParams: { access_type: 'offline', prompt: 'consent' },
        },
      });
      if (error) throw error;
    } catch (err: any) {
      setAuthError(err.message || 'Ошибка авторизации');
      setAuthLoading(false);
    }
  }, [supabase]);

  const handleSignOut = useCallback(async () => {
    try {
      // Sign out from Supabase client
      await supabase.auth.signOut({ scope: 'global' });
      // Also call server-side signout to clear cookies
      await fetch('/api/auth/signout', { method: 'POST' });
    } catch (err) {
      console.error('Sign out error:', err);
    }
    // Force clear state regardless of API result
    setUser(null);
    setPortraitUrl(null);
    setCloudCharacters([]);
    cloudCharIdRef.current = null;
    setActiveCloudCharId(null);
    lastCloudSaveRef.current = '';
  }, [supabase]);

  const handleConfirmSignOut = useCallback(async () => {
    setShowSignOutModal(false);
    await handleSignOut();
    showToast('Выход', 'Вы успешно вышли из аккаунта');
  }, [handleSignOut, showToast]);

  const handleSwitchAccount = useCallback(async () => {
    setShowSignOutModal(false);
    await handleSignOut();
    setShowAuth(true);
  }, [handleSignOut]);

  const handlePortraitUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Ошибка', 'Выберите файл изображения');
      return;
    }

    // If user is logged in, upload to Supabase Storage
    if (user) {
      if (file.size > 500 * 1024) {
        showToast('Ошибка', 'Файл слишком большой (макс. 500 КБ)');
        return;
      }
      const formData = new FormData();
      formData.append('file', file);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const headers: Record<string, string> = {};
        if (session?.access_token) {
          headers['Authorization'] = `Bearer ${session.access_token}`;
        }
        const res = await fetch('/api/upload-portrait', { method: 'POST', headers, body: formData });
        const data = await res.json();
        if (data.url) {
          setPortraitUrl(data.url);
          showToast('Портрет', 'Изображение загружено');
        } else {
          showToast('Ошибка', data.error || 'Не удалось загрузить');
        }
      } catch {
        showToast('Ошибка', 'Не удалось загрузить изображение');
      }
    } else {
      // Offline / unauthenticated mode: read as Base64 Data URL (limit 1MB)
      if (file.size > 1024 * 1024) {
        showToast('Ошибка', 'Файл слишком большой (макс. 1 МБ)');
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        const dataUrl = ev.target?.result as string;
        if (dataUrl) {
          setPortraitUrl(dataUrl);
          showToast('Портрет', 'Изображение сохранено');
        }
      };
      reader.readAsDataURL(file);
    }
  }, [user, supabase, showToast]);

  const handleCloudSave = useCallback(async () => {
    if (!user) { showToast('Ошибка', 'Войдите в аккаунт'); return; }
    setCloudSaveStatus('saving');
    const res = await saveToCloud();
    if (res.ok) {
      showToast('Сохранено в облако', `"${char.name || 'Безымянный'}" сохранён в базу данных`);
    } else {
      showToast('Ошибка сохранения', res.error || 'Не удалось сохранить в облако');
    }
  }, [user, saveToCloud, char.name, showToast]);

  const handleSaveAsNew = useCallback(async () => {
    if (!user) { showToast('Ошибка', 'Войдите в аккаунт'); return; }
    setCloudSaveStatus('saving');
    const res = await saveToCloud(true);
    if (res.ok) {
      showToast('Новая копия создана', `"${char.name || 'Безымянный'}" сохранён как отдельный персонаж`);
    } else {
      showToast('Ошибка сохранения', res.error || 'Не удалось создать копию');
    }
  }, [user, saveToCloud, char.name, showToast]);

  const handleCloudLoad = useCallback(async () => {
    if (!user) {
      setShowCloudSaves(true);
      return;
    }
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/characters', { headers });
      const data = await res.json();
      if (!res.ok || data.error) {
        console.error('[Supabase Load Error]', res.status, data.error);
        showToast('Ошибка базы данных', data.error || 'Не удалось загрузить персонажей');
      } else if (data.characters) {
        setCloudCharacters(data.characters.filter((c: any) => !isNamelessCharacter(c.name)));
      }
      setShowCloudSaves(true);
    } catch (err: any) {
      console.error('[Supabase Load Network Error]', err);
      setShowCloudSaves(true);
      showToast('Внимание', 'Не удалось связаться с облаком');
    }
  }, [user, getAuthHeaders, showToast]);

  const loadCloudCharacter = useCallback(async (cloudChar: any) => {
    if (cloudChar.data) {
      const normalized = normalizeCharacterData(cloudChar.data);
      setChar(normalized);
      if (cloudChar.portrait_url) setPortraitUrl(cloudChar.portrait_url);
      else setPortraitUrl(null);
      // Remember cloud character ID for auto-save if real cloud ID
      if (cloudChar.id && !cloudChar.isLocal && cloudChar.id !== 'local-active') {
        markCloudApplied(normalized, cloudChar.portrait_url || null, cloudChar, user?.id ?? null);
        cloudCharIdRef.current = cloudChar.id;
        setActiveCloudCharId(cloudChar.id);
        // Reset dedup tracker with the fresh snapshot
        lastCloudSaveRef.current = JSON.stringify({ ...normalized, _portraitUrl: cloudChar.portrait_url || null });
        setCloudSaveStatus('saved');
        setCloudSaveError(null);
      } else {
        unlinkCloudCharacter();
        lastCloudSaveRef.current = '';
        setCloudSaveStatus('idle');
        setCloudSaveError(null);
      }
      setShowCloudSaves(false);
      showToast('Загружено', `"${cloudChar.name || normalized.name}" загружен`);
    }
  }, [showToast, markCloudApplied, unlinkCloudCharacter, user]);

  const deleteCloudCharacter = useCallback(async (id: string) => {
    if (id === 'local-active') {
      performReset();
      setShowCloudSaves(false);
      showToast('Очищено', 'Локальный лист сброшен');
      return;
    }
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/characters', {
        method: 'DELETE',
        headers,
        body: JSON.stringify({ id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        showToast('Ошибка удаления', data.error || 'Не удалось удалить');
        return;
      }
      setCloudCharacters(prev => prev.filter((c: any) => c.id !== id));
      if (cloudCharIdRef.current === id) {
        unlinkCloudCharacter();
        lastCloudSaveRef.current = '';
      }
      showToast('Удалено', 'Персонаж удалён из облака');
    } catch {
      showToast('Ошибка', 'Не удалось удалить');
    }
  }, [performReset, getAuthHeaders, showToast, unlinkCloudCharacter]);

  const handleShareCharacter = useCallback(async (targetChar: any) => {
    try {
      const charData = targetChar.data || targetChar;
      const exportData = serializeCharacterForExport(charData);
      const charName = targetChar.name || charData?.name || 'Безымянный';
      const charId = targetChar.id && !targetChar.isLocal && targetChar.id !== 'local-active' ? targetChar.id : undefined;
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: await getAuthHeaders(),
        body: JSON.stringify({ id: charId, name: charName, data: exportData, expiresInDays: 30 }),
      });
      const payload = await res.json();
      if (res.status === 401) {
        showToast('Нужен вход', 'Чтобы поделиться персонажем, войдите в аккаунт');
        setShowAuth(true);
        return;
      }
      if (!res.ok) {
        showToast('Ошибка', payload?.error || 'Не удалось создать ссылку');
        return;
      }
      const { code } = payload;
      const ok = await copyToClipboard(code);
      if (ok) {
        showToast('Код скопирован', `${code} — вставьте его в AI Dungeon Master`);
      } else {
        showToast('Код для импорта', code);
      }
    } catch (err: any) {
      showToast('Ошибка', err?.message || 'Сеть недоступна');
    }
  }, [showToast, getAuthHeaders]);

  const handleCreateNewCharacter = useCallback(() => {
    confirmReplace(
      { title: 'Создать нового героя?', message: 'Текущий лист будет заменён пустым. Если он сохранён в облаке, его можно открыть в списке «Мои персонажи».', confirmLabel: 'Создать' },
      () => {
        performReset();
        setShowCloudSaves(false);
        showToast('Новый герой', 'Создан новый пустой лист персонажа');
      },
    );
  }, [confirmReplace, performReset, showToast]);

  const handleWizardComplete = useCallback((newChar: CharacterData) => {
    setChar(newChar);
    // CRITICAL: Reset cloud character ID so this new character doesn't overwrite a previous character!
    unlinkCloudCharacter();
    lastCloudSaveRef.current = '';
    setCloudSaveStatus('idle');
    setCloudSaveError(null);
    setShowCreationWizard(false);
    setActiveTab('page1');
    showToast(
      'Персонаж успешно создан!',
      `Добро пожаловать в игру, ${newChar.name || 'Герой'}! Все параметры, расовые и классовые особенности занесены в лист.`
    );
  }, [showToast, unlinkCloudCharacter]);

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
  }, [confirmReplace, performReset, showToast]);

  // ── Save / Load JSON ──
  const handleSaveJSON = useCallback(() => {
    const exportData = serializeCharacterForExport(char);
    const data = JSON.stringify(exportData, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DnD5e_${char.name || 'Персонаж'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Сохранено', 'JSON файл скачан');
  }, [char, showToast]);

  const handleLoadJSON = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        showToast('Ошибка', 'Файл слишком большой (макс. 5 МБ)');
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const raw = JSON.parse(ev.target?.result as string);
          // Merge with defaults to ensure all fields exist (handles older/Partial JSON)
          const merged = normalizeCharacterData(raw);
          confirmReplace(
            {
              title: 'Загрузить лист из файла?',
              message: `«${merged.name || 'Персонаж'}» из файла заменит текущий лист. Облачная копия текущего героя не изменится: загруженный лист сохранится в облаке как отдельный.`,
              confirmLabel: 'Загрузить',
            },
            () => {
              startFreshSheet(merged, null);
              showToast('Загружено', merged.name || 'Персонаж загружен из JSON');
            },
          );
        } catch {
          showToast('Ошибка', 'Не удалось прочитать JSON файл');
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }, [showToast, confirmReplace, startFreshSheet]);

  // ── Публичная ссылка для внешних приложений и Мастера (DM View) ──
  const handleShare = useCallback(() => {
    setShowShareModal(true);
  }, []);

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
          onDelete={deleteCloudCharacter}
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
