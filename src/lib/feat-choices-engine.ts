import {
  ALL_SKILLS,
  ABILITY_FULL,
  type AbilityName,
  type TraitItem,
} from '@/lib/dnd-types';
import {
  getFeatAbilityBonusFromFeat,
  type FeatAbilityBonusConfig,
} from '@/lib/feat-bonus-engine';
import type { CompendiumFeat } from '@/data/compendium/feats';
import { DND_COMPENDIUM_SPELLS } from '@/data/compendium/spells/index';
import { DND_WEAPONS } from '@/data/dnd-weapons';
import {
  ALL_ARTISAN_TOOLS,
  MUSICAL_INSTRUMENTS,
  GAMING_SETS,
  ALL_DND_LANGUAGES,
  FIGHTING_STYLES,
  getFightingStylesForClass,
} from '@/components/wizard/wizard-helpers';
import {
  BATTLE_MASTER_MANEUVERS,
  METAMAGIC_OPTIONS,
} from '@/components/levelup/level-up-choices';
import { WARLOCK_INVOCATIONS } from '@/data/compendium/warlock-choices';

export const EXTRA_GENERAL_TOOLS: string[] = [
  'Воровские инструменты',
  'Набор для грима',
  'Набор для фальсификации',
  'Набор отравителя',
  'Набор травника',
  'Инструменты навигатора',
];

export const ALL_FEAT_TOOLS: string[] = [
  ...ALL_ARTISAN_TOOLS,
  ...EXTRA_GENERAL_TOOLS,
  ...MUSICAL_INSTRUMENTS,
  ...GAMING_SETS,
];

export const ALL_WEAPON_NAMES: string[] = DND_WEAPONS.map(w => w.name);

export const ELEMENTAL_DAMAGE_OPTIONS: FeatOptionItem[] = [
  { id: 'Звук', name: 'Звук', description: 'Заклинания игнорируют сопротивление звуку; «1» на костях урона считается как «2».' },
  { id: 'Кислота', name: 'Кислота', description: 'Заклинания игнорируют сопротивление кислоте; «1» на костях урона считается как «2».' },
  { id: 'Огонь', name: 'Огонь', description: 'Заклинания игнорируют сопротивление огню; «1» на костях урона считается как «2».' },
  { id: 'Холод', name: 'Холод', description: 'Заклинания игнорируют сопротивление холоду; «1» на костях урона считается как «2».' },
  { id: 'Электричество', name: 'Электричество', description: 'Заклинания игнорируют сопротивление электричеству; «1» на костях урона считается как «2».' },
];

export const GIANT_STRIKE_OPTIONS: FeatOptionItem[] = [
  { id: 'hill', name: 'Холмовой удар', description: '+1к6 урона того же типа; спасбросок Силы или сбивание с ног.' },
  { id: 'stone', name: 'Каменный удар', description: '+1к6 урона силовым полем; спасбросок Силы или отталкивание на 10 фт.' },
  { id: 'frost', name: 'Ледяной удар', description: '+1к6 урона холодом; спасбросок Телосложения или скорость 0 до вашего хода.' },
  { id: 'fire', name: 'Огненный удар', description: 'Дополнительно +1к10 урона огнём при попадании.' },
  { id: 'cloud', name: 'Облачный удар', description: '+1к4 урона звуком; спасбросок Мудрости или вы невидимы для цели.' },
  { id: 'storm', name: 'Штормовой удар', description: '+1к6 урона электричеством; спасбросок Телосложения или помеха на атаки цели.' },
];

const CLASS_CASTING_ABILITY: Record<string, AbilityName> = {
  Бард: 'ХАР',
  Волшебник: 'ИНТ',
  Друид: 'МДР',
  Жрец: 'МДР',
  Изобретатель: 'ИНТ',
  Колдун: 'ХАР',
  Чародей: 'ХАР',
};

const MAGIC_INITIATE_CLASSES: FeatOptionItem[] = [
  { id: 'Бард', name: 'Бард', meta: 'Базовая хар-ка: ХАР' },
  { id: 'Волшебник', name: 'Волшебник', meta: 'Базовая хар-ка: ИНТ' },
  { id: 'Друид', name: 'Друид', meta: 'Базовая хар-ка: МДР' },
  { id: 'Жрец', name: 'Жрец', meta: 'Базовая хар-ка: МДР' },
  { id: 'Колдун', name: 'Колдун', meta: 'Базовая хар-ка: ХАР' },
  { id: 'Чародей', name: 'Чародей', meta: 'Базовая хар-ка: ХАР' },
];

const SPELL_SNIPER_CLASSES: FeatOptionItem[] = [
  { id: 'Волшебник', name: 'Волшебник', meta: 'Базовая хар-ка: ИНТ' },
  { id: 'Друид', name: 'Друид', meta: 'Базовая хар-ка: МДР' },
  { id: 'Колдун', name: 'Колдун', meta: 'Базовая хар-ка: ХАР' },
  { id: 'Чародей', name: 'Чародей', meta: 'Базовая хар-ка: ХАР' },
];

const HIGH_SORCERY_MOONS: Record<string, { name: string; meta: string; spells: string[] }> = {
  nuitari: {
    name: 'Чёрная луна Нуитари',
    meta: 'Некромантия и тёмная магия',
    spells: ['Диссонирующий шёпот', 'Псевдожизнь', 'Сглаз', 'Луч болезни'],
  },
  lunitari: {
    name: 'Красная луна Лунитари',
    meta: 'Иллюзия и проворство',
    spells: ['Сверкающие брызги', 'Маскировка', 'Падение пёрышком', 'Скороход'],
  },
  solinari: {
    name: 'Белая луна Солинари',
    meta: 'Ограждение и прорицание',
    spells: ['Понимание языков', 'Обнаружение зла и добра', 'Защита от зла и добра', 'Щит'],
  },
};

const STRIXHAVEN_COLLEGES: Record<string, { name: string; meta: string; cantrips: string[]; classes: string[] }> = {
  lorehold: {
    name: 'Лорхолд',
    meta: 'Жрец / Волшебник',
    cantrips: ['Свет', 'Священное пламя', 'Чудотворство'],
    classes: ['Жрец', 'Волшебник'],
  },
  prismari: {
    name: 'Призмари',
    meta: 'Бард / Чародей',
    cantrips: ['Огненный снаряд', 'Фокусы', 'Луч холода'],
    classes: ['Бард', 'Чародей'],
  },
  quandrix: {
    name: 'Квандрикс',
    meta: 'Друид / Волшебник',
    cantrips: ['Искусство друидов', 'Указание', 'Волшебная рука'],
    classes: ['Друид', 'Волшебник'],
  },
  silverquill: {
    name: 'Сильверквилл',
    meta: 'Бард / Жрец',
    cantrips: ['Священное пламя', 'Чудотворство', 'Злая насмешка'],
    classes: ['Бард', 'Жрец'],
  },
  witherbloom: {
    name: 'Визерблум',
    meta: 'Друид / Волшебник',
    cantrips: ['Леденящее прикосновение', 'Искусство друидов', 'Уход за умирающим'],
    classes: ['Друид', 'Волшебник'],
  },
};

const DIVINELY_FAVORED_ALIGNMENTS: Record<string, { name: string; meta: string; spellClass: string }> = {
  good: { name: 'Доброе', meta: 'Заклинание 1 кр. Жреца', spellClass: 'Жрец' },
  neutral: { name: 'Нейтральное', meta: 'Заклинание 1 кр. Друида', spellClass: 'Друид' },
  evil: { name: 'Злое', meta: 'Заклинание 1 кр. Колдуна', spellClass: 'Колдун' },
};

const OUTER_PLANES: Record<string, { name: string; resistance: string; cantrip: string }> = {
  chaotic: { name: 'Хаотичный Внешний план', resistance: 'Яд', cantrip: 'Малая иллюзия' },
  evil: { name: 'Злой Внешний план', resistance: 'Некротическая энергия', cantrip: 'Леденящее прикосновение' },
  good: { name: 'Добрый Внешний план', resistance: 'Излучение', cantrip: 'Священное пламя' },
  lawful: { name: 'Законный Внешний план', resistance: 'Силовое поле', cantrip: 'Указание' },
  outlands: { name: 'Внешние земли', resistance: 'Психическая энергия', cantrip: 'Волшебная рука' },
};

export const RUNE_SHAPER_RUNES: { id: string; name: string; spell: string }[] = [
  { id: 'enemy', name: 'Враг', spell: 'Маскировка' },
  { id: 'mountain', name: 'Гора', spell: 'Опутывание' },
  { id: 'dragon', name: 'Дракон', spell: 'Цветной шарик' },
  { id: 'friend', name: 'Друг', spell: 'Разговор с животными' },
  { id: 'fire', name: 'Огонь', spell: 'Огненные ладони' },
  { id: 'cloud', name: 'Облако', spell: 'Туманное облако' },
  { id: 'stone', name: 'Камень', spell: 'Убежище' },
  { id: 'king', name: 'Король', spell: 'Приказ' },
  { id: 'journey', name: 'Путешествие', spell: 'Скороход' },
  { id: 'death', name: 'Смерть', spell: 'Нанесение ран' },
  { id: 'hill', name: 'Холм', spell: 'Чудо-ягоды' },
  { id: 'frost', name: 'Холод', spell: 'Доспех Агатиса' },
  { id: 'storm', name: 'Шторм', spell: 'Волна грома' },
];

export interface FeatOptionItem {
  id: string;
  name: string;
  description?: string;
  meta?: string;
  prerequisite?: string;
}

export interface FeatChoiceSelections {
  abilityBonus?: AbilityName | null;
  spellcastingAbility?: AbilityName | null;
  primaryOptionId?: string | null;
  skills?: string[];
  expertise?: string[];
  tools?: string[];
  languages?: string[];
  weapons?: string[];
  maneuvers?: string[];
  metamagic?: string[];
  invocations?: string[];
  runes?: string[];
  cantrips?: string[];
  spells?: { name: string; level: number }[];
}

export interface FeatChoicesConfig {
  featId: string;
  abilityBonus: FeatAbilityBonusConfig | null;
  grantsSavingThrowProficiency?: boolean;
  spellcastingAbilityOptions?: AbilityName[];
  primaryOption?: {
    kind:
      | 'class'
      | 'damage-type'
      | 'fighting-style'
      | 'giant-strike'
      | 'moon'
      | 'college'
      | 'alignment'
      | 'outer-plane';
    label: string;
    options: FeatOptionItem[];
  };
  skillOrToolPool?: { count: number; label: string };
  skillChoice?: { count: number; allowedSkills?: string[]; label: string };
  expertiseChoice?: { count: number; label: string };
  toolChoice?: { count: number; artisanOnly?: boolean; label: string };
  languageChoice?: { count: number; label: string };
  weaponChoice?: { count: number; label: string };
  maneuverChoice?: { count: number; label: string };
  metamagicChoice?: { count: number; label: string };
  invocationChoice?: { count: number; label: string };
  runeChoice?: {
    count: number;
    label: string;
    options: { id: string; name: string; spell: string }[];
  };
  cantripChoice?: {
    count: number;
    label: string;
    allowedNames?: string[];
    classes?: string[];
    attackRollOnly?: boolean;
    dependsOnPrimaryOption?: boolean;
  };
  spellChoice?: {
    count: number;
    level: number;
    label: string;
    allowedNames?: string[];
    classes?: string[];
    schools?: string[];
    ritualOnly?: boolean;
    dependsOnPrimaryOption?: boolean;
  };
  autoGrants?: {
    cantrips?: string[];
    spells?: { name: string; level: number }[];
    languages?: string[];
    proficiencies?: string[];
  };
  hasInteractiveChoices: boolean;
  cardBadgeText?: string;
}

const SPELLCASTING_MENTAL_ABILITIES: AbilityName[] = ['ИНТ', 'МДР', 'ХАР'];

export function getFeatChoicesConfig(
  feat: CompendiumFeat | null | undefined,
  context?: { level?: number; isWarlock?: boolean }
): FeatChoicesConfig | null {
  if (!feat) return null;
  const abilityBonus = getFeatAbilityBonusFromFeat(feat);
  const id = feat.id;

  const base: FeatChoicesConfig = {
    featId: id,
    abilityBonus,
    hasInteractiveChoices: Boolean(abilityBonus?.isChoice),
  };

  switch (id) {
    case 'resilient':
      base.grantsSavingThrowProficiency = true;
      base.hasInteractiveChoices = true;
      break;
    case 'skilled':
      base.skillOrToolPool = { count: 3, label: 'Выберите 3 владения (навыки или инструменты)' };
      base.cardBadgeText = '3 навыка/инстр.';
      base.hasInteractiveChoices = true;
      break;
    case 'skill-expert':
      base.skillChoice = { count: 1, label: 'Выберите 1 навык для владения' };
      base.expertiseChoice = { count: 1, label: 'Выберите 1 навык (из известных) для компетентности' };
      base.hasInteractiveChoices = true;
      break;
    case 'prodigy':
      base.skillChoice = { count: 1, label: 'Владение навыком (1)' };
      base.toolChoice = { count: 1, artisanOnly: false, label: 'Владение инструментом (1)' };
      base.languageChoice = { count: 1, label: 'Дополнительный язык (1)' };
      base.expertiseChoice = { count: 1, label: 'Компетентность в навыке (1)' };
      base.cardBadgeText = 'Навык + компет.';
      base.hasInteractiveChoices = true;
      break;
    case 'linguist':
      base.languageChoice = { count: 3, label: 'Выберите 3 языка' };
      base.hasInteractiveChoices = true;
      break;
    case 'squat-nimbleness':
      base.skillChoice = {
        count: 1,
        allowedSkills: ['Акробатика', 'Атлетика'],
        label: 'Выберите навык (Акробатика или Атлетика)',
      };
      base.hasInteractiveChoices = true;
      break;
    case 'weapon-master':
      base.weaponChoice = { count: 4, label: 'Выберите 4 вида простого или воинского оружия' };
      base.hasInteractiveChoices = true;
      break;
    case 'elemental-adept':
      base.primaryOption = {
        kind: 'damage-type',
        label: 'Выберите вид стихийного урона',
        options: ELEMENTAL_DAMAGE_OPTIONS,
      };
      base.cardBadgeText = 'Вид урона';
      base.hasInteractiveChoices = true;
      break;
    case 'fighting-initiate':
      base.primaryOption = {
        kind: 'fighting-style',
        label: 'Выберите боевой стиль воина',
        options: getFightingStylesForClass('fighter').map(fs => ({
          id: fs.id,
          name: fs.name,
          description: fs.description,
        })),
      };
      base.cardBadgeText = 'Боевой стиль';
      base.hasInteractiveChoices = true;
      break;
    case 'martial-adept':
      base.maneuverChoice = {
        count: 2,
        label: 'Выберите 2 приёма Мастера боевых искусств',
      };
      base.cardBadgeText = '2 приёма';
      base.hasInteractiveChoices = true;
      break;
    case 'metamagic-adept':
      base.metamagicChoice = {
        count: 2,
        label: 'Выберите 2 варианта метамагии чародея',
      };
      base.cardBadgeText = '2 метамагии';
      base.hasInteractiveChoices = true;
      break;
    case 'eldritch-adept':
      base.invocationChoice = {
        count: 1,
        label: 'Выберите 1 таинственное воззвание колдуна',
      };
      base.spellcastingAbilityOptions = [...SPELLCASTING_MENTAL_ABILITIES];
      base.cardBadgeText = 'Воззвание';
      base.hasInteractiveChoices = true;
      break;
    case 'strike-of-the-giants':
      base.primaryOption = {
        kind: 'giant-strike',
        label: 'Выберите преимущество силы великана',
        options: GIANT_STRIKE_OPTIONS,
      };
      base.cardBadgeText = 'Удар великана';
      base.hasInteractiveChoices = true;
      break;
    case 'fey-touched':
      base.autoGrants = { spells: [{ name: 'Туманный шаг', level: 2 }] };
      base.spellChoice = {
        count: 1,
        level: 1,
        schools: ['Прорицание', 'Очарование'],
        label: 'Выберите 1 заклинание 1-го круга (Прорицание или Очарование)',
      };
      base.hasInteractiveChoices = true;
      break;
    case 'shadow-touched':
      base.autoGrants = { spells: [{ name: 'Невидимость', level: 2 }] };
      base.spellChoice = {
        count: 1,
        level: 1,
        schools: ['Иллюзия', 'Некромантия'],
        label: 'Выберите 1 заклинание 1-го круга (Иллюзия или Некромантия)',
      };
      base.hasInteractiveChoices = true;
      break;
    case 'magic-initiate':
      base.primaryOption = {
        kind: 'class',
        label: 'Выберите класс заклинаний',
        options: MAGIC_INITIATE_CLASSES,
      };
      base.cantripChoice = {
        count: 2,
        dependsOnPrimaryOption: true,
        label: 'Выберите 2 заговора выбранного класса',
      };
      base.spellChoice = {
        count: 1,
        level: 1,
        dependsOnPrimaryOption: true,
        label: 'Выберите 1 заклинание 1-го круга выбранного класса',
      };
      base.cardBadgeText = '2 заг. + 1 закл.';
      base.hasInteractiveChoices = true;
      break;
    case 'artificer-initiate':
      base.cantripChoice = {
        count: 1,
        classes: ['Изобретатель'],
        label: 'Выберите 1 заговор изобретателя',
      };
      base.spellChoice = {
        count: 1,
        level: 1,
        classes: ['Изобретатель'],
        label: 'Выберите 1 заклинание 1-го круга изобретателя',
      };
      base.toolChoice = {
        count: 1,
        artisanOnly: true,
        label: 'Выберите 1 ремесленный инструмент',
      };
      base.cardBadgeText = 'Закл. + инстр.';
      base.hasInteractiveChoices = true;
      break;
    case 'ritual-caster':
      base.primaryOption = {
        kind: 'class',
        label: 'Выберите класс ритуальной книги',
        options: MAGIC_INITIATE_CLASSES,
      };
      base.spellChoice = {
        count: 2,
        level: 1,
        ritualOnly: true,
        dependsOnPrimaryOption: true,
        label: 'Выберите 2 ритуала 1-го круга выбранного класса',
      };
      base.cardBadgeText = '2 ритуала';
      base.hasInteractiveChoices = true;
      break;
    case 'spell-sniper':
      base.primaryOption = {
        kind: 'class',
        label: 'Выберите класс для атакующего заговора',
        options: SPELL_SNIPER_CLASSES,
      };
      base.cantripChoice = {
        count: 1,
        attackRollOnly: true,
        dependsOnPrimaryOption: true,
        label: 'Выберите 1 заговор, требующий броска атаки',
      };
      base.cardBadgeText = '1 заговор';
      base.hasInteractiveChoices = true;
      break;
    case 'wood-elf-magic':
      base.cantripChoice = {
        count: 1,
        classes: ['Друид'],
        label: 'Выберите 1 заговор друида',
      };
      base.autoGrants = {
        spells: [
          { name: 'Скороход', level: 1 },
          { name: 'Бесследное передвижение', level: 2 },
        ],
      };
      base.cardBadgeText = '1 заговор + 2 закл.';
      base.hasInteractiveChoices = true;
      break;
    case 'aberrant-dragonmark':
      base.cantripChoice = {
        count: 1,
        classes: ['Чародей'],
        label: 'Выберите 1 заговор чародея',
      };
      base.spellChoice = {
        count: 1,
        level: 1,
        classes: ['Чародей'],
        label: 'Выберите 1 заклинание 1-го круга чародея',
      };
      base.hasInteractiveChoices = true;
      break;
    case 'adept-of-the-white-robes':
      base.spellChoice = {
        count: 1,
        level: 2,
        schools: ['Ограждение', 'Прорицание'],
        label: 'Выберите 1 заклинание 2-го круга (Ограждение или Прорицание)',
      };
      base.cardBadgeText = '1 закл. 2 кр.';
      base.hasInteractiveChoices = true;
      break;
    case 'adept-of-the-red-robes':
      base.spellChoice = {
        count: 1,
        level: 2,
        schools: ['Иллюзия', 'Преобразование'],
        label: 'Выберите 1 заклинание 2-го круга (Иллюзия или Преобразование)',
      };
      base.cardBadgeText = '1 закл. 2 кр.';
      base.hasInteractiveChoices = true;
      break;
    case 'adept-of-the-black-robes':
      base.spellChoice = {
        count: 1,
        level: 2,
        schools: ['Очарование', 'Некромантия'],
        label: 'Выберите 1 заклинание 2-го круга (Очарование или Некромантия)',
      };
      base.cardBadgeText = '1 закл. 2 кр.';
      base.hasInteractiveChoices = true;
      break;
    case 'initiate-of-high-sorcery':
      base.primaryOption = {
        kind: 'moon',
        label: 'Выберите луну Кринна',
        options: Object.entries(HIGH_SORCERY_MOONS).map(([k, v]) => ({
          id: k,
          name: v.name,
          meta: v.meta,
        })),
      };
      base.spellcastingAbilityOptions = [...SPELLCASTING_MENTAL_ABILITIES];
      base.cantripChoice = {
        count: 1,
        classes: ['Волшебник'],
        label: 'Выберите 1 заговор волшебника',
      };
      base.spellChoice = {
        count: 2,
        level: 1,
        dependsOnPrimaryOption: true,
        label: 'Выберите 2 заклинания 1-го круга выбранной луны',
      };
      base.cardBadgeText = 'Луна + закл.';
      base.hasInteractiveChoices = true;
      break;
    case 'strixhaven-initiate':
      base.primaryOption = {
        kind: 'college',
        label: 'Выберите факультет Стриксхейвена',
        options: Object.entries(STRIXHAVEN_COLLEGES).map(([k, v]) => ({
          id: k,
          name: v.name,
          meta: v.meta,
        })),
      };
      base.spellcastingAbilityOptions = [...SPELLCASTING_MENTAL_ABILITIES];
      base.cantripChoice = {
        count: 2,
        dependsOnPrimaryOption: true,
        label: 'Выберите 2 заговора факультета',
      };
      base.spellChoice = {
        count: 1,
        level: 1,
        dependsOnPrimaryOption: true,
        label: 'Выберите 1 заклинание 1-го круга факультета',
      };
      base.cardBadgeText = 'Факультет + закл.';
      base.hasInteractiveChoices = true;
      break;
    case 'divinely-favored':
      base.primaryOption = {
        kind: 'alignment',
        label: 'Выберите мировоззрение для списка заклинаний',
        options: Object.entries(DIVINELY_FAVORED_ALIGNMENTS).map(([k, v]) => ({
          id: k,
          name: v.name,
          meta: v.meta,
        })),
      };
      base.spellcastingAbilityOptions = [...SPELLCASTING_MENTAL_ABILITIES];
      base.cantripChoice = {
        count: 1,
        classes: ['Жрец'],
        label: 'Выберите 1 заговор жреца',
      };
      base.spellChoice = {
        count: 1,
        level: 1,
        dependsOnPrimaryOption: true,
        label: 'Выберите 1 заклинание 1-го круга по мировоззрению',
      };
      base.autoGrants = { spells: [{ name: 'Гадание', level: 2 }] };
      base.cardBadgeText = 'Заклинания';
      base.hasInteractiveChoices = true;
      break;
    case 'scion-of-the-outer-planes':
      base.primaryOption = {
        kind: 'outer-plane',
        label: 'Выберите Внешний план',
        options: Object.entries(OUTER_PLANES).map(([k, v]) => ({
          id: k,
          name: v.name,
          description: `Сопротивление: ${v.resistance}; заговор: ${v.cantrip}`,
        })),
      };
      base.spellcastingAbilityOptions = [...SPELLCASTING_MENTAL_ABILITIES];
      base.cardBadgeText = 'Внешний план';
      base.hasInteractiveChoices = true;
      break;
    case 'rune-shaper': {
      const level = context?.level ?? 1;
      const profBonus = Math.floor((Math.max(1, level) - 1) / 4) + 2;
      const runeCount = Math.max(1, Math.floor(profBonus / 2));
      base.spellcastingAbilityOptions = [...SPELLCASTING_MENTAL_ABILITIES];
      base.runeChoice = {
        count: runeCount,
        label: `Выберите руны великанов (${runeCount} шт., ½ бонуса мастерства)`,
        options: RUNE_SHAPER_RUNES,
      };
      base.autoGrants = { spells: [{ name: 'Понимание языков', level: 1 }] };
      base.cardBadgeText = 'Руны';
      base.hasInteractiveChoices = true;
      break;
    }
    // Auto-only grants (no extra choices besides optional half-feat ability bonus)
    case 'telekinetic':
      base.autoGrants = { cantrips: ['Волшебная рука'] };
      break;
    case 'telepathic':
      base.autoGrants = { spells: [{ name: 'Обнаружение мыслей', level: 2 }] };
      break;
    case 'fey-teleportation':
      base.autoGrants = {
        spells: [{ name: 'Туманный шаг', level: 2 }],
        languages: ['Сильван'],
      };
      break;
    case 'outlands-envoy':
      base.autoGrants = {
        spells: [
          { name: 'Туманный шаг', level: 2 },
          { name: 'Языки', level: 3 },
        ],
      };
      break;
    case 'drow-high-magic':
      base.autoGrants = {
        spells: [
          { name: 'Обнаружение магии', level: 1 },
          { name: 'Левитация', level: 2 },
          { name: 'Рассеивание магии', level: 3 },
        ],
      };
      break;
    case 'svirfneblin-magic':
      base.autoGrants = {
        spells: [
          { name: 'Маскировка', level: 1 },
          { name: 'Размытый образ', level: 2 },
          { name: 'Глухота/слепота', level: 2 },
          { name: 'Необнаружимость', level: 3 },
        ],
      };
      break;
    case 'gift-of-metallic-dragon':
      base.autoGrants = { spells: [{ name: 'Лечение ран', level: 1 }] };
      break;
    case 'cartomancer':
      base.autoGrants = { cantrips: ['Фокусы'] };
      break;
    case 'chef':
      base.autoGrants = { proficiencies: ['Инструменты повара'] };
      break;
    case 'poisoner':
      base.autoGrants = { proficiencies: ['Набор отравителя'] };
      break;
    case 'lightly-armored':
      base.autoGrants = { proficiencies: ['Лёгкие доспехи'] };
      break;
    case 'moderately-armored':
      base.autoGrants = { proficiencies: ['Средние доспехи', 'Щиты'] };
      break;
    case 'heavily-armored':
      base.autoGrants = { proficiencies: ['Тяжёлые доспехи'] };
      break;
    case 'gunner':
      base.autoGrants = { proficiencies: ['Огнестрельное оружие'] };
      break;
    default:
      break;
  }

  return base;
}

export function createInitialFeatSelections(
  config: FeatChoicesConfig | null | undefined
): FeatChoiceSelections {
  if (!config) return {};
  return {
    abilityBonus:
      config.abilityBonus && !config.abilityBonus.isChoice
        ? config.abilityBonus.options[0] ?? null
        : null,
    spellcastingAbility: null,
    primaryOptionId: null,
    skills: [],
    expertise: [],
    tools: [],
    languages: [],
    weapons: [],
    maneuvers: [],
    metamagic: [],
    invocations: [],
    runes: [],
    cantrips: [],
    spells: [],
  };
}

const ATTACK_ROLL_CANTRIP_RE =
  /рукопашную атаку заклинанием|дальнобойную атаку заклинанием|бросок дальнобойной атаки заклинанием|бросок рукопашной атаки заклинанием|бросок атаки заклинанием/i;

export function getFeatSpellCandidates(
  config: FeatChoicesConfig,
  selections: FeatChoiceSelections
): {
  cantrips: { name: string; school: string; classes: string[] }[];
  spells: { name: string; level: number; school: string; classes: string[]; ritual?: boolean }[];
} {
  let cantrips: { name: string; school: string; classes: string[] }[] = [];
  let spells: { name: string; level: number; school: string; classes: string[]; ritual?: boolean }[] = [];

  if (config.cantripChoice) {
    const cc = config.cantripChoice;
    let allowedNames = cc.allowedNames;
    let classes = cc.classes;

    if (cc.dependsOnPrimaryOption) {
      const pid = selections.primaryOptionId;
      if (!pid) {
        cantrips = [];
      } else if (config.featId === 'strixhaven-initiate') {
        allowedNames = STRIXHAVEN_COLLEGES[pid]?.cantrips || [];
      } else {
        classes = [pid];
      }
    }

    if (!cc.dependsOnPrimaryOption || selections.primaryOptionId) {
      const allowedSet = allowedNames
        ? new Set(allowedNames.map(n => n.toLowerCase()))
        : null;
      const classSet = classes ? new Set(classes.map(c => c.toLowerCase())) : null;

      const seen = new Set<string>();
      for (const s of DND_COMPENDIUM_SPELLS) {
        if (s.level !== 0) continue;
        if (allowedSet && !allowedSet.has(s.name.toLowerCase())) continue;
        if (classSet && !(s.classes || []).some(c => classSet.has(c.toLowerCase()))) continue;
        if (cc.attackRollOnly && !ATTACK_ROLL_CANTRIP_RE.test(s.description || '')) continue;
        const key = s.name.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        cantrips.push({ name: s.name, school: s.school, classes: s.classes || [] });
      }
      cantrips.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
    }
  }

  if (config.spellChoice) {
    const sc = config.spellChoice;
    let allowedNames = sc.allowedNames;
    let classes = sc.classes;
    const schools = sc.schools;

    if (sc.dependsOnPrimaryOption) {
      const pid = selections.primaryOptionId;
      if (!pid) {
        spells = [];
      } else if (config.featId === 'initiate-of-high-sorcery') {
        allowedNames = HIGH_SORCERY_MOONS[pid]?.spells || [];
      } else if (config.featId === 'strixhaven-initiate') {
        classes = STRIXHAVEN_COLLEGES[pid]?.classes || [];
      } else if (config.featId === 'divinely-favored') {
        const cls = DIVINELY_FAVORED_ALIGNMENTS[pid]?.spellClass;
        classes = cls ? [cls] : [];
      } else {
        classes = [pid];
      }
    }

    if (!sc.dependsOnPrimaryOption || selections.primaryOptionId) {
      const allowedSet = allowedNames
        ? new Set(allowedNames.map(n => n.toLowerCase()))
        : null;
      const classSet = classes ? new Set(classes.map(c => c.toLowerCase())) : null;
      const schoolSet = schools ? new Set(schools.map(s => s.toLowerCase())) : null;

      const seen = new Set<string>();
      for (const s of DND_COMPENDIUM_SPELLS) {
        if (s.level !== sc.level) continue;
        if (allowedSet && !allowedSet.has(s.name.toLowerCase())) continue;
        if (classSet && !(s.classes || []).some(c => classSet.has(c.toLowerCase()))) continue;
        if (schoolSet && !schoolSet.has((s.school || '').toLowerCase())) continue;
        if (sc.ritualOnly && !s.ritual) continue;
        const key = s.name.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        spells.push({
          name: s.name,
          level: s.level,
          school: s.school,
          classes: s.classes || [],
          ritual: s.ritual,
        });
      }
      spells.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
    }
  }

  return { cantrips, spells };
}

export function getSelectableInvocationsForFeat(isWarlock?: boolean): FeatOptionItem[] {
  return WARLOCK_INVOCATIONS.filter(inv => {
    if (isWarlock) return true;
    // levelReq: 2 is baseline Warlock unlock level (no true feat prerequisite in 5e PHB/TCoE)
    const hasPrereq =
      Boolean(inv.prerequisiteDescription) ||
      Boolean(inv.levelReq && inv.levelReq > 2) ||
      Boolean(inv.pactReq) ||
      Boolean(inv.cantripReq);
    return !hasPrereq;
  }).map(inv => ({
    id: inv.id,
    name: inv.name,
    description: inv.description,
    prerequisite:
      inv.prerequisiteDescription ||
      (inv.levelReq && inv.levelReq > 2 ? `${inv.levelReq}-й уровень колдуна` : undefined),
  }));
}

export function validateFeatChoices(
  feat: CompendiumFeat | null | undefined,
  config: FeatChoicesConfig | null | undefined,
  selections: FeatChoiceSelections,
  context?: { proficientSkills?: string[]; expertiseSkills?: string[] }
): { valid: boolean; missing: string[] } {
  if (!feat || !config) return { valid: true, missing: [] };
  const missing: string[] = [];

  if (config.abilityBonus && !selections.abilityBonus) {
    missing.push(`Выберите характеристику (+1) для черты «${feat.name}».`);
  }

  if (config.primaryOption && !selections.primaryOptionId) {
    missing.push(`${config.primaryOption.label} («${feat.name}»).`);
  }

  if (config.spellcastingAbilityOptions && !selections.spellcastingAbility) {
    missing.push(`Выберите базовую заклинательную характеристику для черты «${feat.name}».`);
  }

  if (config.skillOrToolPool) {
    const picked = (selections.skills?.length || 0) + (selections.tools?.length || 0);
    if (picked < config.skillOrToolPool.count) {
      missing.push(
        `Выберите ${config.skillOrToolPool.count} владения (навыки/инструменты) для черты «${feat.name}» (выбрано ${picked}).`
      );
    }
  }

  if (config.skillChoice) {
    const picked = selections.skills?.length || 0;
    if (picked < config.skillChoice.count) {
      missing.push(
        `${config.skillChoice.label} для черты «${feat.name}» (выбрано ${picked} из ${config.skillChoice.count}).`
      );
    }
  }

  if (config.expertiseChoice) {
    const knownSet = new Set(context?.expertiseSkills || []);
    const eligiblePool = Array.from(
      new Set([...(context?.proficientSkills || []), ...(selections.skills || [])])
    ).filter(s => !knownSet.has(s));
    const required = Math.min(config.expertiseChoice.count, eligiblePool.length);
    const picked = (selections.expertise || []).filter(s => eligiblePool.includes(s)).length;
    if (picked < required) {
      missing.push(
        `Выберите ${required} навык(а) для компетентности от черты «${feat.name}».`
      );
    }
  }

  if (config.toolChoice) {
    const picked = selections.tools?.length || 0;
    if (picked < config.toolChoice.count) {
      missing.push(`${config.toolChoice.label} для черты «${feat.name}».`);
    }
  }

  if (config.languageChoice) {
    const picked = selections.languages?.length || 0;
    if (picked < config.languageChoice.count) {
      missing.push(
        `${config.languageChoice.label} для черты «${feat.name}» (выбрано ${picked} из ${config.languageChoice.count}).`
      );
    }
  }

  if (config.weaponChoice) {
    const picked = selections.weapons?.length || 0;
    if (picked < config.weaponChoice.count) {
      missing.push(
        `${config.weaponChoice.label} для черты «${feat.name}» (выбрано ${picked} из ${config.weaponChoice.count}).`
      );
    }
  }

  if (config.maneuverChoice) {
    const picked = selections.maneuvers?.length || 0;
    if (picked < config.maneuverChoice.count) {
      missing.push(
        `${config.maneuverChoice.label} для черты «${feat.name}» (выбрано ${picked} из ${config.maneuverChoice.count}).`
      );
    }
  }

  if (config.metamagicChoice) {
    const picked = selections.metamagic?.length || 0;
    if (picked < config.metamagicChoice.count) {
      missing.push(
        `${config.metamagicChoice.label} для черты «${feat.name}» (выбрано ${picked} из ${config.metamagicChoice.count}).`
      );
    }
  }

  if (config.invocationChoice) {
    const picked = selections.invocations?.length || 0;
    if (picked < config.invocationChoice.count) {
      missing.push(`${config.invocationChoice.label} для черты «${feat.name}».`);
    }
  }

  if (config.runeChoice) {
    const picked = selections.runes?.length || 0;
    if (picked < config.runeChoice.count) {
      missing.push(
        `${config.runeChoice.label} для черты «${feat.name}» (выбрано ${picked} из ${config.runeChoice.count}).`
      );
    }
  }

  if (config.cantripChoice) {
    const ready = !config.cantripChoice.dependsOnPrimaryOption || Boolean(selections.primaryOptionId);
    const picked = selections.cantrips?.length || 0;
    if (ready && picked < config.cantripChoice.count) {
      missing.push(
        `${config.cantripChoice.label} для черты «${feat.name}» (выбрано ${picked} из ${config.cantripChoice.count}).`
      );
    }
  }

  if (config.spellChoice) {
    const ready = !config.spellChoice.dependsOnPrimaryOption || Boolean(selections.primaryOptionId);
    const picked = selections.spells?.length || 0;
    if (ready && picked < config.spellChoice.count) {
      missing.push(
        `${config.spellChoice.label} для черты «${feat.name}» (выбрано ${picked} из ${config.spellChoice.count}).`
      );
    }
  }

  return { valid: missing.length === 0, missing };
}

export interface FeatApplicationResult {
  abilityBonus?: AbilityName;
  savingThrowProfs: AbilityName[];
  skillProfs: string[];
  skillExpertise: string[];
  languages: string[];
  tools: string[];
  weapons: string[];
  otherProficiencies: string[];
  cantrips: string[];
  spells: { name: string; level: number; prepared: boolean }[];
  fightingStyleId?: string;
  extraTraits: TraitItem[];
  summaryBadge: string;
  traitTitleSuffix: string;
  detailsAppendix: string;
  noteSummary: string;
}

export function buildFeatApplicationResult(
  feat: CompendiumFeat,
  config: FeatChoicesConfig | null | undefined,
  selections: FeatChoiceSelections
): FeatApplicationResult {
  const effectiveAbility =
    selections.abilityBonus ||
    (config?.abilityBonus && !config.abilityBonus.isChoice
      ? config.abilityBonus.options[0]
      : undefined);

  const savingThrowProfs: AbilityName[] = [];
  if (config?.grantsSavingThrowProficiency && effectiveAbility) {
    savingThrowProfs.push(effectiveAbility);
  }

  const skillProfs = Array.from(new Set(selections.skills || []));
  const skillExpertise = Array.from(new Set(selections.expertise || []));
  const tools = Array.from(new Set(selections.tools || []));
  const languages = Array.from(
    new Set([...(selections.languages || []), ...(config?.autoGrants?.languages || [])])
  );
  const weapons = Array.from(new Set(selections.weapons || []));
  const otherProficiencies = Array.from(new Set(config?.autoGrants?.proficiencies || []));

  const cantripsSet = new Set<string>([
    ...(selections.cantrips || []),
    ...(config?.autoGrants?.cantrips || []),
  ]);

  const spellsMap = new Map<string, { name: string; level: number; prepared: boolean }>();
  for (const sp of config?.autoGrants?.spells || []) {
    spellsMap.set(sp.name.toLowerCase(), { name: sp.name, level: sp.level, prepared: true });
  }
  for (const sp of selections.spells || []) {
    spellsMap.set(sp.name.toLowerCase(), { name: sp.name, level: sp.level, prepared: true });
  }

  const extraTraits: TraitItem[] = [];
  const detailLines: string[] = [];
  const badgeParts: string[] = [];
  const titleExtras: string[] = [];

  if (effectiveAbility) {
    badgeParts.push(`+1 ${effectiveAbility}`);
    detailLines.push(`Характеристика: +1 к ${ABILITY_FULL[effectiveAbility]} (${effectiveAbility})`);
  }
  if (savingThrowProfs.length > 0) {
    badgeParts.push(`спас. ${savingThrowProfs.join(', ')}`);
    titleExtras.push(`спас. ${savingThrowProfs.join(', ')}`);
    detailLines.push(
      `Владение спасбросками: ${savingThrowProfs.map(a => ABILITY_FULL[a]).join(', ')}`
    );
  }

  let fightingStyleId: string | undefined;
  let primaryOptionLabel: string | undefined;

  if (config?.primaryOption && selections.primaryOptionId) {
    const pid = selections.primaryOptionId;
    const opt = config.primaryOption.options.find(o => o.id === pid);
    primaryOptionLabel = opt?.name || pid;

    if (config.primaryOption.kind === 'fighting-style') {
      fightingStyleId = pid;
      const fs = FIGHTING_STYLES.find(f => f.id === pid);
      if (fs) {
        extraTraits.push({
          id: `feat-fs-${fs.id}`,
          canonicalId: `fighting-style-${fs.id}`,
          kind: 'fighting-style',
          name: `Боевой стиль: ${fs.name}`,
          source: `Черта: ${feat.name}`,
          summary: fs.description,
          description: fs.description,
        });
      }
      badgeParts.push(primaryOptionLabel);
      titleExtras.push(primaryOptionLabel);
      detailLines.push(`Боевой стиль: ${primaryOptionLabel}`);
    } else if (config.primaryOption.kind === 'damage-type') {
      badgeParts.push(primaryOptionLabel);
      titleExtras.push(primaryOptionLabel);
      detailLines.push(`Стихия: ${primaryOptionLabel}`);
    } else if (config.primaryOption.kind === 'giant-strike') {
      badgeParts.push(primaryOptionLabel);
      titleExtras.push(primaryOptionLabel);
      detailLines.push(
        `Сила великана: ${primaryOptionLabel}${opt?.description ? ` (${opt.description})` : ''}`
      );
    } else if (config.primaryOption.kind === 'outer-plane') {
      const plane = OUTER_PLANES[pid];
      if (plane) {
        cantripsSet.add(plane.cantrip);
        otherProficiencies.push(`Сопротивление (${feat.name}): ${plane.resistance}`);
        badgeParts.push(plane.name);
        titleExtras.push(plane.name);
        detailLines.push(
          `Внешний план: ${plane.name} — сопротивление: ${plane.resistance}, заговор: ${plane.cantrip}`
        );
      }
    } else if (config.primaryOption.kind === 'class') {
      const castingAb = CLASS_CASTING_ABILITY[pid];
      badgeParts.push(primaryOptionLabel);
      titleExtras.push(primaryOptionLabel);
      detailLines.push(
        `Класс заклинаний: ${primaryOptionLabel}${castingAb ? ` (базовая характеристика: ${castingAb})` : ''}`
      );
    } else {
      badgeParts.push(primaryOptionLabel);
      titleExtras.push(primaryOptionLabel);
      detailLines.push(`Выбрано: ${primaryOptionLabel}`);
    }
  }

  if (selections.spellcastingAbility) {
    detailLines.push(
      `Базовая заклинательная характеристика: ${ABILITY_FULL[selections.spellcastingAbility]} (${selections.spellcastingAbility})`
    );
  }

  if (skillProfs.length > 0) {
    badgeParts.push(skillProfs.join(', '));
    if (titleExtras.length === 0) titleExtras.push(...skillProfs);
    detailLines.push(`Навыки: ${skillProfs.join(', ')}`);
  }

  if (skillExpertise.length > 0) {
    badgeParts.push(`комп.: ${skillExpertise.join(', ')}`);
    detailLines.push(`Компетентность: ${skillExpertise.join(', ')}`);
  }

  if (tools.length > 0) {
    detailLines.push(`Инструменты: ${tools.join(', ')}`);
    if (!effectiveAbility && skillProfs.length === 0 && !primaryOptionLabel) {
      badgeParts.push(tools.join(', '));
    }
  }

  if (languages.length > 0) {
    detailLines.push(`Языки: ${languages.join(', ')}`);
    if (!effectiveAbility && skillProfs.length === 0 && !primaryOptionLabel) {
      badgeParts.push(`языки: ${languages.join(', ')}`);
    }
  }

  if (weapons.length > 0) {
    detailLines.push(`Оружие: ${weapons.join(', ')}`);
    badgeParts.push(`${weapons.length} ор.`);
  }

  if (selections.maneuvers && selections.maneuvers.length > 0) {
    const names: string[] = [];
    for (const mId of selections.maneuvers) {
      const m = BATTLE_MASTER_MANEUVERS.find(x => x.id === mId);
      if (m) {
        names.push(m.name);
        extraTraits.push({
          id: `feat-maneuver-${m.id}`,
          canonicalId: `maneuver-${m.id}`,
          kind: 'maneuver',
          name: `Приём (черта): ${m.name}`,
          source: `Черта: ${feat.name}`,
          summary: m.description,
          description: m.description,
        });
      }
    }
    if (names.length > 0) {
      badgeParts.push(names.join(', '));
      titleExtras.push(names.join(', '));
      detailLines.push(`Приёмы: ${names.join(', ')}`);
    }
  }

  if (selections.metamagic && selections.metamagic.length > 0) {
    const names: string[] = [];
    for (const mmId of selections.metamagic) {
      const mm = METAMAGIC_OPTIONS.find(x => x.id === mmId);
      if (mm) {
        names.push(mm.name);
        extraTraits.push({
          id: `feat-metamagic-${mm.id}`,
          canonicalId: `metamagic-${mm.id}`,
          kind: 'metamagic',
          name: `Метамагия (черта): ${mm.name}`,
          source: `Черта: ${feat.name}`,
          summary: `${mm.cost}. ${mm.description}`,
          description: `${mm.name} (${mm.cost}): ${mm.description}`,
        });
      }
    }
    if (names.length > 0) {
      badgeParts.push(names.join(', '));
      titleExtras.push(names.join(', '));
      detailLines.push(`Метамагия: ${names.join(', ')}`);
    }
  }

  if (selections.invocations && selections.invocations.length > 0) {
    const names: string[] = [];
    for (const invId of selections.invocations) {
      const inv = WARLOCK_INVOCATIONS.find(x => x.id === invId);
      if (inv) {
        names.push(inv.name);
        extraTraits.push({
          id: `feat-invocation-${inv.id}`,
          canonicalId: `invocation-${inv.id}`,
          kind: 'invocation',
          name: `Воззвание (черта): ${inv.name}`,
          source: `Черта: ${feat.name}`,
          summary: inv.description,
          description: `${inv.name}${inv.prerequisiteDescription ? ` [${inv.prerequisiteDescription}]` : ''}: ${inv.description}`,
        });
      }
    }
    if (names.length > 0) {
      badgeParts.push(names.join(', '));
      titleExtras.push(names.join(', '));
      detailLines.push(`Таинственное воззвание: ${names.join(', ')}`);
    }
  }

  if (selections.runes && selections.runes.length > 0) {
    const chosenRunes = selections.runes
      .map(rId => RUNE_SHAPER_RUNES.find(r => r.id === rId))
      .filter((r): r is { id: string; name: string; spell: string } => Boolean(r));
    for (const r of chosenRunes) {
      spellsMap.set(r.spell.toLowerCase(), { name: r.spell, level: 1, prepared: true });
    }
    if (chosenRunes.length > 0) {
      const runeText = chosenRunes.map(r => `${r.name} (${r.spell})`).join(', ');
      badgeParts.push(chosenRunes.map(r => r.name).join(', '));
      titleExtras.push(chosenRunes.map(r => r.name).join(', '));
      detailLines.push(`Руны великанов: ${runeText}`);
    }
  }

  const cantrips = Array.from(cantripsSet);
  const spells = Array.from(spellsMap.values());

  if (cantrips.length > 0) {
    detailLines.push(`Заговоры: ${cantrips.join(', ')}`);
  }
  if (spells.length > 0) {
    detailLines.push(`Заклинания: ${spells.map(s => s.name).join(', ')}`);
  }
  if (!primaryOptionLabel && (selections.cantrips?.length || selections.spells?.length)) {
    const counts: string[] = [];
    if (selections.cantrips?.length) counts.push(`${selections.cantrips.length} заг.`);
    if (selections.spells?.length) counts.push(`${selections.spells.length} закл.`);
    if (!effectiveAbility) badgeParts.push(counts.join(', '));
  }

  // Build backwards-compatible traitTitleSuffix:
  // Pure half-feat -> " (+1 ЛОВ)"
  // Resilient -> " (+1 ТЕЛ, спас. ТЕЛ)"
  // Non-ability choice feat -> " (Огонь)"
  let traitTitleSuffix = '';
  const suffixParts: string[] = [];
  if (effectiveAbility) suffixParts.push(`+1 ${effectiveAbility}`);
  for (const ex of titleExtras) {
    if (!suffixParts.includes(ex)) suffixParts.push(ex);
  }
  if (suffixParts.length > 0) {
    traitTitleSuffix = ` (${suffixParts.slice(0, 3).join(', ')})`;
  }

  const summaryBadge = badgeParts.slice(0, 3).join(' · ');
  const detailsAppendix =
    detailLines.length > 0
      ? `\n\nВыбрано при получении черты:\n${detailLines.map(l => `• ${l}`).join('\n')}`
      : '';
  const noteSummary =
    detailLines.length > 0 ? `[Черта ${feat.name}]: ${detailLines.join('; ')}` : '';

  return {
    abilityBonus: effectiveAbility,
    savingThrowProfs,
    skillProfs,
    skillExpertise,
    languages,
    tools,
    weapons,
    otherProficiencies,
    cantrips,
    spells,
    fightingStyleId,
    extraTraits,
    summaryBadge,
    traitTitleSuffix,
    detailsAppendix,
    noteSummary,
  };
}
