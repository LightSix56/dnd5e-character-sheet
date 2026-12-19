'use client';

import { useState, useCallback, useEffect } from 'react';
import type { DndSpell } from '@/data/compendium/spells/types';
import type { DndWeapon } from '@/data/dnd-weapons';
import type { DndTrait } from '@/data/dnd-traits';
import type { CompendiumItem } from '@/data/compendium/items';

export interface PendingReplaceAction {
  title: string;
  message: string;
  confirmLabel: string;
  run: () => void;
}

export function useModalState(setActiveTab: (tab: 'page1' | 'page2' | 'page3') => void) {
  const [activeSpellModal, setActiveSpellModal] = useState<{
    spell: DndSpell | null;
    customName?: string;
  } | null>(null);
  const [activeWeaponModal, setActiveWeaponModal] = useState<{
    weapon: DndWeapon | null;
    customName?: string;
    customBonus?: string;
    customDamage?: string;
  } | null>(null);
  const [activeTraitModal, setActiveTraitModal] = useState<{
    trait: DndTrait | null;
    customName?: string;
    customSource?: string;
    customSummary?: string;
    customDescription?: string;
    traitIndex?: number;
  } | null>(null);
  const [pendingForeignSpell, setPendingForeignSpell] = useState<{
    spell: DndSpell;
    level: number;
    callback: () => void;
  } | null>(null);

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
  const [showAuth, setShowAuth] = useState(false);
  const [showCloudSaves, setShowCloudSaves] = useState(false);
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const [pendingReplace, setPendingReplace] = useState<PendingReplaceAction | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showCreationWizard, setShowCreationWizard] = useState(false);
  const [showCreateChoiceModal, setShowCreateChoiceModal] = useState(false);

  // Onboarding & Encyclopedia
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
    } catch {
      /* ignore */
    }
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
    } catch {
      /* ignore */
    }
  }, [setActiveTab]);

  const handleDismissOnboardingPrompt = useCallback(() => {
    setShowOnboardingPrompt(false);
    try {
      localStorage.setItem('dnd_sheet_onboarding_shown', 'true');
    } catch {
      /* ignore */
    }
  }, []);

  const closeRestModal = useCallback(() => setShowRestModal(false), []);
  const closeEquipmentModal = useCallback(() => setShowEquipmentModal(false), []);

  return {
    activeSpellModal,
    setActiveSpellModal,
    activeWeaponModal,
    setActiveWeaponModal,
    activeTraitModal,
    setActiveTraitModal,
    pendingForeignSpell,
    setPendingForeignSpell,
    showLevelUp,
    setShowLevelUp,
    showLevelDown,
    setShowLevelDown,
    showHistory,
    setShowHistory,
    showTemplates,
    setShowTemplates,
    showClassModal,
    setShowClassModal,
    showRaceModal,
    setShowRaceModal,
    showSubclassModal,
    setShowSubclassModal,
    showNameGenModal,
    setShowNameGenModal,
    showStatsCalcModal,
    setShowStatsCalcModal,
    activeItemModal,
    setActiveItemModal,
    showRestModal,
    setShowRestModal,
    closeRestModal,
    showEquipmentModal,
    setShowEquipmentModal,
    closeEquipmentModal,
    showAuth,
    setShowAuth,
    showCloudSaves,
    setShowCloudSaves,
    showSignOutModal,
    setShowSignOutModal,
    pendingReplace,
    setPendingReplace,
    showShareModal,
    setShowShareModal,
    showCreationWizard,
    setShowCreationWizard,
    showCreateChoiceModal,
    setShowCreateChoiceModal,
    showEncyclopedia,
    setShowEncyclopedia,
    encyclopediaChapterId,
    setEncyclopediaChapterId,
    encyclopediaSectionId,
    setEncyclopediaSectionId,
    isTourActive,
    setIsTourActive,
    tourStepIndex,
    setTourStepIndex,
    showOnboardingPrompt,
    setShowOnboardingPrompt,
    handleOpenEncyclopedia,
    handleStartTour,
    handleDismissOnboardingPrompt,
  };
}
