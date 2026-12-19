'use client';

import React from 'react';
import { CharacterData } from '@/lib/dnd-types';
import { ScrollIcon } from '@/components/dnd-icons';
import type { LevelUpDraftController } from '../useLevelUpDraft';

interface SubclassSectionProps {
  char: CharacterData;
  ctrl: LevelUpDraftController;
}

export function SubclassSection({ char, ctrl }: SubclassSectionProps) {
  const { draft, setField, ctx } = ctrl;
  const { isSubclassChoice, availableSubclasses, newLevel } = ctx;

  if (!isSubclassChoice || availableSubclasses.length === 0) {
    return null;
  }

  const chosenObj = availableSubclasses.find(s => s.name === draft.chosenSubclass);

  return (
    <div
      className="p-3.5 rounded-lg border space-y-2.5"
      style={{
        background: 'rgba(92, 58, 110, 0.08)',
        borderColor: '#8A5D9D',
      }}
    >
      <div className="flex items-center gap-2">
        <ScrollIcon size={18} />
        <h3 className="text-sm font-bold" style={{ color: '#5C3A6E' }}>
          Выбор воинского пути / Архетипа ({newLevel} уровень):
        </h3>
      </div>
      <p className="text-xs" style={{ color: '#5C3A6E' }}>
        Ваш класс <strong>{char.className}</strong> открывает выбор специализации на{' '}
        {newLevel} уровне. Выберите архетип:
      </p>
      <select
        value={draft.chosenSubclass}
        onChange={e => setField('chosenSubclass', e.target.value)}
        className="parchment-select w-full font-bold text-xs"
      >
        {availableSubclasses.map(sc => (
          <option key={sc.id} value={sc.name}>
            {sc.name} ({sc.nameEn}) — {sc.source || 'PHB'}
          </option>
        ))}
      </select>
      {chosenObj && (
        <div
          className="p-2 rounded text-[11px] leading-relaxed"
          style={{
            background: 'rgba(245, 230, 200, 0.75)',
            border: '1px solid rgba(201, 168, 76, 0.4)',
            color: '#3D2012',
          }}
        >
          <p className="font-semibold mb-1">{chosenObj.description}</p>
          {chosenObj.features
            ?.filter(f => f.level <= newLevel)
            .map(feat => (
              <div
                key={feat.name}
                className="text-[10px] mt-1 border-t pt-1"
                style={{ borderColor: 'rgba(201, 168, 76, 0.4)' }}
              >
                <strong>{feat.name}: </strong>
                {feat.description}
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
