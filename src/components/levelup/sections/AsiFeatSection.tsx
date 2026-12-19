'use client';

import React, { useRef } from 'react';
import {
  ABILITY_FULL,
  ABILITY_NAMES,
  AbilityName,
  CharacterData,
  getTotalScore,
} from '@/lib/dnd-types';
import { checkFeatPrerequisites } from '@/data/compendium';
import {
  buildFeatApplicationResult,
  getFeatChoicesConfig,
  validateFeatChoices,
} from '@/lib/feat-choices-engine';
import { FeatChoicesPanel } from '@/components/shared/FeatChoicesPanel';
import {
  CrossedSwordsIcon,
  GoldSealCheckIcon,
  HourglassIcon,
  ScrollIcon,
  SparklesDndIcon,
  WarningSignIcon,
} from '@/components/dnd-icons';
import type { LevelUpDraftController } from '../useLevelUpDraft';

interface AsiFeatSectionProps {
  char: CharacterData;
  ctrl: LevelUpDraftController;
}

export function AsiFeatSection({ char, ctrl }: AsiFeatSectionProps) {
  const featChoicesRef = useRef<HTMLDivElement | null>(null);
  const {
    draft,
    setField,
    ctx,
    allFeats,
    filteredFeats,
    existingProficientSkills,
    existingExpertiseSkills,
    selectedFeat,
    selectedFeatChoicesConfig,
    selectFeat,
    setFeatSelections,
    selectedFeatPrereq,
    isASIOverCap,
    baseKnownSpells,
  } = ctrl;

  if (!ctx.isASI) return null;

  const { newLevel, normClass, isCasterAtNewLevel } = ctx;

  return (
    <div className="parchment-modal-section space-y-3">
      <div className="flex items-center justify-between">
        <h3
          className="text-sm font-bold flex items-center gap-1.5"
          style={{ color: '#3C2415' }}
        >
          <SparklesDndIcon size={16} />
          <span>Улучшение характеристик (ASI) или Черта:</span>
        </h3>
        <span className="text-[10px] font-bold" style={{ color: '#8B6914' }}>
          Уровень {newLevel}
        </span>
      </div>

      {/* Tabs: Stats vs Feat */}
      <div
        className="flex gap-2 border-b pb-2"
        style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}
      >
        <button
          type="button"
          onClick={() => setField('asiChoice', 'stats')}
          className={
            draft.asiChoice === 'stats'
              ? 'parchment-btn text-xs py-1 px-3 font-bold flex items-center gap-1.5'
              : 'parchment-btn-secondary text-xs py-1 px-3 flex items-center gap-1.5'
          }
        >
          <ScrollIcon size={14} />
          <span>Характеристики (+2 или +1/+1)</span>
        </button>
        <button
          type="button"
          onClick={() => setField('asiChoice', 'feat')}
          className={
            draft.asiChoice === 'feat'
              ? 'parchment-btn text-xs py-1 px-3 font-bold flex items-center gap-1.5'
              : 'parchment-btn-secondary text-xs py-1 px-3 flex items-center gap-1.5'
          }
        >
          <CrossedSwordsIcon size={14} />
          <span>Выбрать черту (Feat)</span>
        </button>
      </div>

      {draft.asiChoice === 'stats' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <label className="parchment-label text-xs">
              Первая характеристика +1:
            </label>
            <select
              value={draft.asiAbility1}
              onChange={e => setField('asiAbility1', e.target.value as AbilityName)}
              className="parchment-select text-xs w-full"
            >
              {ABILITY_NAMES.map(a => (
                <option key={a} value={a}>
                  {ABILITY_FULL[a]} ({getTotalScore(char, a)} →{' '}
                  {getTotalScore(char, a) + 1})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="parchment-label text-xs">
              Вторая характеристика +1:
            </label>
            <select
              value={draft.asiAbility2}
              onChange={e => setField('asiAbility2', e.target.value as AbilityName)}
              className="parchment-select text-xs w-full"
            >
              {ABILITY_NAMES.map(a => (
                <option key={a} value={a}>
                  {ABILITY_FULL[a]} ({getTotalScore(char, a)} →{' '}
                  {getTotalScore(char, a) + 1})
                </option>
              ))}
            </select>
          </div>
          <p className="col-span-full text-[11px]" style={{ color: '#8B6914' }}>
            * Если выбрать одну и ту же характеристику в обоих полях, она получит +2.
          </p>
          {isASIOverCap && (
            <div
              className="col-span-full p-2.5 rounded text-xs font-bold flex items-center gap-2"
              style={{
                background: 'rgba(139, 37, 0, 0.12)',
                border: '1px solid rgba(139, 37, 0, 0.35)',
                color: '#8B2500',
              }}
            >
              <HourglassIcon size={16} />
              <span>
                Значение характеристики не может превышать 20 при стандартном
                повышении (PHB 5e). Выберите другую характеристику.
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <label
              className="parchment-label text-xs font-bold block"
              style={{ color: '#3D2012' }}
            >
              Выберите официальную черту D&D 5e:
            </label>
            <span className="text-[11px] text-[#8B6914]">
              {draft.featSearch.trim()
                ? `Найдено: ${filteredFeats.length} из ${allFeats.length}`
                : `${allFeats.length} вариантов черт`}
            </span>
          </div>

          {/* Поле поиска черт */}
          <div className="relative">
            <input
              type="text"
              value={draft.featSearch}
              onChange={e => setField('featSearch', e.target.value)}
              placeholder="Поиск черты (по названию, требованиям или описанию)…"
              className="parchment-input-boxed text-xs w-full py-2 px-3 pr-8"
            />
            {draft.featSearch && (
              <button
                type="button"
                onClick={() => setField('featSearch', '')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#8B6914] hover:text-[#3D2012] font-bold p-1 cursor-pointer"
                title="Очистить поиск"
              >
                ✕
              </button>
            )}
          </div>

          {/* Сетка карточек черт */}
          {filteredFeats.length > 0 ? (
            <div
              className={`grid grid-cols-1 sm:grid-cols-2 gap-2 ${
                selectedFeat ? 'max-h-[250px]' : 'max-h-[320px]'
              } overflow-y-auto pr-1`}
            >
              {filteredFeats.map(f => {
                const isSel = f.id === draft.selectedFeatId;
                const featCfg = getFeatChoicesConfig(f, {
                  level: newLevel,
                  isWarlock: normClass === 'Колдун',
                });
                const badgeText = f.abilityBonus || featCfg?.cardBadgeText;
                const selValidation =
                  isSel && featCfg
                    ? validateFeatChoices(f, featCfg, draft.featSelections, {
                        proficientSkills: existingProficientSkills,
                        expertiseSkills: existingExpertiseSkills,
                      })
                    : null;
                const selApp =
                  isSel && featCfg
                    ? buildFeatApplicationResult(f, featCfg, draft.featSelections)
                    : null;
                const prereqStatus = checkFeatPrerequisites(f, {
                  stats: {
                    'СИЛ': getTotalScore(char, 'СИЛ'),
                    'ЛОВ': getTotalScore(char, 'ЛОВ'),
                    'ТЕЛ': getTotalScore(char, 'ТЕЛ'),
                    'ИНТ': getTotalScore(char, 'ИНТ'),
                    'МДР': getTotalScore(char, 'МДР'),
                    'ХАР': getTotalScore(char, 'ХАР'),
                  },
                  level: newLevel,
                  race: char.race,
                  raceId: char.raceId,
                  subrace: char.subrace,
                  subraceId: char.subraceId,
                  className: char.className,
                  classId: char.classId,
                  armorProficiencies: [char.otherProficienciesLanguages || ''],
                  existingFeatNames: (char.traitsList || []).map(t => t.name),
                  existingFeatIds: (char.traitsList || [])
                    .map(t => t.canonicalId)
                    .filter((id): id is string => Boolean(id)),
                  background: char.background,
                  backgroundId: char.backgroundId,
                  canCastSpells: isCasterAtNewLevel,
                });
                const isUnmet = !prereqStatus.satisfied;

                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      selectFeat(f.id);
                      if (featCfg?.hasInteractiveChoices || featCfg?.abilityBonus) {
                        requestAnimationFrame(() => {
                          featChoicesRef.current?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'nearest',
                          });
                        });
                      }
                    }}
                    className={`p-2.5 rounded-lg text-left text-xs cursor-pointer transition-all flex flex-col justify-between gap-1.5 ${
                      isSel
                        ? 'font-bold shadow-sm ring-2 ring-[#C9A84C]'
                        : isUnmet
                          ? 'opacity-65 hover:opacity-95 bg-[rgba(232,211,162,0.15)] text-[#5C341F]'
                          : 'hover:bg-[rgba(201,168,76,0.2)] text-[#3D2012] bg-[rgba(251,240,220,0.7)]'
                    }`}
                    style={
                      isSel
                        ? {
                            background: '#E8D3A2',
                            border: '1.5px solid #C9A84C',
                            color: '#3D2012',
                          }
                        : {
                            border: isUnmet
                              ? '1px dashed rgba(180, 83, 9, 0.45)'
                              : '1px solid rgba(201, 168, 76, 0.35)',
                          }
                    }
                  >
                    <div className="flex items-start justify-between gap-1 w-full">
                      <div className="min-w-0 flex-1">
                        <div
                          className="font-bold text-xs truncate"
                          style={{ color: '#3D2012' }}
                        >
                          {f.name}
                        </div>
                        <div className="text-[10px] text-[#8B6914] italic truncate">
                          {f.nameEn}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {badgeText && (
                          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded font-bold shrink-0 bg-[#E8D3A2]/90 text-[#5C341F] border border-[#C9A84C]/40">
                            {badgeText}
                          </span>
                        )}
                        {isSel && <GoldSealCheckIcon size={16} />}
                      </div>
                    </div>

                    <p className="text-[11px] leading-tight line-clamp-2 text-[#5C341F] opacity-90">
                      {f.summary}
                    </p>

                    {isSel && featCfg?.hasInteractiveChoices && selValidation && (
                      <div
                        className={`text-[10px] font-bold pt-1 border-t border-[rgba(201,168,76,0.3)] w-full ${
                          selValidation.valid ? 'text-[#2d5f24]' : 'text-[#B45309]'
                        }`}
                      >
                        {selValidation.valid && selApp?.summaryBadge
                          ? `✓ ${selApp.summaryBadge}`
                          : '↓ Выберите параметры ниже'}
                      </div>
                    )}

                    {isUnmet && (
                      <div className="text-[10px] text-[#B45309] font-medium flex items-center gap-1 pt-1 border-t border-[rgba(201,168,76,0.25)] w-full">
                        <WarningSignIcon size={12} className="shrink-0" />
                        <span className="truncate">{prereqStatus.unmetReason}</span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="p-4 text-center text-xs text-[#8B6914] bg-[rgba(245,230,200,0.4)] rounded-lg border border-dashed border-[#C9A84C]">
              Черты по запросу «{draft.featSearch}» не найдены
            </div>
          )}

          {/* Выбранная черта: детальный баннер и выбор параметров */}
          {selectedFeat &&
            (() => {
              const currentCharStats: Record<AbilityName, number> = {
                'СИЛ': getTotalScore(char, 'СИЛ'),
                'ЛОВ': getTotalScore(char, 'ЛОВ'),
                'ТЕЛ': getTotalScore(char, 'ТЕЛ'),
                'ИНТ': getTotalScore(char, 'ИНТ'),
                'МДР': getTotalScore(char, 'МДР'),
                'ХАР': getTotalScore(char, 'ХАР'),
              };

              return (
                <div
                  ref={featChoicesRef}
                  className="p-3 rounded-lg text-xs space-y-2 shadow-sm mt-2"
                  style={{
                    background: 'rgba(251, 240, 220, 0.95)',
                    border: '1.5px solid rgba(201, 168, 76, 0.6)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-[#3D2012]">
                      {selectedFeat.name}{' '}
                      <span className="text-[11px] font-normal text-[#8B6914]">
                        ({selectedFeat.nameEn})
                      </span>
                    </span>
                    {(selectedFeat.abilityBonus ||
                      selectedFeatChoicesConfig?.cardBadgeText) && (
                      <span className="text-[11px] font-bold text-[#5C341F] px-2 py-0.5 rounded bg-[#E8D3A2] border border-[#C9A84C] shrink-0">
                        {selectedFeat.abilityBonus
                          ? `Бонус: ${selectedFeat.abilityBonus}`
                          : selectedFeatChoicesConfig?.cardBadgeText}
                      </span>
                    )}
                  </div>
                  {selectedFeat.prerequisite && (
                    <div
                      className={`text-[11px] font-medium rounded-md px-2.5 py-1.5 flex items-start gap-1.5 ${
                        selectedFeatPrereq.satisfied
                          ? 'bg-[rgba(74,124,63,0.12)] text-[#2d5f24] border border-[rgba(74,124,63,0.3)]'
                          : 'bg-[rgba(180,83,9,0.12)] text-[#B45309] border border-[rgba(180,83,9,0.3)]'
                      }`}
                    >
                      <span className="shrink-0 mt-0.5 font-bold">
                        {selectedFeatPrereq.satisfied ? (
                          '✓'
                        ) : (
                          <WarningSignIcon size={12} className="inline" />
                        )}
                      </span>
                      <div className="leading-snug">
                        <span className="font-semibold">Требование: </span>
                        {selectedFeat.prerequisite}
                        {selectedFeatPrereq.satisfied ? (
                          <span className="ml-1.5 text-[10px] uppercase font-bold text-[#2d5f24] tracking-wide bg-[rgba(74,124,63,0.2)] px-1.5 py-0.5 rounded border border-[rgba(74,124,63,0.4)]">
                            Выполнено
                          </span>
                        ) : (
                          <span className="ml-1.5 text-[10px] font-bold text-[#B45309]">
                            ({selectedFeatPrereq.unmetReason || 'не выполнено'})
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Interactive Feat Choices IMMEDIATELY visible above description */}
                  {selectedFeatChoicesConfig &&
                    (selectedFeatChoicesConfig.hasInteractiveChoices ||
                      selectedFeatChoicesConfig.abilityBonus ||
                      selectedFeatChoicesConfig.autoGrants) && (
                      <FeatChoicesPanel
                        feat={selectedFeat}
                        config={selectedFeatChoicesConfig}
                        selections={draft.featSelections}
                        onChange={setFeatSelections}
                        currentStats={currentCharStats}
                        proficientSkills={existingProficientSkills}
                        expertiseSkills={existingExpertiseSkills}
                        knownCantrips={char.cantrips || []}
                        knownSpells={Array.from(baseKnownSpells)}
                        isWarlock={normClass === 'Колдун'}
                      />
                    )}

                  <div className="text-[11px] font-medium text-[#8B4513]">
                    {selectedFeat.summary}
                  </div>
                  <div className="text-[11px] text-[#3D2012] whitespace-pre-line leading-relaxed pt-1.5 border-t border-[rgba(201,168,76,0.3)] max-h-36 overflow-y-auto">
                    {selectedFeat.description}
                  </div>
                </div>
              );
            })()}
        </div>
      )}
    </div>
  );
}
