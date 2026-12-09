'use client';

import React, { useState, useMemo } from 'react';
import {
  ALL_SKILLS,
  ABILITY_FULL,
  type AbilityName,
} from '@/lib/dnd-types';
import type { CompendiumFeat } from '@/data/compendium/feats';
import {
  ALL_ARTISAN_TOOLS,
  ALL_DND_LANGUAGES,
} from '@/components/wizard/wizard-helpers';
import {
  BATTLE_MASTER_MANEUVERS,
  METAMAGIC_OPTIONS,
} from '@/components/levelup/level-up-choices';
import {
  ALL_FEAT_TOOLS,
  ALL_WEAPON_NAMES,
  getFeatSpellCandidates,
  getSelectableInvocationsForFeat,
  validateFeatChoices,
  type FeatChoicesConfig,
  type FeatChoiceSelections,
} from '@/lib/feat-choices-engine';
import { WarningSignIcon, GoldSealCheckIcon } from '@/components/dnd-icons';

export interface FeatChoicesPanelProps {
  feat: CompendiumFeat;
  config: FeatChoicesConfig;
  selections: FeatChoiceSelections;
  onChange: (next: FeatChoiceSelections) => void;
  currentStats: Record<AbilityName, number>;
  proficientSkills: string[];
  expertiseSkills?: string[];
  knownLanguages?: string[];
  knownCantrips?: string[];
  knownSpells?: string[];
  isWarlock?: boolean;
}

function toggleArrayItem(list: string[], item: string, maxCount: number): string[] {
  if (list.includes(item)) {
    return list.filter(x => x !== item);
  }
  if (maxCount === 1) {
    return [item];
  }
  if (list.length >= maxCount) {
    return list;
  }
  return [...list, item];
}

export function FeatChoicesPanel({
  feat,
  config,
  selections,
  onChange,
  currentStats,
  proficientSkills,
  expertiseSkills = [],
  knownLanguages = [],
  knownCantrips = [],
  knownSpells = [],
  isWarlock = false,
}: FeatChoicesPanelProps) {
  const [poolTab, setPoolTab] = useState<'skills' | 'tools'>('skills');
  const [toolSearch, setToolSearch] = useState('');
  const [weaponSearch, setWeaponSearch] = useState('');
  const [spellSearch, setSpellSearch] = useState('');

  const validation = useMemo(
    () =>
      validateFeatChoices(feat, config, selections, {
        proficientSkills,
        expertiseSkills,
      }),
    [feat, config, selections, proficientSkills, expertiseSkills]
  );

  const spellCandidates = useMemo(
    () => getFeatSpellCandidates(config, selections),
    [config, selections]
  );

  const selectableInvocations = useMemo(
    () => getSelectableInvocationsForFeat(isWarlock),
    [isWarlock]
  );

  const filteredTools = useMemo(() => {
    const base = config.toolChoice?.artisanOnly ? ALL_ARTISAN_TOOLS : ALL_FEAT_TOOLS;
    const q = toolSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(t => t.toLowerCase().includes(q));
  }, [config.toolChoice?.artisanOnly, toolSearch]);

  const filteredPoolTools = useMemo(() => {
    const q = toolSearch.trim().toLowerCase();
    if (!q) return ALL_FEAT_TOOLS;
    return ALL_FEAT_TOOLS.filter(t => t.toLowerCase().includes(q));
  }, [toolSearch]);

  const filteredWeapons = useMemo(() => {
    const q = weaponSearch.trim().toLowerCase();
    if (!q) return ALL_WEAPON_NAMES;
    return ALL_WEAPON_NAMES.filter(w => w.toLowerCase().includes(q));
  }, [weaponSearch]);

  const filteredCantrips = useMemo(() => {
    const q = spellSearch.trim().toLowerCase();
    if (!q) return spellCandidates.cantrips;
    return spellCandidates.cantrips.filter(
      c => c.name.toLowerCase().includes(q) || c.school.toLowerCase().includes(q)
    );
  }, [spellCandidates.cantrips, spellSearch]);

  const filteredSpells = useMemo(() => {
    const q = spellSearch.trim().toLowerCase();
    if (!q) return spellCandidates.spells;
    return spellCandidates.spells.filter(
      s => s.name.toLowerCase().includes(q) || s.school.toLowerCase().includes(q)
    );
  }, [spellCandidates.spells, spellSearch]);

  const knownSet = useMemo(() => {
    const set = new Set<string>();
    for (const c of knownCantrips) set.add(c.toLowerCase());
    for (const s of knownSpells) set.add(s.toLowerCase());
    return set;
  }, [knownCantrips, knownSpells]);

  const proficientSet = useMemo(
    () => new Set(proficientSkills),
    [proficientSkills]
  );
  const expertiseKnownSet = useMemo(
    () => new Set(expertiseSkills),
    [expertiseSkills]
  );
  const knownLangSet = useMemo(
    () => new Set(knownLanguages.map(l => l.toLowerCase())),
    [knownLanguages]
  );

  const eligibleExpertiseSkills = useMemo(() => {
    const combined = Array.from(
      new Set([...proficientSkills, ...(selections.skills || [])])
    );
    return combined.filter(s => !expertiseKnownSet.has(s));
  }, [proficientSkills, selections.skills, expertiseKnownSet]);

  const handlePrimaryOptionSelect = (optionId: string) => {
    const next: FeatChoiceSelections = {
      ...selections,
      primaryOptionId: optionId,
    };
    if (selections.primaryOptionId !== optionId) {
      if (config.cantripChoice?.dependsOnPrimaryOption) {
        next.cantrips = [];
      }
      if (config.spellChoice?.dependsOnPrimaryOption) {
        next.spells = [];
      }
    }
    onChange(next);
  };

  const selectedAbility = selections.abilityBonus ?? null;
  const currentSkills = selections.skills || [];
  const currentExpertise = selections.expertise || [];
  const currentTools = selections.tools || [];
  const currentLanguages = selections.languages || [];
  const currentWeapons = selections.weapons || [];
  const currentManeuvers = selections.maneuvers || [];
  const currentMetamagic = selections.metamagic || [];
  const currentInvocations = selections.invocations || [];
  const currentRunes = selections.runes || [];
  const currentCantrips = selections.cantrips || [];
  const currentSpells = selections.spells || [];

  const poolTotalCount = currentSkills.length + currentTools.length;
  const poolMax = config.skillOrToolPool?.count || 0;

  return (
    <div
      className="p-3 rounded-lg space-y-3"
      style={{
        background: 'rgba(232, 211, 162, 0.42)',
        border: '1.5px solid #C9A84C',
      }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-[rgba(201,168,76,0.4)]">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#3D2012]">
          <GoldSealCheckIcon size={14} />
          <span>Настройка черты: {feat.name}</span>
        </div>
        {config.hasInteractiveChoices && (
          validation.valid ? (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[rgba(74,124,63,0.16)] text-[#2d5f24] border border-[rgba(74,124,63,0.35)]">
              ✓ Выбор завершён
            </span>
          ) : (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[rgba(180,83,9,0.14)] text-[#B45309] border border-[rgba(180,83,9,0.35)]">
              Требуется выбор
            </span>
          )
        )}
      </div>

      {/* 1. Ability Bonus (+1) */}
      {config.abilityBonus && (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold text-[#3D2012]">
              {config.abilityBonus.isChoice
                ? 'Выберите характеристику (+1):'
                : 'Бонус к характеристике (+1):'}
            </span>
            <div className="flex items-center gap-1.5">
              {config.grantsSavingThrowProficiency && (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#E8D3A2] text-[#5C341F] border border-[#C9A84C]">
                  + Владение спасброском выбранной хар-ки
                </span>
              )}
              {!config.abilityBonus.isChoice && (
                <span className="text-[10px] uppercase font-bold text-[#2d5f24] tracking-wide bg-[rgba(74,124,63,0.15)] px-1.5 py-0.5 rounded border border-[rgba(74,124,63,0.3)]">
                  Автоматически
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {config.abilityBonus.options.map(ability => {
              const isSelected = selectedAbility === ability;
              const currentScore = currentStats[ability] ?? 10;
              const nextScore = currentScore + 1;
              const isOverCap = nextScore > 20;

              return (
                <button
                  key={ability}
                  type="button"
                  onClick={() => onChange({ ...selections, abilityBonus: ability })}
                  disabled={!config.abilityBonus?.isChoice}
                  className={`p-2 rounded border text-left flex items-center justify-between transition-all ${
                    isSelected
                      ? 'parchment-btn shadow-sm ring-1 ring-[#C9A84C]'
                      : 'parchment-btn-secondary hover:bg-[rgba(201,168,76,0.18)]'
                  } ${!config.abilityBonus?.isChoice ? 'cursor-default opacity-95' : 'cursor-pointer'}`}
                >
                  <div className="flex flex-col">
                    <span className="font-bold text-xs">{ABILITY_FULL[ability]}</span>
                    <span className="text-[10px] opacity-80">{ability}</span>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-mono font-bold">
                    <span>{currentScore}</span>
                    <span className="opacity-60">➔</span>
                    <span className={isOverCap ? 'text-[#991B1B] font-extrabold' : 'text-[#2d5f24]'}>
                      {nextScore}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedAbility && (currentStats[selectedAbility] ?? 10) >= 20 && (
            <p className="text-[10px] text-[#B45309] font-medium flex items-center gap-1">
              <WarningSignIcon size={11} className="shrink-0" />
              <span>Значение характеристики уже достигло 20 (максимум D&D 5e). Бонус не увеличит её выше 20.</span>
            </p>
          )}
        </div>
      )}

      {/* 2. Primary Option (Class, Damage Type, Fighting Style, Giant Strike, Moon, College, Alignment, Outer Plane) */}
      {config.primaryOption && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#3D2012]">
              {config.primaryOption.label}:
            </span>
            {selections.primaryOptionId && (
              <span className="text-[10px] font-semibold text-[#2d5f24]">✓ Выбрано</span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
            {config.primaryOption.options.map(opt => {
              const isSelected = selections.primaryOptionId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handlePrimaryOptionSelect(opt.id)}
                  className={`p-2 rounded border text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'parchment-btn shadow-sm ring-1 ring-[#C9A84C]'
                      : 'parchment-btn-secondary hover:bg-[rgba(201,168,76,0.18)]'
                  }`}
                >
                  <div className="font-bold text-xs flex items-center justify-between gap-1">
                    <span className="truncate">{opt.name}</span>
                    {isSelected && <span className="text-[10px] shrink-0">✓</span>}
                  </div>
                  {(opt.meta || opt.description) && (
                    <div className="text-[10px] opacity-85 leading-tight mt-0.5 line-clamp-2">
                      {opt.meta || opt.description}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Spellcasting Ability (INT/WIS/CHA) */}
      {config.spellcastingAbilityOptions && config.spellcastingAbilityOptions.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#3D2012]">
              Базовая заклинательная характеристика:
            </span>
            {selections.spellcastingAbility && (
              <span className="text-[10px] font-semibold text-[#2d5f24]">
                ✓ {ABILITY_FULL[selections.spellcastingAbility]}
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {config.spellcastingAbilityOptions.map(ab => {
              const isSelected = selections.spellcastingAbility === ab;
              return (
                <button
                  key={ab}
                  type="button"
                  onClick={() => onChange({ ...selections, spellcastingAbility: ab })}
                  className={`px-2.5 py-1.5 rounded border text-xs font-bold cursor-pointer transition-all ${
                    isSelected
                      ? 'parchment-btn shadow-sm ring-1 ring-[#C9A84C]'
                      : 'parchment-btn-secondary hover:bg-[rgba(201,168,76,0.18)]'
                  }`}
                >
                  {ABILITY_FULL[ab]} ({ab})
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Combined Skill + Tool Pool (Skilled) */}
      {config.skillOrToolPool && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#3D2012]">
              {config.skillOrToolPool.label}:
            </span>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                poolTotalCount >= poolMax
                  ? 'bg-[rgba(74,124,63,0.16)] text-[#2d5f24] border-[rgba(74,124,63,0.35)]'
                  : 'bg-[#E8D3A2] text-[#5C341F] border-[#C9A84C]'
              }`}
            >
              Выбрано: {poolTotalCount} / {poolMax}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPoolTab('skills')}
              className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer border ${
                poolTab === 'skills' ? 'parchment-btn' : 'parchment-btn-secondary'
              }`}
            >
              Навыки ({currentSkills.length})
            </button>
            <button
              type="button"
              onClick={() => setPoolTab('tools')}
              className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer border ${
                poolTab === 'tools' ? 'parchment-btn' : 'parchment-btn-secondary'
              }`}
            >
              Инструменты ({currentTools.length})
            </button>
          </div>

          {poolTab === 'skills' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 max-h-40 overflow-y-auto pr-1">
              {ALL_SKILLS.map(skill => {
                const isSelected = currentSkills.includes(skill);
                const alreadyOwned = proficientSet.has(skill);
                const atLimit = poolTotalCount >= poolMax && !isSelected;
                return (
                  <button
                    key={skill}
                    type="button"
                    disabled={alreadyOwned || atLimit}
                    onClick={() => {
                      const nextSkills = isSelected
                        ? currentSkills.filter(s => s !== skill)
                        : [...currentSkills, skill];
                      onChange({ ...selections, skills: nextSkills });
                    }}
                    className={`px-2 py-1.5 rounded border text-left text-[11px] flex items-center justify-between gap-1 transition-all ${
                      isSelected
                        ? 'parchment-btn font-bold'
                        : alreadyOwned
                          ? 'opacity-50 bg-[#F5E6C8] text-[#8B6914] border-[#C9A84C]/30 cursor-not-allowed'
                          : atLimit
                            ? 'opacity-55 parchment-btn-secondary cursor-not-allowed'
                            : 'parchment-btn-secondary cursor-pointer hover:bg-[rgba(201,168,76,0.18)]'
                    }`}
                  >
                    <span className="truncate">{skill}</span>
                    {alreadyOwned && <span className="text-[9px] shrink-0">есть</span>}
                    {isSelected && <span className="text-[10px] shrink-0">✓</span>}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-1.5">
              <input
                type="text"
                value={toolSearch}
                onChange={e => setToolSearch(e.target.value)}
                placeholder="Поиск инструмента…"
                className="parchment-input-boxed text-xs w-full py-1.5 px-2.5"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-36 overflow-y-auto pr-1">
                {filteredPoolTools.map(tool => {
                  const isSelected = currentTools.includes(tool);
                  const atLimit = poolTotalCount >= poolMax && !isSelected;
                  return (
                    <button
                      key={tool}
                      type="button"
                      disabled={atLimit}
                      onClick={() => {
                        const nextTools = isSelected
                          ? currentTools.filter(t => t !== tool)
                          : [...currentTools, tool];
                        onChange({ ...selections, tools: nextTools });
                      }}
                      className={`px-2 py-1.5 rounded border text-left text-[11px] flex items-center justify-between gap-1 transition-all ${
                        isSelected
                          ? 'parchment-btn font-bold'
                          : atLimit
                            ? 'opacity-55 parchment-btn-secondary cursor-not-allowed'
                            : 'parchment-btn-secondary cursor-pointer hover:bg-[rgba(201,168,76,0.18)]'
                      }`}
                    >
                      <span className="truncate">{tool}</span>
                      {isSelected && <span className="text-[10px] shrink-0">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. Skill Proficiency */}
      {config.skillChoice && (() => {
        const list = config.skillChoice.allowedSkills || ALL_SKILLS;
        const max = config.skillChoice.count;
        return (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#3D2012]">
                {config.skillChoice.label}:
              </span>
              <span className="text-[10px] font-bold text-[#5C341F]">
                Выбрано: {currentSkills.length} / {max}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 max-h-40 overflow-y-auto pr-1">
              {list.map(skill => {
                const isSelected = currentSkills.includes(skill);
                const alreadyOwned = proficientSet.has(skill);
                const disabled = alreadyOwned || (max > 1 && currentSkills.length >= max && !isSelected);
                return (
                  <button
                    key={skill}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      const nextSkills = toggleArrayItem(currentSkills, skill, max);
                      const validPoolAfter = new Set([...proficientSkills, ...nextSkills]);
                      const nextExpertise = currentExpertise.filter(e => validPoolAfter.has(e));
                      onChange({ ...selections, skills: nextSkills, expertise: nextExpertise });
                    }}
                    className={`px-2 py-1.5 rounded border text-left text-[11px] flex items-center justify-between gap-1 transition-all ${
                      isSelected
                        ? 'parchment-btn font-bold'
                        : alreadyOwned
                          ? 'opacity-50 bg-[#F5E6C8] text-[#8B6914] border-[#C9A84C]/30 cursor-not-allowed'
                          : disabled
                            ? 'opacity-55 parchment-btn-secondary cursor-not-allowed'
                            : 'parchment-btn-secondary cursor-pointer hover:bg-[rgba(201,168,76,0.18)]'
                    }`}
                  >
                    <span className="truncate">{skill}</span>
                    {alreadyOwned && <span className="text-[9px] shrink-0">есть</span>}
                    {isSelected && <span className="text-[10px] shrink-0">✓</span>}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* 6. Expertise Choice */}
      {config.expertiseChoice && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#3D2012]">
              {config.expertiseChoice.label}:
            </span>
            <span className="text-[10px] font-bold text-[#5C341F]">
              Выбрано: {currentExpertise.length} / {Math.min(config.expertiseChoice.count, eligibleExpertiseSkills.length)}
            </span>
          </div>
          {eligibleExpertiseSkills.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 max-h-36 overflow-y-auto pr-1">
              {eligibleExpertiseSkills.map(skill => {
                const isSelected = currentExpertise.includes(skill);
                return (
                  <button
                    key={skill}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...selections,
                        expertise: toggleArrayItem(
                          currentExpertise,
                          skill,
                          config.expertiseChoice?.count || 1
                        ),
                      })
                    }
                    className={`px-2 py-1.5 rounded border text-left text-[11px] flex items-center justify-between gap-1 cursor-pointer transition-all ${
                      isSelected
                        ? 'parchment-btn font-bold'
                        : 'parchment-btn-secondary hover:bg-[rgba(201,168,76,0.18)]'
                    }`}
                  >
                    <span className="truncate">{skill}</span>
                    {isSelected && <span className="text-[10px] shrink-0">✓</span>}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-[11px] text-[#8B6914] italic">
              Сначала выберите навык выше или выберите навыки класса/расы, чтобы получить компетентность.
            </p>
          )}
        </div>
      )}

      {/* 7. Tool Choice */}
      {config.toolChoice && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#3D2012]">
              {config.toolChoice.label}:
            </span>
            <span className="text-[10px] font-bold text-[#5C341F]">
              Выбрано: {currentTools.length} / {config.toolChoice.count}
            </span>
          </div>
          <input
            type="text"
            value={toolSearch}
            onChange={e => setToolSearch(e.target.value)}
            placeholder="Поиск инструментов…"
            className="parchment-input-boxed text-xs w-full py-1.5 px-2.5"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-36 overflow-y-auto pr-1">
            {filteredTools.map(tool => {
              const isSelected = currentTools.includes(tool);
              return (
                <button
                  key={tool}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...selections,
                      tools: toggleArrayItem(
                        currentTools,
                        tool,
                        config.toolChoice?.count || 1
                      ),
                    })
                  }
                  className={`px-2 py-1.5 rounded border text-left text-[11px] flex items-center justify-between gap-1 cursor-pointer transition-all ${
                    isSelected
                      ? 'parchment-btn font-bold'
                      : 'parchment-btn-secondary hover:bg-[rgba(201,168,76,0.18)]'
                  }`}
                >
                  <span className="truncate">{tool}</span>
                  {isSelected && <span className="text-[10px] shrink-0">✓</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 8. Language Choice */}
      {config.languageChoice && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#3D2012]">
              {config.languageChoice.label}:
            </span>
            <span className="text-[10px] font-bold text-[#5C341F]">
              Выбрано: {currentLanguages.length} / {config.languageChoice.count}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 max-h-36 overflow-y-auto pr-1">
            {ALL_DND_LANGUAGES.map(lang => {
              const isSelected = currentLanguages.includes(lang);
              const alreadyKnown = knownLangSet.has(lang.toLowerCase());
              const max = config.languageChoice?.count || 1;
              const disabled =
                alreadyKnown || (max > 1 && currentLanguages.length >= max && !isSelected);
              return (
                <button
                  key={lang}
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onChange({
                      ...selections,
                      languages: toggleArrayItem(currentLanguages, lang, max),
                    })
                  }
                  className={`px-2 py-1.5 rounded border text-left text-[11px] flex items-center justify-between gap-1 transition-all ${
                    isSelected
                      ? 'parchment-btn font-bold'
                      : alreadyKnown
                        ? 'opacity-50 bg-[#F5E6C8] text-[#8B6914] border-[#C9A84C]/30 cursor-not-allowed'
                        : disabled
                          ? 'opacity-55 parchment-btn-secondary cursor-not-allowed'
                          : 'parchment-btn-secondary cursor-pointer hover:bg-[rgba(201,168,76,0.18)]'
                  }`}
                >
                  <span className="truncate">{lang}</span>
                  {alreadyKnown && <span className="text-[9px] shrink-0">известен</span>}
                  {isSelected && <span className="text-[10px] shrink-0">✓</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 9. Weapon Choice */}
      {config.weaponChoice && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#3D2012]">
              {config.weaponChoice.label}:
            </span>
            <span className="text-[10px] font-bold text-[#5C341F]">
              Выбрано: {currentWeapons.length} / {config.weaponChoice.count}
            </span>
          </div>
          <input
            type="text"
            value={weaponSearch}
            onChange={e => setWeaponSearch(e.target.value)}
            placeholder="Поиск оружия…"
            className="parchment-input-boxed text-xs w-full py-1.5 px-2.5"
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 max-h-40 overflow-y-auto pr-1">
            {filteredWeapons.map(w => {
              const isSelected = currentWeapons.includes(w);
              const max = config.weaponChoice?.count || 4;
              const disabled = currentWeapons.length >= max && !isSelected;
              return (
                <button
                  key={w}
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onChange({
                      ...selections,
                      weapons: toggleArrayItem(currentWeapons, w, max),
                    })
                  }
                  className={`px-2 py-1.5 rounded border text-left text-[11px] flex items-center justify-between gap-1 transition-all ${
                    isSelected
                      ? 'parchment-btn font-bold'
                      : disabled
                        ? 'opacity-55 parchment-btn-secondary cursor-not-allowed'
                        : 'parchment-btn-secondary cursor-pointer hover:bg-[rgba(201,168,76,0.18)]'
                  }`}
                >
                  <span className="truncate">{w}</span>
                  {isSelected && <span className="text-[10px] shrink-0">✓</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 10a. Battle Master Maneuvers */}
      {config.maneuverChoice && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#3D2012]">
              {config.maneuverChoice.label}:
            </span>
            <span className="text-[10px] font-bold text-[#5C341F]">
              Выбрано: {currentManeuvers.length} / {config.maneuverChoice.count}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
            {BATTLE_MASTER_MANEUVERS.map(m => {
              const isSelected = currentManeuvers.includes(m.id);
              const max = config.maneuverChoice?.count || 2;
              const disabled = currentManeuvers.length >= max && !isSelected;
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onChange({
                      ...selections,
                      maneuvers: toggleArrayItem(currentManeuvers, m.id, max),
                    })
                  }
                  className={`p-2 rounded border text-left transition-all ${
                    isSelected
                      ? 'parchment-btn shadow-sm'
                      : disabled
                        ? 'opacity-55 parchment-btn-secondary cursor-not-allowed'
                        : 'parchment-btn-secondary cursor-pointer hover:bg-[rgba(201,168,76,0.18)]'
                  }`}
                >
                  <div className="text-xs font-bold flex items-center justify-between gap-1">
                    <span className="truncate">{m.name}</span>
                    {isSelected && <span className="text-[10px] shrink-0">✓</span>}
                  </div>
                  <div className="text-[10px] opacity-85 line-clamp-2 mt-0.5">{m.description}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 10b. Sorcerer Metamagic */}
      {config.metamagicChoice && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#3D2012]">
              {config.metamagicChoice.label}:
            </span>
            <span className="text-[10px] font-bold text-[#5C341F]">
              Выбрано: {currentMetamagic.length} / {config.metamagicChoice.count}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
            {METAMAGIC_OPTIONS.map(mm => {
              const isSelected = currentMetamagic.includes(mm.id);
              const max = config.metamagicChoice?.count || 2;
              const disabled = currentMetamagic.length >= max && !isSelected;
              return (
                <button
                  key={mm.id}
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onChange({
                      ...selections,
                      metamagic: toggleArrayItem(currentMetamagic, mm.id, max),
                    })
                  }
                  className={`p-2 rounded border text-left transition-all ${
                    isSelected
                      ? 'parchment-btn shadow-sm'
                      : disabled
                        ? 'opacity-55 parchment-btn-secondary cursor-not-allowed'
                        : 'parchment-btn-secondary cursor-pointer hover:bg-[rgba(201,168,76,0.18)]'
                  }`}
                >
                  <div className="text-xs font-bold flex items-center justify-between gap-1">
                    <span className="truncate">{mm.name}</span>
                    <span className="text-[10px] opacity-80 shrink-0">{mm.cost}</span>
                  </div>
                  <div className="text-[10px] opacity-85 line-clamp-2 mt-0.5">{mm.description}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 10c. Warlock Invocations */}
      {config.invocationChoice && (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="text-[11px] font-bold text-[#3D2012]">
              {config.invocationChoice.label}:
            </span>
            {!isWarlock && (
              <span className="text-[10px] text-[#8B6914]">
                Для не-колдунов доступны воззвания без требований
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
            {selectableInvocations.map(inv => {
              const isSelected = currentInvocations.includes(inv.id);
              return (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...selections,
                      invocations: toggleArrayItem(
                        currentInvocations,
                        inv.id,
                        config.invocationChoice?.count || 1
                      ),
                    })
                  }
                  className={`p-2 rounded border text-left cursor-pointer transition-all ${
                    isSelected
                      ? 'parchment-btn shadow-sm'
                      : 'parchment-btn-secondary hover:bg-[rgba(201,168,76,0.18)]'
                  }`}
                >
                  <div className="text-xs font-bold flex items-center justify-between gap-1">
                    <span className="truncate">{inv.name}</span>
                    {isSelected && <span className="text-[10px] shrink-0">✓</span>}
                  </div>
                  {inv.prerequisite && (
                    <div className="text-[10px] text-[#8B6914] font-medium">
                      Требование: {inv.prerequisite}
                    </div>
                  )}
                  <div className="text-[10px] opacity-85 line-clamp-2 mt-0.5">
                    {inv.description}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 10d. Runes (Rune Shaper) */}
      {config.runeChoice && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#3D2012]">
              {config.runeChoice.label}:
            </span>
            <span className="text-[10px] font-bold text-[#5C341F]">
              Выбрано: {currentRunes.length} / {config.runeChoice.count}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1">
            {config.runeChoice.options.map(rune => {
              const isSelected = currentRunes.includes(rune.id);
              const max = config.runeChoice?.count || 1;
              const disabled = max > 1 && currentRunes.length >= max && !isSelected;
              return (
                <button
                  key={rune.id}
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onChange({
                      ...selections,
                      runes: toggleArrayItem(currentRunes, rune.id, max),
                    })
                  }
                  className={`p-1.5 rounded border text-left transition-all ${
                    isSelected
                      ? 'parchment-btn font-bold'
                      : disabled
                        ? 'opacity-55 parchment-btn-secondary cursor-not-allowed'
                        : 'parchment-btn-secondary cursor-pointer hover:bg-[rgba(201,168,76,0.18)]'
                  }`}
                >
                  <div className="text-[11px] font-bold flex items-center justify-between">
                    <span>Руна: {rune.name}</span>
                    {isSelected && <span className="text-[10px]">✓</span>}
                  </div>
                  <div className="text-[10px] opacity-80 truncate">{rune.spell}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 11. Cantrips & Leveled Spells */}
      {(config.cantripChoice || config.spellChoice) && (
        <div className="space-y-2.5">
          {(config.cantripChoice?.dependsOnPrimaryOption || config.spellChoice?.dependsOnPrimaryOption) &&
          !selections.primaryOptionId ? (
            <p className="text-[11px] text-[#8B6914] italic">
              Сначала выберите вариант выше, чтобы открыть список доступных заклинаний.
            </p>
          ) : (
            <>
              {(spellCandidates.cantrips.length > 8 || spellCandidates.spells.length > 8) && (
                <input
                  type="text"
                  value={spellSearch}
                  onChange={e => setSpellSearch(e.target.value)}
                  placeholder="Поиск заклинания или школы…"
                  className="parchment-input-boxed text-xs w-full py-1.5 px-2.5"
                />
              )}

              {config.cantripChoice && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#3D2012]">
                      {config.cantripChoice.label}:
                    </span>
                    <span className="text-[10px] font-bold text-[#5C341F]">
                      Выбрано: {currentCantrips.length} / {config.cantripChoice.count}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-40 overflow-y-auto pr-1">
                    {filteredCantrips.map(c => {
                      const isSelected = currentCantrips.includes(c.name);
                      const max = config.cantripChoice?.count || 1;
                      const alreadyKnown = knownSet.has(c.name.toLowerCase());
                      const disabled = max > 1 && currentCantrips.length >= max && !isSelected;
                      return (
                        <button
                          key={c.name}
                          type="button"
                          disabled={disabled}
                          onClick={() =>
                            onChange({
                              ...selections,
                              cantrips: toggleArrayItem(currentCantrips, c.name, max),
                            })
                          }
                          className={`px-2 py-1.5 rounded border text-left text-[11px] flex items-center justify-between gap-1 transition-all ${
                            isSelected
                              ? 'parchment-btn font-bold'
                              : disabled
                                ? 'opacity-55 parchment-btn-secondary cursor-not-allowed'
                                : 'parchment-btn-secondary cursor-pointer hover:bg-[rgba(201,168,76,0.18)]'
                          }`}
                        >
                          <span className="truncate">{c.name}</span>
                          <span className="text-[9px] opacity-80 shrink-0">
                            {alreadyKnown ? 'уже есть' : c.school}
                            {isSelected ? ' ✓' : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {config.spellChoice && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#3D2012]">
                      {config.spellChoice.label}:
                    </span>
                    <span className="text-[10px] font-bold text-[#5C341F]">
                      Выбрано: {currentSpells.length} / {config.spellChoice.count}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-40 overflow-y-auto pr-1">
                    {filteredSpells.map(sp => {
                      const isSelected = currentSpells.some(s => s.name === sp.name);
                      const max = config.spellChoice?.count || 1;
                      const alreadyKnown = knownSet.has(sp.name.toLowerCase());
                      const disabled = max > 1 && currentSpells.length >= max && !isSelected;
                      return (
                        <button
                          key={sp.name}
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            const nextSpells = isSelected
                              ? currentSpells.filter(s => s.name !== sp.name)
                              : max === 1
                                ? [{ name: sp.name, level: sp.level }]
                                : currentSpells.length >= max
                                  ? currentSpells
                                  : [...currentSpells, { name: sp.name, level: sp.level }];
                            onChange({ ...selections, spells: nextSpells });
                          }}
                          className={`px-2 py-1.5 rounded border text-left text-[11px] flex items-center justify-between gap-1 transition-all ${
                            isSelected
                              ? 'parchment-btn font-bold'
                              : disabled
                                ? 'opacity-55 parchment-btn-secondary cursor-not-allowed'
                                : 'parchment-btn-secondary cursor-pointer hover:bg-[rgba(201,168,76,0.18)]'
                          }`}
                        >
                          <span className="truncate">{sp.name}</span>
                          <span className="text-[9px] opacity-80 shrink-0">
                            {alreadyKnown ? 'уже есть' : sp.school}
                            {isSelected ? ' ✓' : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* 12. Auto-granted summary strip */}
      {config.autoGrants && (
        <div className="text-[10px] text-[#5C341F] bg-[#FBF0DC]/80 px-2.5 py-1.5 rounded border border-[rgba(201,168,76,0.4)]">
          <span className="font-bold">Также даёт автоматически: </span>
          {[
            ...(config.autoGrants.cantrips || []).map(c => `заговор «${c}»`),
            ...(config.autoGrants.spells || []).map(s => `«${s.name}» (${s.level} кр.)`),
            ...(config.autoGrants.languages || []).map(l => `язык ${l}`),
            ...(config.autoGrants.proficiencies || []),
          ].join(', ')}
        </div>
      )}
    </div>
  );
}
