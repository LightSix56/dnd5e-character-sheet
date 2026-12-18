'use client';

import React, { useState, useMemo, useCallback } from 'react';
import {
  CharacterData,
  getAC,
  getCalculatedAC,
  getEffectiveSpeed,
  getCarryingCapacity,
} from '@/lib/dnd-types';
import {
  EquipmentSlotId,
  EquippedItem,
  EQUIPMENT_SLOTS,
  LEFT_EQUIPMENT_SLOTS,
  RIGHT_EQUIPMENT_SLOTS,
  CENTER_EQUIPMENT_SLOTS,
  equipItem,
  unequipItem,
  deleteCustomItem,
  isOffHandBlocked,
  getOffHandBlockedReason,
  toggleMainHandGrip,
  formatEffectBadge,
} from '@/lib/equipment-types';
import { canToggleWeaponGrip, findWeaponByName } from '@/data/dnd-weapons';
import { EquipmentSlotModal } from './EquipmentSlotModal';
import { EquipmentMannequin } from './EquipmentMannequin';
import { SlotIcon } from './slot-icons';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import {
  LockSealIcon,
  EngravedShieldIcon,
  WingedBootIcon,
  WeightAnvilIcon,
} from '@/components/dnd-icons';

export interface EquipmentPaperDollProps {
  char: CharacterData;
  onChange: (updatedChar: CharacterData) => void;
  onClose?: () => void;
  onToggleMainHandGrip?: () => void;
}

export function EquipmentPaperDoll({ char, onChange, onClose, onToggleMainHandGrip }: EquipmentPaperDollProps) {
  const [selectedSlot, setSelectedSlot] = useState<EquipmentSlotId | null>(null);
  const [hoveredSlot, setHoveredSlot] = useState<EquipmentSlotId | null>(null);

  useEscapeKey(onClose, !!onClose && !selectedSlot);

  const leftSlotIds = LEFT_EQUIPMENT_SLOTS;
  const rightSlotIds = RIGHT_EQUIPMENT_SLOTS;

  const slotConfigMap = useMemo(() => {
    const map = new Map<EquipmentSlotId, (typeof EQUIPMENT_SLOTS)[0]>();
    for (const slot of EQUIPMENT_SLOTS) {
      map.set(slot.id, slot);
    }
    return map;
  }, []);

  const equippedSlotIds = useMemo(() => {
    const ids = new Set<EquipmentSlotId>();
    for (const slot of EQUIPMENT_SLOTS) {
      if (char.equippedSlots?.[slot.id]) ids.add(slot.id);
    }
    return ids;
  }, [char.equippedSlots]);

  const offHandBlocked = useMemo(() => isOffHandBlocked(char), [char]);
  const offHandReason = useMemo(() => getOffHandBlockedReason(char), [char]);

  const liveAC = useMemo(() => getAC(char), [char]);
  // КД, вписанный в лист вручную, перекрывает расчёт: тогда надетые предметы на КД не влияют.
  const manualAC = typeof char.armorClass === 'number' && char.armorClass > 0;
  const calculatedAC = useMemo(() => getCalculatedAC(char), [char]);
  const liveSpeed = useMemo(() => getEffectiveSpeed(char), [char]);
  const capacity = useMemo(() => getCarryingCapacity(char), [char]);

  const handleEquip = useCallback(
    (slotId: EquipmentSlotId, item: EquippedItem) => {
      const updated = equipItem(char, slotId, item);
      onChange(updated);
    },
    [char, onChange]
  );

  const handleUnequip = useCallback(
    (slotId: EquipmentSlotId) => {
      const updated = unequipItem(char, slotId);
      onChange(updated);
    },
    [char, onChange]
  );

  const handleDeleteCustomItem = useCallback(
    (itemId: string) => {
      const updated = deleteCustomItem(char, itemId);
      onChange(updated);
    },
    [char, onChange]
  );

  const renderSlotCard = (slotId: EquipmentSlotId) => {
    const config = slotConfigMap.get(slotId);
    if (!config) return null;

    const equipped = char.equippedSlots?.[slotId];
    const isLockedOffHand = slotId === 'offHand' && offHandBlocked;
    const isMainHand = slotId === 'mainHand';
    const mainWeaponDef = isMainHand && equipped ? findWeaponByName(equipped.name) : undefined;
    const canToggleGrip = isMainHand && canToggleWeaponGrip(mainWeaponDef);
    const isHovered = hoveredSlot === slotId;

    return (
      <div
        key={slotId}
        data-slot-id={slotId}
        onClick={() => {
          setSelectedSlot(slotId);
        }}
        onMouseEnter={() => setHoveredSlot(slotId)}
        onMouseLeave={() => setHoveredSlot(null)}
        className={`group relative p-2.5 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between ${
          isLockedOffHand
            ? 'border-dashed border-amber-500/50 bg-[#E8DAC2]/50 hover:bg-[#E8DAC2]/80 opacity-85'
            : equipped
            ? 'border-2 border-[#C9A84C] bg-[#FBF0DC] hover:bg-[#FFF8EC] shadow-[0_2px_10px_rgba(139,105,20,0.28)]'
            : 'border-dashed border-[#C9A84C]/45 bg-[#F5E6C8]/30 hover:bg-[#F5E6C8]/80 hover:border-[#C9A84C]'
        } ${isHovered ? 'ring-2 ring-[#C9A84C] shadow-[0_0_12px_rgba(201,168,76,0.35)] scale-[1.01]' : ''}`}
      >
        {/* Slot Header */}
        <div className="flex items-center justify-between gap-1.5 mb-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <SlotIcon slotId={slotId} size={20} className={equipped || isLockedOffHand ? '' : 'opacity-60'} />
            <span className={`font-serif text-xs truncate ${equipped ? 'font-semibold text-[#6B3A2A]' : 'font-bold text-[#3D2012]'}`}>
              {config.name}
            </span>
          </div>

          {/* Quick Unequip Button */}
          {equipped && !isLockedOffHand && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleUnequip(slotId);
              }}
              className="parchment-remove-btn w-6 h-6 rounded-full flex items-center justify-center text-xs opacity-80 hover:opacity-100 hover:scale-110 transition-transform"
              title="Снять предмет"
            >
              ✕
            </button>
          )}
        </div>

        {/* Slot Body */}
        {isLockedOffHand ? (
          <div className="py-1">
            <div className="text-[11px] font-bold text-amber-800 flex items-center gap-1.5">
              <LockSealIcon size={13} />
              <span>[ Занято хватом ]</span>
            </div>
            <p className="text-[10px] text-amber-700/90 leading-tight mt-0.5">
              {offHandReason || 'Двуручное оружие'}
            </p>
          </div>
        ) : equipped ? (
          <div className="space-y-1">
            <div className="font-serif text-sm font-bold text-[#3D2012] leading-tight truncate" title={equipped.name}>
              {equipped.name}
            </div>
            <div className="flex items-center gap-1 flex-wrap">
              {equipped.bonusAC !== undefined && (
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#C9A84C]/25 text-[#3D2012] font-semibold">
                  {slotId === 'armor' ? `КД ${equipped.bonusAC}` : `+${equipped.bonusAC} КД`}
                </span>
              )}
              {equipped.bonusSpeed !== undefined && (
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-900 font-semibold">
                  +{equipped.bonusSpeed} фт.
                </span>
              )}
              {(equipped.effects || []).map((eff, effIdx) => (
                <span
                  key={eff.id || effIdx}
                  className="text-[10px] px-1.5 py-0.2 rounded bg-[#C9A84C]/25 text-[#3D2012] font-semibold"
                  title={eff.description || undefined}
                >
                  {formatEffectBadge(eff)}
                </span>
              ))}
              {equipped.twoHanded ? (
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-200/90 text-amber-900 font-semibold">
                  Двуручное
                </span>
              ) : equipped.twoHandGrip ? (
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-200/90 text-amber-900 font-semibold">
                  2H хват
                </span>
              ) : canToggleGrip ? (
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#C9A84C]/25 text-[#3D2012] font-semibold">
                  1H хват
                </span>
              ) : null}
              {equipped.isShield && (
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-sky-100 text-sky-900 font-semibold">
                  Щит
                </span>
              )}
            </div>

            {/* Interactive Grip Toggle for Versatile / Special weapons */}
            {canToggleGrip && (
              <div className="mt-1 pt-1 border-t border-[#C9A84C]/30 flex items-center justify-between gap-1">
                <span className="text-[10px] text-[#8B6914] font-medium">Хват:</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onToggleMainHandGrip) {
                      onToggleMainHandGrip();
                    } else {
                      onChange(toggleMainHandGrip(char));
                    }
                  }}
                  className="px-2 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1 transition-all hover:scale-105 active:scale-95 cursor-pointer shadow-xs"
                  style={{
                    background: equipped.twoHandGrip
                      ? 'linear-gradient(180deg, #8B4513, #5C341F)'
                      : 'rgba(232, 211, 162, 0.95)',
                    color: equipped.twoHandGrip ? '#FFE58F' : '#5C341F',
                    border: equipped.twoHandGrip ? '1px solid #C9A84C' : '1px solid rgba(139, 105, 20, 0.45)',
                  }}
                  title={equipped.twoHandGrip
                    ? 'Двуручный хват (увеличенный урон, вторая рука блокируется). Нажмите для 1H хвата'
                    : 'Одноручный хват (базовый урон, вторая рука свободна). Нажмите для 2H хвата'}
                >
                  <span>{equipped.twoHandGrip ? 'Двуручный' : 'Одноручный'}</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="py-1">
            <span className="text-[11px] text-[#8B6914] italic">
              Пусто — нажать для выбора
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="parchment-card p-4 sm:p-6 rounded-xl border-2 border-[#C9A84C] shadow-xl text-[#3D2012]">
      {/* Top Header strictly «ЭКИПИРОВКА» */}
      <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#C9A84C]/40">
        <div className="flex items-center gap-3">
          <div className="w-1.5 h-6 bg-[#C9A84C] rounded-sm shadow-sm" />
          <h2 className="font-serif text-2xl font-bold tracking-wider text-[#3D2012] uppercase">
            Экипировка
          </h2>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="parchment-remove-btn w-8 h-8 rounded-full flex items-center justify-center text-lg leading-none"
            title="Закрыть"
          >
            ✕
          </button>
        )}
      </div>

      {/* Main Container: Left Slots + Center Silhouette + Right Slots */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start relative">
        {/* Left Column: 6 slots */}
        <div className="lg:col-span-4 flex flex-col justify-start gap-2 order-2 lg:order-1">
          {leftSlotIds.map(renderSlotCard)}
        </div>

        {/* Center Column: Silhouette Mannequin (tall) + Boots slot at bottom */}
        <div className="lg:col-span-4 flex flex-col items-center justify-between order-1 lg:order-2 py-1">
          {/* Mannequin figure container: compact on mobile, tall on desktop */}
          <div className="relative w-full max-w-[200px] sm:max-w-[250px] lg:max-w-[280px] h-[320px] sm:h-[400px] lg:h-[520px] flex items-center justify-center select-none">
            {/* Ambient backlight glow */}
            <div className="absolute inset-4 rounded-full bg-[#FFE58F]/15 blur-2xl pointer-events-none" />

            <EquipmentMannequin
              equippedSlots={equippedSlotIds}
              hoveredSlot={hoveredSlot}
              onHoverSlot={setHoveredSlot}
              onSelectSlot={setSelectedSlot}
              className="relative w-full h-full drop-shadow-[0_4px_10px_rgba(61,32,18,0.22)]"
            />
          </div>

          {/* Bottom Center: Boots card */}
          <div className="w-full max-w-[260px] mt-2">
            {renderSlotCard('boots')}
          </div>
        </div>

        {/* Right Column: 6 slots */}
        <div className="lg:col-span-4 flex flex-col justify-start gap-2 order-3">
          {rightSlotIds.map(renderSlotCard)}
        </div>
      </div>

      {/* Live Stats Summary Bar */}
      <div className="mt-5 pt-3 border-t border-[#C9A84C]/40 grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
        <div className="p-2.5 rounded-lg bg-[#EAD6B8]/50 border border-[#C9A84C]/50 flex items-center justify-center gap-2.5">
          <EngravedShieldIcon size={24} />
          <div className="text-left">
            <span className="text-[10px] uppercase font-bold text-[#8B6914] block leading-none">
              Класс Доспеха
            </span>
            <span className="font-serif text-lg font-bold text-[#3D2012]">
              {liveAC}
            </span>
            {manualAC && (
              <button
                type="button"
                onClick={() => onChange({ ...char, armorClass: null })}
                className="block text-[10px] text-[#8B2500] underline text-left leading-tight mt-0.5"
                title="КД задан вручную, поэтому предметы на него не влияют. Нажмите, чтобы считать автоматически."
              >
                Задан вручную. Считать по предметам: {calculatedAC}
              </button>
            )}
          </div>
        </div>

        <div className="p-2.5 rounded-lg bg-[#EAD6B8]/50 border border-[#C9A84C]/50 flex items-center justify-center gap-2.5">
          <WingedBootIcon size={24} />
          <div className="text-left">
            <span className="text-[10px] uppercase font-bold text-[#8B6914] block leading-none">
              Скорость
            </span>
            <span className="font-serif text-lg font-bold text-[#3D2012]">
              {liveSpeed} фт.
            </span>
          </div>
        </div>

        <div className="p-2.5 rounded-lg bg-[#EAD6B8]/50 border border-[#C9A84C]/50 flex items-center justify-center gap-2.5">
          <WeightAnvilIcon size={24} />
          <div className="text-left">
            <span className="text-[10px] uppercase font-bold text-[#8B6914] block leading-none">
              Грузоподъемность
            </span>
            <span className="font-serif text-lg font-bold text-[#3D2012]">
              {capacity.maxCarry} фнт.
            </span>
          </div>
        </div>
      </div>

      {/* Equipment Slot Item Selection Modal */}
      {selectedSlot && (
        <EquipmentSlotModal
          slotId={selectedSlot}
          char={char}
          isOpen={true}
          onClose={() => setSelectedSlot(null)}
          onEquip={handleEquip}
          onUnequip={handleUnequip}
          onDeleteCustomItem={handleDeleteCustomItem}
        />
      )}
    </div>
  );
}
