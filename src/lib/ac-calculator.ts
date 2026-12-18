// -- Dynamic AC Calculator for Character Sheet and Wizard --

type WizardArmorDef = { baseAC: number; type: 'light' | 'medium' | 'heavy'; maxDex?: number };

const WIZARD_ARMOR_RULES: Array<{ pattern: RegExp; armor: WizardArmorDef }> = [
  // Heavy (check Half Plate before Plate!)
  { pattern: /полулат|half\s*plate/, armor: { baseAC: 15, type: 'medium', maxDex: 2 } },
  { pattern: /лат|plate/, armor: { baseAC: 18, type: 'heavy' } },
  { pattern: /наборн|splint/, armor: { baseAC: 17, type: 'heavy' } },
  { pattern: /кольчужн[а-я]*\s+рубах|chain\s*shirt/, armor: { baseAC: 13, type: 'medium', maxDex: 2 } },
  { pattern: /кольчуг|chain\s*mail/, armor: { baseAC: 16, type: 'heavy' } },
  { pattern: /колечн|ring\s*mail/, armor: { baseAC: 14, type: 'heavy' } },
  // Medium
  { pattern: /чешуйчат|scale\s*mail/, armor: { baseAC: 14, type: 'medium', maxDex: 2 } },
  { pattern: /кирас|breastplate/, armor: { baseAC: 14, type: 'medium', maxDex: 2 } },
  { pattern: /шкурн|hide/, armor: { baseAC: 12, type: 'medium', maxDex: 2 } },
  // Light (check Studded Leather before Leather!)
  { pattern: /проклепан|studded/, armor: { baseAC: 12, type: 'light' } },
  { pattern: /стеган|padded/, armor: { baseAC: 11, type: 'light' } },
  { pattern: /кожан|leather/, armor: { baseAC: 11, type: 'light' } },
];

function resolveWizardArmor(equippedArmor: string): { armor: WizardArmorDef; magicBonus: number } | null {
  const norm = equippedArmor.trim().toLowerCase().replace(/ё/g, 'е');
  if (!norm) return null;
  const plusMatch = norm.match(/\+\s*(\d+)$/);
  const magicBonus = plusMatch ? Number(plusMatch[1]) : 0;
  for (const rule of WIZARD_ARMOR_RULES) {
    if (rule.pattern.test(norm)) {
      return { armor: rule.armor, magicBonus };
    }
  }
  return null;
}

export function calculateWizardAC(
  className: string,
  equippedArmor: string,
  equippedShield: boolean,
  dexMod: number,
  conMod: number,
  wisMod: number,
  options?: {
    hasDefenseFightingStyle?: boolean;
    isDraconicSorcerer?: boolean;
    raceName?: string;
  }
): number {
  const shieldBonus = equippedShield ? 2 : 0;
  const normClass = className.trim().toLowerCase().replace(/ё/g, 'е');
  const normRace = (options?.raceName || '').trim().toLowerCase().replace(/ё/g, 'е');

  const isWarforged = normRace.includes('кован') || normRace.includes('warforged');
  const warforgedBonus = isWarforged ? 1 : 0;

  const isTortle = normRace.includes('тортл') || normRace.includes('tortle');
  const isThrikreen =
    normRace.includes('три-крин') ||
    normRace.includes('трикрин') ||
    normRace.includes('thri-kreen') ||
    normRace.includes('thrikreen');
  const isLizardfolk =
    normRace.includes('людоящер') ||
    normRace.includes('lizardfolk') ||
    normRace.includes('lizard');
  const isLoxodon = normRace.includes('локсодон') || normRace.includes('loxodon');
  const isAutognome = normRace.includes('автогном') || normRace.includes('autognome');
  const isLocathah = normRace.includes('локата') || normRace.includes('locathah');

  const isBarbarian = normClass.includes('варвар') || normClass.includes('barbarian');
  const isMonk = normClass.includes('монах') || normClass.includes('monk');

  const resolvedArmor = !isTortle ? resolveWizardArmor(equippedArmor) : null;

  if (resolvedArmor) {
    const { armor, magicBonus } = resolvedArmor;
    let armorBase = armor.baseAC + magicBonus;
    if (armor.type === 'light') {
      armorBase += dexMod;
    } else if (armor.type === 'medium') {
      // PHB 2014: negative DEX reduces medium armor AC
      armorBase += Math.min(armor.maxDex ?? 2, dexMod);
    }

    // Lizardfolk, Loxodon, Locathah may use natural armor if higher than worn armor
    if (isLizardfolk) armorBase = Math.max(armorBase, 13 + dexMod);
    if (isLoxodon) armorBase = Math.max(armorBase, 12 + conMod);
    if (isLocathah) armorBase = Math.max(armorBase, 12 + dexMod);

    let ac = armorBase + shieldBonus + warforgedBonus;
    if (options?.hasDefenseFightingStyle) {
      ac += 1;
    }
    return ac;
  }

  // Unarmored: choose the highest legal formula among race & class candidates
  const candidates: number[] = [10 + dexMod];
  if (isTortle) candidates.push(17);
  if (isThrikreen || isLizardfolk || isAutognome) candidates.push(13 + dexMod);
  if (isLoxodon) candidates.push(12 + conMod);
  if (isLocathah) candidates.push(12 + dexMod);
  if (options?.isDraconicSorcerer) candidates.push(13 + dexMod);
  if (isBarbarian) candidates.push(10 + dexMod + conMod);
  if (isMonk && !equippedShield) candidates.push(10 + dexMod + wisMod);

  return Math.max(...candidates) + shieldBonus + warforgedBonus;
}
