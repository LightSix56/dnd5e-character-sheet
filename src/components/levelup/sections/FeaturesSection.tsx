'use client';

import React from 'react';
import { CharacterData } from '@/lib/dnd-types';
import {
  CrossedSwordsIcon,
  ScrollIcon,
  SparklesDndIcon,
} from '@/components/dnd-icons';
import type { LevelUpDraftController } from '../useLevelUpDraft';

interface FeaturesSectionProps {
  char: CharacterData;
  ctrl: LevelUpDraftController;
}

export function FeaturesSection({ char, ctrl }: FeaturesSectionProps) {
  const { draft, ctx, toggleFeature, toggleRacialFeature } = ctrl;
  const {
    newLevel,
    classFeatures,
    isSubclassChoice,
    subclassFeatures,
    effectiveSubclass,
    racialFeatures,
  } = ctx;

  return (
    <>
      {/* 3. Class Features at this level */}
      {classFeatures.length > 0 && (
        <div className="parchment-modal-section space-y-2">
          <div className="flex items-center justify-between">
            <h3
              className="text-sm font-bold flex items-center gap-1.5"
              style={{ color: '#3C2415' }}
            >
              <CrossedSwordsIcon size={16} />
              <span>Классовые умения {newLevel}-го уровня:</span>
            </h3>
            <span className="text-[10px]" style={{ color: '#8B6914' }}>
              Отмеченные умения добавятся в особенности листа
            </span>
          </div>
          <div className="space-y-2">
            {classFeatures.map(f => (
              <div
                key={f.name}
                className="p-2.5 rounded text-xs transition-colors"
                style={{
                  background: draft.selectedFeatures[f.name]
                    ? 'rgba(232, 211, 162, 0.45)'
                    : 'rgba(232, 211, 162, 0.15)',
                  border: '1px solid rgba(201, 168, 76, 0.4)',
                }}
              >
                <div className="flex items-start gap-2">
                  <label className="parchment-checkbox parchment-checkbox-sm mt-0.5 shrink-0">
                    <input
                      type="checkbox"
                      checked={!!draft.selectedFeatures[f.name]}
                      onChange={() => toggleFeature(f.name)}
                    />
                    <span className="checkmark"></span>
                  </label>
                  <div className="flex-1 min-w-0">
                    <span
                      className="font-bold text-xs block"
                      style={{ color: '#3D2012' }}
                    >
                      {f.name}
                    </span>
                    <p
                      className="text-[11px] mt-0.5 leading-relaxed"
                      style={{ color: '#6B3A2A' }}
                    >
                      {f.description}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Subclass Features at this level */}
      {!isSubclassChoice && subclassFeatures.length > 0 && (
        <div
          className="parchment-modal-section space-y-2"
          style={{
            background: 'rgba(92, 58, 110, 0.08)',
            borderColor: 'rgba(138, 93, 157, 0.4)',
          }}
        >
          <div className="flex items-center justify-between">
            <h3
              className="text-sm font-bold flex items-center gap-1.5"
              style={{ color: '#5C3A6E' }}
            >
              <ScrollIcon size={16} />
              <span>
                Умения архетипа ({effectiveSubclass}, {newLevel} ур.):
              </span>
            </h3>
            <span className="text-[10px]" style={{ color: '#8B6914' }}>
              Особенности вашей специализации
            </span>
          </div>
          <div className="space-y-2">
            {subclassFeatures.map(sf => (
              <div
                key={sf.name}
                className="p-2.5 rounded text-xs transition-colors"
                style={{
                  background: draft.selectedFeatures[sf.name]
                    ? 'rgba(232, 211, 162, 0.45)'
                    : 'rgba(232, 211, 162, 0.15)',
                  border: '1px solid rgba(201, 168, 76, 0.4)',
                }}
              >
                <div className="flex items-start gap-2">
                  <label className="parchment-checkbox parchment-checkbox-sm mt-0.5 shrink-0">
                    <input
                      type="checkbox"
                      checked={!!draft.selectedFeatures[sf.name]}
                      onChange={() => toggleFeature(sf.name)}
                    />
                    <span className="checkmark"></span>
                  </label>
                  <div className="flex-1 min-w-0">
                    <span
                      className="font-bold text-xs block"
                      style={{ color: '#3D2012' }}
                    >
                      {sf.name}
                    </span>
                    <p
                      className="text-[11px] mt-0.5 leading-relaxed"
                      style={{ color: '#6B3A2A' }}
                    >
                      {sf.description}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. Racial Progression at this level */}
      {racialFeatures.length > 0 && (
        <div
          className="parchment-modal-section space-y-2"
          style={{
            background: 'rgba(201, 168, 76, 0.12)',
            border: '1px solid rgba(201, 168, 76, 0.45)',
          }}
        >
          <div className="flex items-center justify-between">
            <h3
              className="text-sm font-bold flex items-center gap-1.5"
              style={{ color: '#5C341F' }}
            >
              <SparklesDndIcon size={16} />
              <span>
                Расовое развитие ({char.race || 'Раса'}
                {char.subrace ? ` — ${char.subrace}` : ''}, {newLevel} ур.):
              </span>
            </h3>
            <span className="text-[10px]" style={{ color: '#8B6914' }}>
              Врождённая магия и масштабирование
            </span>
          </div>
          <div className="space-y-2">
            {racialFeatures.map(rf => (
              <div
                key={rf.name}
                className="p-2.5 rounded text-xs transition-colors"
                style={{
                  background: draft.selectedRacialFeatures[rf.name]
                    ? 'rgba(232, 211, 162, 0.55)'
                    : 'rgba(232, 211, 162, 0.2)',
                  border: '1px solid rgba(201, 168, 76, 0.4)',
                }}
              >
                <div className="flex items-start gap-2">
                  <label className="parchment-checkbox parchment-checkbox-sm mt-0.5 shrink-0">
                    <input
                      type="checkbox"
                      checked={!!draft.selectedRacialFeatures[rf.name]}
                      onChange={() => toggleRacialFeature(rf.name)}
                    />
                    <span className="checkmark"></span>
                  </label>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="font-bold text-xs"
                        style={{ color: '#3D2012' }}
                      >
                        {rf.name}
                      </span>
                      {rf.spell && (
                        <span
                          className="px-1.5 py-0.2 rounded text-[10px] font-bold font-mono"
                          style={{
                            background: '#E8D3A2',
                            color: '#5C341F',
                            border: '1px solid #C9A84C',
                          }}
                        >
                          Заклинание {rf.spell.level} круга
                        </span>
                      )}
                    </div>
                    <p
                      className="text-[11px] mt-0.5 leading-relaxed"
                      style={{ color: '#6B3A2A' }}
                    >
                      {rf.description}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
