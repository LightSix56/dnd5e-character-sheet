'use client';

import React from 'react';
import {
  CrystalBallDndIcon,
  SparklesDndIcon,
  SpellbookIcon,
} from '@/components/dnd-icons';
import type { LevelUpDraftController } from '../useLevelUpDraft';

interface SpellSectionProps {
  ctrl: LevelUpDraftController;
}

export function AutoSpellsSection({ ctrl }: SpellSectionProps) {
  const { activeAutoSpells } = ctrl;

  if (activeAutoSpells.length === 0) return null;

  return (
    <div
      className="p-3.5 rounded-lg border space-y-2"
      style={{
        background: 'rgba(232, 211, 162, 0.35)',
        borderColor: '#C9A84C',
      }}
    >
      <div className="flex items-center justify-between">
        <h3
          className="text-sm font-bold flex items-center gap-1.5"
          style={{ color: '#3D2012' }}
        >
          <SparklesDndIcon size={16} />
          <span>
            ✨ Подготовленные заклинания архетипа и расы (автоматически добавлены):
          </span>
        </h3>
        <span
          className="text-[10px] font-mono px-2 py-0.5 rounded font-bold"
          style={{
            background: '#E8D3A2',
            border: '1px solid #C9A84C',
            color: '#5C341F',
          }}
        >
          +{activeAutoSpells.length}{' '}
          {activeAutoSpells.length === 1
            ? 'заклинание'
            : activeAutoSpells.length < 5
              ? 'заклинания'
              : 'заклинаний'}
        </span>
      </div>
      <p className="text-[11px]" style={{ color: '#6B3A2A' }}>
        Эти заклинания дарованы вашей священной клятвой, божественным доменом,
        кругом, расой или боевой карой. Они всегда подготовлены и не занимают
        лимит подготавливаемых заклинаний.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
        {activeAutoSpells.map(s => (
          <div
            key={s.name}
            className="p-2.5 rounded text-xs flex flex-col justify-between gap-1.5"
            style={{
              background: 'rgba(245, 230, 200, 0.75)',
              border: '1px solid rgba(201, 168, 76, 0.5)',
            }}
          >
            <div className="flex items-start justify-between gap-1">
              <span className="font-bold text-xs" style={{ color: '#3D2012' }}>
                {s.name}
              </span>
              <span
                className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0"
                style={{
                  background: '#E8D3A2',
                  border: '1px solid #C9A84C',
                  color: '#5C341F',
                }}
              >
                {s.level > 0 ? `${s.level} круг` : 'Заговор'}
              </span>
            </div>
            <div
              className="flex items-center justify-between text-[10px] pt-1 border-t"
              style={{
                borderColor: 'rgba(201, 168, 76, 0.3)',
                color: '#8B6914',
              }}
            >
              <span className="truncate max-w-[140px] sm:max-w-[160px]">
                {s.source}
              </span>
              <span className="font-semibold text-[10px]" style={{ color: '#4a7c3f' }}>
                {s.isRacial ? '1 раз в день' : 'Всегда подготовлено'}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SpellSelectionSection({ ctrl }: SpellSectionProps) {
  const {
    draft,
    ctx,
    activeAutoSpells,
    selectableCantripsGained,
    addCantripRow,
    removeCantripRow,
    updateCantripRow,
    toggleCustomCantrip,
    addSpellRow,
    removeSpellRow,
    updateSpellRow,
    getSelectableCantripsForIndex,
    getSelectableSpellsForIndex,
  } = ctrl;

  const {
    newLevel,
    normClass,
    hasSpellSlots,
    unlockedCircle,
    newSpellSlots,
    newSpellsLearned,
    maxSlotLevelAtNewLevel,
  } = ctx;

  const autoCantripsCount = activeAutoSpells.filter(s => s.level === 0 && !s.isRacial).length;

  return (
    <>
      {/* 9. Spellcasting Progression & Spell Learning (Only for spellcasters) */}
      {hasSpellSlots && (
        <div className="parchment-modal-section space-y-2">
          <h3
            className="text-sm font-bold flex items-center gap-1.5"
            style={{ color: '#3C2415' }}
          >
            <SparklesDndIcon size={16} />
            <span>Магия и ячейки заклинаний:</span>
          </h3>
          {unlockedCircle && (
            <div
              className="p-2 rounded text-xs font-bold flex items-center gap-2"
              style={{
                background: 'rgba(92, 58, 110, 0.12)',
                border: '1px solid #8A5D9D',
                color: '#5C3A6E',
              }}
            >
              <CrystalBallDndIcon size={18} />
              <span>
                Поздравляем! Открыт доступ к заклинаниям {unlockedCircle}-го круга!
              </span>
            </div>
          )}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {Object.entries(newSpellSlots || {}).map(([circle, count]) => (
              <span
                key={circle}
                className="px-2 py-0.5 rounded text-xs font-mono font-semibold"
                style={{
                  background: '#E8D3A2',
                  border: '1px solid #C9A84C',
                  color: '#5C341F',
                }}
              >
                {circle} круг: {count}{' '}
                {count === 1 ? 'ячейка' : count < 5 ? 'ячейки' : 'ячеек'}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 9.b. New Cantrips (only if class gains new selectable cantrips at this level) */}
      {selectableCantripsGained > 0 && (
        <div className="parchment-modal-section space-y-2">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3
                className="text-sm font-bold flex items-center gap-1.5"
                style={{ color: '#3C2415' }}
              >
                <SparklesDndIcon size={16} />
                <span>Новые заговоры:</span>
              </h3>
              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                <span className="text-[11px] font-mono font-bold" style={{ color: '#5C341F' }}>
                  +{selectableCantripsGained}{' '}
                  {selectableCantripsGained === 1
                    ? 'новый заговор'
                    : selectableCantripsGained < 5
                      ? 'новых заговора'
                      : 'новых заговоров'}{' '}
                  (по таблице класса на {newLevel}-м ур.
                  {autoCantripsCount > 0
                    ? ` + ${autoCantripsCount} авт.: ${activeAutoSpells
                        .filter(s => s.level === 0 && !s.isRacial)
                        .map(s => s.name)
                        .join(', ')}`
                    : ''}
                  )
                </span>
                <span
                  className="text-[10px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{
                    background:
                      draft.newCantrips.filter(c => c.trim()).length >=
                      selectableCantripsGained
                        ? 'rgba(74, 124, 63, 0.15)'
                        : 'rgba(139, 37, 0, 0.12)',
                    color:
                      draft.newCantrips.filter(c => c.trim()).length >=
                      selectableCantripsGained
                        ? '#4a7c3f'
                        : '#8B2500',
                    border: `1px solid ${
                      draft.newCantrips.filter(c => c.trim()).length >=
                      selectableCantripsGained
                        ? 'rgba(74, 124, 63, 0.35)'
                        : 'rgba(139, 37, 0, 0.35)'
                    }`,
                  }}
                >
                  Выбрано {draft.newCantrips.filter(c => c.trim()).length} из{' '}
                  {selectableCantripsGained}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={addCantripRow}
              className="parchment-btn-sm font-bold shrink-0"
              style={{ color: '#4a7c3f' }}
            >
              + Заговор
            </button>
          </div>
          {draft.newCantrips.length === 0 ? (
            <p className="text-xs italic" style={{ color: '#8B6914' }}>
              Нажмите «+ Заговор», чтобы выбрать положенный заговор для персонажа.
            </p>
          ) : (
            <div className="space-y-2">
              {draft.newCantrips.map((c, i) => (
                <div
                  key={i}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 rounded-lg border"
                  style={{
                    background: 'rgba(245, 230, 200, 0.65)',
                    borderColor: 'rgba(201, 168, 76, 0.45)',
                  }}
                >
                  <div className="flex-1 min-w-0">
                    {draft.customCantrips[i] ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={c}
                          onChange={e => updateCantripRow(i, e.target.value)}
                          placeholder="Название заговора вашего класса…"
                          className="w-full parchment-input-boxed text-xs py-1 px-2.5"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => toggleCustomCantrip(i, false)}
                          className="parchment-btn-secondary text-[11px] py-1 px-2 shrink-0"
                          title="Вернуться к списку заговоров"
                        >
                          Список
                        </button>
                      </div>
                    ) : (
                      (() => {
                        const selectableCantrips = getSelectableCantripsForIndex(i, c);
                        return (
                          <select
                            value={c}
                            onChange={e => {
                              if (e.target.value === '__custom__') {
                                toggleCustomCantrip(i, true);
                                updateCantripRow(i, '');
                              } else {
                                updateCantripRow(i, e.target.value);
                              }
                            }}
                            className="parchment-select text-xs w-full py-1 px-2 font-medium"
                          >
                            <option value="">
                              {selectableCantrips.length === 0
                                ? '-- Все доступные заговоры уже изучены --'
                                : `-- Выберите заговор (${selectableCantrips.length} доступно) --`}
                            </option>
                            {selectableCantrips.map(spell => (
                              <option key={spell.name} value={spell.name}>
                                {spell.name} ({spell.school})
                                {spell.nameEn ? ` — ${spell.nameEn}` : ''}
                              </option>
                            ))}
                            <option value="__custom__">
                              ✍️ Ввести другое название вручную...
                            </option>
                          </select>
                        );
                      })()
                    )}
                  </div>
                  <div className="flex items-center justify-end shrink-0">
                    <button
                      type="button"
                      onClick={() => removeCantripRow(i)}
                      className="parchment-remove-btn w-6 h-6 flex items-center justify-center text-xs"
                      title="Удалить заговор"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 9.c. New Leveled Spells (only if class learns new spells at this level) */}
      {newSpellsLearned > 0 && maxSlotLevelAtNewLevel > 0 && (
        <div className="parchment-modal-section space-y-2">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3
                className="text-sm font-bold flex items-center gap-1.5"
                style={{ color: '#3C2415' }}
              >
                <SpellbookIcon size={16} />
                <span>
                  {normClass === 'Волшебник'
                    ? 'Новые заклинания в книгу заклинаний:'
                    : 'Изучение новых заклинаний:'}
                </span>
              </h3>
              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                <span className="text-[11px] font-mono font-bold" style={{ color: '#5C341F' }}>
                  +{newSpellsLearned}{' '}
                  {newSpellsLearned === 1
                    ? 'заклинание'
                    : newSpellsLearned < 5
                      ? 'заклинания'
                      : 'заклинаний'}{' '}
                  (по таблице класса на {newLevel}-м ур.)
                </span>
                <span className="text-[11px] font-mono" style={{ color: '#8B6914' }}>
                  • Доступны круги до {maxSlotLevelAtNewLevel}-го включительно
                </span>
                <span
                  className="text-[10px] font-mono px-2 py-0.5 rounded font-bold"
                  style={{
                    background:
                      draft.newSpells.filter(s => s.name.trim()).length >= newSpellsLearned
                        ? 'rgba(74, 124, 63, 0.15)'
                        : 'rgba(139, 37, 0, 0.12)',
                    color:
                      draft.newSpells.filter(s => s.name.trim()).length >= newSpellsLearned
                        ? '#4a7c3f'
                        : '#8B2500',
                    border: `1px solid ${
                      draft.newSpells.filter(s => s.name.trim()).length >= newSpellsLearned
                        ? 'rgba(74, 124, 63, 0.35)'
                        : 'rgba(139, 37, 0, 0.35)'
                    }`,
                  }}
                >
                  Выбрано {draft.newSpells.filter(s => s.name.trim()).length} из{' '}
                  {newSpellsLearned}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={addSpellRow}
              className="parchment-btn-sm font-bold shrink-0"
              style={{ color: '#6B3A2A' }}
            >
              + Заклинание
            </button>
          </div>
          {draft.newSpells.length === 0 ? (
            <p className="text-xs italic" style={{ color: '#8B6914' }}>
              Нажмите «+ Заклинание», чтобы добавить положенные заклинания вашего класса.
            </p>
          ) : (
            <div className="space-y-2">
              {draft.newSpells.map((s, i) => (
                <div
                  key={i}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 rounded-lg border"
                  style={{
                    background: 'rgba(245, 230, 200, 0.65)',
                    borderColor: 'rgba(201, 168, 76, 0.45)',
                  }}
                >
                  {/* Circle Selector */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <label className="text-[11px] font-bold" style={{ color: '#8B6914' }}>
                      Круг:
                    </label>
                    <select
                      value={s.level}
                      onChange={e => {
                        const lvl = Number(e.target.value);
                        updateSpellRow(i, 'level', lvl);
                        updateSpellRow(i, 'name', '');
                      }}
                      className="parchment-select text-xs font-bold shrink-0"
                      style={{ width: '82px' }}
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9]
                        .filter(l => l <= Math.max(1, maxSlotLevelAtNewLevel))
                        .map(l => (
                          <option key={l} value={l}>
                            {l} круг
                          </option>
                        ))}
                    </select>
                  </div>

                  {/* Spell Selector / Custom Input */}
                  <div className="flex-1 min-w-0">
                    {s.isCustom ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={s.name}
                          onChange={e => updateSpellRow(i, 'name', e.target.value)}
                          placeholder="Название заклинания вашего класса…"
                          className="w-full parchment-input-boxed text-xs py-1 px-2.5"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => {
                            updateSpellRow(i, 'isCustom', false);
                            updateSpellRow(i, 'name', '');
                          }}
                          className="parchment-btn-secondary text-[11px] py-1 px-2 shrink-0"
                          title="Вернуться к каталогу заклинаний"
                        >
                          Список
                        </button>
                      </div>
                    ) : (
                      (() => {
                        const selectableSpells = getSelectableSpellsForIndex(
                          i,
                          s.level,
                          s.name
                        );
                        return (
                          <select
                            value={s.name}
                            onChange={e => {
                              if (e.target.value === '__custom__') {
                                updateSpellRow(i, 'isCustom', true);
                                updateSpellRow(i, 'name', '');
                              } else {
                                updateSpellRow(i, 'name', e.target.value);
                              }
                            }}
                            className="parchment-select text-xs w-full py-1 px-2 font-medium"
                          >
                            <option value="">
                              {selectableSpells.length === 0
                                ? `-- Все доступные заклинания ${s.level}-го круга уже изучены --`
                                : `-- Выберите заклинание ${s.level}-го круга (${selectableSpells.length} доступно) --`}
                            </option>
                            {selectableSpells.map(spell => (
                              <option key={spell.name} value={spell.name}>
                                {spell.name} ({spell.school})
                                {spell.nameEn ? ` — ${spell.nameEn}` : ''}
                              </option>
                            ))}
                            <option value="__custom__">
                              ✍️ Ввести другое название вручную...
                            </option>
                          </select>
                        );
                      })()
                    )}
                  </div>

                  {/* Prepared checkbox & Remove */}
                  <div className="flex items-center justify-end gap-2 shrink-0">
                    <label
                      className="parchment-checkbox parchment-checkbox-sm flex items-center gap-1"
                      style={{ color: '#8B6914' }}
                      title="Заклинание подготовлено к использованию"
                    >
                      <input
                        type="checkbox"
                        checked={s.prepared}
                        onChange={e => updateSpellRow(i, 'prepared', e.target.checked)}
                      />
                      <span className="checkmark"></span>
                      <span className="text-xs select-none">Подг.</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => removeSpellRow(i)}
                      className="parchment-remove-btn w-6 h-6 flex items-center justify-center text-xs"
                      title="Удалить строку"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
