import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CORE_FEATS } from 'dnd-shared/feats-core';
import { CORE_BACKGROUNDS } from 'dnd-shared/backgrounds-core';
import { ALTERNATE_BARBARIAN_TRAITS as SHARED_ALTERNATE_BARBARIAN_TRAITS } from 'dnd-shared/homebrew';
import { CONDITIONS } from 'dnd-shared/conditions';
import {
  DND_COMPENDIUM_FEATS,
  findFeatByName,
  getFeats,
  getTraits,
} from '../src/data/compendium/feats';
import {
  DND_COMPENDIUM_BACKGROUNDS,
  findBackgroundById,
  findBackgroundByName,
} from '../src/data/compendium/backgrounds';
import {
  ALTERNATE_BARBARIAN_TRAITS,
  BARBARIAN_EXPLOIT_TRAITS,
  DND_TRAITS,
  findTraitByName,
} from '../src/data/dnd-traits';
import {
  DND_CONDITIONS,
  isConditionIncapacitating,
} from '../src/lib/dnd-types';

const FORBIDDEN_KEYS = ['combat', 'combatSource', 'masterRecord', 'monsters'] as const;

function assertNoForbiddenKeys(value: unknown, label: string): void {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      assertNoForbiddenKeys(value[i], `${label}[${i}]`);
    }
    return;
  }
  const rec = value as Record<string, unknown>;
  for (const key of FORBIDDEN_KEYS) {
    assert.equal(key in rec, false, `${label} must not contain "${key}"`);
  }
  for (const [k, v] of Object.entries(rec)) {
    if (v && typeof v === 'object') {
      assertNoForbiddenKeys(v, `${label}.${k}`);
    }
  }
}

function collectSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

test('dnd-shared stage 4: feats.ts adapts CORE_FEATS from dnd-shared/feats-core', () => {
  assert.ok(
    DND_COMPENDIUM_FEATS.length >= 112,
    `Expected >= 112 feats/traits, got ${DND_COMPENDIUM_FEATS.length}`
  );
  assert.equal(getFeats().length, 105);
  assert.equal(getTraits().length, 7);
  assert.equal(findFeatByName('Агент Порядка')?.id, 'agent-of-order');
  assert.strictEqual(DND_COMPENDIUM_FEATS, CORE_FEATS);
  assert.deepStrictEqual(DND_COMPENDIUM_FEATS, CORE_FEATS);

  const featsSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/data/compendium/feats.ts'),
    'utf8'
  );
  assert.match(featsSrc, /from\s+['"]dnd-shared\/feats-core['"]/);
});

test('dnd-shared stage 4: backgrounds.ts adapts CORE_BACKGROUNDS from dnd-shared/backgrounds-core', () => {
  assert.ok(
    DND_COMPENDIUM_BACKGROUNDS.length >= 15,
    `Expected >= 15 backgrounds, got ${DND_COMPENDIUM_BACKGROUNDS.length}`
  );
  assert.equal(findBackgroundByName('Аколит')?.id, 'acolyte');
  assert.equal(findBackgroundById('acolyte')?.name, 'Аколит');
  assert.strictEqual(DND_COMPENDIUM_BACKGROUNDS, CORE_BACKGROUNDS);
  assert.deepStrictEqual(DND_COMPENDIUM_BACKGROUNDS, CORE_BACKGROUNDS);

  const bgSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/data/compendium/backgrounds.ts'),
    'utf8'
  );
  assert.match(bgSrc, /from\s+['"]dnd-shared\/backgrounds-core['"]/);
});

test('dnd-shared stage 4: dnd-traits.ts adapts ALTERNATE_BARBARIAN_TRAITS from dnd-shared/homebrew', () => {
  const names = new Set(ALTERNATE_BARBARIAN_TRAITS.map(t => t.name));
  assert.ok(names.has('Ярость'), 'ALTERNATE_BARBARIAN_TRAITS must include Ярость');
  assert.ok(names.has('Безрассудная атака'), 'ALTERNATE_BARBARIAN_TRAITS must include Безрассудная атака');
  assert.ok(names.has('Неистовство'), 'ALTERNATE_BARBARIAN_TRAITS must include Неистовство');

  assert.strictEqual(ALTERNATE_BARBARIAN_TRAITS, SHARED_ALTERNATE_BARBARIAN_TRAITS);
  assert.deepStrictEqual(ALTERNATE_BARBARIAN_TRAITS, SHARED_ALTERNATE_BARBARIAN_TRAITS);

  assert.equal(
    DND_TRAITS.length,
    ALTERNATE_BARBARIAN_TRAITS.length +
      BARBARIAN_EXPLOIT_TRAITS.length +
      DND_COMPENDIUM_FEATS.length
  );
  for (const t of ALTERNATE_BARBARIAN_TRAITS) {
    assert.ok(DND_TRAITS.includes(t), `DND_TRAITS must include homebrew trait ${t.name}`);
  }
  for (const e of BARBARIAN_EXPLOIT_TRAITS) {
    assert.ok(DND_TRAITS.includes(e), `DND_TRAITS must include exploit trait ${e.name}`);
  }
  for (const f of DND_COMPENDIUM_FEATS) {
    assert.ok(
      DND_TRAITS.some(t => t.name === f.name && t.category === f.category),
      `DND_TRAITS must include compendium feat ${f.name}`
    );
  }

  assert.ok(
    findTraitByName('Неистовство')?.source.includes('Путь берсерка'),
    'findTraitByName("Неистовство")?.source must include "Путь берсерка"'
  );

  const traitsSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/data/dnd-traits.ts'),
    'utf8'
  );
  assert.match(traitsSrc, /from\s+['"]dnd-shared\/homebrew['"]/);
});

test('dnd-shared stage 4: dnd-types.ts adapts CONDITIONS (15) from dnd-shared/conditions', () => {
  assert.equal(DND_CONDITIONS.length, 15);
  assert.equal(CONDITIONS.length, 15);

  const expectedIds = [
    'blinded',
    'charmed',
    'deafened',
    'frightened',
    'grappled',
    'incapacitated',
    'invisible',
    'paralyzed',
    'petrified',
    'poisoned',
    'prone',
    'restrained',
    'stunned',
    'unconscious',
    'exhaustion',
  ];
  assert.deepEqual(
    DND_CONDITIONS.map(c => c.id),
    expectedIds
  );

  assert.deepStrictEqual(
    DND_CONDITIONS,
    CONDITIONS.map(({ id, name, description, rulesSummary }) => ({
      id,
      name,
      description,
      rulesSummary,
    }))
  );
  assert.equal(isConditionIncapacitating('paralyzed'), true);

  const typesSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/lib/character/types.ts'),
    'utf8'
  );
  assert.match(typesSrc, /from\s+['"]dnd-shared\/conditions['"]/);
});

test('dnd-shared stage 4: zero forbidden keys in shared exports and zero monster imports under src/', () => {
  assertNoForbiddenKeys(CORE_FEATS, 'CORE_FEATS');
  assertNoForbiddenKeys(CORE_BACKGROUNDS, 'CORE_BACKGROUNDS');
  assertNoForbiddenKeys(CONDITIONS, 'CONDITIONS');
  assertNoForbiddenKeys(SHARED_ALTERNATE_BARBARIAN_TRAITS, 'ALTERNATE_BARBARIAN_TRAITS');

  const srcDir = path.join(process.cwd(), 'src');
  const files = collectSourceFiles(srcDir);
  assert.ok(files.length > 0, 'Expected source files under src/');

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(
      /dnd-shared\/monsters|monsters\.json/.test(content),
      false,
      `Forbidden monster import/reference found in ${path.relative(process.cwd(), file)}`
    );
  }
});
