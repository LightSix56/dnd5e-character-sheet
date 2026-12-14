import { CharacterData, AbilityName, getTotalScore } from '@/lib/dnd-types';
import { MAX_LEVEL } from '@/lib/xp-thresholds';
import { DndSpell } from '@/data/compendium/spells';
import {
  FightingStyleOption,
  FIGHTING_STYLES,
  getFightingStylesForClass,
} from '@/components/wizard/wizard-helpers';
import { normalizeClassName } from '@/data/compendium/class-progression';
import { CLASS_OPTIONS, ClassChoiceOption } from 'dnd-shared/classes-core';
import { BARBARIAN_EXPLOITS, BarbarianExploit } from '@/data/compendium/barbarian-exploits';
import {
  WARLOCK_INVOCATIONS,
  WARLOCK_PACT_BOONS,
  GENIE_KINDS,
  WARLOCK_MYSTIC_ARCANUM_SPELLS,
  isInvocationAvailable,
  InvocationDefinition,
  PactBoonDefinition,
  PactBoonType,
  GenieKindDefinition,
} from '@/data/compendium/warlock-choices';

// ── Metamagic Options (Sorcerer, PHB + TCE via dnd-shared) ──

export interface MetamagicOption {
  id: string;
  name: string;
  cost: string;
  source?: string;
  description: string;
}

const METAMAGIC_META: Record<string, { legacyId?: string; cost: string }> = {
  'akkuratnoe-zaklinanie': { legacyId: 'careful', cost: '1 очко чародейства' },
  'dalekoe-zaklinanie': { legacyId: 'distant', cost: '1 очко чародейства' },
  'usilennoe-zaklinanie': { legacyId: 'empowered', cost: '1 очко чародейства' },
  'prodlennoe-zaklinanie': { legacyId: 'extended', cost: '1 очко чародейства' },
  'nepreodolimoe-zaklinanie': { legacyId: 'heightened', cost: '3 очка чародейства' },
  'uskorennoe-zaklinanie': { legacyId: 'quickened', cost: '2 очка чародейства' },
  'neulovimoe-zaklinanie': { legacyId: 'subtle', cost: '1 очко чародейства' },
  'udvoennoe-zaklinanie': { legacyId: 'twinned', cost: 'Очки равны кругу заклинания (1 для заговоров)' },
  'ischuschee-zaklinanie': { cost: '2 очка чародейства' },
  'preobrazovannoe-zaklinanie': { cost: '1 очко чародейства' },
};

export const METAMAGIC_OPTIONS: MetamagicOption[] = CLASS_OPTIONS.metamagic.map(opt => {
  const meta = METAMAGIC_META[opt.id];
  const cleanDescription =
    opt.id === 'uskorennoe-zaklinanie'
      ? opt.description.split(/\n\s*\nИщущее заклинание/)[0].trim()
      : opt.description;
  return {
    id: meta?.legacyId || opt.id,
    name: opt.name,
    cost: meta?.cost || '1 очко чародейства',
    source: opt.source,
    description: cleanDescription,
  };
});

// ── Draconic Ancestry Options (Sorcerer) ──

export interface DraconicAncestryOption {
  id: string;
  name: string;
  damageType: string;
  description: string;
}

export const DRACONIC_ANCESTRY_OPTIONS: DraconicAncestryOption[] = [
  { id: 'black', name: 'Чёрный дракон (Кислота)', damageType: 'Кислота', description: 'Драконий предок связан с кислотой. Язык: Драконий.' },
  { id: 'copper', name: 'Медный дракон (Кислота)', damageType: 'Кислота', description: 'Драконий предок связан с кислотой. Язык: Драконий.' },
  { id: 'blue', name: 'Синий дракон (Электричество)', damageType: 'Электричество', description: 'Драконий предок связан с электричеством (молнией). Язык: Драконий.' },
  { id: 'bronze', name: 'Бронзовый дракон (Электричество)', damageType: 'Электричество', description: 'Драконий предок связан с электричеством (молнией). Язык: Драконий.' },
  { id: 'brass', name: 'Латунный дракон (Огонь)', damageType: 'Огонь', description: 'Драконий предок связан с огнём. Язык: Драконий.' },
  { id: 'gold', name: 'Золотой дракон (Огонь)', damageType: 'Огонь', description: 'Драконий предок связан с огнём. Язык: Драконий.' },
  { id: 'red', name: 'Красный дракон (Огонь)', damageType: 'Огонь', description: 'Драконий предок связан с огнём. Язык: Драконий.' },
  { id: 'green', name: 'Зелёный дракон (Яд)', damageType: 'Яд', description: 'Драконий предок связан с ядом. Язык: Драконий.' },
  { id: 'white', name: 'Белый дракон (Холод)', damageType: 'Холод', description: 'Драконий предок связан с холодом. Язык: Драконий.' },
  { id: 'silver', name: 'Серебряный дракон (Холод)', damageType: 'Холод', description: 'Драконий предок связан с холодом. Язык: Драконий.' },
];

// ── Divine Soul Affinity Options (Sorcerer) ──

export interface DivineAffinityOption {
  id: string;
  name: string;
  spell: string;
  description: string;
}

export const DIVINE_AFFINITY_OPTIONS: DivineAffinityOption[] = [
  { id: 'good', name: 'Добро', spell: 'Лечение ран', description: 'Ваш предок воплощает добро. Дополнительное заклинание: Лечение ран.' },
  { id: 'evil', name: 'Зло', spell: 'Нанесение ран', description: 'Ваш предок воплощает злобу и тьму. Дополнительное заклинание: Нанесение ран.' },
  { id: 'law', name: 'Закон', spell: 'Благословение', description: 'Ваш предок воплощает нерушимый космический закон. Дополнительное заклинание: Благословение.' },
  { id: 'chaos', name: 'Хаос', spell: 'Порча', description: 'Ваш предок воплощает переменчивый хаос. Дополнительное заклинание: Порча.' },
  { id: 'neutrality', name: 'Нейтралитет', spell: 'Защита от зла и добра', description: 'Ваш предок воплощает космическое равновесие. Дополнительное заклинание: Защита от зла и добра.' },
];

// ── Bladesinging Weapons (Wizard) ──

export const BLADESINGING_WEAPONS: string[] = [
  'Рапира',
  'Скимитар',
  'Короткий меч',
  'Длинный меч',
  'Плеть',
  'Боевой молот',
  'Боевой топор',
  'Булава',
  'Цеп',
  'Моргенштерн',
  'Боевая кирка',
];

// ── Eldritch Invocations (Warlock) ──

export interface InvocationOption {
  id: string;
  name: string;
  levelReq: number;
  description: string;
}

export const ELDRITCH_INVOCATIONS: InvocationOption[] = [
  {
    id: 'agonizing-blast',
    name: 'Мучительный взрыв',
    levelReq: 1,
    description: 'Требование: заговор мистический заряд; добавьте мод. ХАР к урону при попадании.'
  },
  {
    id: 'armor-of-shadows',
    name: 'Броня теней',
    levelReq: 1,
    description: 'Вы можете неограниченно творить доспехи мага на себя без траты ячеек заклинаний.'
  },
  {
    id: 'devils-sight',
    name: 'Дьявольский взгляд',
    levelReq: 1,
    description: 'Вы видите нормально как в немагической, так и в магической тьме на 120 футов.'
  },
  {
    id: 'eldritch-sight',
    name: 'Мистический взор',
    levelReq: 1,
    description: 'Вы можете неограниченно творить обнаружение магии без траты ячеек заклинаний.'
  },
  {
    id: 'eyes-of-the-rune-keeper',
    name: 'Глаза хранителя рун',
    levelReq: 1,
    description: 'Вы можете читать любые письменные знаки и тексты.'
  },
  {
    id: 'fiendish-vigor',
    name: 'Дьявольская бодрость',
    levelReq: 1,
    description: 'Вы можете неограниченно творить ложную жизнь на себя как заклинание 1-го круга.'
  },
  {
    id: 'mask-of-many-faces',
    name: 'Маска многих обличий',
    levelReq: 1,
    description: 'Вы можете неограниченно творить маскировку без траты ячеек заклинаний.'
  },
  {
    id: 'repelling-blast',
    name: 'Отталкивающий взрыв',
    levelReq: 1,
    description: 'При попадании мистическим зарядом вы можете оттолкнуть существо на 10 футов по прямой линии.'
  },
  {
    id: 'thirsting-blade',
    name: 'Жаждущий клинок',
    levelReq: 5,
    description: 'Требование: 5-й ур., Договор клинка; вы можете атаковать оружием пакта дважды при действии Атака.'
  }
];

// ── Ranger Hunter Archetype Choices ──

export const HUNTER_PREY_OPTIONS: { id: string; name: string; description: string }[] = [
  {
    id: 'colossus-slayer',
    name: 'Убийца колоссов',
    description: '+1d8 урона раз в ход существу с неполными хитами при попадании атакой оружием.'
  },
  {
    id: 'giant-killer',
    name: 'Сокрушитель гигантов',
    description: 'Реакцией совершите атаку по Большому или крупнее существу в пределах 5 футов, если оно атаковало вас.'
  },
  {
    id: 'horde-breaker',
    name: 'Ордынщик',
    description: 'Один раз в свой ход совершите дополнительную атаку оружием по другому существу в 5 футах от первой цели.'
  }
];

export const HUNTER_DEFENSE_OPTIONS: { id: string; name: string; description: string }[] = [
  {
    id: 'escape-the-horde',
    name: 'Побег от орды',
    description: 'Провоцированные атаки по вам совершаются с помехой.'
  },
  {
    id: 'multiattack-defense',
    name: 'Защита от мультиатаки',
    description: 'Когда существо попадает по вам атакой, вы получаете бонус +4 к КД против всех последующих атак этого существа до конца хода.'
  },
  {
    id: 'steel-will',
    name: 'Стальная воля',
    description: 'Вы совершаете с преимуществом спасброски от испуга.'
  }
];

export const HUNTER_MULTIATTACK_OPTIONS: { id: string; name: string; description: string }[] = [
  {
    id: 'volley',
    name: 'Залп',
    description: 'Совершите дальнобойную атаку по любому числу существ в пределах 10 футов от выбранной точки при наличии боеприпасов.'
  },
  {
    id: 'whirlwind',
    name: 'Вихревая атака',
    description: 'Совершите рукопашную атаку по любому числу существ в пределах 5 футов от вас.'
  }
];

export const HUNTER_SUPERIOR_DEFENSE_OPTIONS: { id: string; name: string; description: string }[] = [
  {
    id: 'evasion',
    name: 'Уклонение',
    description: 'При успехе спасброска Ловкости от урона вы не получаете урон вовсе, а при провале получаете лишь половину.'
  },
  {
    id: 'stand-against-tide',
    name: 'Противостояние приливу',
    description: 'Когда существо промахивается по вам рукопашной атакой, реакцией заставьте его повторить атаку по другому существу в его досягаемости.'
  },
  {
    id: 'uncanny-dodge',
    name: 'Непоколебимость',
    description: 'Когда видимый противник попадает по вам атакой, реакцией уполовиньте получаемый от неё урон.'
  }
];

// ── Barbarian Totem Warrior Choices ──

export const TOTEM_SPIRIT_OPTIONS: { id: string; name: string; description: string }[] = [
  {
    id: 'bear',
    name: 'Медведь',
    description: 'В ярости вы получаете сопротивление всем видам урона, кроме психического.'
  },
  {
    id: 'eagle',
    name: 'Орёл',
    description: 'В ярости вы можете совершать Рывок бонусным действием, а провоцированные атаки по вам совершаются с помехой.'
  },
  {
    id: 'wolf',
    name: 'Волк',
    description: 'В ярости ваши союзники получают преимущество на броски рукопашных атак по врагам в 5 футах от вас.'
  },
  {
    id: 'elk',
    name: 'Лось',
    description: 'В ярости, если вы не носите тяжёлые доспехи, ваша скорость ходьбы увеличивается на 15 футов.'
  },
  {
    id: 'tiger',
    name: 'Тигр',
    description: 'В ярости вы добавляете 10 футов к дальности прыжка в длину и 3 фута к прыжку в высоту.'
  }
];

export const TOTEM_ASPECT_OPTIONS: { id: string; name: string; description: string }[] = [
  {
    id: 'bear',
    name: 'Медведь',
    description: 'Грузоподъёмность (включая максимальный вес для подъёма и волочения) удваивается, преимущество на проверки Силы для толкания/подъёма.'
  },
  {
    id: 'eagle',
    name: 'Орёл',
    description: 'Отличное зрение: вы видите детали на расстоянии до 1 мили, тусклый свет не создает помехи на проверки Внимательности.'
  },
  {
    id: 'wolf',
    name: 'Волк',
    description: 'Выслеживание: вы можете идти по следу существ в быстром темпе и перемещаться скрытно в нормальном темпе.'
  },
  {
    id: 'elk',
    name: 'Лось',
    description: 'Пешим или конным ваша скорость путешествий удваивается (а также у до 10 ваших спутников в пределах 60 футов).'
  },
  {
    id: 'tiger',
    name: 'Тигр',
    description: 'Вы получаете владение двумя навыками на выбор: Акробатика, Атлетика, Выживание или Скрытность.'
  }
];

export const TOTEM_ATTUNEMENT_OPTIONS: { id: string; name: string; description: string }[] = [
  {
    id: 'bear',
    name: 'Медведь',
    description: 'В ярости враги в пределах 5 футов совершают броски атак по другим существам с помехой.'
  },
  {
    id: 'eagle',
    name: 'Орёл',
    description: 'В ярости вы получаете скорость полёта, равную скорости ходьбы (до конца текущего хода).'
  },
  {
    id: 'wolf',
    name: 'Волк',
    description: 'В ярости при попадании рукопашной атакой оружием вы можете бонусным действием сбить цель с ног (размером не больше Большого).'
  },
  {
    id: 'elk',
    name: 'Лось',
    description: 'В ярости бонусным действием при передвижении можете пройти через существо Большого или меньшего размера (спасбросок Силы или сбито с ног и 1d12+СИЛ урона).'
  },
  {
    id: 'tiger',
    name: 'Тигр',
    description: 'В ярости при перемещении по прямой как минимум на 20 футов к цели перед рукопашной атакой бонусным действием совершите дополнительную атаку оружием.'
  }
];


// ── Battle Master Maneuvers (Fighter, PHB + TCE via dnd-shared) ──

export const BATTLE_MASTER_MANEUVERS: ClassChoiceOption[] = CLASS_OPTIONS.fighterManeuvers;

// ── Artificer Infusions, Fighter Runes & Arcane Shots, Monk Elemental Disciplines (dnd-shared) ──

export const ARTIFICER_INFUSIONS: ClassChoiceOption[] = CLASS_OPTIONS.artificerInfusions.map(opt =>
  opt.id === 'sapogi-izvilistogo-puti' && opt.levelReq < 6 ? { ...opt, levelReq: 6 } : opt
);

export const FIGHTER_RUNES: ClassChoiceOption[] = CLASS_OPTIONS.fighterRunes;

export const FIGHTER_ARCANE_SHOTS: ClassChoiceOption[] = CLASS_OPTIONS.fighterArcaneShots;

export const MONK_ELEMENTAL_DISCIPLINES: ClassChoiceOption[] = CLASS_OPTIONS.monkElementalDisciplines;

// ── Configuration Interface ──

export interface LevelUpChoicesConfig {
  needsFightingStyle?: boolean;
  fightingStyleOptions?: FightingStyleOption[];
  needsExpertise?: boolean;
  expertiseCount?: number;
  eligibleSkills?: string[];
  needsMetamagic?: boolean;
  metamagicCount?: number;
  metamagicOptions?: MetamagicOption[];
  needsDraconicAncestry?: boolean;
  draconicAncestryOptions?: DraconicAncestryOption[];
  needsDivineAffinity?: boolean;
  divineAffinityOptions?: DivineAffinityOption[];
  needsInvocations?: boolean;
  invocationsCount?: number;
  invocationsOptions?: InvocationOption[];
  eligibleInvocations?: InvocationDefinition[];
  canSwapInvocation?: boolean;
  existingInvocations?: string[];
  needsWarlockPatron?: boolean;
  needsGenieKind?: boolean;
  genieKindOptions?: GenieKindDefinition[];
  needsPactBoon?: boolean;
  pactBoonOptions?: PactBoonDefinition[];
  needsTomeCantrips?: boolean;
  tomeCantripsCount?: number;
  needsMysticArcanum?: boolean;
  arcanumCircle?: number;
  arcanumOptions?: string[];
  needsFiendResilience?: boolean;
  fiendResilienceOptions?: string[];
  needsHunterChoice?: boolean;
  hunterChoiceTitle?: string;
  hunterOptions?: { id: string; name: string; description: string }[];
  needsSavingThrowProficiency?: boolean;
  savingThrowTitle?: string;
  savingThrowOptions?: AbilityName[];
  needsFeyWandererSkill?: boolean;
  feyWandererSkillOptions?: string[];
  needsTotemChoice?: boolean;
  totemChoiceTitle?: string;
  totemOptions?: { id: string; name: string; description: string }[];
  tigerSkillsOptions?: string[];
  needsGiantChoice?: boolean;
  giantCantripOptions?: string[];
  giantLanguageOptions?: string[];
  needsPrimalKnowledge?: boolean;
  primalKnowledgeOptions?: string[];
  needsRogueTools?: boolean;
  rogueToolsText?: string;
  needsManeuvers?: boolean;
  maneuverCount?: number;
  maneuverOptions?: { id: string; name: string; levelReq?: number; description: string }[];
  needsBarbarianExploits?: boolean;
  barbarianExploitCount?: number;
  barbarianExploitOptions?: BarbarianExploit[];
  knownExploitIds?: string[];
  needsBladesingingWeapon?: boolean;
  bladesingingWeaponOptions?: string[];
  needsSpellMastery?: boolean;
  needsSignatureSpells?: boolean;
  // Artificer Infusions
  needsInfusions?: boolean;
  infusionCount?: number;
  infusionOptions?: ClassChoiceOption[];
  canSwapInfusion?: boolean;
  existingInfusions?: string[];
  // Fighter Rune Knight Runes
  needsRunes?: boolean;
  runeCount?: number;
  runeOptions?: ClassChoiceOption[];
  canSwapRune?: boolean;
  existingRunes?: string[];
  // Fighter Arcane Archer Shots
  needsArcaneShots?: boolean;
  arcaneShotCount?: number;
  arcaneShotOptions?: ClassChoiceOption[];
  needsArcaneArcherSkill?: boolean;
  arcaneArcherSkillOptions?: string[];
  arcaneArcherCantripOptions?: string[];
  // Monk Way of the Four Elements Disciplines
  needsElementalDisciplines?: boolean;
  elementalDisciplineCount?: number;
  elementalDisciplineOptions?: ClassChoiceOption[];
  canSwapElementalDiscipline?: boolean;
  existingElementalDisciplines?: string[];
}

export interface LevelUpChoicesRuntimeOptions {
  pactBoonOverride?: string;
  extraCantrips?: string[];
}

// ── Rules Engine for Level-Up Choices ──

export function getLevelUpChoicesConfig(
  char: CharacterData,
  newLevel: number,
  subclassOverride?: string,
  options?: LevelUpChoicesRuntimeOptions
): LevelUpChoicesConfig {
  const config: LevelUpChoicesConfig = {};
  if (newLevel > MAX_LEVEL) {
    return config;
  }
  const normClass = normalizeClassName(char.className || '');
  const rawSubclass = (subclassOverride !== undefined ? subclassOverride : (char.subclass || '')).trim().toLowerCase();

  // 1. Fighting Styles (PHB + TCE via dnd-shared CLASS_OPTIONS)
  if (normClass === 'Паладин' && newLevel === 2) {
    config.needsFightingStyle = true;
    config.fightingStyleOptions = getFightingStylesForClass('paladin');
  }

  if (normClass === 'Следопыт' && newLevel === 2) {
    config.needsFightingStyle = true;
    config.fightingStyleOptions = getFightingStylesForClass('ranger');
  }

  // Fighter (Champion) level 10: Additional Fighting Style (PHB + TCE, excluding already known)
  if (
    normClass === 'Воин' &&
    newLevel === 10 &&
    (rawSubclass.includes('чемпион') || rawSubclass.includes('champion'))
  ) {
    const existingStyleIds = new Set(
      (char.traitsList || [])
        .filter(t => t.id && (t.id.startsWith('fighting-style-') || t.id.startsWith('feat-fighting-')))
        .map(t => t.id.replace(/^(?:fighting-style-|feat-fighting-)/, ''))
    );
    const existingStyleNames = new Set(
      (char.traitsList || [])
        .filter(t => t.name && t.name.toLowerCase().includes('боевой стиль:'))
        .map(t => t.name.replace(/^.*?боевой стиль:\s*/i, '').trim().toLowerCase())
    );
    const fighterStyles = getFightingStylesForClass('fighter');
    const filteredStyles = fighterStyles.filter(
      fs => !existingStyleIds.has(fs.id) && !existingStyleNames.has(fs.name.toLowerCase())
    );
    config.needsFightingStyle = true;
    config.fightingStyleOptions = filteredStyles.length > 0 ? filteredStyles : fighterStyles;
  }

  // 2. Expertise
  // Bard level 3 and level 10
  if (normClass === 'Бард' && (newLevel === 3 || newLevel === 10)) {
    const profs = char.skillProficiencies || {};
    const exps = char.skillExpertise || {};
    config.needsExpertise = true;
    config.expertiseCount = 2;
    config.eligibleSkills = Object.keys(profs).filter(s => Boolean(profs[s]) && !Boolean(exps[s]));
  }

  // Rogue level 6
  if (normClass === 'Плут' && newLevel === 6) {
    const profs = char.skillProficiencies || {};
    const exps = char.skillExpertise || {};
    config.needsExpertise = true;
    config.expertiseCount = 2;
    config.eligibleSkills = Object.keys(profs).filter(s => Boolean(profs[s]) && !Boolean(exps[s]));
  }

  // 3. Sorcerer Choices (Draconic Ancestry, Divine Affinity, Metamagic)
  if (normClass === 'Чародей') {
    // 3.1. Draconic Ancestor (Level 1, Draconic Bloodline)
    if (rawSubclass.includes('дракон') || rawSubclass.includes('draconic')) {
      const hasDraconicTrait = (char.traitsList || []).some(t =>
        (t.name && t.name.includes('Драконий предок')) || (t.id && t.id.startsWith('draconic-ancestry-'))
      );
      if (newLevel === 1 || !hasDraconicTrait) {
        config.needsDraconicAncestry = true;
        config.draconicAncestryOptions = DRACONIC_ANCESTRY_OPTIONS;
      }
    }

    // 3.2. Divine Soul Affinity (Level 1, Divine Soul)
    if (rawSubclass.includes('божественн') || rawSubclass.includes('divine')) {
      const hasDivineTrait = (char.traitsList || []).some(t =>
        (t.name && t.name.includes('Божественное проявление')) || (t.id && t.id.startsWith('divine-affinity-'))
      );
      if (newLevel === 1 || !hasDivineTrait) {
        config.needsDivineAffinity = true;
        config.divineAffinityOptions = DIVINE_AFFINITY_OPTIONS;
      }
    }

    // 3.3. Metamagic (level 3: choose 2; levels 10 & 17: choose 1)
    if (newLevel === 3 || newLevel === 10 || newLevel === 17) {
      const existingMetamagicIds = new Set(
        (char.traitsList || [])
          .filter(t => t.id && (t.id.startsWith('metamagic-') || t.id.startsWith('feat-metamagic-')))
          .map(t => t.id.replace(/^(?:metamagic-|feat-metamagic-)/, ''))
      );
      const existingMetamagicNames = new Set(
        (char.traitsList || [])
          .filter(t => t.name && /метамагия/i.test(t.name))
          .map(t => t.name.replace(/^.*?:\s*/i, '').trim().toLowerCase())
      );
      config.needsMetamagic = true;
      config.metamagicCount = newLevel === 3 ? 2 : 1;
      config.metamagicOptions = METAMAGIC_OPTIONS.filter(
        opt => !existingMetamagicIds.has(opt.id) && !existingMetamagicNames.has(opt.name.toLowerCase())
      );
    }
  }

  // 3.8. Wizard Choices (Bladesinging weapon at level 2, Spell Mastery at 18, Signature Spells at 20)
  if (normClass === 'Волшебник') {
    // 3.8.1. Bladesinging (Песнь клинка) at level 2
    if (rawSubclass.includes('песнь клинка') || rawSubclass.includes('bladesing')) {
      const hasBladesingingWeapon = (char.traitsList || []).some(t =>
        (t.name && t.name.includes('Оружие песни клинка')) || (t.id && t.id.startsWith('bladesinging-weapon-'))
      );
      if (newLevel === 2 || (!hasBladesingingWeapon && (char.level || 1) >= 2)) {
        config.needsBladesingingWeapon = true;
        config.bladesingingWeaponOptions = BLADESINGING_WEAPONS;
      }
    }

    // 3.8.2. Spell Mastery (Мастерство заклинаний) at level 18
    if (newLevel === 18) {
      config.needsSpellMastery = true;
    }

    // 3.8.3. Signature Spells (Превосходство заклинаний) at level 20
    if (newLevel === 20) {
      config.needsSignatureSpells = true;
    }
  }

  // 4. Warlock Choices (Invocations, Pact Boon, Mystic Arcanum, Subclass Features)
  if (normClass === 'Колдун') {
    // 4.1. Patron at Level 1 (if character has no subclass)
    if (newLevel === 1 && !rawSubclass) {
      config.needsWarlockPatron = true;
    }

    // 4.2. Genie Kind at Level 1 (if patron is Genie and not yet chosen)
    if (rawSubclass.includes('джинн') || rawSubclass.includes('гений') || rawSubclass.includes('genie')) {
      const hasGenieKindInTraits =
        (char.traitsList || []).some(t => {
          const id = (t.id || '').toLowerCase();
          const name = (t.name || '').toLowerCase();
          return (
            id === 'warlock-genie-kind' ||
            id.startsWith('genie-') ||
            name.includes('вид джинна') ||
            name.includes('покровитель: джинн')
          );
        }) ||
        (char.levelHistory || []).some(h => Boolean(h.genieKind)) ||
        Boolean((char as unknown as { genieKind?: string }).genieKind);
      if (newLevel === 1 || !hasGenieKindInTraits) {
        config.needsGenieKind = true;
        config.genieKindOptions = Object.values(GENIE_KINDS);
      }
    }

    // 4.3. Pact Boon at Level 3
    if (newLevel === 3) {
      config.needsPactBoon = true;
      config.pactBoonOptions = Object.values(WARLOCK_PACT_BOONS);
    }

    // Determine current Pact Boon (override -> levelHistory -> exact trait ids/names)
    let currentPactBoon: PactBoonType | undefined =
      (options?.pactBoonOverride as PactBoonType | undefined) || undefined;
    if (!currentPactBoon) {
      for (const h of char.levelHistory || []) {
        if (h.pactBoon) {
          currentPactBoon = h.pactBoon as PactBoonType;
        }
      }
    }
    if (!currentPactBoon) {
      for (const t of char.traitsList || []) {
        const tName = (t.name || '').toLowerCase();
        const tId = (t.id || '').toLowerCase();
        if (
          tName.includes('договор гримуара') ||
          tName.includes('книга теней') ||
          tId === 'pact-tome' ||
          tId === 'pact-boon-tome'
        ) {
          currentPactBoon = 'tome';
        } else if (
          tName.includes('договор клинка') ||
          tId === 'pact-blade' ||
          tId === 'pact-boon-blade'
        ) {
          currentPactBoon = 'blade';
        } else if (
          tName.includes('договор цепи') ||
          tId === 'pact-chain' ||
          tId === 'pact-boon-chain'
        ) {
          currentPactBoon = 'chain';
        } else if (
          tName.includes('договор талисмана') ||
          tId === 'pact-talisman' ||
          tId === 'pact-boon-talisman'
        ) {
          currentPactBoon = 'talisman';
        }
      }
    }

    // Determine known cantrips from char.cantrips, spellsByLevel[0], and runtime extras
    const knownCantrips = Array.from(
      new Set([
        ...(char.cantrips || []),
        ...(char.spellsByLevel?.[0] || []).map(s => s.name),
        ...(options?.extraCantrips || []),
      ])
    );

    // Known invocations (class + Eldritch Adept feat) so we don't offer duplicates
    const existingInvocationTraits = (char.traitsList || []).filter(
      t =>
        (t.id && (t.id.startsWith('invocation-') || t.id.startsWith('feat-invocation-'))) ||
        (t.name &&
          (t.name.startsWith('Таинственное воззвание:') || t.name.startsWith('Воззвание (черта):')))
    );
    const knownInvocationIds = new Set<string>();
    const knownInvocationNames = new Set<string>();
    for (const t of existingInvocationTraits) {
      if (t.id?.startsWith('invocation-')) knownInvocationIds.add(t.id.replace('invocation-', ''));
      else if (t.id?.startsWith('feat-invocation-')) knownInvocationIds.add(t.id.replace('feat-invocation-', ''));
      const cleanName = (t.name || '')
        .replace(/^Таинственное воззвание:\s*/i, '')
        .replace(/^Воззвание \(черта\):\s*/i, '')
        .trim()
        .toLowerCase();
      if (cleanName) knownInvocationNames.add(cleanName);
    }

    const availableInvocations = WARLOCK_INVOCATIONS.filter(
      inv =>
        isInvocationAvailable(inv, newLevel, currentPactBoon, knownCantrips) &&
        !knownInvocationIds.has(inv.id) &&
        !knownInvocationNames.has(inv.name.toLowerCase())
    );
    const mappedInvocations: InvocationOption[] = availableInvocations.map(inv => ({
      id: inv.id,
      name: inv.name,
      levelReq: inv.levelReq,
      description: `${inv.prerequisiteDescription ? `[${inv.prerequisiteDescription}] ` : ''}${inv.description}`,
    }));

    // 4.4. Eldritch Invocations (L2: 2; L5/L7/L9: +1; L3+: swap 1)
    if (newLevel === 2) {
      config.needsInvocations = true;
      config.invocationsCount = 2;
    } else if ([5, 7, 9, 12, 15, 18].includes(newLevel)) {
      config.needsInvocations = true;
      config.invocationsCount = 1;
    }

    if (newLevel >= 3) {
      const classInvocations = (char.traitsList || [])
        .filter(
          t =>
            (t.id && t.id.startsWith('invocation-')) ||
            (t.name && t.name.startsWith('Таинственное воззвание:'))
        )
        .map(t => t.name.replace('Таинственное воззвание: ', ''));
      if (classInvocations.length > 0) {
        config.canSwapInvocation = true;
        config.existingInvocations = classInvocations;
      } else {
        config.canSwapInvocation = true;
        config.existingInvocations = [];
      }
    }

    if (newLevel >= 2) {
      config.eligibleInvocations = availableInvocations;
      config.invocationsOptions = mappedInvocations;
    }

    // 4.5. Mystic Arcanum (levels 11, 13, 15, 17)
    if ([11, 13, 15, 17].includes(newLevel)) {
      config.needsMysticArcanum = true;
      if (newLevel === 11) {
        config.arcanumCircle = 6;
        config.arcanumOptions = WARLOCK_MYSTIC_ARCANUM_SPELLS[6];
      } else if (newLevel === 13) {
        config.arcanumCircle = 7;
        config.arcanumOptions = WARLOCK_MYSTIC_ARCANUM_SPELLS[7];
      } else if (newLevel === 15) {
        config.arcanumCircle = 8;
        config.arcanumOptions = WARLOCK_MYSTIC_ARCANUM_SPELLS[8];
      } else if (newLevel === 17) {
        config.arcanumCircle = 9;
        config.arcanumOptions = WARLOCK_MYSTIC_ARCANUM_SPELLS[9];
      }
    }

    // 4.6. Fiendish Resilience at level 10 (The Fiend)
    if (newLevel === 10 && (rawSubclass.includes('исчадие') || rawSubclass.includes('fiend'))) {
      config.needsFiendResilience = true;
      config.fiendResilienceOptions = [
        'дробящий', 'колющий', 'рубящий', 'огонь', 'холод', 'электричество', 'звук', 'кислота', 'яд', 'некротический', 'излучение'
      ];
    }
  }

  // 5. Ranger Hunter Choices (exclude Gloom Stalker "Сумрачный охотник")
  const isHunterRanger =
    normClass === 'Следопыт' &&
    (rawSubclass === 'охотник' ||
      rawSubclass === 'hunter' ||
      (rawSubclass.includes('охотник') && !rawSubclass.includes('сумрачн')));

  // Level 3: Hunter's Prey
  if (isHunterRanger && newLevel === 3) {
    config.needsHunterChoice = true;
    config.hunterChoiceTitle = 'Добыча охотника';
    config.hunterOptions = HUNTER_PREY_OPTIONS;
  }

  // Level 7: Defensive Tactics
  if (isHunterRanger && newLevel === 7) {
    config.needsHunterChoice = true;
    config.hunterChoiceTitle = 'Оборонительная тактика';
    config.hunterOptions = HUNTER_DEFENSE_OPTIONS;
  }

  // Level 11: Multiattack
  if (isHunterRanger && newLevel === 11) {
    config.needsHunterChoice = true;
    config.hunterChoiceTitle = 'Мультиатака';
    config.hunterOptions = HUNTER_MULTIATTACK_OPTIONS;
  }

  // Level 15: Superior Hunter's Defense
  if (isHunterRanger && newLevel === 15) {
    config.needsHunterChoice = true;
    config.hunterChoiceTitle = 'Защита охотника';
    config.hunterOptions = HUNTER_SUPERIOR_DEFENSE_OPTIONS;
  }

  // 5b. Gloom Stalker Level 7: Iron Mind (Железный разум)
  if (
    normClass === 'Следопыт' &&
    newLevel === 7 &&
    (rawSubclass.includes('сумрачный') || rawSubclass.includes('gloom'))
  ) {
    config.needsSavingThrowProficiency = true;
    config.savingThrowTitle = 'Железный разум';
    if (!char.savingThrowProficiencies?.['МДР']) {
      config.savingThrowOptions = ['МДР'];
    } else {
      const alt: AbilityName[] = [];
      if (!char.savingThrowProficiencies?.['ИНТ']) alt.push('ИНТ');
      if (!char.savingThrowProficiencies?.['ХАР']) alt.push('ХАР');
      config.savingThrowOptions = alt.length > 0 ? alt : ['ИНТ', 'ХАР'];
    }
  }

  // 5c. Fey Wanderer Level 3: Otherworldly Glamour (Потустороннее очарование)
  if (
    normClass === 'Следопыт' &&
    newLevel === 3 &&
    (rawSubclass.includes('странник фей') || rawSubclass.includes('fey'))
  ) {
    config.needsFeyWandererSkill = true;
    config.feyWandererSkillOptions = ['Обман', 'Выступление', 'Убеждение'];
  }

  // 6. Barbarian Totem Choices
  // Level 3: Totem Spirit
  if (
    normClass === 'Варвар' &&
    newLevel === 3 &&
    (rawSubclass.includes('тотем') || rawSubclass.includes('totem'))
  ) {
    config.needsTotemChoice = true;
    config.totemChoiceTitle = 'Дух тотема';
    config.totemOptions = TOTEM_SPIRIT_OPTIONS;
  }

  // Level 6: Aspect of the Beast
  if (
    normClass === 'Варвар' &&
    newLevel === 6 &&
    (rawSubclass.includes('тотем') || rawSubclass.includes('totem'))
  ) {
    config.needsTotemChoice = true;
    config.totemChoiceTitle = 'Аспект зверя';
    config.totemOptions = TOTEM_ASPECT_OPTIONS;
    config.tigerSkillsOptions = ['Акробатика', 'Атлетика', 'Выживание', 'Скрытность'];
  }

  // Level 14: Totemic Attunement
  if (
    normClass === 'Варвар' &&
    newLevel === 14 &&
    (rawSubclass.includes('тотем') || rawSubclass.includes('totem'))
  ) {
    config.needsTotemChoice = true;
    config.totemChoiceTitle = 'Гармония тотема';
    config.totemOptions = TOTEM_ATTUNEMENT_OPTIONS;
  }

  // Path of the Giant Level 3
  if (
    normClass === 'Варвар' &&
    newLevel === 3 &&
    (rawSubclass.includes('великан') || rawSubclass.includes('giant'))
  ) {
    config.needsGiantChoice = true;
    config.giantCantripOptions = ['Искусство друидов', 'Чудотворство'];
    config.giantLanguageOptions = ['Великаний'];
  }

  // Barbarian Primal Knowledge (Optional: Levels 3 and 10)
  if (normClass === 'Варвар' && (newLevel === 3 || newLevel === 10)) {
    const barbarianSkills = ['Акробатика', 'Внимательность', 'Выживание', 'Запугивание', 'Природа', 'Уход за животными'];
    const unlearned = barbarianSkills.filter(s => !char.skillProficiencies?.[s]);
    if (unlearned.length > 0) {
      config.needsPrimalKnowledge = true;
      config.primalKnowledgeOptions = unlearned;
    }
  }

  // 6b. Rogue Subclasses Bonus Proficiencies (Level 3)
  if (normClass === 'Плут' && newLevel === 3) {
    if (rawSubclass.includes('убийц') || rawSubclass.includes('assassin')) {
      config.needsRogueTools = true;
      config.rogueToolsText = 'Инструменты: Набор для грима, инструменты отравителя';
    } else if (
      rawSubclass.includes('интриг') ||
      rawSubclass.includes('комбинатор') ||
      rawSubclass.includes('mastermind')
    ) {
      config.needsRogueTools = true;
      config.rogueToolsText = 'Инструменты: Набор для грима, набор для фальсификации, игровой набор; Языки: 2 языка на выбор';
    }
  }

  // 7. Fighter Battle Master Maneuvers (3 at L3; +2 at L7, L10, L15)
  if (
    normClass === 'Воин' &&
    [3, 7, 10, 15].includes(newLevel) &&
    (rawSubclass.includes('мастер') || rawSubclass.includes('battle'))
  ) {
    const knownTraits = char.traitsList || [];
    const available = BATTLE_MASTER_MANEUVERS.filter(
      m =>
        m.levelReq <= newLevel &&
        !knownTraits.some(
          t =>
            t.id === `maneuver-${m.id}` ||
            t.id === `feat-maneuver-${m.id}` ||
            (t.name && t.name.toLowerCase().includes(m.name.toLowerCase()))
        )
    );
    const count = newLevel === 3 ? 3 : 2;
    if (available.length > 0) {
      config.needsManeuvers = true;
      config.maneuverCount = Math.min(count, available.length);
      config.maneuverOptions = available;
    }
  }

  // 7b. Artificer Infusions (L2: choose 4; L6, L10: +2; swap 1 at any Artificer level >= 3)
  if (normClass === 'Изобретатель' && newLevel >= 2) {
    const existingInfusionTraits = (char.traitsList || []).filter(
      t =>
        (t.id && t.id.startsWith('infusion-')) ||
        (t.name && t.name.startsWith('Инфузия:'))
    );
    const knownInfusionIds = new Set(
      existingInfusionTraits
        .filter(t => t.id?.startsWith('infusion-'))
        .map(t => t.id.replace(/^infusion-/, '').replace(/-\d+$/, ''))
    );
    const knownInfusionNames = new Set(
      existingInfusionTraits.map(t => t.name.replace(/^Инфузия:\s*/i, '').trim().toLowerCase())
    );
    const availableInfusions = ARTIFICER_INFUSIONS.filter(
      inf =>
        inf.levelReq <= newLevel &&
        (inf.id === 'kopiya-magicheskogo-predmeta' ||
          (!knownInfusionIds.has(inf.id) && !knownInfusionNames.has(inf.name.toLowerCase())))
    );
    if ([2, 6, 10].includes(newLevel)) {
      config.needsInfusions = true;
      config.infusionCount = newLevel === 2 ? 4 : 2;
      config.infusionOptions = availableInfusions;
    }
    if (newLevel >= 3 && existingInfusionTraits.length > 0) {
      config.canSwapInfusion = true;
      config.existingInfusions = existingInfusionTraits.map(t =>
        t.name.replace(/^Инфузия:\s*/i, '')
      );
      if (!config.infusionOptions) {
        config.infusionOptions = availableInfusions;
      }
    }
  }

  // 7c. Fighter Rune Knight Runes (L3: 2; L7: +1; L10: +1; swap 1 at L4+)
  if (
    normClass === 'Воин' &&
    newLevel >= 3 &&
    (rawSubclass.includes('рунн') || rawSubclass.includes('rune'))
  ) {
    const existingRuneTraits = (char.traitsList || []).filter(
      t =>
        (t.id && t.id.startsWith('rune-')) ||
        (t.name && t.name.startsWith('Руна:'))
    );
    const knownRuneIds = new Set(
      existingRuneTraits.filter(t => t.id?.startsWith('rune-')).map(t => t.id.replace('rune-', ''))
    );
    const knownRuneNames = new Set(
      existingRuneTraits.map(t => t.name.replace(/^Руна:\s*/i, '').trim().toLowerCase())
    );
    const availableRunes = FIGHTER_RUNES.filter(
      r =>
        r.levelReq <= newLevel &&
        !knownRuneIds.has(r.id) &&
        !knownRuneNames.has(r.name.toLowerCase())
    );
    if ([3, 7, 10].includes(newLevel) && availableRunes.length > 0) {
      config.needsRunes = true;
      config.runeCount = Math.min(newLevel === 3 ? 2 : 1, availableRunes.length);
      config.runeOptions = availableRunes;
    }
    if (newLevel >= 4 && existingRuneTraits.length > 0) {
      config.canSwapRune = true;
      config.existingRunes = existingRuneTraits.map(t => t.name.replace(/^Руна:\s*/i, ''));
      if (!config.runeOptions) {
        config.runeOptions = availableRunes;
      }
    }
  }

  // 7d. Fighter Arcane Archer Shots (L3: 2 shots + Магия/Природа + Фокусы/Искусство друидов; L7, L10: +1 shot)
  if (
    normClass === 'Воин' &&
    [3, 7, 10].includes(newLevel) &&
    (rawSubclass.includes('мистический лучник') || rawSubclass.includes('arcane archer'))
  ) {
    const existingShotTraits = (char.traitsList || []).filter(
      t =>
        (t.id && t.id.startsWith('arcane-shot-')) ||
        (t.name && t.name.startsWith('Магический выстрел:'))
    );
    const knownShotIds = new Set(
      existingShotTraits
        .filter(t => t.id?.startsWith('arcane-shot-'))
        .map(t => t.id.replace('arcane-shot-', ''))
    );
    const knownShotNames = new Set(
      existingShotTraits.map(t => t.name.replace(/^Магический выстрел:\s*/i, '').trim().toLowerCase())
    );
    const availableShots = FIGHTER_ARCANE_SHOTS.filter(
      s =>
        s.levelReq <= newLevel &&
        !knownShotIds.has(s.id) &&
        !knownShotNames.has(s.name.toLowerCase())
    );
    if (availableShots.length > 0) {
      config.needsArcaneShots = true;
      config.arcaneShotCount = Math.min(newLevel === 3 ? 2 : 1, availableShots.length);
      config.arcaneShotOptions = availableShots;
    }
    if (newLevel === 3) {
      config.needsArcaneArcherSkill = true;
      const archerSkills = ['Магия', 'Природа'];
      const unlearnedArcherSkills = archerSkills.filter(s => !char.skillProficiencies?.[s]);
      config.arcaneArcherSkillOptions =
        unlearnedArcherSkills.length > 0 ? unlearnedArcherSkills : archerSkills;
      const knownSet = new Set(
        [...(char.cantrips || []), ...(char.spellsByLevel?.[0] || []).map(s => s.name)].map(s =>
          s.trim().toLowerCase()
        )
      );
      const archerCantrips = ['Фокусы', 'Искусство друидов'];
      const unlearnedArcherCantrips = archerCantrips.filter(c => !knownSet.has(c.toLowerCase()));
      config.arcaneArcherCantripOptions =
        unlearnedArcherCantrips.length > 0 ? unlearnedArcherCantrips : archerCantrips;
    }
  }

  // 7e. Monk Way of the Four Elements Disciplines (L3: 1 + auto 'Родство со стихией'; L6: 1 + optional swap)
  if (
    normClass === 'Монах' &&
    [3, 6].includes(newLevel) &&
    (rawSubclass.includes('четырёх стихий') ||
      rawSubclass.includes('четырех стихий') ||
      rawSubclass.includes('four elements'))
  ) {
    const existingDisciplineTraits = (char.traitsList || []).filter(
      t =>
        (t.id && t.id.startsWith('discipline-')) ||
        (t.name && t.name.startsWith('Стихийная практика:'))
    );
    const knownDisciplineIds = new Set(
      existingDisciplineTraits
        .filter(t => t.id?.startsWith('discipline-'))
        .map(t => t.id.replace('discipline-', ''))
    );
    const knownDisciplineNames = new Set(
      existingDisciplineTraits.map(t =>
        t.name.replace(/^Стихийная практика:\s*/i, '').trim().toLowerCase()
      )
    );
    const availableDisciplines = MONK_ELEMENTAL_DISCIPLINES.filter(
      d =>
        d.id !== 'rodstvo-so-stihiey' &&
        d.levelReq <= newLevel &&
        !knownDisciplineIds.has(d.id) &&
        !knownDisciplineNames.has(d.name.toLowerCase())
    );
    if (availableDisciplines.length > 0) {
      config.needsElementalDisciplines = true;
      config.elementalDisciplineCount = 1;
      config.elementalDisciplineOptions = availableDisciplines;
    }
    if (newLevel === 6) {
      const swappableDisciplines = existingDisciplineTraits
        .filter(
          t =>
            t.id !== 'discipline-rodstvo-so-stihiey' &&
            !t.name.toLowerCase().includes('родство со стихией')
        )
        .map(t => t.name.replace(/^Стихийная практика:\s*/i, ''));
      if (swappableDisciplines.length > 0) {
        config.canSwapElementalDiscipline = true;
        config.existingElementalDisciplines = swappableDisciplines;
      }
    }
  }

  // 8. Alternate Barbarian Savage Exploits
  if (normClass === 'Альтернативный варвар') {
    let count = 0;
    if (newLevel === 2) count = 2;
    else if ([5, 7, 9, 11, 13, 17].includes(newLevel)) count = 1;

    if (count > 0) {
      config.needsBarbarianExploits = true;
      config.barbarianExploitCount = count;
      const maxDegree = newLevel >= 17 ? 5 : newLevel >= 13 ? 4 : newLevel >= 9 ? 3 : newLevel >= 5 ? 2 : 1;

      // Track already known exploits (for warning badges without blocking selection)
      const knownIds = new Set<string>();
      const existingTraits = ((char.traitsList || (char as any).traits || []) as any[]);
      existingTraits.forEach(t => {
        if (t.id && t.id.startsWith('exploit-')) {
          knownIds.add(t.id.replace('exploit-', ''));
        }
        BARBARIAN_EXPLOITS.forEach(e => {
          if (t.name?.toLowerCase().includes(e.name.toLowerCase())) {
            knownIds.add(e.id);
          }
        });
      });
      if (typeof char.featuresTraits === 'string' && char.featuresTraits) {
        BARBARIAN_EXPLOITS.forEach(e => {
          if (char.featuresTraits.toLowerCase().includes(e.name.toLowerCase())) {
            knownIds.add(e.id);
          }
        });
      }

      config.knownExploitIds = Array.from(knownIds);

      config.barbarianExploitOptions = BARBARIAN_EXPLOITS.filter(e => {
        if (e.degree > maxDegree) return false;
        const check = isBarbarianExploitEligible(e, char, newLevel);
        return check.eligible;
      });
    } else {
      config.needsBarbarianExploits = false;
    }
  }

  return config;
}

export function isBarbarianExploitEligible(
  exploit: BarbarianExploit,
  char: CharacterData,
  level: number
): { eligible: boolean; reason?: string } {
  const prereq = exploit.prerequisite ? exploit.prerequisite.toLowerCase() : '';
  if (!prereq) return { eligible: true };

  // 1. Level check
  const lvlMatch = prereq.match(/(\d+)\s*уровень/);
  if (lvlMatch) {
    const requiredLevel = parseInt(lvlMatch[1], 10);
    if (level < requiredLevel) {
      return { eligible: false, reason: `Требуется ${requiredLevel} уровень` };
    }
  }

  // 2. Skill checks (case-insensitive, checking proficiencies, expertise and skills record)
  const hasSkill = (skillName: string) => {
    const target = skillName.toLowerCase();
    const checkObj = (obj?: Record<string, any>) => {
      if (!obj) return false;
      for (const [k, v] of Object.entries(obj)) {
        if (k.toLowerCase() === target && Boolean(v)) return true;
        if (typeof v === 'object' && v !== null && k.toLowerCase() === target && (v.proficient || v.expertise)) return true;
      }
      return false;
    };
    return (
      checkObj(char.skillProficiencies) ||
      checkObj(char.skillExpertise) ||
      checkObj((char as any).skills)
    );
  };

  if (prereq.includes('владение навыком атлетика') && !hasSkill('Атлетика')) {
    return { eligible: false, reason: 'Требуется владение навыком Атлетика' };
  }
  if (prereq.includes('владение навыком уход за животными') && !hasSkill('Уход за животными')) {
    return { eligible: false, reason: 'Требуется владение навыком Уход за животными' };
  }
  if (prereq.includes('запугивание или уход за животными')) {
    if (!hasSkill('Запугивание') && !hasSkill('Уход за животными')) {
      return { eligible: false, reason: 'Требуется владение навыком Запугивание или Уход за животными' };
    }
  }

  // 3. Ability score checks
  const getScore = (stat: AbilityName) => getTotalScore(char, stat);

  if (prereq.includes('сила или телосложение')) {
    const m = prereq.match(/сила или телосложение\s*(\d+)/);
    const val = m ? parseInt(m[1], 10) : 11;
    if (getScore('СИЛ') < val && getScore('ТЕЛ') < val) {
      return { eligible: false, reason: `Требуется Сила или Телосложение ${val}+` };
    }
  } else if (prereq.includes('телосложение или сила')) {
    const m = prereq.match(/телосложение или сила\s*(\d+)/);
    const val = m ? parseInt(m[1], 10) : 15;
    if (getScore('СИЛ') < val && getScore('ТЕЛ') < val) {
      return { eligible: false, reason: `Требуется Сила или Телосложение ${val}+` };
    }
  } else if (prereq.includes('сила или ловкость')) {
    const m = prereq.match(/сила или ловкость\s*(\d+)/);
    const val = m ? parseInt(m[1], 10) : 13;
    if (getScore('СИЛ') < val && getScore('ЛОВ') < val) {
      return { eligible: false, reason: `Требуется Сила или Ловкость ${val}+` };
    }
  } else if (prereq.includes('харизма или сила')) {
    const m = prereq.match(/харизма или сила\s*(\d+)/);
    const val = m ? parseInt(m[1], 10) : 11;
    if (getScore('ХАР') < val && getScore('СИЛ') < val) {
      return { eligible: false, reason: `Требуется Харизма или Сила ${val}+` };
    }
  } else if (prereq.includes('телосложение или харизма')) {
    const m = prereq.match(/телосложение или харизма\s*(\d+)/);
    const val = m ? parseInt(m[1], 10) : 13;
    if (getScore('ТЕЛ') < val && getScore('ХАР') < val) {
      return { eligible: false, reason: `Требуется Телосложение или Харизма ${val}+` };
    }
  } else if (prereq.includes('телосложение или мудрость')) {
    const m = prereq.match(/телосложение или мудрость\s*(\d+)/);
    const val = m ? parseInt(m[1], 10) : 13;
    if (getScore('ТЕЛ') < val && getScore('МДР') < val) {
      return { eligible: false, reason: `Требуется Телосложение или Мудрость ${val}+` };
    }
  } else if (prereq.includes('сила или мудрость')) {
    const m = prereq.match(/сила или мудрость\s*(\d+)/);
    const val = m ? parseInt(m[1], 10) : 15;
    if (getScore('СИЛ') < val && getScore('МДР') < val) {
      return { eligible: false, reason: `Требуется Сила или Мудрость ${val}+` };
    }
  } else {
    const singleChecks: [RegExp, AbilityName, string][] = [
      [/сила\s*(\d+)/, 'СИЛ', 'Сила'],
      [/ловкость\s*(\d+)/, 'ЛОВ', 'Ловкость'],
      [/телосложение\s*(\d+)/, 'ТЕЛ', 'Телосложение'],
      [/мудрость\s*(\d+)/, 'МДР', 'Мудрость'],
      [/харизма\s*(\d+)/, 'ХАР', 'Харизма'],
    ];
    for (const [regex, stat, name] of singleChecks) {
      const m = prereq.match(regex);
      if (m) {
        const val = parseInt(m[1], 10);
        if (getScore(stat) < val) {
          return { eligible: false, reason: `Требуется ${name} ${val}+` };
        }
      }
    }
  }

  return { eligible: true };
}

// ── Third-Casters Spell Slots (Eldritch Knight / Arcane Trickster) ──
export function getThirdCasterSpellSlots(level: number): Record<number, number> | null {
  if (level < 3) return null;
  if (level <= 3) return { 1: 2 };
  if (level <= 6) return { 1: 3 };
  if (level <= 9) return { 1: 4, 2: 2 };
  if (level <= 12) return { 1: 4, 2: 3 };
  if (level <= 15) return { 1: 4, 2: 3, 3: 2 };
  if (level <= 18) return { 1: 4, 2: 3, 3: 3 };
  return { 1: 4, 2: 3, 3: 3, 4: 1 };
}

// ── Known Spells Extraction and Level-Up Spell Filtering ──

export function normalizeSpellName(name: string): string {
  return name.trim().toLowerCase();
}

/**
 * Returns a Set of normalized lowercase spell names known by the character,
 * including cantrips, leveled spells from spellsByLevel, legacy spells array,
 * and any optional additional spell names (e.g. from auto-spells or racial traits).
 */
export function getKnownSpellNames(
  char?: Partial<CharacterData> | null,
  additionalSpells?: (string | undefined | null)[]
): Set<string> {
  const known = new Set<string>();

  const add = (name?: string | null) => {
    if (!name || typeof name !== 'string') return;
    const norm = normalizeSpellName(name);
    if (norm) known.add(norm);
  };

  if (char) {
    // 1. Cantrips
    if (Array.isArray(char.cantrips)) {
      char.cantrips.forEach(add);
    }

    // 2. Leveled spells
    if (char.spellsByLevel && typeof char.spellsByLevel === 'object') {
      Object.values(char.spellsByLevel).forEach(levelList => {
        if (Array.isArray(levelList)) {
          levelList.forEach(entry => add(entry?.name));
        }
      });
    }

    // 3. Fallback / legacy spells array
    if (Array.isArray((char as unknown as { spells?: unknown }).spells)) {
      const legacySpells = (char as unknown as { spells: unknown[] }).spells;
      legacySpells.forEach((entry: unknown) => {
        if (typeof entry === 'string') add(entry);
        else if (entry && typeof (entry as { name?: unknown }).name === 'string') {
          add((entry as { name: string }).name);
        }
      });
    }
  }

  // 4. Additional spell names (autoSpells, racial spells, sibling choices, etc.)
  if (Array.isArray(additionalSpells)) {
    additionalSpells.forEach(add);
  }

  return known;
}

/**
 * Filters a list of DndSpell objects to exclude any spells whose normalized name
 * is already in the knownSet, while keeping currentSpellName if specified.
 */
export function filterAvailableSpells(
  spells: DndSpell[],
  knownSet: Set<string>,
  currentSpellName?: string | null
): DndSpell[] {
  const currentNorm = currentSpellName ? normalizeSpellName(currentSpellName) : null;
  return spells.filter(spell => {
    const spellNorm = normalizeSpellName(spell.name);
    if (currentNorm && spellNorm === currentNorm) {
      return true;
    }
    return !knownSet.has(spellNorm);
  });
}

