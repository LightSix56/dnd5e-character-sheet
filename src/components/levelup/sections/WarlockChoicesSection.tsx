'use client';

import React from 'react';
import { DND_COMPENDIUM_SPELLS } from '@/data/compendium/spells';
import {
  GENIE_KINDS_LIST,
  WARLOCK_PACT_BOONS_LIST,
} from '@/data/compendium/warlock-choices';
import { normalizeSpellName } from '../level-up-choices';
import {
  CrossedSwordsIcon,
  CrystalBallDndIcon,
  EngravedShieldIcon,
  GoldSealCheckIcon,
  SpellbookIcon,
} from '@/components/dnd-icons';
import type { LevelUpDraftController } from '../useLevelUpDraft';

interface WarlockChoicesSectionProps {
  ctrl: LevelUpDraftController;
}

export function WarlockChoicesSection({ ctrl }: WarlockChoicesSectionProps) {
  const { draft, setField, patchDraft, choicesConfig, baseKnownSpells } = ctrl;

  return (
    <>
      {/* ── Warlock Pact Boon (3rd Level) ── */}
      {choicesConfig.needsPactBoon && (
        <div className="parchment-modal-section space-y-3">
          <div
            className="flex items-center justify-between border-b pb-2"
            style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}
          >
            <h3
              className="text-sm font-bold flex items-center gap-1.5"
              style={{ color: '#3C2415' }}
            >
              <CrossedSwordsIcon size={16} />
              <span>Предмет договора колдуна (Pact Boon):</span>
            </h3>
            <span
              className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
              style={{
                background: '#5C341F',
                color: '#FFE58F',
              }}
            >
              3-й уровень
            </span>
          </div>
          <p className="text-[11px]" style={{ color: '#8B6914' }}>
            Ваш покровитель одаряет вас особым магическим даром в знак верности и
            служения (dnd.su):
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(choicesConfig.pactBoonOptions || WARLOCK_PACT_BOONS_LIST).map(boon => {
              const isSel = draft.selectedPactBoon === boon.id;
              return (
                <button
                  key={boon.id}
                  type="button"
                  onClick={() => setField('selectedPactBoon', boon.id)}
                  className={`text-left p-3 rounded-lg transition-all flex flex-col justify-between gap-1.5 cursor-pointer ${
                    isSel ? 'shadow-md scale-[1.01]' : 'hover:bg-[rgba(201,168,76,0.18)]'
                  }`}
                  style={
                    isSel
                      ? {
                          background: '#E8D3A2',
                          border: '2px solid #5C341F',
                          color: '#3D2012',
                        }
                      : {
                          background: 'rgba(245, 230, 200, 0.75)',
                          border: '1px solid rgba(139, 105, 20, 0.3)',
                          color: '#4A2A18',
                        }
                  }
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="font-bold text-xs"
                      style={{ color: isSel ? '#3D2012' : '#5C341F' }}
                    >
                      {boon.name}
                    </span>
                    {isSel ? (
                      <GoldSealCheckIcon size={16} />
                    ) : (
                      <span className="text-[10px] opacity-70 italic">{boon.nameEn}</span>
                    )}
                  </div>
                  <p className="text-[11px] leading-relaxed opacity-90">
                    {boon.description}
                  </p>
                  <div className="text-[10px] pt-1.5 border-t border-[rgba(201,168,76,0.3)] space-y-0.5">
                    {boon.features.slice(0, 2).map((feat, idx) => (
                      <div key={idx} className="flex items-start gap-1">
                        <span className="text-[#8B6914]">✦</span>
                        <span className="line-clamp-1">{feat}</span>
                      </div>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {/* If Tome is selected: 3 cantrips picker from any class */}
          {draft.selectedPactBoon === 'tome' && (
            <div
              className="p-3 rounded-lg space-y-2 mt-2"
              style={{
                background: 'rgba(251, 240, 220, 0.9)',
                border: '1px solid rgba(201, 168, 76, 0.5)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#3D2012]">
                  📖 Заговоры «Книги Теней» (выберите 3 заговора из любых классов):
                </span>
                <span
                  className="text-[10px] px-2 py-0.5 rounded font-bold"
                  style={{
                    background:
                      draft.selectedTomeCantrips.length === 3 ? '#5C341F' : '#E8D3A2',
                    color:
                      draft.selectedTomeCantrips.length === 3 ? '#FFE58F' : '#5C341F',
                  }}
                >
                  {draft.selectedTomeCantrips.length} / 3
                </span>
              </div>
              <div className="max-h-40 overflow-y-auto pr-1 grid grid-cols-2 sm:grid-cols-3 gap-1.5 custom-scrollbar">
                {DND_COMPENDIUM_SPELLS.filter(s => s.level === 0).map(cantrip => {
                  const isAlreadyKnown =
                    baseKnownSpells.has(normalizeSpellName(cantrip.name)) ||
                    draft.newCantrips.some(
                      c => normalizeSpellName(c) === normalizeSpellName(cantrip.name)
                    );
                  const isChosen = draft.selectedTomeCantrips.includes(cantrip.name);
                  return (
                    <button
                      key={cantrip.name}
                      type="button"
                      onClick={() => {
                        if (isAlreadyKnown) return;
                        if (isChosen) {
                          setField(
                            'selectedTomeCantrips',
                            draft.selectedTomeCantrips.filter(n => n !== cantrip.name)
                          );
                        } else if (draft.selectedTomeCantrips.length < 3) {
                          setField('selectedTomeCantrips', [
                            ...draft.selectedTomeCantrips,
                            cantrip.name,
                          ]);
                        }
                      }}
                      disabled={
                        isAlreadyKnown ||
                        (!isChosen && draft.selectedTomeCantrips.length >= 3)
                      }
                      title={
                        isAlreadyKnown
                          ? 'Этот заговор уже изучен вашим персонажем'
                          : undefined
                      }
                      className={`text-left px-2 py-1.5 rounded text-[11px] transition-all flex items-center justify-between ${
                        isChosen
                          ? 'font-bold'
                          : isAlreadyKnown
                            ? 'opacity-40 cursor-not-allowed line-through'
                            : 'disabled:opacity-40'
                      }`}
                      style={
                        isChosen
                          ? {
                              background: '#E8D3A2',
                              border: '1px solid #5C341F',
                              color: '#3D2012',
                            }
                          : isAlreadyKnown
                            ? {
                                background: 'rgba(200, 180, 160, 0.3)',
                                border: '1px solid rgba(139, 105, 20, 0.15)',
                                color: '#7A6B60',
                              }
                            : {
                                background: 'rgba(245, 230, 200, 0.6)',
                                border: '1px solid rgba(139, 105, 20, 0.25)',
                                color: '#4A2A18',
                              }
                      }
                    >
                      <span className="truncate mr-1">{cantrip.name}</span>
                      <span className="shrink-0 text-[10px] opacity-70">
                        {isAlreadyKnown ? 'уже изучен' : cantrip.classes?.[0] || 'заговор'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 6.d. Eldritch Invocations Choice */}
      {choicesConfig.needsInvocations && (
        <div className="parchment-modal-section space-y-2.5">
          <div className="flex items-center justify-between">
            <h3
              className="text-sm font-bold flex items-center gap-1.5"
              style={{ color: '#3C2415' }}
            >
              <SpellbookIcon size={16} />
              <span>Выбор Таинственных воззваний (Eldritch Invocations):</span>
            </h3>
            <span
              className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
              style={{
                background: '#E8D3A2',
                border: '1px solid #C9A84C',
                color: '#5C341F',
              }}
            >
              Выбрано {draft.selectedInvocations.length} из{' '}
              {choicesConfig.invocationsCount || 1}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(choicesConfig.invocationsOptions || []).map(opt => {
              const isSel = draft.selectedInvocations.includes(opt.id);
              const canSelect =
                isSel ||
                draft.selectedInvocations.length < (choicesConfig.invocationsCount || 1);
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!canSelect}
                  onClick={() => {
                    if (isSel) {
                      setField(
                        'selectedInvocations',
                        draft.selectedInvocations.filter(id => id !== opt.id)
                      );
                    } else {
                      setField('selectedInvocations', [
                        ...draft.selectedInvocations,
                        opt.id,
                      ]);
                    }
                  }}
                  className="text-left p-2.5 rounded-lg transition-all flex flex-col justify-between gap-1 disabled:opacity-40"
                  style={{
                    background: isSel
                      ? 'rgba(232, 211, 162, 0.7)'
                      : 'rgba(232, 211, 162, 0.25)',
                    border: isSel
                      ? '2px solid #C9A84C'
                      : '1px solid rgba(201, 168, 76, 0.4)',
                    boxShadow: isSel ? '0 0 10px rgba(201, 168, 76, 0.4)' : 'none',
                  }}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="font-bold text-xs" style={{ color: '#3D2012' }}>
                      {opt.name}
                    </span>
                    {isSel ? (
                      <GoldSealCheckIcon size={16} />
                    ) : (
                      <span className="text-[10px] opacity-75 font-mono">
                        Треб. {opt.levelReq} ур.
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: '#5C341F' }}>
                    {opt.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Invocation Swapping (Level 3+) ── */}
      {choicesConfig.canSwapInvocation &&
        choicesConfig.existingInvocations &&
        choicesConfig.existingInvocations.length > 0 && (
          <div
            className="parchment-modal-section space-y-2.5 p-3 rounded-lg"
            style={{
              background: 'rgba(232, 211, 162, 0.25)',
              border: '1px solid rgba(201, 168, 76, 0.4)',
            }}
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-[#3D2012] flex items-center gap-1.5">
                <span>🔄</span>
                <span>Замена одного воззвания (опционально по dnd.su):</span>
              </h4>
              <span className="text-[10px] text-[#8B6914] italic">
                При повышении уровня
              </span>
            </div>
            <p className="text-[11px] text-[#5C341F]">
              Вы можете заменить одно из известных вам таинственных воззваний на
              другое доступное воззвание:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-[#3D2012] block mb-1">
                  Забыть воззвание:
                </label>
                <select
                  value={draft.swappedOutInvocation}
                  onChange={e => {
                    const val = e.target.value;
                    patchDraft({
                      swappedOutInvocation: val,
                      ...(val ? {} : { swappedInInvocation: '' }),
                    });
                  }}
                  className="parchment-select w-full text-xs py-1.5 px-2"
                >
                  <option value="">-- Не заменять --</option>
                  {choicesConfig.existingInvocations.map(invName => (
                    <option key={invName} value={invName}>
                      {invName}
                    </option>
                  ))}
                </select>
              </div>
              {draft.swappedOutInvocation && (
                <div>
                  <label className="text-[10px] font-bold text-[#3D2012] block mb-1">
                    Изучить взамен:
                  </label>
                  <select
                    value={draft.swappedInInvocation}
                    onChange={e => setField('swappedInInvocation', e.target.value)}
                    className="parchment-select w-full text-xs py-1.5 px-2"
                  >
                    <option value="">-- Выберите новое воззвание --</option>
                    {(choicesConfig.invocationsOptions || [])
                      .filter(
                        opt =>
                          !draft.selectedInvocations.includes(opt.id) &&
                          opt.name !== draft.swappedOutInvocation
                      )
                      .map(opt => (
                        <option key={opt.id} value={opt.id}>
                          {opt.name} ({opt.levelReq} ур.)
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </div>
          </div>
        )}

      {/* ── Warlock Mystic Arcanum (Levels 11, 13, 15, 17) ── */}
      {choicesConfig.needsMysticArcanum && (
        <div className="parchment-modal-section space-y-3">
          <div
            className="flex items-center justify-between border-b pb-2"
            style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}
          >
            <h3
              className="text-sm font-bold flex items-center gap-1.5"
              style={{ color: '#3C2415' }}
            >
              <CrystalBallDndIcon size={16} />
              <span>
                Таинственный арканум ({choicesConfig.arcanumCircle || 6}-й круг):
              </span>
            </h3>
            <span
              className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
              style={{ background: '#5C341F', color: '#FFE58F' }}
            >
              1 заклинание
            </span>
          </div>
          <p className="text-[11px]" style={{ color: '#8B6914' }}>
            Ваш покровитель дарует вам доступ к великой магии. Выберите одно
            заклинание {choicesConfig.arcanumCircle || 6}-го круга, которое вы сможете
            сотворять один раз в день без ячейки заклинаний (dnd.su):
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(choicesConfig.arcanumOptions || []).map(spellName => {
              const isSel = draft.selectedArcanumSpell === spellName;
              const spellData = DND_COMPENDIUM_SPELLS.find(
                s => s.name.toLowerCase() === spellName.toLowerCase()
              );
              return (
                <button
                  key={spellName}
                  type="button"
                  onClick={() => setField('selectedArcanumSpell', spellName)}
                  className={`text-left p-3 rounded-lg transition-all flex flex-col justify-between gap-1 cursor-pointer ${
                    isSel ? 'shadow-md scale-[1.01]' : 'hover:bg-[rgba(201,168,76,0.18)]'
                  }`}
                  style={
                    isSel
                      ? {
                          background: '#E8D3A2',
                          border: '2px solid #5C341F',
                          color: '#3D2012',
                        }
                      : {
                          background: 'rgba(245, 230, 200, 0.75)',
                          border: '1px solid rgba(139, 105, 20, 0.3)',
                          color: '#4A2A18',
                        }
                  }
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="font-bold text-xs"
                      style={{ color: isSel ? '#3D2012' : '#5C341F' }}
                    >
                      {spellName}
                    </span>
                    {isSel ? (
                      <GoldSealCheckIcon size={16} />
                    ) : (
                      <span className="text-[10px] opacity-75 font-mono">
                        {spellData?.school || 'Арканум'}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] leading-relaxed line-clamp-2 opacity-90">
                    {spellData?.description || 'Могущественное заклинание великой магии.'}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Warlock The Fiend: Fiendish Resilience (Level 10) ── */}
      {choicesConfig.needsFiendResilience && (
        <div className="parchment-modal-section space-y-3">
          <div
            className="flex items-center justify-between border-b pb-2"
            style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}
          >
            <h3
              className="text-sm font-bold flex items-center gap-1.5"
              style={{ color: '#3C2415' }}
            >
              <EngravedShieldIcon size={16} />
              <span>Стойкость исчадия (10-й уровень):</span>
            </h3>
            <span
              className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
              style={{ background: '#5C341F', color: '#FFE58F' }}
            >
              Сопротивление
            </span>
          </div>
          <p className="text-[11px]" style={{ color: '#8B6914' }}>
            Выберите тип урона, к которому вы получаете сопротивление. Вы можете
            менять его в конце короткого или продолжительного отдыха (dnd.su):
          </p>
          <div className="flex flex-wrap gap-1.5">
            {(choicesConfig.fiendResilienceOptions || []).map(dt => {
              const isSel = draft.selectedFiendResilience === dt;
              return (
                <button
                  key={dt}
                  type="button"
                  onClick={() => setField('selectedFiendResilience', dt)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    isSel ? 'shadow-md scale-105' : 'hover:bg-[rgba(201,168,76,0.18)]'
                  }`}
                  style={
                    isSel
                      ? {
                          background: '#5C341F',
                          color: '#FFE58F',
                          border: '1px solid #C9A84C',
                        }
                      : {
                          background: 'rgba(245, 230, 200, 0.75)',
                          color: '#3D2012',
                          border: '1px solid rgba(139, 105, 20, 0.3)',
                        }
                  }
                >
                  {dt}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Warlock Genie Kind (if needed) ── */}
      {choicesConfig.needsGenieKind && (
        <div className="parchment-modal-section space-y-3">
          <div
            className="flex items-center justify-between border-b pb-2"
            style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}
          >
            <h3
              className="text-sm font-bold flex items-center gap-1.5"
              style={{ color: '#3C2415' }}
            >
              <span>🏺</span>
              <span>Вид джинна-покровителя (Джинн):</span>
            </h3>
            <span
              className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
              style={{ background: '#5C341F', color: '#FFE58F' }}
            >
              Покровитель
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {GENIE_KINDS_LIST.map(g => {
              const isSel = draft.selectedGenieKind === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setField('selectedGenieKind', g.id)}
                  className={`p-3 rounded-lg text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                    isSel ? 'shadow-md scale-[1.01]' : 'hover:bg-[rgba(201,168,76,0.18)]'
                  }`}
                  style={
                    isSel
                      ? {
                          background: '#E8D3A2',
                          border: '2px solid #5C341F',
                          color: '#3D2012',
                        }
                      : {
                          background: 'rgba(245, 230, 200, 0.75)',
                          border: '1px solid rgba(139, 105, 20, 0.3)',
                          color: '#4A2A18',
                        }
                  }
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="font-bold text-xs"
                      style={{ color: isSel ? '#3D2012' : '#5C341F' }}
                    >
                      {g.name}
                    </span>
                    <span
                      className="text-[10px] px-2 py-0.5 rounded font-bold"
                      style={{ background: '#5C341F', color: '#FFE58F' }}
                    >
                      {g.damageType}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#5C341F] space-y-0.5">
                    <div>
                      <strong>Стихия:</strong> {g.element}
                    </div>
                    <div className="text-[10px] opacity-90">
                      <strong>Сосуд:</strong> {g.vesselType}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
