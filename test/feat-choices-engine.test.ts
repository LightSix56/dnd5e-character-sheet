import test from 'node:test';
import assert from 'node:assert/strict';
import { getFeats } from '../src/data/compendium/feats';
import { BATTLE_MASTER_MANEUVERS, METAMAGIC_OPTIONS } from '../src/components/levelup/level-up-choices';
import {
  getFeatChoicesConfig,
  createInitialFeatSelections,
  getFeatSpellCandidates,
  getSelectableInvocationsForFeat,
  validateFeatChoices,
  buildFeatApplicationResult,
  RUNE_SHAPER_RUNES,
} from '../src/lib/feat-choices-engine';

const FEATS = getFeats();
const byId = (id: string) => {
  const f = FEATS.find(x => x.id === id);
  assert.ok(f, `Feat "${id}" must exist in getFeats()`);
  return f;
};

test('All half-feats initialize cleanly: fixed stats auto-filled, choice stats require selection', () => {
  for (const feat of FEATS) {
    const cfg = getFeatChoicesConfig(feat, { level: 4, isWarlock: false });
    assert.ok(cfg);
    if (!cfg.abilityBonus) continue;

    const init = createInitialFeatSelections(cfg);
    if (cfg.abilityBonus.isChoice) {
      assert.equal(init.abilityBonus, null, `${feat.id} has ability choice so initial bonus must be null`);
      assert.equal(cfg.hasInteractiveChoices, true, `${feat.id} must have hasInteractiveChoices = true`);
      const v = validateFeatChoices(feat, cfg, init, { proficientSkills: ['Атлетика'] });
      assert.equal(v.valid, false, `${feat.id} must fail validation before ability choice is picked`);
    } else {
      assert.equal(init.abilityBonus, cfg.abilityBonus.options[0], `${feat.id} fixed stat must auto-populate`);
    }
  }
});

test('Athlete (+1 STR/DEX) requires immediate user pick and applies to trait & stat', () => {
  const athlete = byId('athlete');
  const cfg = getFeatChoicesConfig(athlete)!;
  const init = createInitialFeatSelections(cfg);
  assert.equal(init.abilityBonus, null);
  assert.equal(validateFeatChoices(athlete, cfg, init).valid, false);

  const chosen = { ...init, abilityBonus: 'ЛОВ' as const };
  assert.equal(validateFeatChoices(athlete, cfg, chosen).valid, true);
  const app = buildFeatApplicationResult(athlete, cfg, chosen);
  assert.equal(app.abilityBonus, 'ЛОВ');
  assert.equal(app.traitTitleSuffix, ' (+1 ЛОВ)');
  assert.equal(app.summaryBadge, '+1 ЛОВ');
});

test('Resilient grants chosen +1 ability AND matching saving throw proficiency', () => {
  const resilient = byId('resilient');
  const cfg = getFeatChoicesConfig(resilient)!;
  assert.equal(cfg.grantsSavingThrowProficiency, true);
  const res = buildFeatApplicationResult(resilient, cfg, { abilityBonus: 'ТЕЛ' });
  assert.equal(res.abilityBonus, 'ТЕЛ');
  assert.deepEqual(res.savingThrowProfs, ['ТЕЛ']);
  assert.equal(res.traitTitleSuffix, ' (+1 ТЕЛ, спас. ТЕЛ)');
});

test('Skilled allows mixing 3 skills and tools cleanly', () => {
  const skilled = byId('skilled');
  const cfg = getFeatChoicesConfig(skilled)!;
  assert.equal(cfg.skillOrToolPool?.count, 3);
  assert.equal(validateFeatChoices(skilled, cfg, { skills: ['Скрытность'], tools: [] }).valid, false);

  const sel = { skills: ['Скрытность', 'Внимательность'], tools: ['Воровские инструменты'] };
  assert.equal(validateFeatChoices(skilled, cfg, sel).valid, true);
  const app = buildFeatApplicationResult(skilled, cfg, sel);
  assert.deepEqual(app.skillProfs, ['Скрытность', 'Внимательность']);
  assert.deepEqual(app.tools, ['Воровские инструменты']);
});

test('Skill Expert grants +1 ability, 1 skill, and 1 expertise (even on the newly picked skill)', () => {
  const se = byId('skill-expert');
  const cfg = getFeatChoicesConfig(se)!;
  const incomplete = { abilityBonus: 'ЛОВ' as const, skills: ['Скрытность'], expertise: [] };
  assert.equal(validateFeatChoices(se, cfg, incomplete, { proficientSkills: ['Атлетика'] }).valid, false);

  const complete = { abilityBonus: 'ЛОВ' as const, skills: ['Скрытность'], expertise: ['Скрытность'] };
  assert.equal(validateFeatChoices(se, cfg, complete, { proficientSkills: ['Атлетика'] }).valid, true);
  const app = buildFeatApplicationResult(se, cfg, complete);
  assert.equal(app.abilityBonus, 'ЛОВ');
  assert.deepEqual(app.skillProfs, ['Скрытность']);
  assert.deepEqual(app.skillExpertise, ['Скрытность']);
});

test('Prodigy, Linguist, Squat Nimbleness, and Weapon Master choices apply accurately', () => {
  const prodigy = byId('prodigy');
  const prodigyCfg = getFeatChoicesConfig(prodigy)!;
  const prodigySel = {
    skills: ['Обман'],
    tools: ['Инструменты кузнеца'],
    languages: ['Эльфийский'],
    expertise: ['Обман'],
  };
  assert.equal(validateFeatChoices(prodigy, prodigyCfg, prodigySel, { proficientSkills: [] }).valid, true);
  const prodigyApp = buildFeatApplicationResult(prodigy, prodigyCfg, prodigySel);
  assert.deepEqual(prodigyApp.skillProfs, ['Обман']);
  assert.deepEqual(prodigyApp.tools, ['Инструменты кузнеца']);
  assert.deepEqual(prodigyApp.languages, ['Эльфийский']);
  assert.deepEqual(prodigyApp.skillExpertise, ['Обман']);

  const linguist = byId('linguist');
  const lingCfg = getFeatChoicesConfig(linguist)!;
  assert.equal(createInitialFeatSelections(lingCfg).abilityBonus, 'ИНТ');
  assert.equal(validateFeatChoices(linguist, lingCfg, { abilityBonus: 'ИНТ', languages: ['Эльфийский', 'Дварфийский'] }).valid, false);
  const lingSel = { abilityBonus: 'ИНТ' as const, languages: ['Эльфийский', 'Дварфийский', 'Драконий'] };
  assert.equal(validateFeatChoices(linguist, lingCfg, lingSel).valid, true);

  const squat = byId('squat-nimbleness');
  const squatCfg = getFeatChoicesConfig(squat)!;
  assert.deepEqual(squatCfg.skillChoice?.allowedSkills, ['Акробатика', 'Атлетика']);
  const squatApp = buildFeatApplicationResult(squat, squatCfg, { abilityBonus: 'ЛОВ', skills: ['Акробатика'] });
  assert.equal(squatApp.abilityBonus, 'ЛОВ');
  assert.deepEqual(squatApp.skillProfs, ['Акробатика']);

  const wm = byId('weapon-master');
  const wmCfg = getFeatChoicesConfig(wm)!;
  assert.equal(wmCfg.weaponChoice?.count, 4);
  const wmApp = buildFeatApplicationResult(wm, wmCfg, {
    abilityBonus: 'СИЛ',
    weapons: ['Длинный меч', 'Боевой топор', 'Алебарда', 'Длинный лук'],
  });
  assert.equal(wmApp.weapons.length, 4);
});

test('Martial, Elemental, Fighting Style, Metamagic, Invocation, Giant Strike feats work', () => {
  const ea = byId('elemental-adept');
  const eaCfg = getFeatChoicesConfig(ea)!;
  assert.equal(eaCfg.primaryOption?.options.length, 5);
  assert.equal(buildFeatApplicationResult(ea, eaCfg, { primaryOptionId: 'Огонь' }).traitTitleSuffix, ' (Огонь)');

  const fi = byId('fighting-initiate');
  const fiCfg = getFeatChoicesConfig(fi)!;
  const fiApp = buildFeatApplicationResult(fi, fiCfg, { primaryOptionId: 'defense' });
  assert.equal(fiApp.fightingStyleId, 'defense');
  assert.equal(fiApp.extraTraits.length, 1);

  const ma = byId('martial-adept');
  const maCfg = getFeatChoicesConfig(ma)!;
  const maApp = buildFeatApplicationResult(ma, maCfg, {
    maneuvers: [BATTLE_MASTER_MANEUVERS[0].id, BATTLE_MASTER_MANEUVERS[1].id],
  });
  assert.equal(maApp.extraTraits.length, 2);

  const mm = byId('metamagic-adept');
  const mmCfg = getFeatChoicesConfig(mm)!;
  const mmApp = buildFeatApplicationResult(mm, mmCfg, {
    metamagic: [METAMAGIC_OPTIONS[0].id, METAMAGIC_OPTIONS[1].id],
  });
  assert.equal(mmApp.extraTraits.length, 2);

  const nonWarlockInvs = getSelectableInvocationsForFeat(false);
  const warlockInvs = getSelectableInvocationsForFeat(true);
  assert.ok(nonWarlockInvs.length > 0 && nonWarlockInvs.length < warlockInvs.length, 'Non-warlock only sees no-prereq invocations');

  const sotg = byId('strike-of-the-giants');
  const sotgCfg = getFeatChoicesConfig(sotg)!;
  assert.equal(sotgCfg.primaryOption?.options.length, 6);
});

test('All spell-granting feats resolve non-empty spell lists across every sub-option', () => {
  // Fey & Shadow Touched
  for (const id of ['fey-touched', 'shadow-touched']) {
    const f = byId(id);
    const cfg = getFeatChoicesConfig(f)!;
    const cands = getFeatSpellCandidates(cfg, {});
    assert.ok(cands.spells.length >= 8, `${id} should have L1 school spells`);
    const app = buildFeatApplicationResult(f, cfg, {
      abilityBonus: 'ИНТ',
      spells: [{ name: cands.spells[0].name, level: 1 }],
    });
    assert.equal(app.spells.length, 2, `${id} must include both fixed L2 spell and chosen L1 spell`);
  }

  // Magic Initiate (all 6 classes)
  const mi = byId('magic-initiate');
  const miCfg = getFeatChoicesConfig(mi)!;
  for (const opt of miCfg.primaryOption!.options) {
    const cands = getFeatSpellCandidates(miCfg, { primaryOptionId: opt.id });
    assert.ok(cands.cantrips.length >= 2, `magic-initiate ${opt.id} cantrips`);
    assert.ok(cands.spells.length >= 1, `magic-initiate ${opt.id} spells`);
  }

  // Ritual Caster (all 6 classes have >= 2 L1 rituals!)
  const rc = byId('ritual-caster');
  const rcCfg = getFeatChoicesConfig(rc)!;
  for (const opt of rcCfg.primaryOption!.options) {
    const cands = getFeatSpellCandidates(rcCfg, { primaryOptionId: opt.id });
    assert.ok(cands.spells.length >= 2, `ritual-caster ${opt.id} has ${cands.spells.length} L1 rituals`);
  }

  // Spell Sniper (all 4 attack cantrip classes)
  const ss = byId('spell-sniper');
  const ssCfg = getFeatChoicesConfig(ss)!;
  for (const opt of ssCfg.primaryOption!.options) {
    const cands = getFeatSpellCandidates(ssCfg, { primaryOptionId: opt.id });
    assert.ok(cands.cantrips.length >= 1, `spell-sniper ${opt.id} attack cantrips`);
  }

  // Initiate of High Sorcery (3 moons)
  const iohs = byId('initiate-of-high-sorcery');
  const iohsCfg = getFeatChoicesConfig(iohs)!;
  for (const opt of iohsCfg.primaryOption!.options) {
    const cands = getFeatSpellCandidates(iohsCfg, { primaryOptionId: opt.id });
    assert.ok(cands.cantrips.length >= 5);
    assert.equal(cands.spells.length, 4, `Moon ${opt.id} should match all 4 moon spells`);
  }

  // Strixhaven Initiate (5 colleges)
  const strix = byId('strixhaven-initiate');
  const strixCfg = getFeatChoicesConfig(strix)!;
  for (const opt of strixCfg.primaryOption!.options) {
    const cands = getFeatSpellCandidates(strixCfg, { primaryOptionId: opt.id });
    assert.equal(cands.cantrips.length, 3, `College ${opt.id} should match all 3 cantrips`);
    assert.ok(cands.spells.length >= 10, `College ${opt.id} L1 spells`);
  }

  // Divinely Favored (3 alignments)
  const df = byId('divinely-favored');
  const dfCfg = getFeatChoicesConfig(df)!;
  for (const opt of dfCfg.primaryOption!.options) {
    const cands = getFeatSpellCandidates(dfCfg, { primaryOptionId: opt.id });
    assert.ok(cands.cantrips.length >= 1);
    assert.ok(cands.spells.length >= 1);
  }

  // Artificer Initiate, Wood Elf Magic, Aberrant Dragonmark, Dragonlance Robes
  for (const id of [
    'artificer-initiate',
    'wood-elf-magic',
    'aberrant-dragonmark',
    'adept-of-the-white-robes',
    'adept-of-the-red-robes',
    'adept-of-the-black-robes',
  ]) {
    const f = byId(id);
    const cfg = getFeatChoicesConfig(f)!;
    const cands = getFeatSpellCandidates(cfg, {});
    if (cfg.cantripChoice) assert.ok(cands.cantrips.length >= cfg.cantripChoice.count, `${id} cantrips`);
    if (cfg.spellChoice) assert.ok(cands.spells.length >= cfg.spellChoice.count, `${id} spells`);
  }

  // Scion of the Outer Planes & Rune Shaper
  const scion = byId('scion-of-the-outer-planes');
  const scionCfg = getFeatChoicesConfig(scion)!;
  const scionApp = buildFeatApplicationResult(scion, scionCfg, {
    primaryOptionId: 'good',
    spellcastingAbility: 'ХАР',
  });
  assert.deepEqual(scionApp.cantrips, ['Священное пламя']);

  const runeL1 = getFeatChoicesConfig(byId('rune-shaper'), { level: 1 })!;
  const runeL9 = getFeatChoicesConfig(byId('rune-shaper'), { level: 9 })!;
  assert.equal(runeL1.runeChoice?.count, 1);
  assert.equal(runeL9.runeChoice?.count, 2);
  assert.equal(RUNE_SHAPER_RUNES.length, 13);
  const runeApp = buildFeatApplicationResult(byId('rune-shaper'), runeL1, {
    spellcastingAbility: 'ИНТ',
    runes: ['frost'],
  });
  assert.deepEqual(
    runeApp.spells.map(s => s.name),
    ['Понимание языков', 'Доспех Агатиса']
  );
});
