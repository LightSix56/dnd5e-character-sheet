'use client';

import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { CharacterData, ABILITY_NAMES, ABILITY_FULL } from '@/lib/dnd-types';
import {
  EquipmentSlotId,
  EquippedItem,
  ItemEffect,
  ItemEffectType,
  ItemAbilityKey,
  EQUIPMENT_SLOTS,
  isOffHandBlocked,
  hasDualWielderFeat,
  formatEffectBadge,
} from '@/lib/equipment-types';
import { findWeaponByName, isProficientWithWeapon, isProficientWithArmor } from '@/data/dnd-weapons';
import { DND_COMPENDIUM_ITEMS } from '@/data/compendium/items';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import { SlotIcon } from './slot-icons';
import {
  CrossedSwordsIcon,
  WarningSignIcon,
  CompendiumBookIcon,
  SparklesDndIcon,
  BackpackPackIcon,
  TrashBinIcon,
} from '@/components/dnd-icons';

export interface EquipmentSlotModalProps {
  slotId: EquipmentSlotId;
  char: CharacterData;
  isOpen: boolean;
  onClose: () => void;
  onEquip: (slotId: EquipmentSlotId, item: EquippedItem) => void;
  onUnequip: (slotId: EquipmentSlotId) => void;
  onDeleteCustomItem?: (itemId: string) => void;
}

/** Эффект «характеристика не ниже N»; id проставляется при добавлении предмета в список. */
/** Эффекты, которым нужно выбрать характеристику. */
function hasAbilityTarget(type: ItemEffectType): boolean {
  return type === 'ability' || type === 'abilityMin';
}

function abilityMinEffect(ability: ItemAbilityKey, value: number): ItemEffect {
  return { id: '', type: 'abilityMin', targetAbility: ability, value };
}

const PROTECTION_EFFECTS: ItemEffect[] = [
  { id: '', type: 'ac', value: 1 },
  { id: '', type: 'savingThrows', value: 1 },
];

// Preset catalog for accessory and specialty slots
const SLOT_PRESETS: Record<string, Partial<EquippedItem>[]> = {
  head: [
    { name: 'Шлем', description: 'Обычный стальной или кожаный шлем', weight: 3 },
    { name: 'Латный шлем', description: 'Тяжелый шлем с забралом', weight: 5 },
    { name: 'Обруч интеллекта', description: 'Интеллект владельца становится 19, если он не был выше', rarity: 'Необычный', effects: [abilityMinEffect('ИНТ', 19)] },
    { name: 'Шляпа маскировки', description: 'Позволяет творить заклинание «Маскировка» по желанию', rarity: 'Необычный' },
    { name: 'Венец адаптации', description: 'Позволяет дышать под водой и в вакууме', rarity: 'Необычный' },
    { name: 'Очки ночного зрения', description: 'Даруют темное зрение на 60 фт.', rarity: 'Необычный' },
    { name: 'Капюшон следопыта', description: 'Маскировочный капюшон из плотной ткани', weight: 1 },
  ],
  neck: [
    { name: 'Амулет здоровья', description: 'Телосложение владельца становится 19, если оно не было выше', rarity: 'Редкий', effects: [abilityMinEffect('ТЕЛ', 19)] },
    { name: 'Священный символ', description: 'Фокусировка для жрецов и паладинов', weight: 1 },
    { name: 'Медальон мыслей', description: 'Позволяет читать мысли окружающих (3 заряда)', rarity: 'Необычный' },
    { name: 'Ожерелье адаптации', description: 'Иммунитет к ядовитым газам и удушению', rarity: 'Необычный' },
    { name: 'Амулет защиты от обнаружения', description: 'Защита от прорицания и ментального слежения', rarity: 'Редкий' },
    { name: 'Талисман чистых помыслов', description: 'Оберег от ментального подчинения и страха' },
  ],
  belt: [
    { name: 'Пояс силы великана (Холмовой)', description: 'Сила владельца становится 21', rarity: 'Редкий', effects: [abilityMinEffect('СИЛ', 21)] },
    { name: 'Пояс силы великана (Каменный)', description: 'Сила владельца становится 23', rarity: 'Очень редкий', effects: [abilityMinEffect('СИЛ', 23)] },
    { name: 'Пояс карликовой стойкости', description: 'Дарует устойчивость к яду и +2 к Телосложению', rarity: 'Редкий', effects: [{ id: '', type: 'ability', targetAbility: 'ТЕЛ', value: 2 }] },
    { name: 'Кожаный ремень с подсумками', description: 'Удобный пояс для крепления зелий и ножен', weight: 1 },
    { name: 'Шелковый кушак', description: 'Восточный пояс для ношения кинжалов и свитков' },
  ],
  ring1: [
    { name: 'Кольцо защиты', description: '+1 к Классу Доспеха и всем спасброскам', rarity: 'Редкий', effects: PROTECTION_EFFECTS },
    { name: 'Кольцо свободного перемещения', description: 'Игнорирует труднопроходимую местность и паралич', rarity: 'Редкий' },
    { name: 'Кольцо хранения заклинаний', description: 'Позволяет хранить до 5 уровней заклинаний', rarity: 'Редкий' },
    { name: 'Кольцо сопротивления (Огонь)', description: 'Дарует сопротивление урону от огня', rarity: 'Редкий' },
    { name: 'Кольцо прыжков', description: 'Троит дальность прыжков владельца', rarity: 'Необычный' },
    { name: 'Серебряное кольцо с печаткой', description: 'Фамильное дворянское кольцо' },
  ],
  ring2: [
    { name: 'Кольцо защиты', description: '+1 к Классу Доспеха и всем спасброскам', rarity: 'Редкий', effects: PROTECTION_EFFECTS },
    { name: 'Кольцо свободного перемещения', description: 'Игнорирует труднопроходимую местность и паралич', rarity: 'Редкий' },
    { name: 'Кольцо уклонения', description: 'Позволяет автоматически преуспеть в спасброске Ловкости', rarity: 'Редкий' },
    { name: 'Кольцо перьевого падения', description: 'Автоматически активирует плавное падение', rarity: 'Редкий' },
    { name: 'Кольцо регенерации', description: 'Восстанавливает 1d6 хитов каждые 10 минут', rarity: 'Очень редкий' },
    { name: 'Золотое витое кольцо', description: 'Украшение тонкой гномьей работы' },
  ],
  cloak: [
    { name: 'Плащ защиты', description: '+1 к Классу Доспеха и всем спасброскам', rarity: 'Необычный', effects: PROTECTION_EFFECTS },
    { name: 'Плащ эльфийского рода', description: 'Помеха на проверки обнаружения владельца', rarity: 'Необычный' },
    { name: 'Плащ перемещения', description: 'Атаки по владельцу совершаются с помехой', rarity: 'Редкий' },
    { name: 'Плащ невидимости', description: 'Дарует невидимость на 2 часа в день', rarity: 'Легендарный' },
    { name: 'Теплый дорожный плащ', description: 'Защищает от холода, дождя и ветра', weight: 4 },
  ],
  quiver: [
    { name: 'Колчан (20 стрел)', description: 'Вместительный кожаный колчан со стрелами для лука', weight: 2 },
    { name: 'Колчан с серебряными стрелами (20 шт.)', description: 'Стрелы с посеребренными наконечниками', weight: 2 },
    { name: 'Тубус для болтов (20 шт.)', description: 'Жесткий футляр для арбалетных болтов', weight: 2 },
    { name: 'Колчан Элонны', description: 'Магический колчан с 3 отделениями под стрелы, копья и луки', rarity: 'Редкий' },
  ],
  gloves: [
    { name: 'Рукавицы силы огра', description: 'Сила владельца становится 19, если она не была выше', rarity: 'Необычный', effects: [abilityMinEffect('СИЛ', 19)] },
    { name: 'Наручи защиты', bonusAC: 2, description: '+2 к КД (действует, если не носите доспех и щит)', rarity: 'Редкий' },
    {
      name: 'Наручи лучника',
      description: '+2 к урону дальнобойным оружием',
      rarity: 'Необычный',
      effects: [
        {
          id: '',
          type: 'customTrait',
          customName: 'Наручи лучника',
          value: '+2 урона (дальн.)',
          description: '+2 к броскам урона, совершаемым дальнобойным оружием',
        },
      ],
    },
    { name: 'Перчатки ловкости вора', description: '+5 к проверкам Ловкости рук и вскрытия замков', rarity: 'Редкий' },
    { name: 'Перчатки плавания и лазания', description: 'Скорость плавания и лазания равна обычной скорости', rarity: 'Необычный' },
    { name: 'Кожаные боевые перчатки', description: 'Удобные перчатки с усиленными ладонями', weight: 1 },
  ],
  pouch: [
    { name: 'Зелье лечения', description: 'Восстанавливает 2d4 + 2 хитов при употреблении', rarity: 'Обычный', weight: 0.5 },
    { name: 'Зелье великого лечения', description: 'Восстанавливает 4d4 + 4 хитов при употреблении', rarity: 'Необычный', weight: 0.5 },
    { name: 'Зелье превосходного лечения', description: 'Восстанавливает 8d4 + 8 хитов при употреблении', rarity: 'Редкий', weight: 0.5 },
    { name: 'Зелье невидимости', description: 'Делает выпившего невидимым на 1 час', rarity: 'Очень редкий', weight: 0.5 },
    { name: 'Зелье скорости', description: 'Дарует эффект заклинания «Ускорение» на 1 минуту', rarity: 'Очень редкий', weight: 0.5 },
    { name: 'Флакон со святой водой', description: 'Наносит 2d6 урона излучением нежити и бестиям', weight: 1 },
    { name: 'Кошель с золотыми монетами', description: 'Поясной кошель для монет и самоцветов', weight: 1 },
  ],
  boots: [
    { name: 'Сапоги скороходов', bonusSpeed: 10, description: '+10 фт. к базовой скорости перемещения', rarity: 'Редкий' },
    { name: 'Сапоги эльфийского рода', description: 'Шаги владельца абсолютно бесшумны', rarity: 'Необычный' },
    { name: 'Сапоги парения', description: 'Позволяет использовать заклинание «Левитация» по желанию', rarity: 'Редкий' },
    { name: 'Сапоги хождения по паутине', description: 'Иммунитет к застреванию в паутине и хождение по ней', rarity: 'Необычный' },
    { name: 'Прочные дорожные сапоги', description: 'Надежная кожаная обувь для дальних переходов', weight: 3 },
  ],
};

const ITEM_RARITIES = [
  'Обычный',
  'Необычный',
  'Редкий',
  'Очень редкий',
  'Легендарный',
  'Артефакт',
  'Свой предмет',
];

const EFFECT_TYPES: { id: ItemEffectType; label: string; placeholder: string }[] = [
  { id: 'ac', label: 'Класс Доспеха (КД)', placeholder: '+1 или -1' },
  { id: 'speed', label: 'Скорость (фт.)', placeholder: '+10 или -10' },
  { id: 'hpMax', label: 'Максимум HP', placeholder: '+5 или -5' },
  { id: 'attack', label: 'Бонус к попаданию оружием (+X)', placeholder: '+1 или -1' },
  { id: 'damage', label: 'Бонусный урон оружия (+X)', placeholder: '+1 или -1' },
  { id: 'spellDC', label: 'Сложность заклинаний (Сл)', placeholder: '+1 или -1' },
  { id: 'spellAttack', label: 'Бонус к атаке заклинаниями (+X)', placeholder: '+1 или -1' },
  { id: 'spellDamage', label: 'Бонусный урон заклинаний (+X)', placeholder: '+1 или -1' },
  { id: 'savingThrows', label: 'Спасброски (ко всем)', placeholder: '+1 или -1' },
  { id: 'ability', label: 'Характеристика персонажа', placeholder: '+2 или -1' },
  { id: 'abilityMin', label: 'Характеристика не ниже (как Пояс великана)', placeholder: '21' },
  { id: 'customTrait', label: 'Свойство / Умение (в лист)', placeholder: '1/день или +1' },
  { id: 'attackDamage', label: 'Атака и урон оружия (+X, комбо)', placeholder: '+1 или -1' },
];

export function EquipmentSlotModal({
  slotId,
  char,
  isOpen,
  onClose,
  onEquip,
  onUnequip,
  onDeleteCustomItem,
}: EquipmentSlotModalProps) {
  useEscapeKey(onClose, isOpen);

  const [activeTab, setActiveTab] = useState<'compendium' | 'custom'>('compendium');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingCustomId, setEditingCustomId] = useState<string | null>(null);

  // Custom Item Form State
  const [customName, setCustomName] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [customRarity, setCustomRarity] = useState('Обычный');
  const [customTwoHanded, setCustomTwoHanded] = useState(false);
  const [customIsShield, setCustomIsShield] = useState(slotId === 'offHand');
  const [customWeight, setCustomWeight] = useState<string>('');
  const [customEffects, setCustomEffects] = useState<ItemEffect[]>([]);

  const handleStartEditCustom = (item: EquippedItem) => {
    setEditingCustomId(item.id);
    setCustomName(item.name || '');
    setCustomDesc(item.description || '');
    setCustomRarity(item.rarity || 'Свой предмет');
    setCustomTwoHanded(Boolean(item.twoHanded));
    setCustomIsShield(Boolean(item.isShield));
    setCustomWeight(item.weight !== undefined ? String(item.weight) : '');
    setCustomEffects((item.effects || []).map(eff => ({ ...eff })));
    setConfirmDeleteId(null);
    setActiveTab('custom');
  };

  const resetCustomForm = () => {
    setEditingCustomId(null);
    setCustomName('');
    setCustomDesc('');
    setCustomRarity('Обычный');
    setCustomTwoHanded(false);
    setCustomIsShield(slotId === 'offHand');
    setCustomWeight('');
    setCustomEffects([]);
  };

  const handleAddEffect = () => {
    setCustomEffects(prev => [
      ...prev,
      {
        id: `eff-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        type: 'ac',
        value: 1,
        description: '',
      },
    ]);
  };

  const handleUpdateEffect = (index: number, updates: Partial<ItemEffect>) => {
    setCustomEffects(prev => {
      const next = [...prev];
      if (next[index]) {
        next[index] = { ...next[index], ...updates };
        if (updates.type && hasAbilityTarget(updates.type) && !next[index].targetAbility) {
          next[index].targetAbility = 'СИЛ';
        }
      }
      return next;
    });
  };

  const handleRemoveEffect = (index: number) => {
    setCustomEffects(prev => prev.filter((_, i) => i !== index));
  };

  const slotConfig = useMemo(() => {
    return EQUIPMENT_SLOTS.find(s => s.id === slotId) || {
      id: slotId,
      name: slotId,
      description: '',
      icon: '🛡️',
      category: 'armor' as const,
    };
  }, [slotId]);

  const currentEquipped = char.equippedSlots?.[slotId];
  const isOffHandConflict = slotId === 'offHand' && isOffHandBlocked(char);

  // Build candidate items based on slot
  const candidateItems = useMemo(() => {
    const list: EquippedItem[] = [];

    // 1. Armor slot: Light, Medium, Heavy armors from compendium
    if (slotId === 'armor') {
      const armors = DND_COMPENDIUM_ITEMS.filter(i => i.category === 'Доспех');
      armors.forEach((a, idx) => {
        list.push({
          id: `armor-${idx}-${a.name}`,
          name: a.name,
          slot: 'armor',
          bonusAC: a.armor?.baseAC ?? 10,
          description: a.description,
          weight: a.weight ? parseFloat(a.weight.replace(/[^\d.]/g, '')) || undefined : undefined,
        });
      });
      // Clothes/Robes
      list.push({
        id: 'armor-clothes',
        name: 'Одежда путешественника',
        slot: 'armor',
        bonusAC: 10,
        description: 'Обычная практичная одежда без доспешной защиты',
      });
      list.push({
        id: 'armor-archmage',
        name: 'Мантия архимага',
        slot: 'armor',
        bonusAC: 15,
        description: 'Базовый КД 15 + модификатор Ловкости, преимущество на спасброски против заклинаний',
        rarity: 'Легендарный',
      });
    }

    // 2. Main Hand: all weapons
    else if (slotId === 'mainHand') {
      const weapons = DND_COMPENDIUM_ITEMS.filter(i => i.category === 'Оружие');
      weapons.forEach((w, idx) => {
        const is2H = (w.weapon?.properties || []).some(p => /двуручное|two-handed/i.test(p));
        list.push({
          id: `weapon-${idx}-${w.name}`,
          name: w.name,
          slot: 'mainHand',
          twoHanded: is2H,
          description: `${w.weapon?.damageDice || ''} ${w.weapon?.damageType || ''}. ${(w.weapon?.properties || []).join(', ')}`,
          weight: w.weight ? parseFloat(w.weight.replace(/[^\d.]/g, '')) || undefined : undefined,
        });
      });
      // Shield in main hand (improvised)
      list.push({
        id: 'main-shield',
        name: 'Щит',
        slot: 'mainHand',
        isShield: true,
        bonusAC: 2,
        description: '+2 к Классу Доспеха',
      });
    }

    // 3. Off Hand: shields and 1-handed weapons
    else if (slotId === 'offHand') {
      list.push({
        id: 'off-shield',
        name: 'Щит',
        slot: 'offHand',
        isShield: true,
        bonusAC: 2,
        description: '+2 к Классу Доспеха',
        weight: 6,
      });
      list.push({
        id: 'off-shield-plus-1',
        name: 'Щит +1',
        slot: 'offHand',
        isShield: true,
        bonusAC: 3,
        description: '+3 к Классу Доспеха (магический щит +1)',
        rarity: 'Необычный',
        weight: 6,
      });
      list.push({
        id: 'off-torch',
        name: 'Факел',
        slot: 'offHand',
        description: 'Освещает ярким светом радиус 20 фт. и тусклым еще на 20 фт.',
        weight: 1,
      });
      // Add 1-handed weapons for dual wielding
      const weapons = DND_COMPENDIUM_ITEMS.filter(
        i => i.category === 'Оружие' && !(i.weapon?.properties || []).some(p => /двуручное|two-handed/i.test(p))
      );
      weapons.forEach((w, idx) => {
        list.push({
          id: `off-wep-${idx}-${w.name}`,
          name: w.name,
          slot: 'offHand',
          description: `Оружие во второй руке (${w.weapon?.damageDice || ''} ${w.weapon?.damageType || ''})`,
          weight: w.weight ? parseFloat(w.weight.replace(/[^\d.]/g, '')) || undefined : undefined,
        });
      });
    }

    // 4. Other slots (head, neck, ring1, ring2, cloak, quiver, gloves, belt, pouch, boots)
    else {
      const presets = SLOT_PRESETS[slotId] || [];
      presets.forEach((p, idx) => {
        list.push({
          id: `${slotId}-preset-${idx}`,
          name: p.name || '',
          slot: slotId,
          bonusAC: p.bonusAC,
          bonusSpeed: p.bonusSpeed,
          description: p.description,
          rarity: p.rarity,
          weight: p.weight,
          effects: p.effects?.map((e, effIdx) => ({ ...e, id: `${slotId}-preset-${idx}-eff-${effIdx}` })),
        });
      });
    }

    return list;
  }, [slotId]);

  // Filter candidates by search and category
  const filteredCandidates = useMemo(() => {
    const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е').trim();
    const q = norm(searchQuery);
    return candidateItems.filter(item => {
      if (q) {
        const nameNorm = norm(item.name);
        const descNorm = norm(item.description || '');
        if (!nameNorm.includes(q) && !descNorm.includes(q)) {
          return false;
        }
      }
      if (slotId === 'mainHand') {
        if (filterType === '2h' && !item.twoHanded) return false;
        if (filterType === '1h' && item.twoHanded) return false;
      }
      return true;
    });
  }, [candidateItems, searchQuery, slotId, filterType]);

  // Handle equipping an item
  const handleSelectEquip = (item: EquippedItem) => {
    onEquip(slotId, item);
    onClose();
  };

  // Saved custom items for this slot from persistent stash (filtered by searchQuery)
  const savedCustomItems = useMemo(() => {
    if (!char.customItems || !Array.isArray(char.customItems)) return [];
    const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е').trim();
    const q = norm(searchQuery);
    return char.customItems.filter(item => {
      if (!item || item.slot !== slotId) return false;
      if (!q) return true;
      return (
        norm(item.name || '').includes(q) ||
        norm(item.description || '').includes(q) ||
        norm(item.rarity || '').includes(q)
      );
    });
  }, [char.customItems, slotId, searchQuery]);

  // Combined proficiency text from character sheet for non-blocking proficiency indicators
  const charProfText = useMemo(() => {
    return char.otherProficienciesLanguages || '';
  }, [char.otherProficienciesLanguages]);

  const armorCategoryByName = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of DND_COMPENDIUM_ITEMS) {
      if (item.category === 'Доспех' && item.armor?.category) {
        map.set(item.name, item.armor.category);
      }
    }
    return map;
  }, []);

  // Handle custom item submission (create new or update existing)
  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;

    const validEffects: ItemEffect[] = [];
    for (const eff of customEffects) {
      if (eff.type === 'customTrait') {
        if (eff.value || eff.customName || eff.description) {
          validEffects.push(eff);
        }
      } else {
        const parsed = typeof eff.value === 'number' ? eff.value : parseInt(String(eff.value), 10);
        if (!Number.isNaN(parsed)) {
          validEffects.push({ ...eff, value: parsed });
        }
      }
    }

    const newItem: EquippedItem = {
      id: editingCustomId || `custom-${Date.now()}`,
      name: customName.trim(),
      slot: slotId,
      description: customDesc.trim() || undefined,
      rarity: customRarity || 'Свой предмет',
      twoHanded: slotId === 'mainHand' ? customTwoHanded : undefined,
      isShield: slotId === 'offHand' ? customIsShield : undefined,
      weight: customWeight ? parseFloat(customWeight) || undefined : undefined,
      effects: validEffects.length > 0 ? validEffects : undefined,
    };

    onEquip(slotId, newItem);
    resetCustomForm();
    onClose();
  };

  if (!isOpen || typeof document === 'undefined') return null;

  // Портал в body: родительское окно экипировки имеет backdrop-filter и собственную прокрутку,
  // из-за чего position: fixed считался бы от него и шапка уезжала за экран.
  return createPortal(
    <div
      className="fixed inset-0 z-[350] flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm animate-fade-in"
      // Deliberately no backdrop dismiss to prevent accidental loss of selection
    >
      <div
        className="parchment-card w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl rounded-lg border-2 border-[#C9A84C] overflow-hidden text-[#3D2012]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#C9A84C]/40 bg-[#EFE3CD]/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <SlotIcon slotId={slotId} size={32} />
            <div>
              <h3 className="font-serif text-xl font-bold text-[#3D2012] leading-tight">
                {slotConfig.name}
              </h3>
              <p className="text-xs text-[#8B6914] font-medium">
                {slotConfig.description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="parchment-remove-btn w-8 h-8 rounded-full flex items-center justify-center text-lg leading-none"
            title="Закрыть (Esc)"
          >
            ✕
          </button>
        </div>

        {/* Current Equipped Banner */}
        {currentEquipped && (
          <div className="mx-4 mt-3 p-3 bg-[#EAD6B8]/70 rounded border border-[#C9A84C]/60 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase font-semibold text-[#8B6914] tracking-wider">Экипировано:</span>
                <span className="font-serif font-bold text-[#3D2012] truncate">{currentEquipped.name}</span>
                {currentEquipped.bonusAC ? (
                  <span className="text-xs px-1.5 py-0.5 rounded bg-[#C9A84C]/30 font-bold text-[#3D2012]">
                    {slotId === 'armor' ? `КД ${currentEquipped.bonusAC}` : `+${currentEquipped.bonusAC} КД`}
                  </span>
                ) : null}
                {currentEquipped.twoHanded && (
                  <span className="text-xs px-1.5 py-0.5 rounded bg-amber-200/80 font-semibold text-amber-900">
                    Двуручное
                  </span>
                )}
              </div>
              {currentEquipped.description && (
                <p className="text-xs text-[#5C341F] mt-0.5 line-clamp-1">{currentEquipped.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                onUnequip(slotId);
                onClose();
              }}
              className="px-3 py-1 text-xs font-semibold rounded bg-[#8B2500]/10 hover:bg-[#8B2500]/20 text-[#8B2500] border border-[#8B2500]/30 transition-colors whitespace-nowrap"
            >
              Снять предмет
            </button>
          </div>
        )}

        {/* Two-Handed Context Notice */}
        {slotId === 'mainHand' && (
          <div className="mx-4 mt-2 px-3 py-1.5 rounded bg-amber-50/80 border border-amber-300 text-xs text-amber-900 flex items-center gap-2">
            <CrossedSwordsIcon size={16} />
            <span>
              <strong>Двуручное оружие</strong> автоматически займет обе руки и освободит слот «Вторая рука».
            </span>
          </div>
        )}

        {isOffHandConflict && (
          <div className="mx-4 mt-2 px-3 py-2 rounded bg-amber-100/90 border border-amber-400 text-xs text-amber-900 flex items-center gap-2">
            <WarningSignIcon size={16} />
            <span>
              В основной руке экипировано двуручное оружие или выбран двуручный хват. Экипировка во вторую руку переключит хват на одноручный или освободит основную руку.
            </span>
          </div>
        )}

        {/* Tab Switcher */}
        <div className="px-5 pt-3 pb-2 flex gap-2 border-b border-[#C9A84C]/20">
          <button
            type="button"
            onClick={() => setActiveTab('compendium')}
            className={`px-3 py-1.5 rounded text-xs font-semibold tracking-wide transition-all flex items-center gap-1.5 ${
              activeTab === 'compendium'
                ? 'bg-[#8B4513] text-[#F5E6C8] shadow-sm'
                : 'bg-transparent text-[#6B3A2A] hover:bg-[#C9A84C]/20'
            }`}
          >
            <CompendiumBookIcon size={14} />
            <span>Из компендиума ({filteredCandidates.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingCustomId(null);
              setActiveTab('custom');
            }}
            className={`px-3 py-1.5 rounded text-xs font-semibold tracking-wide transition-all flex items-center gap-1.5 ${
              activeTab === 'custom'
                ? 'bg-[#8B4513] text-[#F5E6C8] shadow-sm'
                : 'bg-transparent text-[#6B3A2A] hover:bg-[#C9A84C]/20'
            }`}
          >
            <SparklesDndIcon size={14} />
            <span>{editingCustomId ? 'Редактирование предмета' : 'Свой предмет'}</span>
          </button>
        </div>

        {/* Tab 1: Compendium Catalog */}
        {activeTab === 'compendium' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden px-5 py-3">
            {/* Search and Filters */}
            <div className="flex flex-wrap gap-2 mb-3">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск по названию или свойству..."
                className="parchment-input-boxed flex-1 min-w-[180px] text-xs py-1.5 px-3 rounded"
              />
              {slotId === 'mainHand' && (
                <div className="flex gap-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setFilterType('all')}
                    className={`px-2.5 py-1 rounded border text-xs font-medium ${
                      filterType === 'all'
                        ? 'border-[#8B4513] bg-[#8B4513]/10 font-bold'
                        : 'border-[#C9A84C]/40 text-[#6B3A2A]'
                    }`}
                  >
                    Все
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterType('1h')}
                    className={`px-2.5 py-1 rounded border text-xs font-medium ${
                      filterType === '1h'
                        ? 'border-[#8B4513] bg-[#8B4513]/10 font-bold'
                        : 'border-[#C9A84C]/40 text-[#6B3A2A]'
                    }`}
                  >
                    Одноручные
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterType('2h')}
                    className={`px-2.5 py-1 rounded border text-xs font-medium ${
                      filterType === '2h'
                        ? 'border-[#8B4513] bg-[#8B4513]/10 font-bold'
                        : 'border-[#C9A84C]/40 text-[#6B3A2A]'
                    }`}
                  >
                    Двуручные
                  </button>
                </div>
              )}
            </div>


            {/* Saved custom items in character stash */}
            {savedCustomItems.length > 0 && (
              <div className="mb-3 p-2.5 rounded-lg border border-[#C9A84C]/60 bg-[#EAD6B8]/40">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-[#3D2012] uppercase tracking-wider flex items-center gap-1.5">
                    <BackpackPackIcon size={14} />
                    <span>Мои созданные предметы ({savedCustomItems.length})</span>
                  </span>
                  <span className="text-[11px] text-[#8B6914] italic">
                    Сохранены в инвентаре
                  </span>
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
                  {savedCustomItems.map((item) => {
                    const isCurrent = currentEquipped?.id === item.id || currentEquipped?.name === item.name;
                    return (
                      <div
                        key={item.id}
                        className={`p-2 rounded border transition-all flex items-center justify-between gap-2 text-xs ${
                          isCurrent
                            ? 'border-[#C9A84C] bg-[#FFE58F]/40 shadow-xs'
                            : 'border-[#C9A84C]/40 bg-[#FBF0DC]/80 hover:bg-[#FBF0DC]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-serif font-bold text-[#3D2012]">{item.name}</span>
                            {item.rarity && (
                              <span className="text-[10px] px-1 py-0.2 rounded bg-purple-100 text-purple-900 font-medium">
                                {item.rarity}
                              </span>
                            )}
                            {(item.effects || []).map((eff, idx) => (
                              <span
                                key={eff.id || idx}
                                className="text-[10px] px-1.5 py-0.5 rounded font-semibold bg-[#C9A84C]/25 text-[#3D2012] border border-[#C9A84C]/40"
                                title={eff.description || undefined}
                              >
                                {formatEffectBadge(eff)}
                              </span>
                            ))}
                            {slotId === 'offHand' && (() => {
                              const wDef = findWeaponByName(item.name);
                              if (!wDef) return null;
                              const isLight = wDef.properties.some(p => /легкое|light/i.test(p));
                              const hasDW = hasDualWielderFeat(char);
                              return !isLight && !hasDW && !item.isShield ? (
                                <span
                                  className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 font-medium"
                                  title="Оружие без свойства «Лёгкое»: для боя двумя руками требуется черта «Обоерукий»"
                                >
                                  <WarningSignIcon size={11} className="inline-block mr-1 align-[-1px]" />
                                  Требуется «Обоерукий»
                                </span>
                              ) : null;
                            })()}
                          </div>
                          {item.description && (
                            <p className="text-[11px] text-[#6B3A2A] mt-0.5 line-clamp-1">{item.description}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          {confirmDeleteId === item.id ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteCustomItem?.(item.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-1 rounded text-[11px] font-bold bg-[#8B2500] text-[#F5E6C8] hover:brightness-110 transition-all whitespace-nowrap"
                              >
                                Удалить
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded text-[11px] font-semibold border border-[#C9A84C]/60 text-[#5C341F] hover:bg-[#C9A84C]/20 transition-all whitespace-nowrap"
                              >
                                Отмена
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleSelectEquip(item)}
                                disabled={isCurrent}
                                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-all whitespace-nowrap ${
                                  isCurrent
                                    ? 'bg-[#C9A84C]/30 text-[#8B6914] cursor-default'
                                    : 'parchment-btn hover:brightness-105'
                                }`}
                              >
                                {isCurrent ? 'Надето' : 'Экипировать'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStartEditCustom(item)}
                                className="px-2 py-1 rounded text-[11px] font-semibold border border-[#C9A84C]/60 text-[#5C341F] hover:bg-[#C9A84C]/20 transition-colors whitespace-nowrap"
                                title="Редактировать предмет"
                              >
                                ✎
                              </button>
                              {onDeleteCustomItem && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(item.id)}
                                  className="p-1 rounded text-[#8B2500] hover:bg-[#8B2500]/15 transition-colors flex items-center justify-center"
                                  title="Удалить предмет навсегда"
                                >
                                  <TrashBinIcon size={14} />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* List of items */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
              {filteredCandidates.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#8B6914] italic">
                  Предметы не найдены. Попробуйте изменить запрос или создайте предмет на вкладке «Свой предмет».
                </div>
              ) : (
                filteredCandidates.map((item) => {
                  const isCurrent = currentEquipped?.name === item.name;
                  return (
                    <div
                      key={item.id}
                      className={`p-2.5 rounded-lg border transition-all flex items-center justify-between gap-3 ${
                        isCurrent
                          ? 'border-[#C9A84C] bg-[#FFE58F]/30 shadow-sm'
                          : 'border-[#C9A84C]/30 bg-[#FBF0DC]/60 hover:bg-[#FBF0DC] hover:border-[#C9A84C]/80'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-serif font-bold text-sm text-[#3D2012]">
                            {item.name}
                          </span>
                          {item.bonusAC !== undefined && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded bg-[#C9A84C]/25 text-[#3D2012] font-semibold">
                              {slotId === 'armor' ? `КД ${item.bonusAC}` : `+${item.bonusAC} КД`}
                            </span>
                          )}
                          {item.bonusSpeed !== undefined && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-semibold">
                              +{item.bonusSpeed} фт.
                            </span>
                          )}
                          {(item.effects || []).map((eff, effIdx) => (
                            <span
                              key={eff.id || effIdx}
                              className="text-[11px] px-1.5 py-0.5 rounded bg-[#C9A84C]/25 text-[#3D2012] font-semibold"
                            >
                              {formatEffectBadge(eff)}
                            </span>
                          ))}
                          {item.twoHanded && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-200/90 text-amber-900 font-semibold">
                              Двуручное
                            </span>
                          )}
                          {item.isShield && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded bg-sky-100 text-sky-900 font-semibold">
                              Щит
                            </span>
                          )}
                          {item.rarity && (
                            <span className="text-[10px] px-1 py-0.2 rounded bg-purple-100 text-purple-900 font-medium">
                              {item.rarity}
                            </span>
                          )}
                          {charProfText && (slotId === 'armor' || slotId === 'mainHand' || slotId === 'offHand') && (() => {
                            let proficient = true;
                            if (slotId === 'armor') {
                              proficient = isProficientWithArmor(item.name, armorCategoryByName.get(item.name), charProfText, false);
                            } else if (item.isShield) {
                              proficient = isProficientWithArmor(item.name, 'Щит', charProfText, true);
                            } else {
                              const wDef = findWeaponByName(item.name);
                              if (wDef) {
                                proficient = isProficientWithWeapon(wDef, charProfText);
                              }
                            }
                            return !proficient ? (
                              <span
                                className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 font-medium"
                                title="У персонажа нет владения этим предметом (проверьте раздел «Владения»)"
                              >
                                <WarningSignIcon size={11} className="inline-block mr-1 align-[-1px]" />
                                Нет владения
                              </span>
                            ) : null;
                          })()}
                          {slotId === 'offHand' && (() => {
                            const wDef = findWeaponByName(item.name);
                            if (!wDef) return null;
                            const isLight = wDef.properties.some(p => /легкое|light/i.test(p));
                            const hasDW = hasDualWielderFeat(char);
                            const isLance = wDef.specialGrip === 'lance';
                            return (
                              <>
                                {isLance && (
                                  <span
                                    className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 font-medium"
                                    title="Длинное копье требует двух рук, если персонаж не верхом на скакуне"
                                  >
                                    Только верхом
                                  </span>
                                )}
                                {!isLight && !hasDW && !item.isShield && (
                                  <span
                                    className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 font-medium"
                                    title="Оружие без свойства «Лёгкое»: для боя двумя руками требуется черта «Обоерукий»"
                                  >
                                    <WarningSignIcon size={11} className="inline-block mr-1 align-[-1px]" />
                                    Требуется «Обоерукий»
                                  </span>
                                )}
                              </>
                            );
                          })()}
                        </div>
                        {item.description && (
                          <p className="text-xs text-[#6B3A2A] mt-0.5 line-clamp-2">
                            {item.description}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectEquip(item)}
                        disabled={isCurrent}
                        className={`px-3 py-1.5 rounded text-xs font-semibold transition-all whitespace-nowrap ${
                          isCurrent
                            ? 'bg-[#C9A84C]/30 text-[#8B6914] cursor-default'
                            : 'parchment-btn hover:brightness-105 active:scale-95'
                        }`}
                      >
                        {isCurrent ? 'Надето' : 'Экипировать'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Custom Item Form */}
        {activeTab === 'custom' && (
          <form onSubmit={handleCreateCustom} className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5 custom-scrollbar">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#3D2012] mb-1">
                  Название предмета *
                </label>
                <input
                  type="text"
                  required
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder={`например: ${slotConfig.name} Драконьего Взора`}
                  className="parchment-input-boxed w-full text-xs py-1.5 px-3 rounded"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#3D2012] mb-1">
                  Редкость
                </label>
                <select
                  value={customRarity}
                  onChange={(e) => setCustomRarity(e.target.value)}
                  className="parchment-select w-full text-xs py-1.5 px-2 rounded"
                >
                  {ITEM_RARITIES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#3D2012] mb-1">
                  Описание и свойства (опционально)
                </label>
                <textarea
                  value={customDesc}
                  onChange={(e) => setCustomDesc(e.target.value)}
                  rows={2}
                  placeholder="например: Кованый эльфийскими мастерами в огне горного пламени..."
                  className="parchment-textarea w-full text-xs py-1.5 px-3 rounded"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#3D2012] mb-1">
                  Вес (фнт.)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={customWeight}
                  onChange={(e) => setCustomWeight(e.target.value)}
                  placeholder="напр. 2"
                  className="parchment-input-boxed w-full text-xs py-1.5 px-3 rounded"
                />
              </div>
            </div>

            {slotId === 'mainHand' && (
              <div className="pt-0.5">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={customTwoHanded}
                  onClick={() => setCustomTwoHanded(prev => !prev)}
                  className="flex items-center gap-2 cursor-pointer text-xs font-medium text-[#3D2012] text-left"
                >
                  <span
                    className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] font-bold transition-colors shrink-0 ${
                      customTwoHanded
                        ? 'bg-[#8B4513] border-[#5C341F] text-[#FFE58F]'
                        : 'bg-[#FBF0DC] border-[#C9A84C] text-transparent'
                    }`}
                  >
                    ✓
                  </span>
                  <span>Двуручное оружие (автоматически блокирует вторую руку)</span>
                </button>
              </div>
            )}

            {slotId === 'offHand' && (
              <div className="pt-0.5">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={customIsShield}
                  onClick={() => setCustomIsShield(prev => !prev)}
                  className="flex items-center gap-2 cursor-pointer text-xs font-medium text-[#3D2012] text-left"
                >
                  <span
                    className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] font-bold transition-colors shrink-0 ${
                      customIsShield
                        ? 'bg-[#8B4513] border-[#5C341F] text-[#FFE58F]'
                        : 'bg-[#FBF0DC] border-[#C9A84C] text-transparent'
                    }`}
                  >
                    ✓
                  </span>
                  <span>Считается щитом (+2 КД по правилам 5e)</span>
                </button>
              </div>
            )}

            {/* Dynamic Effects Builder */}
            <div className="pt-2 border-t border-[#C9A84C]/40">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h4 className="text-xs font-bold text-[#3D2012] uppercase tracking-wider flex items-center gap-1.5">
                    <SparklesDndIcon size={14} />
                    <span>Магические эффекты и свойства ({customEffects.length})</span>
                  </h4>
                  <p className="text-[11px] text-[#8B6914]">
                    Добавляйте любые бонусы или штрафы (+/-), а также уникальные умения
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddEffect}
                  className="parchment-btn text-xs px-2.5 py-1 rounded flex items-center gap-1 font-semibold"
                >
                  <span>+</span>
                  <span>Добавить эффект</span>
                </button>
              </div>

              {customEffects.length === 0 ? (
                <div className="py-4 px-3 text-center rounded border border-dashed border-[#C9A84C]/50 bg-[#FBF0DC]/40 text-xs text-[#8B6914] italic">
                  У предмета пока нет магических эффектов. Нажмите «+ Добавить эффект», чтобы наделить его силой.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {customEffects.map((eff, index) => {
                    const effTypeConfig = EFFECT_TYPES.find((t) => t.id === eff.type) || EFFECT_TYPES[0];
                    return (
                      <div
                        key={eff.id || index}
                        className="p-2.5 rounded-lg border border-[#C9A84C]/50 bg-[#FBF0DC]/90 flex flex-col gap-2 shadow-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-[#8B6914] uppercase">
                            Эффект #{index + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveEffect(index)}
                            className="parchment-remove-btn w-6 h-6 rounded-full flex items-center justify-center text-xs"
                            title="Удалить этот эффект"
                          >
                            ✕
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          {/* Effect Type Select */}
                          <div className={hasAbilityTarget(eff.type) ? 'sm:col-span-4' : 'sm:col-span-5'}>
                            <label className="block text-[10px] font-semibold text-[#6B3A2A] mb-0.5">
                              Эффект:
                            </label>
                            <select
                              value={eff.type}
                              onChange={(e) => {
                                const newType = e.target.value as ItemEffectType;
                                handleUpdateEffect(index, {
                                  type: newType,
                                  value: newType === 'customTrait' ? '' : 1,
                                  targetAbility: hasAbilityTarget(newType) ? 'СИЛ' : undefined,
                                });
                              }}
                              className="parchment-select w-full text-xs py-1 px-2 rounded"
                            >
                              {EFFECT_TYPES.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Specific sub-selector for Ability Score */}
                          {hasAbilityTarget(eff.type) && (
                            <div className="sm:col-span-3">
                              <label className="block text-[10px] font-semibold text-[#6B3A2A] mb-0.5">
                                Характеристика:
                              </label>
                              <select
                                value={eff.targetAbility || 'СИЛ'}
                                onChange={(e) =>
                                  handleUpdateEffect(index, {
                                    targetAbility: e.target.value as ItemAbilityKey,
                                  })
                                }
                                className="parchment-select w-full text-xs py-1 px-2 rounded"
                              >
                                {ABILITY_NAMES.map((ab) => (
                                  <option key={ab} value={ab}>
                                    {ab} ({ABILITY_FULL[ab]})
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}

                          {/* Specific input for customTrait Name */}
                          {eff.type === 'customTrait' && (
                            <div className="sm:col-span-4">
                              <label className="block text-[10px] font-semibold text-[#6B3A2A] mb-0.5">
                                Название свойства:
                              </label>
                              <input
                                type="text"
                                value={eff.customName || ''}
                                onChange={(e) =>
                                  handleUpdateEffect(index, { customName: e.target.value })
                                }
                                placeholder="например: Дар Дракона"
                                className="parchment-input-boxed w-full text-xs py-1 px-2 rounded"
                              />
                            </div>
                          )}

                          {/* Value Input */}
                          <div
                            className={
                              hasAbilityTarget(eff.type)
                                ? 'sm:col-span-2'
                                : eff.type === 'customTrait'
                                ? 'sm:col-span-3'
                                : 'sm:col-span-3'
                            }
                          >
                            <label className="block text-[10px] font-semibold text-[#6B3A2A] mb-0.5">
                              Значение:
                            </label>
                            {eff.type === 'customTrait' ? (
                              <input
                                type="text"
                                value={eff.value?.toString() || ''}
                                onChange={(e) =>
                                  handleUpdateEffect(index, { value: e.target.value })
                                }
                                placeholder="напр: 1/день"
                                className="parchment-input-boxed w-full text-xs py-1 px-2 rounded"
                              />
                            ) : (
                              <input
                                type="text"
                                inputMode="numeric"
                                value={eff.value === undefined ? '' : String(eff.value)}
                                onChange={(e) => {
                                  const raw = e.target.value.trim();
                                  if (raw === '' || raw === '-' || raw === '+') {
                                    handleUpdateEffect(index, { value: raw });
                                  } else if (/^[+-]?\d+$/.test(raw)) {
                                    handleUpdateEffect(index, { value: parseInt(raw, 10) });
                                  }
                                }}
                                placeholder={effTypeConfig.placeholder}
                                className="parchment-input-boxed w-full text-xs py-1 px-2 rounded font-bold text-center"
                              />
                            )}
                          </div>

                          {/* Description Input (Optional) */}
                          <div
                            className={
                              hasAbilityTarget(eff.type) ? 'sm:col-span-3' : 'sm:col-span-4'
                            }
                          >
                            <label className="block text-[10px] font-semibold text-[#6B3A2A] mb-0.5">
                              Описание (опционально):
                            </label>
                            <input
                              type="text"
                              value={eff.description || ''}
                              onChange={(e) =>
                                handleUpdateEffect(index, { description: e.target.value })
                              }
                              placeholder="краткая заметка"
                              className="parchment-input-boxed w-full text-xs py-1 px-2 rounded text-[11px]"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#C9A84C]/30 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="parchment-btn-secondary px-3 py-1.5 text-xs rounded"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="parchment-btn px-4 py-1.5 text-xs rounded font-semibold flex items-center gap-1.5"
              >
                <SparklesDndIcon size={14} />
                <span>{editingCustomId ? 'Сохранить и экипировать' : 'Создать и экипировать'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Footer */}
        <div className="px-5 py-2.5 bg-[#EFE3CD]/60 border-t border-[#C9A84C]/30 flex items-center justify-between text-xs text-[#8B6914]">
          <span>Слот: {slotConfig.name}</span>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold text-[#8B4513] hover:underline"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
