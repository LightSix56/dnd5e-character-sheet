'use client';

import React from 'react';
import {
  ABILITY_FULL,
  CharacterData,
  LevelUpEntry,
  calcProficiencyBonus,
  formatModifier,
} from '@/lib/dnd-types';
import {
  ARTIFICER_INFUSIONS,
  BATTLE_MASTER_MANEUVERS,
  FIGHTER_ARCANE_SHOTS,
  FIGHTER_RUNES,
  METAMAGIC_OPTIONS,
  MONK_ELEMENTAL_DISCIPLINES,
} from './level-up-choices';
import { BARBARIAN_EXPLOITS } from '@/data/compendium/barbarian-exploits';
import { WARLOCK_INVOCATIONS } from '@/data/compendium/warlock-choices';
import { buildFeatApplicationResult } from '@/lib/feat-choices-engine';
import { FIGHTING_STYLES } from '@/components/wizard/wizard-helpers';
import {
  D20Icon,
  GoldSealCheckIcon,
  HourglassIcon,
  ScrollIcon,
} from '@/components/dnd-icons';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import { useLevelUpDraft } from './useLevelUpDraft';
import { HpSection } from './sections/HpSection';
import { SubclassSection } from './sections/SubclassSection';
import { FeaturesSection } from './sections/FeaturesSection';
import { WarlockChoicesSection } from './sections/WarlockChoicesSection';
import { ClassFeatureChoicesSection } from './sections/ClassFeatureChoicesSection';
import { AsiFeatSection } from './sections/AsiFeatSection';
import {
  AutoSpellsSection,
  SpellSelectionSection,
} from './sections/SpellSelectionSection';

export interface LevelUpModalProps {
  char: CharacterData;
  onConfirm: (entry: LevelUpEntry) => void;
  onCancel: () => void;
}

export const LevelUpModal = React.memo(function LevelUpModal({
  char,
  onConfirm,
  onCancel,
}: LevelUpModalProps) {
  useEscapeKey(onCancel);
  const ctrl = useLevelUpDraft(char);
  const {
    draft,
    setField,
    ctx,
    choicesConfig,
    activeAutoSpells,
    selectedFeat,
    selectedFeatChoicesConfig,
    hpSummary,
    validationErrors,
    buildEntry,
  } = ctrl;

  const {
    newLevel,
    dieSize,
    diceNotation,
    effectiveSubclass,
    profChanged,
    isSubclassChoice,
    isASI,
  } = ctx;
  const { finalHP } = hpSummary;

  return (
    <div className="fixed inset-0 parchment-modal-overlay z-[350] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div
        className="parchment-modal max-w-4xl w-[96vw] max-h-[92vh] flex flex-col rounded-xl overflow-hidden shadow-2xl"
        style={{ background: '#F5E6C8', border: '3px solid #C9A84C' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div
          className="p-4 sm:p-5 border-b flex items-center justify-between flex-none"
          style={{
            borderColor: 'rgba(201, 168, 76, 0.4)',
            background:
              'linear-gradient(180deg, rgba(232, 211, 162, 0.5) 0%, rgba(245, 230, 200, 0.25) 100%)',
          }}
        >
          <div>
            <h2
              className="text-lg sm:text-xl font-bold flex items-center gap-2"
              style={{ color: '#3D2012', fontFamily: 'Georgia, serif' }}
            >
              <D20Icon size={24} />
              <span>Повышение до {newLevel}-го уровня</span>
            </h2>
            <div
              className="flex items-center gap-3 text-xs mt-1"
              style={{ color: '#8B6914' }}
            >
              <span>
                {char.name || 'Персонаж'} —{' '}
                <strong>{char.className || 'Без класса'}</strong>{' '}
                {effectiveSubclass ? `(${effectiveSubclass})` : ''}
              </span>
              <span className="font-mono">
                Кость хитов: 1{diceNotation}
                {dieSize}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            title="Закрыть"
            className="parchment-remove-btn w-8 h-8 flex items-center justify-center text-sm font-bold"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4 pr-3 sm:pr-6">
          {/* Proficiency Bonus Notification */}
          {profChanged && (
            <div
              className="p-2.5 rounded text-xs flex items-center gap-2.5"
              style={{
                background: 'rgba(230, 140, 20, 0.15)',
                border: '1px solid rgba(200, 120, 20, 0.4)',
                color: '#7C3E08',
              }}
            >
              <GoldSealCheckIcon size={20} />
              <div>
                <strong>Бонус мастерства увеличивается:</strong>{' '}
                {formatModifier(calcProficiencyBonus(char.level))} →{' '}
                <span className="font-bold text-sm">
                  {formatModifier(calcProficiencyBonus(newLevel))}
                </span>
                <div className="opacity-80 text-[11px]">
                  Автоматически увеличит все ваши профильные атаки, спасброски и
                  навыки.
                </div>
              </div>
            </div>
          )}

          {/* 1. HP Gain Section */}
          <HpSection char={char} ctrl={ctrl} />

          {/* 2. Subclass Choice */}
          <SubclassSection char={char} ctrl={ctrl} />

          {/* 3-5. Class, Subclass & Racial Features */}
          <FeaturesSection char={char} ctrl={ctrl} />

          {/* 6. Interactive Level-Up Choices */}
          <ClassFeatureChoicesSection char={char} ctrl={ctrl} />
          <WarlockChoicesSection ctrl={ctrl} />

          {/* 7. Auto-Granted Spells */}
          <AutoSpellsSection ctrl={ctrl} />

          {/* 8. ASI or Feat Choice */}
          <AsiFeatSection char={char} ctrl={ctrl} />

          {/* 9. Spellcasting Progression & Spell Learning */}
          <SpellSelectionSection ctrl={ctrl} />

          {/* 10. Freeform Notes */}
          <div className="parchment-modal-section">
            <h3
              className="text-sm font-bold mb-2 flex items-center gap-1.5"
              style={{ color: '#3C2415' }}
            >
              <ScrollIcon size={16} />
              <span>Заметки к уровню:</span>
            </h3>
            <textarea
              value={draft.notes}
              onChange={e => setField('notes', e.target.value)}
              rows={2}
              className="parchment-textarea"
              placeholder="Дополнительные примечания к повышению уровня…"
            />
          </div>

          {/* 11. Summary of Changes */}
          <div
            className="parchment-modal-section-accent text-xs space-y-1"
            style={{ color: '#3C2415' }}
          >
            <p
              className="font-bold text-sm mb-1"
              style={{ color: '#5C3A6E' }}
            >
              Итоговые изменения {newLevel}-го уровня:
            </p>
            <p>
              • Уровень: {char.level} → <strong>{newLevel}</strong>
            </p>
            <p>
              • Хиты: +{finalHP} (новый максимум: {(char.hpMax || 0) + finalHP})
            </p>
            {profChanged && (
              <p>
                • Бонус мастерства:{' '}
                {formatModifier(calcProficiencyBonus(char.level))} →{' '}
                {formatModifier(calcProficiencyBonus(newLevel))}
              </p>
            )}
            {isSubclassChoice && draft.chosenSubclass && (
              <p>
                • Выбран архетип: <strong>{draft.chosenSubclass}</strong>
              </p>
            )}
            {choicesConfig.needsFightingStyle && draft.selectedFightingStyle && (
              <p>
                • Боевой стиль:{' '}
                <strong>
                  {
                    (
                      choicesConfig.fightingStyleOptions || FIGHTING_STYLES
                    ).find(f => f.id === draft.selectedFightingStyle)?.name
                  }
                </strong>
              </p>
            )}
            {choicesConfig.needsExpertise && draft.selectedExpertise.length > 0 && (
              <p>
                • Компетентность в навыках:{' '}
                <strong>{draft.selectedExpertise.join(', ')}</strong>
              </p>
            )}
            {choicesConfig.needsMetamagic && draft.selectedMetamagic.length > 0 && (
              <p>
                • Метамагия:{' '}
                <strong>
                  {draft.selectedMetamagic
                    .map(id => METAMAGIC_OPTIONS.find(m => m.id === id)?.name || id)
                    .join(', ')}
                </strong>
              </p>
            )}
            {choicesConfig.needsInvocations && draft.selectedInvocations.length > 0 && (
              <p>
                • Воззвания:{' '}
                <strong>
                  {draft.selectedInvocations
                    .map(id => WARLOCK_INVOCATIONS.find(i => i.id === id)?.name || id)
                    .join(', ')}
                </strong>
              </p>
            )}
            {choicesConfig.needsInfusions && draft.selectedInfusions.length > 0 && (
              <p>
                • Инфузии:{' '}
                <strong>
                  {draft.selectedInfusions
                    .map(id => ARTIFICER_INFUSIONS.find(i => i.id === id)?.name || id)
                    .join(', ')}
                </strong>
              </p>
            )}
            {choicesConfig.needsRunes && draft.selectedRunes.length > 0 && (
              <p>
                • Руны:{' '}
                <strong>
                  {draft.selectedRunes
                    .map(id => FIGHTER_RUNES.find(r => r.id === id)?.name || id)
                    .join(', ')}
                </strong>
              </p>
            )}
            {choicesConfig.needsArcaneShots && draft.selectedArcaneShots.length > 0 && (
              <p>
                • Магические выстрелы:{' '}
                <strong>
                  {draft.selectedArcaneShots
                    .map(id => FIGHTER_ARCANE_SHOTS.find(s => s.id === id)?.name || id)
                    .join(', ')}
                </strong>
              </p>
            )}
            {choicesConfig.needsElementalDisciplines &&
              draft.selectedElementalDisciplines.length > 0 && (
                <p>
                  • Стихийные практики:{' '}
                  <strong>
                    {draft.selectedElementalDisciplines
                      .map(
                        id =>
                          MONK_ELEMENTAL_DISCIPLINES.find(d => d.id === id)?.name || id
                      )
                      .join(', ')}
                  </strong>
                </p>
              )}
            {choicesConfig.needsHunterChoice && draft.selectedHunterChoice && (
              <p>
                • {choicesConfig.hunterChoiceTitle || 'Охотник'}:{' '}
                <strong>
                  {
                    choicesConfig.hunterOptions?.find(
                      o => o.id === draft.selectedHunterChoice
                    )?.name
                  }
                </strong>
              </p>
            )}
            {choicesConfig.needsTotemChoice && draft.selectedTotemChoice && (
              <p>
                • {choicesConfig.totemChoiceTitle || 'Тотем'}:{' '}
                <strong>
                  {
                    choicesConfig.totemOptions?.find(
                      o => o.id === draft.selectedTotemChoice
                    )?.name
                  }
                </strong>
              </p>
            )}
            {choicesConfig.needsTotemChoice &&
              draft.selectedTotemChoice === 'tiger' &&
              draft.selectedTotemTigerSkills.length > 0 && (
                <p>
                  • Навыки духа тигра:{' '}
                  <strong>{draft.selectedTotemTigerSkills.join(', ')}</strong>
                </p>
              )}
            {choicesConfig.needsGiantChoice && (
              <p>
                • Сила великана: Заговор «<strong>{draft.selectedGiantCantrip}</strong>»,
                язык «<strong>Великаний</strong>»
              </p>
            )}
            {choicesConfig.needsPrimalKnowledge && draft.selectedPrimalKnowledgeSkill && (
              <p>
                • Первобытное знание: Навык «
                <strong>{draft.selectedPrimalKnowledgeSkill}</strong>»
              </p>
            )}
            {choicesConfig.needsRogueTools && choicesConfig.rogueToolsText && (
              <p>• {choicesConfig.rogueToolsText}</p>
            )}
            {choicesConfig.needsManeuvers && draft.selectedManeuvers.length > 0 && (
              <p>
                • Маневры:{' '}
                <strong>
                  {draft.selectedManeuvers
                    .map(
                      id => BATTLE_MASTER_MANEUVERS.find(m => m.id === id)?.name || id
                    )
                    .join(', ')}
                </strong>
              </p>
            )}
            {choicesConfig.needsBarbarianExploits && draft.selectedExploits.length > 0 && (
              <p>
                • Боевые приёмы:{' '}
                <strong>
                  {draft.selectedExploits
                    .map(id => BARBARIAN_EXPLOITS.find(e => e.id === id)?.name || id)
                    .join(', ')}
                </strong>
              </p>
            )}
            {isASI && draft.asiChoice === 'stats' && (
              <p>
                • Улучшение характеристик: {ABILITY_FULL[draft.asiAbility1]} +1,{' '}
                {ABILITY_FULL[draft.asiAbility2]} +1
              </p>
            )}
            {isASI &&
              draft.asiChoice === 'feat' &&
              selectedFeat &&
              (() => {
                const preview = buildFeatApplicationResult(
                  selectedFeat,
                  selectedFeatChoicesConfig,
                  draft.featSelections
                );
                return (
                  <p>
                    • Получена черта: <strong>{selectedFeat.name}</strong>
                    {preview.summaryBadge && (
                      <span className="ml-1 text-[#2d5f24] font-bold">
                        ({preview.summaryBadge})
                      </span>
                    )}
                  </p>
                );
              })()}
            {activeAutoSpells.length > 0 && (
              <p>
                • Авто-заклинания: {activeAutoSpells.map(s => s.name).join(', ')}
              </p>
            )}
            {draft.newSpells.filter(s => s.name.trim()).length > 0 && (
              <p>
                • Изученные заклинания:{' '}
                {draft.newSpells
                  .filter(s => s.name.trim())
                  .map(s => `${s.name} (${s.level} ур.)`)
                  .join(', ')}
              </p>
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div
          className="p-3.5 sm:p-4 border-t flex flex-wrap items-center justify-between gap-3 flex-none"
          style={{
            borderColor: 'rgba(201, 168, 76, 0.4)',
            background:
              'linear-gradient(180deg, rgba(245, 230, 200, 0.95) 0%, #F5E6C8 100%)',
          }}
        >
          <button
            type="button"
            onClick={onCancel}
            className="parchment-btn-secondary px-5 py-2 text-xs sm:text-sm"
          >
            Отмена
          </button>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            {validationErrors.length > 0 && (
              <div
                className="px-2.5 py-1 rounded text-xs flex items-center gap-1.5 font-bold"
                style={{
                  background: 'rgba(139, 37, 0, 0.12)',
                  border: '1px solid rgba(139, 37, 0, 0.35)',
                  color: '#8B2500',
                }}
              >
                <HourglassIcon size={14} />
                <span>{validationErrors[0]}</span>
              </div>
            )}

            <button
              type="button"
              disabled={validationErrors.length > 0}
              onClick={() => onConfirm(buildEntry())}
              className="parchment-btn font-bold text-xs sm:text-sm px-5 py-2 flex items-center justify-center gap-2 shadow-md disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <D20Icon size={18} />
              <span>Повысить до {newLevel}-го уровня</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});
