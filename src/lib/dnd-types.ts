// D&D 5e Character Sheet — Barrel facade over domain modules in ./character/
// Preserves full backward compatibility for all existing imports from '@/lib/dnd-types'.

export { ABILITY_NAMES, ABILITY_FULL, SKILL_MAP, ALL_SKILLS, type AbilityName } from './dnd-constants';
export * from './character/types';
export * from './character/stats';
export * from './character/attacks';
export * from './character/armor';
export * from './character/rest';
export * from './character/lifecycle';
export { CLASS_TEMPLATES, applyClassTemplate, type ClassTemplate } from './class-templates';
