// Core D&D 5e ability & skill constants (zero-dependency leaf module)

export const ABILITY_NAMES = ['СИЛ', 'ЛОВ', 'ТЕЛ', 'ИНТ', 'МДР', 'ХАР'] as const;
export type AbilityName = typeof ABILITY_NAMES[number];

export const ABILITY_FULL: Record<AbilityName, string> = {
  'СИЛ': 'Сила',
  'ЛОВ': 'Ловкость',
  'ТЕЛ': 'Телосложение',
  'ИНТ': 'Интеллект',
  'МДР': 'Мудрость',
  'ХАР': 'Харизма',
};

export const SKILL_MAP: Record<string, AbilityName> = {
  'Акробатика': 'ЛОВ',
  'Анализ': 'ИНТ',
  'Атлетика': 'СИЛ',
  'Внимательность': 'МДР',
  'Выживание': 'МДР',
  'Выступление': 'ХАР',
  'Запугивание': 'ХАР',
  'История': 'ИНТ',
  'Ловкость рук': 'ЛОВ',
  'Магия': 'ИНТ',
  'Медицина': 'МДР',
  'Обман': 'ХАР',
  'Природа': 'ИНТ',
  'Проницательность': 'МДР',
  'Религия': 'ИНТ',
  'Скрытность': 'ЛОВ',
  'Убеждение': 'ХАР',
  'Уход за животными': 'МДР',
};

export const ALL_SKILLS = Object.keys(SKILL_MAP);
