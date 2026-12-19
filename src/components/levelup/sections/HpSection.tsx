'use client';

import React from 'react';
import { CharacterData, formatModifier } from '@/lib/dnd-types';
import { D20Icon, SparklesDndIcon } from '@/components/dnd-icons';
import type { LevelUpDraftController } from '../useLevelUpDraft';

interface HpSectionProps {
  char: CharacterData;
  ctrl: LevelUpDraftController;
}

export function HpSection({ char, ctrl }: HpSectionProps) {
  const { draft, setField, ctx, hpSummary, rollHpDie } = ctrl;
  const { newLevel, dieSize, diceNotation, racialHPBonus, draconicHPBonus } = ctx;
  const { finalHP, avgHP, newConMod, toughBonus, retroConHP, retroToughHP } = hpSummary;

  return (
    <div className="parchment-modal-section">
      <h3
        className="text-sm font-bold mb-2 flex items-center justify-between"
        style={{ color: '#3C2415' }}
      >
        <span className="flex items-center gap-1.5">
          <SparklesDndIcon size={16} />
          <span>Прирост хитов на {newLevel} уровне:</span>
        </span>
        <span className="text-sm font-extrabold" style={{ color: '#8B2500' }}>
          +{finalHP} HP
        </span>
      </h3>
      <div className="flex flex-wrap gap-2 mb-2">
        <button
          type="button"
          onClick={() => setField('hpMode', 'average')}
          className={
            draft.hpMode === 'average'
              ? 'parchment-btn text-xs py-1'
              : 'parchment-btn-secondary text-xs py-1'
          }
        >
          Среднее ({avgHP})
        </button>
        <button
          type="button"
          onClick={() => setField('hpMode', 'roll')}
          className={
            draft.hpMode === 'roll'
              ? 'parchment-btn text-xs py-1'
              : 'parchment-btn-secondary text-xs py-1'
          }
        >
          Бросок кубика (1{diceNotation}
          {dieSize})
        </button>
      </div>
      {draft.hpMode === 'roll' && (
        <div
          className="flex flex-wrap items-center gap-2 p-2 rounded text-xs mb-2"
          style={{ background: 'rgba(232, 211, 162, 0.3)' }}
        >
          <button
            type="button"
            onClick={rollHpDie}
            className="parchment-btn text-xs py-1 px-2.5 flex items-center gap-1 shrink-0"
          >
            <D20Icon size={14} />
            <span>
              Бросить 1{diceNotation}
              {dieSize}
            </span>
          </button>
          <div className="flex items-center gap-1.5">
            <label style={{ color: '#8B6914' }}>Выпало:</label>
            <input
              type="number"
              min={1}
              max={dieSize}
              value={draft.hpRoll}
              onChange={e =>
                setField(
                  'hpRoll',
                  Math.min(dieSize, Math.max(1, Number(e.target.value) || 1))
                )
              }
              className="parchment-input-boxed text-center w-16 text-xs"
            />
          </div>
          <span style={{ color: '#8B6914' }}>
            + мод. ТЕЛ ({formatModifier(newConMod)}){' '}
            {toughBonus > 0 ? `+ Живучий (+${toughBonus})` : ''}{' '}
            {racialHPBonus > 0 ? `+ Дворф (+${racialHPBonus})` : ''}{' '}
            {draconicHPBonus > 0 ? `+ Дракон (+${draconicHPBonus})` : ''}{' '}
            {retroConHP > 0 ? `+ ретро ТЕЛ (+${retroConHP})` : ''}{' '}
            {retroToughHP > 0 ? `+ ретро Живучий (+${retroToughHP})` : ''} ={' '}
            <strong>{finalHP}</strong>
          </span>
        </div>
      )}
      <div className="text-[11px]" style={{ color: '#6B3A2A' }}>
        Новый максимум здоровья: <strong>{(char.hpMax || 0) + finalHP} HP</strong>{' '}
        {retroToughHP > 0
          ? `(включая +${toughBonus + retroToughHP} от «Живучий» за все ${newLevel} ур.) `
          : toughBonus > 0
            ? '(включая +2 от «Живучий») '
            : ''}
        {retroConHP > 0 ? `(включая +${retroConHP} ретроактивно за рост мод. ТЕЛ) ` : ''}
        {racialHPBonus > 0 ? '(включая +1 от «Дворфская стойкость»)' : ''}
      </div>
    </div>
  );
}
