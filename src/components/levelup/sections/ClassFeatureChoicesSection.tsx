'use client';

import React from 'react';
import { ABILITY_FULL, CharacterData } from '@/lib/dnd-types';
import {
  BLADESINGING_WEAPONS,
  DIVINE_AFFINITY_OPTIONS,
  DRACONIC_ANCESTRY_OPTIONS,
} from '../level-up-choices';
import {
  CrossedSwordsIcon,
  D20Icon,
  EngravedShieldIcon,
  GoldSealCheckIcon,
  ScrollIcon,
  SparklesDndIcon,
  SpellbookIcon,
} from '@/components/dnd-icons';
import type { LevelUpDraftController } from '../useLevelUpDraft';

interface SingleOptionItem {
  id: string;
  name: string;
  subtitle?: string;
  badge?: string;
  description?: string;
}

interface SingleOptionPickerProps {
  icon: React.ReactNode;
  title: string;
  statusText?: string;
  statusColor?: string;
  headerBadge?: string;
  description?: string;
  options: SingleOptionItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  columnsClass?: string;
  showRadioIndicator?: boolean;
  children?: React.ReactNode;
}

function SingleOptionPicker({
  icon,
  title,
  statusText,
  statusColor,
  headerBadge,
  description,
  options,
  selectedId,
  onSelect,
  columnsClass = 'grid-cols-1 sm:grid-cols-2',
  showRadioIndicator = true,
  children,
}: SingleOptionPickerProps) {
  return (
    <div className="parchment-modal-section space-y-2.5">
      <div
        className={`flex items-center justify-between${headerBadge ? ' border-b pb-2' : ''}`}
        style={headerBadge ? { borderColor: 'rgba(201, 168, 76, 0.3)' } : undefined}
      >
        <h3
          className="text-sm font-bold flex items-center gap-1.5"
          style={{ color: '#3C2415' }}
        >
          {icon}
          <span>{title}</span>
        </h3>
        {headerBadge ? (
          <span
            className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
            style={{ background: '#5C341F', color: '#FFE58F' }}
          >
            {headerBadge}
          </span>
        ) : (
          statusText && (
            <span className="text-[11px] font-bold" style={{ color: statusColor }}>
              {statusText}
            </span>
          )
        )}
      </div>
      {description && (
        <p className="text-[11px]" style={{ color: headerBadge ? '#8B6914' : '#6B3A2A' }}>
          {description}
        </p>
      )}
      <div className={`grid ${columnsClass} gap-2.5`}>
        {options.map(opt => {
          const isSel = selectedId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelect(opt.id)}
              className="text-left p-2.5 rounded-lg transition-all flex flex-col justify-between gap-1.5 cursor-pointer"
              style={{
                background: isSel
                  ? 'rgba(232, 211, 162, 0.8)'
                  : 'rgba(232, 211, 162, 0.25)',
                border: isSel
                  ? '2px solid #C9A84C'
                  : '1px solid rgba(201, 168, 76, 0.4)',
                boxShadow: isSel ? '0 0 10px rgba(201, 168, 76, 0.4)' : 'none',
              }}
            >
              <div className="flex items-center justify-between w-full gap-1">
                <span className="font-bold text-xs" style={{ color: '#3D2012' }}>
                  {opt.name}
                  {opt.subtitle && (
                    <span className="font-normal opacity-75"> ({opt.subtitle})</span>
                  )}
                </span>
                {opt.badge ? (
                  <span
                    className="text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0"
                    style={{ background: '#E8D3A2', color: '#5C341F' }}
                  >
                    {opt.badge}
                  </span>
                ) : isSel ? (
                  <GoldSealCheckIcon size={18} />
                ) : showRadioIndicator ? (
                  <span className="w-4 h-4 rounded-full border border-[#C9A84C]/60 shrink-0" />
                ) : null}
              </div>
              {opt.description && (
                <p className="text-[11px] leading-relaxed" style={{ color: '#5C341F' }}>
                  {opt.description}
                </p>
              )}
            </button>
          );
        })}
      </div>
      {children}
    </div>
  );
}

interface MultiOptionItem {
  id: string;
  name: string;
  description: string;
  badge?: string;
}

interface MultiOptionPickerProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  options: MultiOptionItem[];
  selectedIds: string[];
  maxCount: number;
  onToggle: (id: string) => void;
  scrollable?: boolean;
  clampDescription?: boolean;
  beforeGrid?: React.ReactNode;
}

function MultiOptionPicker({
  icon,
  title,
  description,
  options,
  selectedIds,
  maxCount,
  onToggle,
  scrollable = false,
  clampDescription = false,
  beforeGrid,
}: MultiOptionPickerProps) {
  return (
    <div className="parchment-modal-section space-y-2.5">
      <div className="flex items-center justify-between">
        <h3
          className="text-sm font-bold flex items-center gap-1.5"
          style={{ color: '#3C2415' }}
        >
          {icon}
          <span>{title}</span>
        </h3>
        <span
          className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
          style={{
            background: '#E8D3A2',
            border: '1px solid #C9A84C',
            color: '#5C341F',
          }}
        >
          Выбрано {selectedIds.length} из {maxCount}
        </span>
      </div>
      {description && <p className="text-[11px] text-[#5C341F]">{description}</p>}
      {beforeGrid}
      <div
        className={`${scrollable ? 'max-h-72 overflow-y-auto pr-1 custom-scrollbar ' : ''}grid grid-cols-1 sm:grid-cols-2 gap-2`}
      >
        {options.map(opt => {
          const isSel = selectedIds.includes(opt.id);
          const canSelect = isSel || selectedIds.length < maxCount;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={!canSelect}
              onClick={() => onToggle(opt.id)}
              className="text-left p-2.5 rounded-lg transition-all flex flex-col justify-between gap-1 disabled:opacity-40 cursor-pointer"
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
              <div className="flex items-center justify-between w-full gap-1">
                <span className="font-bold text-xs" style={{ color: '#3D2012' }}>
                  {opt.name}
                </span>
                {opt.badge && !isSel ? (
                  <span
                    className="text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0"
                    style={{ background: '#E8D3A2', color: '#5C341F' }}
                  >
                    {opt.badge}
                  </span>
                ) : isSel ? (
                  <GoldSealCheckIcon size={16} />
                ) : (
                  <span className="w-4 h-4 rounded-full border border-[#C9A84C]/60 shrink-0" />
                )}
              </div>
              <p
                className={`text-[11px] leading-relaxed${clampDescription ? ' line-clamp-3' : ''}`}
                style={{ color: '#5C341F' }}
              >
                {opt.description}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface OptionSwapBoxProps {
  title: string;
  placeholderNew: string;
  existingNames: string[];
  swappedOut: string;
  swappedIn: string;
  onChangeOut: (val: string) => void;
  onChangeIn: (val: string) => void;
  candidates: { id: string; label: string }[];
}

function OptionSwapBox({
  title,
  placeholderNew,
  existingNames,
  swappedOut,
  swappedIn,
  onChangeOut,
  onChangeIn,
  candidates,
}: OptionSwapBoxProps) {
  return (
    <div
      className="parchment-modal-section space-y-2 p-3 rounded-lg"
      style={{
        background: 'rgba(232, 211, 162, 0.25)',
        border: '1px solid rgba(201, 168, 76, 0.4)',
      }}
    >
      <h4 className="text-xs font-bold text-[#3D2012]">{title}</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <select
          value={swappedOut}
          onChange={e => onChangeOut(e.target.value)}
          className="parchment-select w-full text-xs py-1.5 px-2"
        >
          <option value="">-- Не заменять --</option>
          {existingNames.map(name => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        {swappedOut && (
          <select
            value={swappedIn}
            onChange={e => onChangeIn(e.target.value)}
            className="parchment-select w-full text-xs py-1.5 px-2"
          >
            <option value="">{placeholderNew}</option>
            {candidates.map(c => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}

interface ClassFeatureChoicesSectionProps {
  char: CharacterData;
  ctrl: LevelUpDraftController;
}

export function ClassFeatureChoicesSection({
  char,
  ctrl,
}: ClassFeatureChoicesSectionProps) {
  const { draft, setField, patchDraft, ctx, choicesConfig } = ctrl;
  const { newLevel } = ctx;

  const requiredExploitsCount = Math.min(
    choicesConfig.barbarianExploitCount || 0,
    choicesConfig.barbarianExploitOptions?.length || 0
  );
  const requiredInfusionsCount = Math.min(
    choicesConfig.infusionCount || 0,
    choicesConfig.infusionOptions?.length || 0
  );
  const requiredRunesCount = Math.min(
    choicesConfig.runeCount || 0,
    choicesConfig.runeOptions?.length || 0
  );
  const requiredArcaneShotsCount = Math.min(
    choicesConfig.arcaneShotCount || 0,
    choicesConfig.arcaneShotOptions?.length || 0
  );
  const requiredDisciplinesCount = Math.min(
    choicesConfig.elementalDisciplineCount || 0,
    choicesConfig.elementalDisciplineOptions?.length || 0
  );

  const toggleIdInList = (
    field:
      | 'selectedMetamagic'
      | 'selectedManeuvers'
      | 'selectedExploits'
      | 'selectedInfusions'
      | 'selectedRunes'
      | 'selectedArcaneShots'
      | 'selectedElementalDisciplines',
    id: string
  ) => {
    const current = draft[field];
    setField(
      field,
      current.includes(id) ? current.filter(x => x !== id) : [...current, id]
    );
  };

  return (
    <>
      {/* 6.a. Fighting Style Choice */}
      {choicesConfig.needsFightingStyle && (
        <SingleOptionPicker
          icon={<CrossedSwordsIcon size={16} />}
          title={`Выбор боевого стиля (${newLevel} ур.):`}
          statusText={draft.selectedFightingStyle ? 'Стиль выбран' : 'Требуется выбор'}
          statusColor={draft.selectedFightingStyle ? '#4a7c3f' : '#8B2500'}
          description="Выберите специализацию владения оружием или защитой:"
          options={(choicesConfig.fightingStyleOptions || []).map(fs => ({
            id: fs.id,
            name: fs.name,
            subtitle: fs.nameEn,
            description: fs.description,
          }))}
          selectedId={draft.selectedFightingStyle}
          onSelect={id => setField('selectedFightingStyle', id)}
        />
      )}

      {/* 6.b. Expertise Choice */}
      {choicesConfig.needsExpertise && (
        <div className="parchment-modal-section space-y-2.5">
          <div className="flex items-center justify-between">
            <h3
              className="text-sm font-bold flex items-center gap-1.5"
              style={{ color: '#3C2415' }}
            >
              <GoldSealCheckIcon size={16} />
              <span>Выбор навыков для Компетентности (Экспертизы):</span>
            </h3>
            <span
              className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
              style={{
                background: '#E8D3A2',
                border: '1px solid #C9A84C',
                color: '#5C341F',
              }}
            >
              Выбрано {draft.selectedExpertise.length} из{' '}
              {choicesConfig.expertiseCount || 2}
            </span>
          </div>
          <p className="text-[11px]" style={{ color: '#6B3A2A' }}>
            Бонус мастерства удваивается для выбранных навыков:
          </p>
          {(choicesConfig.eligibleSkills || []).length === 0 ? (
            <p
              className="text-xs italic p-2 rounded"
              style={{
                background: 'rgba(201, 168, 76, 0.15)',
                color: '#8B6914',
              }}
            >
              Нет доступных навыков с владением без уже имеющейся компетентности.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(choicesConfig.eligibleSkills || []).map(skill => {
                const isSel = draft.selectedExpertise.includes(skill);
                const maxExp = choicesConfig.expertiseCount || 2;
                const canSelect = isSel || draft.selectedExpertise.length < maxExp;
                return (
                  <button
                    key={skill}
                    type="button"
                    disabled={!canSelect}
                    onClick={() => {
                      if (isSel) {
                        setField(
                          'selectedExpertise',
                          draft.selectedExpertise.filter(s => s !== skill)
                        );
                      } else if (draft.selectedExpertise.length < maxExp) {
                        setField('selectedExpertise', [...draft.selectedExpertise, skill]);
                      }
                    }}
                    className="p-2 rounded text-xs flex items-center justify-between transition-all text-left disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{
                      background: isSel
                        ? 'rgba(232, 211, 162, 0.75)'
                        : 'rgba(232, 211, 162, 0.25)',
                      border: isSel
                        ? '2px solid #C9A84C'
                        : '1px solid rgba(201, 168, 76, 0.4)',
                      color: '#3D2012',
                    }}
                  >
                    <span className="font-semibold text-xs truncate mr-1">{skill}</span>
                    <span className="text-sm shrink-0">{isSel ? '⭐' : '☆'}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 6.c. Metamagic Choice */}
      {choicesConfig.needsMetamagic && (
        <MultiOptionPicker
          icon={<SparklesDndIcon size={16} />}
          title="Выбор опций Метамагии:"
          options={(choicesConfig.metamagicOptions || []).map(opt => ({
            id: opt.id,
            name: opt.name,
            description: opt.description,
            badge: opt.cost,
          }))}
          selectedIds={draft.selectedMetamagic}
          maxCount={choicesConfig.metamagicCount || 1}
          onToggle={id => toggleIdInList('selectedMetamagic', id)}
        />
      )}

      {/* ── Sorcerer Draconic Ancestry (Level 1) ── */}
      {choicesConfig.needsDraconicAncestry && (
        <SingleOptionPicker
          icon={<D20Icon size={16} />}
          title="Драконий предок (Вид дракона):"
          headerBadge="1-й уровень"
          description="Выберите вид дракона, от которого происходит ваша магия. От этого зависит тип наносимого вами стихийного урона и сопротивление:"
          options={(choicesConfig.draconicAncestryOptions || DRACONIC_ANCESTRY_OPTIONS).map(
            anc => ({
              id: anc.id,
              name: anc.name,
              badge: anc.damageType,
              description: anc.description,
            })
          )}
          selectedId={draft.selectedDraconicAncestry}
          onSelect={id => setField('selectedDraconicAncestry', id)}
          showRadioIndicator={false}
        />
      )}

      {/* ── Sorcerer Divine Soul Affinity (Level 1) ── */}
      {choicesConfig.needsDivineAffinity && (
        <SingleOptionPicker
          icon={<SparklesDndIcon size={16} />}
          title="Божественное проявление (Мировоззрение силы):"
          headerBadge="1-й уровень"
          description="Выберите источник божественной силы, связанный с мировоззрением вашего предка. Вы бесплатно изучите соответствующее заклинание:"
          options={(choicesConfig.divineAffinityOptions || DIVINE_AFFINITY_OPTIONS).map(
            aff => ({
              id: aff.id,
              name: aff.name,
              badge: aff.spell,
              description: aff.description,
            })
          )}
          selectedId={draft.selectedDivineAffinity}
          onSelect={id => setField('selectedDivineAffinity', id)}
          showRadioIndicator={false}
        />
      )}

      {/* ── Wizard Bladesinging Weapon (2nd Level) ── */}
      {choicesConfig.needsBladesingingWeapon && (
        <SingleOptionPicker
          icon={<CrossedSwordsIcon size={16} />}
          title="Песнь клинка: Тренировка войны и песни"
          headerBadge="2-й уровень"
          description="Вы получаете владение лёгкими доспехами, навыком «Выступление» и одним видом одноручного рукопашного оружия по вашему выбору:"
          options={(choicesConfig.bladesingingWeaponOptions || BLADESINGING_WEAPONS).map(
            wep => ({
              id: wep,
              name: wep,
            })
          )}
          selectedId={draft.selectedBladesingingWeapon}
          onSelect={id => setField('selectedBladesingingWeapon', id)}
          columnsClass="grid-cols-2 sm:grid-cols-3"
          showRadioIndicator={false}
        />
      )}

      {/* ── Wizard Spell Mastery (18th Level) ── */}
      {choicesConfig.needsSpellMastery && (
        <div className="parchment-modal-section space-y-3">
          <div
            className="flex items-center justify-between border-b pb-2"
            style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}
          >
            <h3
              className="text-sm font-bold flex items-center gap-1.5"
              style={{ color: '#3C2415' }}
            >
              <SpellbookIcon size={16} />
              <span>Мастерство заклинаний (Spell Mastery):</span>
            </h3>
            <span
              className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
              style={{ background: '#5C341F', color: '#FFE58F' }}
            >
              18-й уровень
            </span>
          </div>
          <p className="text-[11px]" style={{ color: '#8B6914' }}>
            Выберите одно заклинание волшебника 1-го круга и одно заклинание 2-го
            круга из вашей книги. Вы можете творить их наименьшим кругом без траты
            ячеек заклинаний:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label
                className="text-[11px] font-bold block mb-1"
                style={{ color: '#5C341F' }}
              >
                Заклинание 1-го круга:
              </label>
              <input
                type="text"
                value={draft.selectedSpellMastery1}
                onChange={e => setField('selectedSpellMastery1', e.target.value)}
                placeholder="Например, Щит или Доспех мага"
                className="parchment-input-boxed w-full text-xs"
              />
            </div>
            <div>
              <label
                className="text-[11px] font-bold block mb-1"
                style={{ color: '#5C341F' }}
              >
                Заклинание 2-го круга:
              </label>
              <input
                type="text"
                value={draft.selectedSpellMastery2}
                onChange={e => setField('selectedSpellMastery2', e.target.value)}
                placeholder="Например, Туманный шаг или Зеркальный образ"
                className="parchment-input-boxed w-full text-xs"
              />
            </div>
          </div>
        </div>
      )}

      {/* ── Wizard Signature Spells (20th Level) ── */}
      {choicesConfig.needsSignatureSpells && (
        <div className="parchment-modal-section space-y-3">
          <div
            className="flex items-center justify-between border-b pb-2"
            style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}
          >
            <h3
              className="text-sm font-bold flex items-center gap-1.5"
              style={{ color: '#3C2415' }}
            >
              <SparklesDndIcon size={16} />
              <span>Превосходство заклинаний (Signature Spells):</span>
            </h3>
            <span
              className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
              style={{ background: '#5C341F', color: '#FFE58F' }}
            >
              20-й уровень
            </span>
          </div>
          <p className="text-[11px]" style={{ color: '#8B6914' }}>
            Выберите два заклинания волшебника 3-го круга из вашей книги. Они всегда
            подготовлены и каждое можно наложить 3-м кругом 1 раз без траты ячеек за
            отдых:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label
                className="text-[11px] font-bold block mb-1"
                style={{ color: '#5C341F' }}
              >
                Первое сигнатурное заклинание (3 круг):
              </label>
              <input
                type="text"
                value={draft.selectedSignatureSpell1}
                onChange={e => setField('selectedSignatureSpell1', e.target.value)}
                placeholder="Например, Огненный шар или Контрзаклинание"
                className="parchment-input-boxed w-full text-xs"
              />
            </div>
            <div>
              <label
                className="text-[11px] font-bold block mb-1"
                style={{ color: '#5C341F' }}
              >
                Второе сигнатурное заклинание (3 круг):
              </label>
              <input
                type="text"
                value={draft.selectedSignatureSpell2}
                onChange={e => setField('selectedSignatureSpell2', e.target.value)}
                placeholder="Например, Полёт или Рассеивание магии"
                className="parchment-input-boxed w-full text-xs"
              />
            </div>
          </div>
        </div>
      )}

      {/* 6.e. Archetype Choices: Hunter */}
      {choicesConfig.needsHunterChoice && (
        <SingleOptionPicker
          icon={<CrossedSwordsIcon size={16} />}
          title={`${choicesConfig.hunterChoiceTitle || 'Выбор Охотника'} (${newLevel} ур.):`}
          statusText={draft.selectedHunterChoice ? 'Выбрано' : 'Требуется выбор'}
          statusColor={draft.selectedHunterChoice ? '#4a7c3f' : '#8B2500'}
          options={(choicesConfig.hunterOptions || []).map(opt => ({
            id: opt.id,
            name: opt.name,
            description: opt.description,
          }))}
          selectedId={draft.selectedHunterChoice}
          onSelect={id => setField('selectedHunterChoice', id)}
        />
      )}

      {/* 6.f. Archetype Choices: Totem */}
      {choicesConfig.needsTotemChoice && (
        <SingleOptionPicker
          icon={<SparklesDndIcon size={16} />}
          title={`${choicesConfig.totemChoiceTitle || 'Выбор тотема'} (${newLevel} ур.):`}
          statusText={draft.selectedTotemChoice ? 'Выбрано' : 'Требуется выбор'}
          statusColor={draft.selectedTotemChoice ? '#4a7c3f' : '#8B2500'}
          columnsClass="grid-cols-1 sm:grid-cols-3"
          options={(choicesConfig.totemOptions || []).map(opt => ({
            id: opt.id,
            name: opt.name,
            description: opt.description,
          }))}
          selectedId={draft.selectedTotemChoice}
          onSelect={id => setField('selectedTotemChoice', id)}
        >
          {draft.selectedTotemChoice === 'tiger' && choicesConfig.tigerSkillsOptions && (
            <div
              className="mt-3 p-3 rounded-lg space-y-2"
              style={{
                background: 'rgba(232, 211, 162, 0.35)',
                border: '1px solid rgba(201, 168, 76, 0.6)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold" style={{ color: '#3D2012' }}>
                  🐅 Аспект тигра: выберите 2 навыка для получения владения (dnd.su):
                </span>
                <span
                  className="text-[10px] px-2 py-0.5 rounded font-bold"
                  style={{ background: '#5C341F', color: '#FFE58F' }}
                >
                  {draft.selectedTotemTigerSkills.length} / 2
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {choicesConfig.tigerSkillsOptions.map(sk => {
                  const isChosen = draft.selectedTotemTigerSkills.includes(sk);
                  const alreadyHas = Boolean(char.skillProficiencies?.[sk]);
                  return (
                    <button
                      key={sk}
                      type="button"
                      disabled={alreadyHas}
                      onClick={() => {
                        if (isChosen) {
                          setField(
                            'selectedTotemTigerSkills',
                            draft.selectedTotemTigerSkills.filter(s => s !== sk)
                          );
                        } else if (draft.selectedTotemTigerSkills.length < 2) {
                          setField('selectedTotemTigerSkills', [
                            ...draft.selectedTotemTigerSkills,
                            sk,
                          ]);
                        }
                      }}
                      className="text-left p-2 rounded text-xs font-semibold flex items-center justify-between transition-all"
                      style={
                        isChosen
                          ? {
                              background: '#E8D3A2',
                              border: '2px solid #5C341F',
                              color: '#3D2012',
                            }
                          : alreadyHas
                            ? {
                                background: 'transparent',
                                border: '1px dashed rgba(139, 105, 20, 0.3)',
                                color: '#8B6914',
                                opacity: 0.5,
                              }
                            : {
                                background: 'rgba(245, 230, 200, 0.6)',
                                border: '1px solid rgba(201, 168, 76, 0.4)',
                                color: '#5C341F',
                              }
                      }
                    >
                      <span>{sk}</span>
                      {isChosen ? (
                        <GoldSealCheckIcon size={14} />
                      ) : alreadyHas ? (
                        <span className="text-[10px] italic">есть</span>
                      ) : (
                        <span className="w-3.5 h-3.5 rounded-full border border-[#C9A84C]/60" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </SingleOptionPicker>
      )}

      {/* 6.g. Archetype Choices: Maneuvers */}
      {choicesConfig.needsManeuvers && (
        <MultiOptionPicker
          icon={<CrossedSwordsIcon size={16} />}
          title="Выбор Маневров (Battle Master Maneuvers):"
          options={(choicesConfig.maneuverOptions || []).map(opt => ({
            id: opt.id,
            name: opt.name,
            description: opt.description,
          }))}
          selectedIds={draft.selectedManeuvers}
          maxCount={choicesConfig.maneuverCount || 3}
          onToggle={id => toggleIdInList('selectedManeuvers', id)}
        />
      )}

      {/* 6.g2. Alternate Barbarian Savage Exploits */}
      {choicesConfig.needsBarbarianExploits && (
        <div className="parchment-modal-section space-y-3">
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b pb-2"
            style={{ borderColor: 'rgba(201, 168, 76, 0.3)' }}
          >
            <h3
              className="text-sm font-bold flex items-center gap-1.5"
              style={{ color: '#3C2415' }}
            >
              <CrossedSwordsIcon size={16} />
              <span>Выбор боевых приёмов (Savage Exploits):</span>
            </h3>
            <span
              className="text-[11px] font-mono px-2 py-0.5 rounded font-bold"
              style={{
                background: '#E8D3A2',
                border: '1px solid #C9A84C',
                color: '#5C341F',
              }}
            >
              Выбрано {draft.selectedExploits.length} из {requiredExploitsCount}
            </span>
          </div>

          <p className="text-[11px] leading-relaxed" style={{ color: '#8B6914' }}>
            Выберите дикарские боевые приёмы альтернативного варвара. Выбранные приёмы
            будут автоматически записаны в «Особенности и черты» вашего персонажа.
          </p>

          {/* Filters and search */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Поиск приёма по названию или описанию..."
              value={draft.exploitSearchQuery}
              onChange={e => setField('exploitSearchQuery', e.target.value)}
              className="parchment-input-boxed text-xs flex-1 min-w-[180px]"
            />
            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => setField('exploitDegreeFilter', 'all')}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all cursor-pointer ${
                  draft.exploitDegreeFilter === 'all'
                    ? 'shadow-sm'
                    : 'opacity-70 hover:opacity-100'
                }`}
                style={
                  draft.exploitDegreeFilter === 'all'
                    ? {
                        background: '#5C341F',
                        color: '#FFE58F',
                        border: '1px solid #C9A84C',
                      }
                    : {
                        background: 'rgba(232, 211, 162, 0.4)',
                        color: '#3D2012',
                        border: '1px solid rgba(201, 168, 76, 0.3)',
                      }
                }
              >
                Все ступени
              </button>
              {[1, 2, 3, 4, 5].map(deg => {
                const hasDegree = (choicesConfig.barbarianExploitOptions || []).some(
                  o => o.degree === deg
                );
                if (!hasDegree) return null;
                return (
                  <button
                    key={deg}
                    type="button"
                    onClick={() => setField('exploitDegreeFilter', deg)}
                    className={`px-2 py-1 rounded text-[11px] font-bold transition-all cursor-pointer ${
                      draft.exploitDegreeFilter === deg
                        ? 'shadow-sm'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                    style={
                      draft.exploitDegreeFilter === deg
                        ? {
                            background: '#5C341F',
                            color: '#FFE58F',
                            border: '1px solid #C9A84C',
                          }
                        : {
                            background: 'rgba(232, 211, 162, 0.4)',
                            color: '#3D2012',
                            border: '1px solid rgba(201, 168, 76, 0.3)',
                          }
                    }
                  >
                    {deg} ступень
                  </button>
                );
              })}
            </div>
          </div>

          {/* Exploits List */}
          <div className="max-h-80 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5 custom-scrollbar">
            {(choicesConfig.barbarianExploitOptions || [])
              .filter(opt => {
                if (
                  draft.exploitDegreeFilter !== 'all' &&
                  opt.degree !== draft.exploitDegreeFilter
                ) {
                  return false;
                }
                if (draft.exploitSearchQuery.trim()) {
                  const q = draft.exploitSearchQuery.toLowerCase();
                  return (
                    opt.name.toLowerCase().includes(q) ||
                    opt.description.toLowerCase().includes(q) ||
                    (opt.prerequisite && opt.prerequisite.toLowerCase().includes(q))
                  );
                }
                return true;
              })
              .map(opt => {
                const isSel = draft.selectedExploits.includes(opt.id);
                const isKnown = Boolean(choicesConfig.knownExploitIds?.includes(opt.id));
                const canSelect =
                  isSel || draft.selectedExploits.length < requiredExploitsCount;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!canSelect}
                    onClick={() => toggleIdInList('selectedExploits', opt.id)}
                    className="text-left p-2.5 rounded-lg transition-all flex flex-col justify-between gap-1.5 disabled:opacity-40 cursor-pointer"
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
                    <div className="flex items-start justify-between w-full gap-2">
                      <span className="font-bold text-xs" style={{ color: '#3D2012' }}>
                        {opt.name}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {isKnown && (
                          <span
                            className="text-[9px] px-1.5 py-0.5 rounded font-bold"
                            style={{
                              background: 'rgba(217, 119, 6, 0.2)',
                              color: '#78350f',
                              border: '1px solid rgba(217, 119, 6, 0.4)',
                            }}
                          >
                            уже изучен
                          </span>
                        )}
                        <span
                          className="text-[9px] px-1.5 py-0.5 rounded font-mono font-bold"
                          style={{ background: '#5C341F', color: '#FFE58F' }}
                        >
                          {opt.degree} ступень
                        </span>
                        {isSel ? (
                          <GoldSealCheckIcon size={16} />
                        ) : (
                          <span className="w-4 h-4 rounded-full border border-[#C9A84C]/60" />
                        )}
                      </div>
                    </div>

                    {opt.prerequisite && (
                      <div
                        className="text-[10px] px-1.5 py-0.5 rounded font-mono"
                        style={{
                          background: 'rgba(201, 168, 76, 0.15)',
                          border: '1px solid rgba(201, 168, 76, 0.3)',
                          color: '#6B3A2A',
                        }}
                      >
                        Требование: {opt.prerequisite}
                      </div>
                    )}

                    <p
                      className="text-[11px] leading-relaxed line-clamp-3"
                      style={{ color: '#5C341F' }}
                    >
                      {opt.description}
                    </p>
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {/* 6.g2. Artificer Infusions */}
      {choicesConfig.needsInfusions && (
        <MultiOptionPicker
          icon={<SparklesDndIcon size={16} />}
          title={`Инфузии изобретателя (${newLevel} ур.):`}
          options={(choicesConfig.infusionOptions || []).map(opt => ({
            id: opt.id,
            name: opt.name,
            description: opt.description,
            badge: `Треб. ${opt.levelReq} ур.`,
          }))}
          selectedIds={draft.selectedInfusions}
          maxCount={requiredInfusionsCount}
          onToggle={id => toggleIdInList('selectedInfusions', id)}
          scrollable
          clampDescription
        />
      )}

      {choicesConfig.canSwapInfusion &&
        choicesConfig.existingInfusions &&
        choicesConfig.existingInfusions.length > 0 && (
          <OptionSwapBox
            title="🔄 Замена одной инфузии (опционально):"
            placeholderNew="-- Выберите новую инфузию --"
            existingNames={choicesConfig.existingInfusions}
            swappedOut={draft.swappedOutInfusion}
            swappedIn={draft.swappedInInfusion}
            onChangeOut={val =>
              patchDraft({
                swappedOutInfusion: val,
                ...(val ? {} : { swappedInInfusion: '' }),
              })
            }
            onChangeIn={val => setField('swappedInInfusion', val)}
            candidates={(choicesConfig.infusionOptions || [])
              .filter(
                opt =>
                  !draft.selectedInfusions.includes(opt.id) &&
                  opt.name !== draft.swappedOutInfusion
              )
              .map(opt => ({ id: opt.id, label: `${opt.name} (${opt.levelReq} ур.)` }))}
          />
        )}

      {/* 6.g3. Fighter Rune Knight Runes */}
      {choicesConfig.needsRunes && (
        <MultiOptionPicker
          icon={<SparklesDndIcon size={16} />}
          title={`Руны Рунного рыцаря (${newLevel} ур.):`}
          options={(choicesConfig.runeOptions || []).map(opt => ({
            id: opt.id,
            name: opt.name,
            description: opt.description,
          }))}
          selectedIds={draft.selectedRunes}
          maxCount={requiredRunesCount}
          onToggle={id => toggleIdInList('selectedRunes', id)}
          clampDescription
        />
      )}

      {choicesConfig.canSwapRune &&
        choicesConfig.existingRunes &&
        choicesConfig.existingRunes.length > 0 && (
          <OptionSwapBox
            title="🔄 Замена одной руны (опционально):"
            placeholderNew="-- Выберите новую руну --"
            existingNames={choicesConfig.existingRunes}
            swappedOut={draft.swappedOutRune}
            swappedIn={draft.swappedInRune}
            onChangeOut={val =>
              patchDraft({
                swappedOutRune: val,
                ...(val ? {} : { swappedInRune: '' }),
              })
            }
            onChangeIn={val => setField('swappedInRune', val)}
            candidates={(choicesConfig.runeOptions || [])
              .filter(
                opt =>
                  !draft.selectedRunes.includes(opt.id) && opt.name !== draft.swappedOutRune
              )
              .map(opt => ({ id: opt.id, label: opt.name }))}
          />
        )}

      {/* 6.g4. Fighter Arcane Archer Shots + Lore (L3) */}
      {choicesConfig.needsArcaneShots && (
        <MultiOptionPicker
          icon={<CrossedSwordsIcon size={16} />}
          title={`Магические выстрелы Мистического лучника (${newLevel} ур.):`}
          options={(choicesConfig.arcaneShotOptions || []).map(opt => ({
            id: opt.id,
            name: opt.name,
            description: opt.description,
          }))}
          selectedIds={draft.selectedArcaneShots}
          maxCount={requiredArcaneShotsCount}
          onToggle={id => toggleIdInList('selectedArcaneShots', id)}
          clampDescription
          beforeGrid={
            choicesConfig.needsArcaneArcherSkill ? (
              <div
                className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-lg"
                style={{
                  background: 'rgba(232, 211, 162, 0.3)',
                  border: '1px solid rgba(201, 168, 76, 0.4)',
                }}
              >
                <div>
                  <label className="text-[10px] font-bold text-[#3D2012] block mb-1">
                    Навык (Предание лучника):
                  </label>
                  <select
                    value={draft.selectedArcaneArcherSkill}
                    onChange={e => setField('selectedArcaneArcherSkill', e.target.value)}
                    className="parchment-select w-full text-xs py-1.5 px-2"
                  >
                    {(choicesConfig.arcaneArcherSkillOptions || ['Магия', 'Природа']).map(
                      s => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-[#3D2012] block mb-1">
                    Заговор (Предание лучника):
                  </label>
                  <select
                    value={draft.selectedArcaneArcherCantrip}
                    onChange={e => setField('selectedArcaneArcherCantrip', e.target.value)}
                    className="parchment-select w-full text-xs py-1.5 px-2"
                  >
                    {(
                      choicesConfig.arcaneArcherCantripOptions || [
                        'Фокусы',
                        'Искусство друидов',
                      ]
                    ).map(c => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : undefined
          }
        />
      )}

      {/* 6.g5. Monk Way of the Four Elements Disciplines */}
      {choicesConfig.needsElementalDisciplines && (
        <MultiOptionPicker
          icon={<SparklesDndIcon size={16} />}
          title={`Стихийные практики (Путь четырёх стихий, ${newLevel} ур.):`}
          description={
            newLevel === 3
              ? 'Практика «Родство со стихией» добавляется автоматически. Выберите дополнительную практику:'
              : undefined
          }
          options={(choicesConfig.elementalDisciplineOptions || []).map(opt => ({
            id: opt.id,
            name: opt.name,
            description: opt.description,
            badge: `${opt.levelReq} ур.`,
          }))}
          selectedIds={draft.selectedElementalDisciplines}
          maxCount={requiredDisciplinesCount}
          onToggle={id => toggleIdInList('selectedElementalDisciplines', id)}
          scrollable
          clampDescription
        />
      )}

      {choicesConfig.canSwapElementalDiscipline &&
        choicesConfig.existingElementalDisciplines &&
        choicesConfig.existingElementalDisciplines.length > 0 && (
          <OptionSwapBox
            title="🔄 Замена одной стихийной практики (опционально):"
            placeholderNew="-- Выберите новую практику --"
            existingNames={choicesConfig.existingElementalDisciplines}
            swappedOut={draft.swappedOutDiscipline}
            swappedIn={draft.swappedInDiscipline}
            onChangeOut={val =>
              patchDraft({
                swappedOutDiscipline: val,
                ...(val ? {} : { swappedInDiscipline: '' }),
              })
            }
            onChangeIn={val => setField('swappedInDiscipline', val)}
            candidates={(choicesConfig.elementalDisciplineOptions || [])
              .filter(
                opt =>
                  !draft.selectedElementalDisciplines.includes(opt.id) &&
                  opt.name !== draft.swappedOutDiscipline
              )
              .map(opt => ({ id: opt.id, label: `${opt.name} (${opt.levelReq} ур.)` }))}
          />
        )}

      {/* 6.h. Saving Throw Proficiency Choice (e.g. Gloom Stalker Iron Mind) */}
      {choicesConfig.needsSavingThrowProficiency && (
        <SingleOptionPicker
          icon={<D20Icon size={16} />}
          title={`${choicesConfig.savingThrowTitle || 'Владение спасброском'} (${newLevel} ур.):`}
          statusText={
            draft.selectedSavingThrow
              ? `Выбрано: ${ABILITY_FULL[draft.selectedSavingThrow] || draft.selectedSavingThrow}`
              : 'Требуется выбор'
          }
          statusColor={draft.selectedSavingThrow ? '#4a7c3f' : '#8B2500'}
          options={(choicesConfig.savingThrowOptions || []).map(abil => ({
            id: abil,
            name: `Спасбросок: ${ABILITY_FULL[abil] || abil} (${abil})`,
            description:
              'Вы получаете владение спасбросками этой характеристики, добавляя бонус мастерства.',
          }))}
          selectedId={draft.selectedSavingThrow}
          onSelect={id => setField('selectedSavingThrow', id as typeof draft.selectedSavingThrow)}
        />
      )}

      {/* 6.i. Fey Wanderer Skill Choice */}
      {choicesConfig.needsFeyWandererSkill && (
        <SingleOptionPicker
          icon={<SparklesDndIcon size={16} />}
          title={`Потустороннее очарование: Выбор навыка (${newLevel} ур.):`}
          statusText={
            draft.selectedFeyWandererSkill
              ? `Выбрано: ${draft.selectedFeyWandererSkill}`
              : 'Требуется выбор'
          }
          statusColor={draft.selectedFeyWandererSkill ? '#4a7c3f' : '#8B2500'}
          columnsClass="grid-cols-1 sm:grid-cols-3"
          options={(choicesConfig.feyWandererSkillOptions || []).map(skillName => ({
            id: skillName,
            name: skillName,
            description: 'Владение навыком на выбор странника фей.',
          }))}
          selectedId={draft.selectedFeyWandererSkill}
          onSelect={id => setField('selectedFeyWandererSkill', id)}
        />
      )}

      {/* 6.j. Giant Archetype Choice (Barbarian: Path of the Giant 3 lvl) */}
      {choicesConfig.needsGiantChoice && (
        <SingleOptionPicker
          icon={<SparklesDndIcon size={16} />}
          title={`Сила великана: Заговор и язык (${newLevel} ур.):`}
          statusText={
            draft.selectedGiantCantrip
              ? `Выбран заговор: ${draft.selectedGiantCantrip}`
              : 'Требуется выбор'
          }
          statusColor={draft.selectedGiantCantrip ? '#4a7c3f' : '#8B2500'}
          description="Вы постигли первобытную силу великанов. Вы изучаете один заговор на выбор: Искусство друидов или Чудотворство (заклинательная характеристика — Мудрость). Также вы обучаетесь языку Великаний."
          options={(
            choicesConfig.giantCantripOptions || ['Искусство друидов', 'Чудотворство']
          ).map(cantripName => ({
            id: cantripName,
            name: cantripName,
            description:
              cantripName === 'Искусство друидов'
                ? 'Творите природные эффекты погоды, распускание цветов и звуки природы.'
                : 'Сотворяйте проявления сверхъестественной мощи, усиливайте голос и вызывайте дрожь.',
          }))}
          selectedId={draft.selectedGiantCantrip}
          onSelect={id => setField('selectedGiantCantrip', id)}
        >
          <div
            className="p-2.5 rounded text-xs flex items-center gap-2"
            style={{
              background: 'rgba(232, 211, 162, 0.4)',
              border: '1px solid rgba(201, 168, 76, 0.5)',
              color: '#5C341F',
            }}
          >
            <ScrollIcon size={16} />
            <span>
              <strong>Изучен язык:</strong> Великаний (автоматически добавлен в раздел
              «Владения и языки»).
            </span>
          </div>
        </SingleOptionPicker>
      )}

      {/* 6.k. Barbarian Primal Knowledge (Levels 3 & 10) */}
      {choicesConfig.needsPrimalKnowledge &&
        (choicesConfig.primalKnowledgeOptions || []).length > 0 && (
          <div className="parchment-modal-section space-y-2.5">
            <div className="flex items-center justify-between">
              <h3
                className="text-sm font-bold flex items-center gap-1.5"
                style={{ color: '#3C2415' }}
              >
                <SparklesDndIcon size={16} />
                <span>Первобытное знание: Дополнительный навык ({newLevel} ур.):</span>
              </h3>
              <span
                className="text-[11px] font-bold"
                style={{
                  color: draft.selectedPrimalKnowledgeSkill ? '#4a7c3f' : '#8B6914',
                }}
              >
                {draft.selectedPrimalKnowledgeSkill
                  ? `Выбрано: ${draft.selectedPrimalKnowledgeSkill}`
                  : 'Не выбрано (опционально)'}
              </span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: '#5C341F' }}>
              Опциональное умение варвара (Таша / dnd.su). Вы можете получить владение
              одним дополнительным навыком варвара на выбор:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(choicesConfig.primalKnowledgeOptions || []).map(skillName => {
                const isSel = draft.selectedPrimalKnowledgeSkill === skillName;
                return (
                  <button
                    key={skillName}
                    type="button"
                    onClick={() =>
                      setField('selectedPrimalKnowledgeSkill', isSel ? '' : skillName)
                    }
                    className="text-left p-2.5 rounded-lg transition-all flex items-center justify-between gap-2"
                    style={{
                      background: isSel
                        ? 'rgba(232, 211, 162, 0.8)'
                        : 'rgba(232, 211, 162, 0.25)',
                      border: isSel
                        ? '2px solid #C9A84C'
                        : '1px solid rgba(201, 168, 76, 0.4)',
                      boxShadow: isSel ? '0 0 8px rgba(201, 168, 76, 0.3)' : 'none',
                    }}
                  >
                    <span className="font-bold text-xs" style={{ color: '#3D2012' }}>
                      {skillName}
                    </span>
                    {isSel ? (
                      <GoldSealCheckIcon size={16} />
                    ) : (
                      <span className="w-3.5 h-3.5 rounded-full border border-[#C9A84C]/60" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

      {/* 6.l. Rogue Bonus Proficiencies (Level 3) */}
      {choicesConfig.needsRogueTools && choicesConfig.rogueToolsText && (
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
              <EngravedShieldIcon size={16} />
              <span>Бонусные владения архетипа (3 ур.):</span>
            </h3>
            <span
              className="text-[10px] font-mono px-2 py-0.5 rounded font-bold"
              style={{
                background: '#E8D3A2',
                border: '1px solid #C9A84C',
                color: '#5C341F',
              }}
            >
              Автоматически
            </span>
          </div>
          <p className="text-xs font-semibold" style={{ color: '#3D2012' }}>
            {choicesConfig.rogueToolsText}
          </p>
          <p className="text-[11px]" style={{ color: '#6B3A2A' }}>
            Эти владения инструментами и языками дарованы вашей специализацией и
            автоматически внесены в раздел «Владения и языки» вашего персонажа.
          </p>
        </div>
      )}
    </>
  );
}
