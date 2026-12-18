// Canonical ID resolvers, predicates, and lazy backfill for D&D 5e Character Sheet.
// Deliberately zero-dependency on heavy compendium JSONs (classes-core, races-core, feats-core)
// so importing this from dnd-types.ts does not bloat page.tsx's client bundle.

import type { CharacterData, LevelUpEntry, TraitItem, TraitKind } from './character/types';

/** Normalize text for lookup: lowercase, trim, ё -> е, collapse whitespace. */
export function normKey(value?: string | null): string {
  if (!value) return '';
  return value
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ');
}

/** Strip trailing "-mpmm" suffix from MPMM race IDs for canonical base-race comparison. */
export function stripRaceEditionSuffix(raceId?: string | null): string {
  if (!raceId) return '';
  return raceId.toLowerCase().replace(/-mpmm$/, '');
}

// ── 1. Classes ──

const CLASS_ALIASES: Record<string, string[]> = {
  'alt-barbarian': ['альтернативный варвар', 'alternative barbarian', 'alt-barbarian', 'alt barbarian'],
  barbarian: ['варвар', 'barbarian'],
  bard: ['бард', 'bard'],
  cleric: ['жрец', 'клерик', 'cleric'],
  druid: ['друид', 'druid'],
  fighter: ['воин', 'боец', 'fighter'],
  monk: ['монах', 'monk'],
  paladin: ['паладин', 'paladin'],
  ranger: ['следопыт', 'рейнджер', 'ranger'],
  rogue: ['плут', 'разбойник', 'вор', 'rogue'],
  sorcerer: ['чародей', 'сорсерер', 'sorcerer'],
  warlock: ['колдун', 'чернокнижник', 'варлок', 'warlock'],
  wizard: ['волшебник', 'маг', 'wizard'],
  artificer: ['изобретатель', 'артифицер', 'artificer'],
};

const CLASS_EXACT_MAP = new Map<string, string>();
for (const [id, names] of Object.entries(CLASS_ALIASES)) {
  CLASS_EXACT_MAP.set(id, id);
  for (const name of names) {
    CLASS_EXACT_MAP.set(normKey(name), id);
  }
}

// Ordered longest-first so "альтернативный варвар" matches before "варвар"
const CLASS_SUBSTRING_ENTRIES: Array<[string, string]> = Object.entries(CLASS_ALIASES)
  .flatMap(([id, names]) => names.map((n): [string, string] => [normKey(n), id]))
  .sort((a, b) => b[0].length - a[0].length);

export function resolveClassId(input?: string | null): string | undefined {
  const k = normKey(input);
  if (!k) return undefined;
  const exact = CLASS_EXACT_MAP.get(k);
  if (exact) return exact;
  // Strip parenthesized subclass if present: "Воин (Чемпион)" -> "воин"
  const parenIdx = k.indexOf('(');
  if (parenIdx > 0) {
    const base = k.slice(0, parenIdx).trim();
    const baseExact = CLASS_EXACT_MAP.get(base);
    if (baseExact) return baseExact;
  }
  for (const [alias, id] of CLASS_SUBSTRING_ENTRIES) {
    if (k.includes(alias)) return id;
  }
  return undefined;
}

// ── 2. Subclasses ──

interface SubclassEntry {
  id: string;
  classId?: string;
  aliases: string[];
}

const SUBCLASS_ENTRIES: SubclassEntry[] = [
  // Fighter
  { id: 'champion', classId: 'fighter', aliases: ['чемпион', 'champion'] },
  { id: 'battle-master', classId: 'fighter', aliases: ['мастер боевых искусств', 'боевой мастер', 'battle master', 'battlemaster'] },
  { id: 'eldritch-knight', classId: 'fighter', aliases: ['мистический рыцарь', 'eldritch knight'] },
  { id: 'arcane-archer', classId: 'fighter', aliases: ['мистический лучник', 'arcane archer'] },
  { id: 'cavalier', classId: 'fighter', aliases: ['кавалерист', 'cavalier'] },
  { id: 'samurai', classId: 'fighter', aliases: ['самурай', 'samurai'] },
  { id: 'echo-knight', classId: 'fighter', aliases: ['рыцарь эха', 'echo knight'] },
  { id: 'psi-warrior', classId: 'fighter', aliases: ['пси-воин', 'пси воин', 'psi warrior'] },
  { id: 'rune-knight', classId: 'fighter', aliases: ['рунный рыцарь', 'rune knight'] },
  // Rogue
  { id: 'thief', classId: 'rogue', aliases: ['вор', 'thief'] },
  { id: 'assassin', classId: 'rogue', aliases: ['убийца', 'ассасин', 'assassin'] },
  { id: 'arcane-trickster', classId: 'rogue', aliases: ['мистический ловкач', 'arcane trickster'] },
  { id: 'swashbuckler', classId: 'rogue', aliases: ['дуэлянт', 'головорез', 'swashbuckler'] },
  { id: 'mastermind', classId: 'rogue', aliases: ['комбинатор', 'мастер интриг', 'mastermind'] },
  { id: 'inquisitive', classId: 'rogue', aliases: ['сыщик', 'inquisitive'] },
  { id: 'scout', classId: 'rogue', aliases: ['скаут', 'разведчик', 'scout'] },
  { id: 'phantom', classId: 'rogue', aliases: ['фантом', 'phantom'] },
  { id: 'soulknife', classId: 'rogue', aliases: ['клинок души', 'soulknife'] },
  // Barbarian
  { id: 'berserker', classId: 'barbarian', aliases: ['путь берсерка', 'берсерк', 'berserker'] },
  { id: 'totem-warrior', classId: 'barbarian', aliases: ['путь тотемного воина', 'тотемный воин', 'totem warrior'] },
  { id: 'ancestral-guardian', classId: 'barbarian', aliases: ['путь предка-хранителя', 'предок-хранитель', 'путь хранителя предков', 'хранитель предков', 'ancestral guardian'] },
  { id: 'storm-herald', classId: 'barbarian', aliases: ['путь буревестника', 'буревестник', 'storm herald'] },
  { id: 'zealot', classId: 'barbarian', aliases: ['путь фанатика', 'фанатик', 'zealot'] },
  { id: 'beast', classId: 'barbarian', aliases: ['путь зверя', 'зверь', 'path of the beast'] },
  { id: 'wild-magic', classId: 'barbarian', aliases: ['путь дикой магии'] },
  // Bard
  { id: 'lore', classId: 'bard', aliases: ['коллегия знаний', 'lore', 'college of lore'] },
  { id: 'valor', classId: 'bard', aliases: ['коллегия доблести', 'valor', 'college of valor'] },
  { id: 'swords', classId: 'bard', aliases: ['коллегия мечей', 'swords', 'college of swords'] },
  { id: 'glamour', classId: 'bard', aliases: ['коллегия очарования', 'glamour', 'college of glamour'] },
  { id: 'whispers', classId: 'bard', aliases: ['коллегия шепотов', 'whispers', 'college of whispers'] },
  { id: 'eloquence', classId: 'bard', aliases: ['коллегия красноречия', 'eloquence', 'college of eloquence'] },
  { id: 'creation', classId: 'bard', aliases: ['коллегия созидания', 'creation', 'college of creation'] },
  { id: 'spirits', classId: 'bard', aliases: ['коллегия духов', 'spirits', 'college of spirits'] },
  // Cleric
  { id: 'life', classId: 'cleric', aliases: ['домен жизни', 'life domain'] },
  { id: 'light', classId: 'cleric', aliases: ['домен света', 'light domain'] },
  { id: 'war', classId: 'cleric', aliases: ['домен войны', 'war domain'] },
  { id: 'tempest', classId: 'cleric', aliases: ['домен бури', 'tempest domain'] },
  { id: 'knowledge', classId: 'cleric', aliases: ['домен знаний', 'knowledge domain'] },
  { id: 'trickery', classId: 'cleric', aliases: ['домен обмана', 'trickery domain'] },
  { id: 'nature', classId: 'cleric', aliases: ['домен природы', 'nature domain'] },
  { id: 'forge', classId: 'cleric', aliases: ['домен кузни', 'домен кузницы', 'forge domain', 'кузни', 'кузницы'] },
  { id: 'twilight', classId: 'cleric', aliases: ['домен сумерек', 'twilight domain'] },
  { id: 'grave', classId: 'cleric', aliases: ['домен упокоения', 'домен могилы', 'grave domain'] },
  { id: 'order', classId: 'cleric', aliases: ['домен порядка', 'order domain'] },
  { id: 'peace', classId: 'cleric', aliases: ['домен мира', 'peace domain'] },
  { id: 'arcana', classId: 'cleric', aliases: ['домен магии', 'arcana domain'] },
  { id: 'death', classId: 'cleric', aliases: ['домен смерти', 'death domain'] },
  // Druid
  { id: 'land', classId: 'druid', aliases: ['круг земли', 'circle of the land'] },
  { id: 'moon', classId: 'druid', aliases: ['круг луны', 'circle of the moon'] },
  { id: 'shepherd', classId: 'druid', aliases: ['круг пастыря', 'circle of the shepherd'] },
  { id: 'dreams', classId: 'druid', aliases: ['круг снов', 'circle of dreams'] },
  { id: 'spores', classId: 'druid', aliases: ['круг спор', 'circle of spores'] },
  { id: 'stars', classId: 'druid', aliases: ['круг звезд', 'circle of stars'] },
  { id: 'wildfire', classId: 'druid', aliases: ['круг дикого огня', 'circle of wildfire'] },
  // Monk
  { id: 'open-hand', classId: 'monk', aliases: ['путь открытой ладони', 'open hand'] },
  { id: 'shadow', classId: 'monk', aliases: ['путь тени', 'way of shadow'] },
  { id: 'four-elements', classId: 'monk', aliases: ['путь четырех стихий', 'four elements'] },
  { id: 'kensei', classId: 'monk', aliases: ['путь кэнсэя', 'путь кенсея', 'kensei'] },
  { id: 'drunken-master', classId: 'monk', aliases: ['путь пьяного мастера', 'drunken master'] },
  { id: 'sun-soul', classId: 'monk', aliases: ['путь солнечной души', 'sun soul'] },
  { id: 'astral-self', classId: 'monk', aliases: ['путь астрального тела', 'astral self'] },
  { id: 'mercy', classId: 'monk', aliases: ['путь милосердия', 'way of mercy'] },
  // Paladin
  { id: 'devotion', classId: 'paladin', aliases: ['клятва преданности', 'oath of devotion'] },
  { id: 'ancients', classId: 'paladin', aliases: ['клятва древних', 'oath of the ancients'] },
  { id: 'vengeance', classId: 'paladin', aliases: ['клятва мести', 'oath of vengeance'] },
  { id: 'crown', classId: 'paladin', aliases: ['клятва короны', 'oath of the crown'] },
  { id: 'conquest', classId: 'paladin', aliases: ['клятва покорения', 'oath of conquest'] },
  { id: 'redemption', classId: 'paladin', aliases: ['клятва искупления', 'oath of redemption'] },
  { id: 'glory', classId: 'paladin', aliases: ['клятва славы', 'oath of glory'] },
  { id: 'watchers', classId: 'paladin', aliases: ['клятва смотрителей', 'oath of the watchers'] },
  { id: 'oathbreaker', classId: 'paladin', aliases: ['клятвопреступник', 'oathbreaker'] },
  // Ranger
  { id: 'hunter', classId: 'ranger', aliases: ['охотник', 'hunter'] },
  { id: 'beast-master', classId: 'ranger', aliases: ['повелитель зверей', 'beast master'] },
  { id: 'gloom-stalker', classId: 'ranger', aliases: ['сумрачный охотник', 'gloom stalker'] },
  { id: 'horizon-walker', classId: 'ranger', aliases: ['странник горизонта', 'horizon walker'] },
  { id: 'monster-slayer', classId: 'ranger', aliases: ['убийца чудовищ', 'monster slayer'] },
  { id: 'fey-wanderer', classId: 'ranger', aliases: ['странник фей', 'fey wanderer'] },
  { id: 'swarmkeeper', classId: 'ranger', aliases: ['хранитель роя', 'swarmkeeper'] },
  { id: 'drakewarden', classId: 'ranger', aliases: ['наездник на дрейке', 'драконий страж', 'drakewarden'] },
  // Sorcerer
  { id: 'draconic', classId: 'sorcerer', aliases: ['наследие драконьей крови', 'драконья кровь', 'драконье наследие', 'draconic bloodline', 'draconic'] },
  { id: 'wild-magic', classId: 'sorcerer', aliases: ['дикая магия', 'wild magic'] },
  { id: 'divine-soul', classId: 'sorcerer', aliases: ['божественная душа', 'divine soul'] },
  { id: 'shadow-magic', classId: 'sorcerer', aliases: ['теневая магия', 'shadow magic'] },
  { id: 'storm-sorcery', classId: 'sorcerer', aliases: ['штормовое колдовство', 'storm sorcery'] },
  { id: 'aberrant-mind', classId: 'sorcerer', aliases: ['аберрантный разум', 'aberrant mind'] },
  { id: 'clockwork-soul', classId: 'sorcerer', aliases: ['заводная душа', 'clockwork soul'] },
  // Warlock
  { id: 'fiend', classId: 'warlock', aliases: ['исчадие', 'the fiend', 'fiend'] },
  { id: 'hexblade', classId: 'warlock', aliases: ['ведьмовской клинок', 'hexblade'] },
  { id: 'archfey', classId: 'warlock', aliases: ['архифея', 'the archfey', 'archfey'] },
  { id: 'great-old-one', classId: 'warlock', aliases: ['великий древний', 'the great old one', 'great old one'] },
  { id: 'celestial', classId: 'warlock', aliases: ['небожитель', 'the celestial', 'celestial'] },
  { id: 'genie', classId: 'warlock', aliases: ['гений', 'джинн', 'the genie', 'genie'] },
  { id: 'undead', classId: 'warlock', aliases: ['нежить', 'the undead', 'undead'] },
  { id: 'undying', classId: 'warlock', aliases: ['бессмертный', 'the undying', 'undying'] },
  { id: 'fathomless', classId: 'warlock', aliases: ['бездонный', 'the fathomless', 'fathomless'] },
  // Wizard
  { id: 'evocation', classId: 'wizard', aliases: ['школа воплощения', 'evocation'] },
  { id: 'abjuration', classId: 'wizard', aliases: ['школа ограждения', 'abjuration'] },
  { id: 'divination', classId: 'wizard', aliases: ['школа прорицания', 'divination'] },
  { id: 'necromancy', classId: 'wizard', aliases: ['школа некромантии', 'necromancy'] },
  { id: 'illusion', classId: 'wizard', aliases: ['школа иллюзии', 'illusion'] },
  { id: 'enchantment', classId: 'wizard', aliases: ['школа очарования', 'enchantment'] },
  { id: 'conjuration', classId: 'wizard', aliases: ['школа вызова', 'conjuration'] },
  { id: 'transmutation', classId: 'wizard', aliases: ['школа преобразования', 'transmutation'] },
  { id: 'bladesinging', classId: 'wizard', aliases: ['песнь клинка', 'bladesinging', 'bladesinger'] },
  { id: 'war-magic', classId: 'wizard', aliases: ['военная магия', 'магия войны', 'war magic', 'war-magic'] },
  { id: 'chronurgy', classId: 'wizard', aliases: ['магия хронургии', 'хронургия', 'chronurgy'] },
  { id: 'graviturgy', classId: 'wizard', aliases: ['магия гравитургии', 'гравитургия', 'graviturgy'] },
  { id: 'scribes', classId: 'wizard', aliases: ['орден писцов', 'order of scribes', 'scribes'] },
  // Artificer
  { id: 'alchemist', classId: 'artificer', aliases: ['алхимик', 'alchemist'] },
  { id: 'armorer', classId: 'artificer', aliases: ['бронник', 'armorer'] },
  { id: 'artillerist', classId: 'artificer', aliases: ['артиллерист', 'artillerist'] },
  { id: 'battle-smith', classId: 'artificer', aliases: ['боевой кузнец', 'battle smith'] },
];

export function resolveSubclassId(input?: string | null, classId?: string): string | undefined {
  const k = normKey(input);
  if (!k) return undefined;

  const candidates = classId
    ? SUBCLASS_ENTRIES.filter(e => !e.classId || e.classId === classId)
    : SUBCLASS_ENTRIES;

  // 1. Exact ID or alias match (preferring class-matched entries)
  for (const entry of candidates) {
    if (entry.id === k) return entry.id;
    for (const alias of entry.aliases) {
      if (normKey(alias) === k) return entry.id;
    }
  }
  if (classId) {
    // Also check all entries for exact match if classId didn't match
    for (const entry of SUBCLASS_ENTRIES) {
      if (entry.id === k) return entry.id;
      for (const alias of entry.aliases) {
        if (normKey(alias) === k) return entry.id;
      }
    }
  }

  // 2. Substring match (longest alias first)
  const pool = [...candidates, ...(classId ? SUBCLASS_ENTRIES.filter(e => e.classId && e.classId !== classId) : [])];
  let best: { id: string; len: number } | undefined;
  for (const entry of pool) {
    for (const alias of entry.aliases) {
      const a = normKey(alias);
      if (a.length >= 4 && k.includes(a)) {
        if (!best || a.length > best.len) {
          best = { id: entry.id, len: a.length };
        }
      }
    }
  }
  return best?.id;
}

// ── 3. Races & Subraces ──

const RACE_ALIASES: Record<string, string[]> = {
  'half-orc': ['полуорк', 'half-orc', 'half orc'],
  'half-elf': ['полуэльф', 'half-elf', 'half elf'],
  'simic-hybrid': ['гибрид симиков', 'симик', 'simic hybrid', 'simic'],
  'thri-kreen': ['три-крин', 'трикрин', 'thri-kreen', 'thrikreen'],
  'yuan-ti-pureblood': ['юань-ти', 'юаньти', 'yuan-ti', 'yuan-ti pureblood'],
  'custom-lineage': ['свое происхождение', 'custom lineage'],
  'astral-elf': ['астральный эльф', 'astral elf'],
  human: ['человек', 'human'],
  elf: ['эльф', 'высший эльф', 'лесной эльф', 'темный эльф', 'дроу', 'морской эльф', 'шадар-кай', 'эладрин', 'elf', 'drow'],
  dwarf: ['дварф', 'дворф', 'горный дварф', 'холмовой дварф', 'дуэргар', 'dwarf', 'duergar'],
  halfling: ['полурослик', 'халфлинг', 'halfling'],
  dragonborn: ['драконорожденный', 'dragonborn'],
  gnome: ['гном', 'лесной гном', 'скальный гном', 'глубинный гном', 'свирфнеблин', 'gnome'],
  tiefling: ['тифлинг', 'tiefling'],
  goliath: ['голиаф', 'goliath'],
  firbolg: ['фирболг', 'firbolg'],
  bugbear: ['багбир', 'bugbear'],
  loxodon: ['локсодон', 'loxodon'],
  centaur: ['кентавр', 'centaur'],
  orc: ['орк', 'orc'],
  warforged: ['кованый', 'варфордж', 'warforged'],
  tortle: ['тортл', 'tortle'],
  lizardfolk: ['людоящер', 'ящеролюд', 'lizardfolk'],
  autognome: ['автогном', 'autognome'],
  locathah: ['локата', 'locathah'],
  gith: ['гит', 'гитъянки', 'гитцераи', 'гитцерай', 'gith', 'githyanki', 'githzerai'],
  aasimar: ['аасимар', 'aasimar'],
  genasi: ['дженази', 'генази', 'genasi'],
  tabaxi: ['табакси', 'tabaxi'],
  kenku: ['кенку', 'kenku'],
  triton: ['тритон', 'triton'],
  kobold: ['кобольд', 'kobold'],
  goblin: ['гоблин', 'goblin'],
  hobgoblin: ['хобгоблин', 'hobgoblin'],
  changeling: ['чейнджлинг', 'перевертыш', 'changeling'],
  kalashtar: ['калаштар', 'kalashtar'],
  shifter: ['шифтер', 'оборотень', 'shifter'],
  aarakocra: ['ааракокра', 'aarakocra'],
  satyr: ['сатир', 'satyr'],
  fairy: ['фэйри', 'фея', 'fairy'],
  harengon: ['зайцегон', 'харенгон', 'harengon'],
  owlin: ['совлин', 'оулин', 'owlin'],
};

const RACE_EXACT_MAP = new Map<string, string>();
for (const [id, names] of Object.entries(RACE_ALIASES)) {
  RACE_EXACT_MAP.set(id, id);
  RACE_EXACT_MAP.set(`${id}-mpmm`, id);
  for (const name of names) {
    RACE_EXACT_MAP.set(normKey(name), id);
  }
}

const RACE_SUBSTRING_ENTRIES: Array<[string, string]> = Object.entries(RACE_ALIASES)
  .flatMap(([id, names]) => names.map((n): [string, string] => [normKey(n), id]))
  .sort((a, b) => b[0].length - a[0].length);

export function resolveRaceId(input?: string | null): string | undefined {
  const k = normKey(input);
  if (!k) return undefined;

  const exact = RACE_EXACT_MAP.get(k);
  if (exact) return exact;

  // Strip parenthesized subrace: "Дворф (Горный)" -> "дворф"
  const parenIdx = k.indexOf('(');
  if (parenIdx > 0) {
    const base = k.slice(0, parenIdx).trim();
    const baseExact = RACE_EXACT_MAP.get(base);
    if (baseExact) return baseExact;
  }

  // Word-boundary check for short aliases like "орк"/"orc"/"гит"/"эльф"/"гном"
  // so "полуорк" never matches "орк" and "автогном" never matches "гном"
  for (const [alias, id] of RACE_SUBSTRING_ENTRIES) {
    if (alias.length <= 4) {
      const re = new RegExp(`(^|[^а-яa-z])${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^а-яa-z])`);
      if (re.test(k)) return id;
    } else if (k.includes(alias)) {
      return id;
    }
  }
  return undefined;
}

const SUBRACE_ALIASES: Record<string, string[]> = {
  'human-variant': ['вариантный', 'человек (вариантный)', 'альтернативный человек', 'variant human', 'variant-human', 'human-variant'],
  'standard-human': ['стандартный человек', 'standard human', 'standard-human'],
  'elf-high': ['высший эльф', 'высший', 'high elf', 'high-elf', 'elf-high'],
  'wood-elf': ['лесной эльф', 'лесной', 'wood elf', 'wood-elf'],
  drow: ['темный эльф (дроу)', 'темный эльф', 'дроу', 'dark elf', 'drow'],
  'sea-elf': ['морской эльф', 'sea elf', 'sea-elf'],
  'shadar-kai': ['шадар-кай', 'shadar-kai'],
  eladrin: ['эладрин', 'eladrin'],
  'hill-dwarf': ['холмовой дварф', 'холмовой дворф', 'холмовой', 'hill dwarf', 'hill-dwarf'],
  'mountain-dwarf': ['горный дварф', 'горный дворф', 'горный', 'mountain dwarf', 'mountain-dwarf'],
  duergar: ['дуэргар', 'серый дварф', 'duergar'],
  'lightfoot-halfling': ['легконогий', 'легконогий полурослик', 'lightfoot', 'lightfoot-halfling'],
  'stout-halfling': ['коренастый', 'коренастый полурослик', 'stout', 'stout-halfling'],
  'forest-gnome': ['лесной гном', 'forest gnome', 'forest-gnome'],
  'rock-gnome': ['скальный гном', 'rock gnome', 'rock-gnome'],
  'deep-gnome': ['глубинный гном', 'свирфнеблин', 'deep gnome', 'svirfneblin', 'deep-gnome'],
  githyanki: ['гитъянки', 'githyanki'],
  githzerai: ['гитцераи', 'гитцерай', 'githzerai'],
};

const SUBRACE_EXACT_MAP = new Map<string, string>();
for (const [id, names] of Object.entries(SUBRACE_ALIASES)) {
  SUBRACE_EXACT_MAP.set(id, id);
  for (const name of names) {
    SUBRACE_EXACT_MAP.set(normKey(name), id);
  }
}

export function resolveSubraceId(input?: string | null, raceFallback?: string | null): string | undefined {
  const tryOne = (raw?: string | null): string | undefined => {
    const k = normKey(raw);
    if (!k) return undefined;
    const exact = SUBRACE_EXACT_MAP.get(k);
    if (exact) return exact;
    // Extract parenthesized part: "Дворф (Горный)" -> "горный"
    const m = k.match(/\(([^)]+)\)/);
    if (m) {
      const inner = m[1].trim();
      const innerExact = SUBRACE_EXACT_MAP.get(inner);
      if (innerExact) return innerExact;
    }
    for (const [id, names] of Object.entries(SUBRACE_ALIASES)) {
      for (const name of names) {
        const a = normKey(name);
        if (a.length >= 5 && k.includes(a)) return id;
      }
    }
    return undefined;
  };

  return tryOne(input) ?? tryOne(raceFallback);
}

// ── 4. Feats, Fighting Styles, and Rule-Significant Traits ──

interface CanonicalTraitDef {
  id: string;
  kind: TraitKind;
  aliases: string[];
  /** Optional custom regex when simple substring matching is ambiguous. */
  pattern?: RegExp;
  /** Optional exclusion regex (e.g. Simic Carapace should not match Animal Enhancement). */
  exclude?: RegExp;
}

const CANONICAL_TRAIT_DEFS: CanonicalTraitDef[] = [
  // Key Feats
  { id: 'tough', kind: 'feat', aliases: ['крепкий', 'живучий', 'tough'] },
  { id: 'alert', kind: 'feat', aliases: ['бдительный', 'alert'] },
  {
    id: 'observant',
    kind: 'feat',
    aliases: ['внимательный', 'наблюдательный', 'observant'],
    pattern: /(^|[^а-яa-z])(внимательный|наблюдательный|observant)(?=$|[^а-яa-z])/,
  },
  { id: 'mobile', kind: 'feat', aliases: ['подвижный', 'mobile'] },
  { id: 'dual-wielder', kind: 'feat', aliases: ['использование двух оружий', 'dual wielder'] },
  { id: 'medium-armor-master', kind: 'feat', aliases: ['мастер средних доспехов', 'medium armor master'] },
  { id: 'heavy-armor-master', kind: 'feat', aliases: ['мастер тяжелых доспехов', 'heavy armor master'] },
  { id: 'lightly-armored', kind: 'feat', aliases: ['знаток легких доспехов', 'lightly armored'] },
  { id: 'moderately-armored', kind: 'feat', aliases: ['знаток средних доспехов', 'moderately armored'] },
  { id: 'heavily-armored', kind: 'feat', aliases: ['знаток тяжелых доспехов', 'heavily armored'] },
  { id: 'dragon-hide', kind: 'feat', aliases: ['драконья шкура', 'dragon hide'] },
  { id: 'war-caster', kind: 'feat', aliases: ['боевой заклинатель', 'war caster'] },
  { id: 'resilient', kind: 'feat', aliases: ['устойчивый', 'resilient'] },
  { id: 'fey-touched', kind: 'feat', aliases: ['затронутый феями', 'fey touched'] },
  { id: 'shadow-touched', kind: 'feat', aliases: ['затронутый тенью', 'shadow touched'] },
  { id: 'magic-initiate', kind: 'feat', aliases: ['посвященный в магию', 'magic initiate'] },
  { id: 'artificer-initiate', kind: 'feat', aliases: ['посвященный в изобретательство', 'artificer initiate'] },
  { id: 'fighting-initiate', kind: 'feat', aliases: ['посвященный в боевое искусство', 'fighting initiate'] },
  { id: 'ritual-caster', kind: 'feat', aliases: ['ритуальный заклинатель', 'ritual caster'] },
  { id: 'skilled', kind: 'feat', aliases: ['одаренный', 'умелый', 'skilled'] },
  { id: 'skill-expert', kind: 'feat', aliases: ['эксперт в навыке', 'skill expert'] },
  { id: 'spell-sniper', kind: 'feat', aliases: ['меткие заклинания', 'spell sniper'] },
  { id: 'elemental-adept', kind: 'feat', aliases: ['стихийный адепт', 'elemental adept'] },
  { id: 'sharpshooter', kind: 'feat', aliases: ['меткий стрелок', 'sharpshooter'] },
  { id: 'great-weapon-master', kind: 'feat', aliases: ['мастер большого оружия', 'great weapon master'] },
  { id: 'polearm-master', kind: 'feat', aliases: ['мастер древкового оружия', 'polearm master'] },
  { id: 'crossbow-expert', kind: 'feat', aliases: ['эксперт в арбалетах', 'crossbow expert'] },
  { id: 'sentinel', kind: 'feat', aliases: ['страж', 'sentinel'] },
  { id: 'lucky', kind: 'feat', aliases: ['везунчик', 'удачливый', 'lucky'] },
  { id: 'actor', kind: 'feat', aliases: ['артистичный', 'actor'] },
  { id: 'athlete', kind: 'feat', aliases: ['атлетичный', 'athlete'] },
  { id: 'durable', kind: 'feat', aliases: ['стойкий', 'durable'] },
  { id: 'martial-adept', kind: 'feat', aliases: ['воинский адепт', 'martial adept'] },
  { id: 'metamagic-adept', kind: 'feat', aliases: ['адепт метамагии', 'metamagic adept'] },
  { id: 'eldritch-adept', kind: 'feat', aliases: ['адепт таинств', 'eldritch adept'] },
  { id: 'telekinetic', kind: 'feat', aliases: ['телекинетик', 'telekinetic'] },
  { id: 'telepathic', kind: 'feat', aliases: ['телепат', 'telepathic'] },
  { id: 'elven-accuracy', kind: 'feat', aliases: ['эльфийская точность', 'elven accuracy'] },
  { id: 'dwarven-fortitude', kind: 'feat', aliases: ['дварфийская стойкость', 'dwarven fortitude'] },
  { id: 'bountiful-luck', kind: 'feat', aliases: ['бездонная удача', 'bountiful luck'] },
  { id: 'flames-of-phlegethos', kind: 'feat', aliases: ['пламя флегетоса', 'flames of phlegethos'] },
  { id: 'infernal-constitution', kind: 'feat', aliases: ['инфернальное телосложение', 'infernal constitution'] },
  { id: 'orcish-fury', kind: 'feat', aliases: ['орочье буйство', 'orcish fury'] },
  { id: 'prodigy', kind: 'feat', aliases: ['вундеркинд', 'prodigy'] },
  { id: 'second-chance', kind: 'feat', aliases: ['второй шанс', 'second chance'] },
  { id: 'squat-nimbleness', kind: 'feat', aliases: ['низкорослое проворство', 'squat nimbleness'] },
  { id: 'wood-elf-magic', kind: 'feat', aliases: ['магия лесных эльфов', 'wood elf magic'] },
  { id: 'fade-away', kind: 'feat', aliases: ['исчезновение', 'fade away'] },
  { id: 'fey-teleportation', kind: 'feat', aliases: ['телепортация фей', 'fey teleportation'] },
  { id: 'keen-mind', kind: 'feat', aliases: ['отличная память', 'keen mind'] },
  { id: 'linguist', kind: 'feat', aliases: ['языковед', 'linguist'] },
  { id: 'weapon-master', kind: 'feat', aliases: ['мастер оружия', 'weapon master'] },
  { id: 'shield-master', kind: 'feat', aliases: ['мастер щитов', 'shield master'] },
  { id: 'defensive-duelist', kind: 'feat', aliases: ['оборонительный дуэлянт', 'defensive duelist'] },
  { id: 'mage-slayer', kind: 'feat', aliases: ['убийца магов', 'mage slayer'] },
  { id: 'tavern-brawler', kind: 'feat', aliases: ['драчун', 'tavern brawler'] },
  { id: 'healer', kind: 'feat', aliases: ['лекарь', 'healer'] },
  { id: 'inspiring-leader', kind: 'feat', aliases: ['воодушевляющий лидер', 'inspiring leader'] },
  { id: 'chef', kind: 'feat', aliases: ['шеф-повар', 'chef'] },
  { id: 'crusher', kind: 'feat', aliases: ['крушитель', 'crusher'] },
  { id: 'piercer', kind: 'feat', aliases: ['пронзатель', 'piercer'] },
  { id: 'slasher', kind: 'feat', aliases: ['рубака', 'slasher'] },
  { id: 'gunner', kind: 'feat', aliases: ['знаток огнестрельного оружия', 'gunner'] },
  { id: 'poisoner', kind: 'feat', aliases: ['отравитель', 'poisoner'] },
  { id: 'skulker', kind: 'feat', aliases: ['проныра', 'skulker'] },
  { id: 'savage-attacker', kind: 'feat', aliases: ['дикий атакующий', 'savage attacker'] },
  { id: 'mounted-combatant', kind: 'feat', aliases: ['верховой боец', 'mounted combatant'] },
  { id: 'grappler', kind: 'feat', aliases: ['борец', 'grappler'] },
  { id: 'charger', kind: 'feat', aliases: ['налетчик', 'charger'] },
  { id: 'dungeon-delver', kind: 'feat', aliases: ['исследователь подземелий', 'dungeon delver'] },
  { id: 'dragon-fear', kind: 'feat', aliases: ['драконий страх', 'dragon fear'] },
  { id: 'drow-high-magic', kind: 'feat', aliases: ['высшая магия дроу', 'drow high magic'] },
  { id: 'svirfneblin-magic', kind: 'feat', aliases: ['магия свирфнеблинов', 'svirfneblin magic'] },

  // Fighting Styles
  {
    id: 'fighting-style-defense',
    kind: 'fighting-style',
    aliases: ['боевой стиль: оборона', 'боевой стиль (оборона)', 'fighting style: defense', 'оборона', 'defense'],
    pattern: /(?:боевой стиль[:\s(-]*оборона|^оборона$|fighting style[:\s(-]*defense|^defense$)/,
  },
  { id: 'fighting-style-archery', kind: 'fighting-style', aliases: ['боевой стиль: стрельба', 'стрельба', 'archery'] },
  { id: 'fighting-style-dueling', kind: 'fighting-style', aliases: ['боевой стиль: дуэлянт', 'fighting style: dueling', 'dueling'] },
  { id: 'fighting-style-great-weapon', kind: 'fighting-style', aliases: ['сражение большим оружием', 'great weapon fighting'] },
  { id: 'fighting-style-protection', kind: 'fighting-style', aliases: ['боевой стиль: защита', 'fighting style: protection'] },
  { id: 'fighting-style-two-weapon', kind: 'fighting-style', aliases: ['сражение двумя оружиями', 'two-weapon fighting'] },
  { id: 'fighting-style-blind-fighting', kind: 'fighting-style', aliases: ['слепой бой', 'blind fighting'] },
  { id: 'fighting-style-interception', kind: 'fighting-style', aliases: ['перехват', 'interception'] },
  { id: 'fighting-style-thrown-weapon', kind: 'fighting-style', aliases: ['бой метательным оружием', 'thrown weapon fighting'] },
  { id: 'fighting-style-unarmed', kind: 'fighting-style', aliases: ['бой без оружия', 'unarmed fighting'] },
  { id: 'fighting-style-blessed-warrior', kind: 'fighting-style', aliases: ['благословенный воин', 'blessed warrior'] },
  { id: 'fighting-style-druidic-warrior', kind: 'fighting-style', aliases: ['воин-друид', 'druidic warrior'] },
  { id: 'fighting-style-superior-technique', kind: 'fighting-style', aliases: ['выдающаяся техника', 'superior technique'] },

  // Rule-significant class/subclass/racial traits
  { id: 'powerful-build', kind: 'racial-trait', aliases: ['мощное телосложение', 'powerful build'] },
  { id: 'jack-of-all-trades', kind: 'class-feature', aliases: ['мастер на все руки', 'jack of all trades'] },
  { id: 'aura-of-protection', kind: 'class-feature', aliases: ['аура защиты', 'aura of protection'] },
  { id: 'integrated-protection', kind: 'racial-trait', aliases: ['встроенная защита', 'integrated protection'] },
  {
    id: 'simic-carapace',
    kind: 'racial-trait',
    aliases: ['панцирь', 'carapace'],
    pattern: /(?:^|[\s:(«"])панцирь(?:$|[\s:)»"])|carapace/,
    exclude: /животное усиление|природный панцирь/,
  },
  { id: 'natural-armor-tortle', kind: 'racial-trait', aliases: ['природный панцирь'] },
  { id: 'soul-of-the-forge', kind: 'subclass-feature', aliases: ['душа кузницы', 'душа кузни', 'soul of the forge'] },
  { id: 'draconic-resilience', kind: 'subclass-feature', aliases: ['драконья устойчивость', 'draconic resilience'] },
  { id: 'dwarven-toughness', kind: 'racial-trait', aliases: ['дварфийская выносливость', 'дворфья выносливость', 'dwarven toughness'] },
];

const TRAIT_BY_ID = new Map<string, CanonicalTraitDef>();
const FEAT_EXACT_MAP = new Map<string, string>();
const FIGHTING_STYLE_EXACT_MAP = new Map<string, string>();

for (const def of CANONICAL_TRAIT_DEFS) {
  TRAIT_BY_ID.set(def.id, def);
  if (def.kind === 'feat') {
    FEAT_EXACT_MAP.set(def.id, def.id);
    for (const a of def.aliases) FEAT_EXACT_MAP.set(normKey(a), def.id);
  }
  if (def.kind === 'fighting-style') {
    FIGHTING_STYLE_EXACT_MAP.set(def.id, def.id);
    for (const a of def.aliases) FIGHTING_STYLE_EXACT_MAP.set(normKey(a), def.id);
  }
}

export function resolveFeatId(input?: string | null): string | undefined {
  const k = normKey(input);
  if (!k) return undefined;
  const exact = FEAT_EXACT_MAP.get(k);
  if (exact) return exact;
  // Strip prefix like "Черта: Крепкий" or "Крепкий (+1 СИЛ)"
  const stripped = k.replace(/^черта[:\s]+/, '').replace(/\s*\([^)]*\)\s*$/, '').trim();
  const strippedExact = FEAT_EXACT_MAP.get(stripped);
  if (strippedExact) return strippedExact;
  for (const def of CANONICAL_TRAIT_DEFS) {
    if (def.kind !== 'feat') continue;
    if (def.pattern) {
      if (def.pattern.test(stripped)) return def.id;
      continue;
    }
    for (const a of def.aliases) {
      const na = normKey(a);
      if (na.length >= 5 && stripped.includes(na)) return def.id;
    }
  }
  return undefined;
}

export function resolveFightingStyleId(input?: string | null): string | undefined {
  const k = normKey(input);
  if (!k) return undefined;
  const exact = FIGHTING_STYLE_EXACT_MAP.get(k);
  if (exact) return exact;
  for (const def of CANONICAL_TRAIT_DEFS) {
    if (def.kind !== 'fighting-style') continue;
    if (def.pattern) {
      if (def.pattern.test(k)) return def.id;
      continue;
    }
    for (const a of def.aliases) {
      if (k.includes(normKey(a))) return def.id;
    }
  }
  return undefined;
}

export function resolveTraitCanonicalId(
  trait: Pick<TraitItem, 'id' | 'name' | 'source' | 'canonicalId'> | string | null | undefined
): string | undefined {
  if (!trait) return undefined;
  if (typeof trait === 'string') {
    return matchTraitText(trait);
  }
  if (trait.canonicalId) return trait.canonicalId;

  // Check if trait.id itself is already a known canonical ID
  const idNorm = normKey(trait.id);
  if (TRAIT_BY_ID.has(idNorm)) return idNorm;

  return matchTraitText(trait.name) ?? matchTraitText(trait.id);
}

function matchTraitText(raw?: string | null): string | undefined {
  const k = normKey(raw);
  if (!k) return undefined;
  if (TRAIT_BY_ID.has(k)) return k;

  const stripped = k.replace(/^черта[:\s]+/, '').replace(/\s*\([^)]*\)\s*$/, '').trim();

  // Exact alias pass first
  for (const def of CANONICAL_TRAIT_DEFS) {
    if (def.exclude && def.exclude.test(k)) continue;
    for (const a of def.aliases) {
      const na = normKey(a);
      if (k === na || stripped === na) return def.id;
    }
  }

  // Pattern / substring pass
  for (const def of CANONICAL_TRAIT_DEFS) {
    if (def.exclude && def.exclude.test(k)) continue;
    if (def.pattern) {
      if (def.pattern.test(k)) return def.id;
      continue;
    }
    for (const a of def.aliases) {
      const na = normKey(a);
      if (na.length >= 6 && k.includes(na)) return def.id;
    }
  }
  return undefined;
}

export function inferTraitKind(trait: Pick<TraitItem, 'id' | 'name' | 'source' | 'canonicalId' | 'kind'>): TraitKind | undefined {
  if (trait.kind) return trait.kind;
  const cid = resolveTraitCanonicalId(trait);
  if (cid) {
    const def = TRAIT_BY_ID.get(cid);
    if (def) return def.kind;
  }
  const src = normKey(trait.source);
  if (src.startsWith('черта')) return 'feat';
  if (src.startsWith('раса') || src.startsWith('подраса')) return 'racial-trait';
  if (src.includes('боевой стиль')) return 'fighting-style';
  if (src.includes('воззвание')) return 'invocation';
  if (src.includes('прием') || src.includes('маневр')) return 'maneuver';
  if (src.includes('метамаг')) return 'metamagic';
  if (src.startsWith('подкласс') || src.startsWith('архетип')) return 'subclass-feature';
  if (src.startsWith('класс') || src.includes('уровень')) return 'class-feature';
  return undefined;
}

// ── 5. Predicates on CharacterData ──

export function getEffectiveClassId(char: Pick<CharacterData, 'classId' | 'className' | 'spellcastingClass'>): string | undefined {
  if (char.classId) return char.classId;
  return resolveClassId(char.className) ?? resolveClassId(char.spellcastingClass);
}

export function isClass(char: Pick<CharacterData, 'classId' | 'className' | 'spellcastingClass'>, targetClassId: string): boolean {
  const effective = getEffectiveClassId(char);
  return effective === targetClassId;
}

export function getEffectiveSubclassId(char: Pick<CharacterData, 'subclassId' | 'subclass' | 'classId' | 'className' | 'spellcastingClass'>): string | undefined {
  if (char.subclassId) return char.subclassId;
  const clsId = getEffectiveClassId(char);
  return resolveSubclassId(char.subclass, clsId);
}

export function isSubclass(
  char: Pick<CharacterData, 'subclassId' | 'subclass' | 'classId' | 'className' | 'spellcastingClass'>,
  targetSubclassId: string
): boolean {
  const effective = getEffectiveSubclassId(char);
  return effective === targetSubclassId;
}

export function getEffectiveRaceId(char: Pick<CharacterData, 'raceId' | 'race'>): string | undefined {
  if (char.raceId) return stripRaceEditionSuffix(char.raceId);
  return resolveRaceId(char.race);
}

export function isRace(char: Pick<CharacterData, 'raceId' | 'race'>, targetRaceId: string): boolean {
  const effective = getEffectiveRaceId(char);
  return effective === stripRaceEditionSuffix(targetRaceId);
}

export function getEffectiveSubraceId(char: Pick<CharacterData, 'subraceId' | 'subrace' | 'race'>): string | undefined {
  if (char.subraceId) return char.subraceId;
  return resolveSubraceId(char.subrace, char.race);
}

export function isSubrace(char: Pick<CharacterData, 'subraceId' | 'subrace' | 'race'>, targetSubraceId: string): boolean {
  const effective = getEffectiveSubraceId(char);
  return effective === targetSubraceId;
}

function textMatchesCanonicalTrait(text: string | undefined, canonicalId: string): boolean {
  if (!text) return false;
  const def = TRAIT_BY_ID.get(canonicalId);
  if (!def) return false;
  const k = normKey(text);
  if (def.exclude && def.exclude.test(k)) return false;
  if (def.pattern) return def.pattern.test(k);
  for (const a of def.aliases) {
    const na = normKey(a);
    if (na.length <= 4) {
      const re = new RegExp(`(^|[^а-яa-z])${na.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^а-яa-z])`);
      if (re.test(k)) return true;
    } else if (k.includes(na)) {
      return true;
    }
  }
  return false;
}

export function hasTrait(
  char: Pick<CharacterData, 'traitsList' | 'featuresTraits' | 'additionalFeaturesTraits'>,
  canonicalId: string
): boolean {
  if (Array.isArray(char.traitsList)) {
    for (const t of char.traitsList) {
      if (t.canonicalId === canonicalId) return true;
      if (!t.canonicalId && resolveTraitCanonicalId(t) === canonicalId) return true;
    }
  }
  if (textMatchesCanonicalTrait(char.featuresTraits, canonicalId)) return true;
  if (textMatchesCanonicalTrait(char.additionalFeaturesTraits, canonicalId)) return true;
  return false;
}

export function hasFeat(
  char: Pick<CharacterData, 'traitsList' | 'featuresTraits' | 'additionalFeaturesTraits' | 'levelHistory'>,
  featId: string
): boolean {
  if (hasTrait(char, featId)) return true;
  if (Array.isArray(char.levelHistory)) {
    for (const entry of char.levelHistory) {
      if (entry.selectedFeatId === featId) return true;
      if (!entry.selectedFeatId && entry.selectedFeat && resolveFeatId(entry.selectedFeat) === featId) {
        return true;
      }
    }
  }
  return false;
}

// ── 6. Lazy Backfill for normalizeCharacterData() ──

function backfillTraitItem(trait: TraitItem): TraitItem {
  const canonicalId = trait.canonicalId ?? resolveTraitCanonicalId(trait);
  const kind = trait.kind ?? inferTraitKind({ ...trait, canonicalId });
  if (canonicalId === trait.canonicalId && kind === trait.kind) {
    return trait;
  }
  return {
    ...trait,
    ...(canonicalId ? { canonicalId } : {}),
    ...(kind ? { kind } : {}),
  };
}

function backfillLevelUpEntry(entry: LevelUpEntry, classId?: string): LevelUpEntry {
  const selectedFeatId = entry.selectedFeatId ?? resolveFeatId(entry.selectedFeat);
  const newSubclassId = entry.newSubclassId ?? resolveSubclassId(entry.newSubclass, classId);
  const selectedFightingStyleId = entry.selectedFightingStyleId ?? resolveFightingStyleId(entry.selectedFightingStyle);
  const addedTraits = Array.isArray(entry.addedTraits)
    ? entry.addedTraits.map(backfillTraitItem)
    : entry.addedTraits;

  if (
    selectedFeatId === entry.selectedFeatId &&
    newSubclassId === entry.newSubclassId &&
    selectedFightingStyleId === entry.selectedFightingStyleId &&
    addedTraits === entry.addedTraits
  ) {
    return entry;
  }

  return {
    ...entry,
    ...(selectedFeatId ? { selectedFeatId } : {}),
    ...(newSubclassId ? { newSubclassId } : {}),
    ...(selectedFightingStyleId ? { selectedFightingStyleId } : {}),
    ...(addedTraits !== undefined ? { addedTraits } : {}),
  };
}

/**
 * Populates canonical IDs on a normalized CharacterData object without mutating or removing
 * any legacy Russian display strings. Existing explicit IDs are always preserved.
 */
export function backfillCanonicalIds(char: CharacterData): CharacterData {
  const classId = char.classId ?? resolveClassId(char.className);
  const subclassId = char.subclassId ?? resolveSubclassId(char.subclass, classId);
  const raceId = char.raceId ?? resolveRaceId(char.race);
  const subraceId = char.subraceId ?? resolveSubraceId(char.subrace, char.race);

  const traitsList = Array.isArray(char.traitsList)
    ? char.traitsList.map(backfillTraitItem)
    : char.traitsList;

  const levelHistory = Array.isArray(char.levelHistory)
    ? char.levelHistory.map(e => backfillLevelUpEntry(e, classId))
    : char.levelHistory;

  return {
    ...char,
    ...(classId ? { classId } : {}),
    ...(subclassId ? { subclassId } : {}),
    ...(raceId ? { raceId } : {}),
    ...(subraceId ? { subraceId } : {}),
    ...(traitsList !== undefined ? { traitsList } : {}),
    levelHistory,
  };
}
