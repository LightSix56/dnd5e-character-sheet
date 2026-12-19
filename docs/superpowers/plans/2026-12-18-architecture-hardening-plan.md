# План архитектурного рефакторинга `dnd5e-character-sheet`

Цель: устранить 4 системных слабых места проекта — зависимость `npm test` от `.env.local`, дублирование источников правды с `dnd-shared`, хрупкие проверки по русским текстовым названиям вместо канонических `id`, и три монолитных файла (`dnd-types.ts`, `LevelUpModal.tsx`, `page.tsx`).

> **Важные инварианты для любой новой сессии:**
> - `public.characters.data` в Supabase — общая таблица с `../ai_master_n_battle` и живыми персонажами игроков. Старые текстовые поля (`className`, `race`, `subrace`, `subclass`, `background`, `traitsList[].name`) **не удалять** — новые `id`-поля добавлять строго обратно-совместимо.
> - Next.js 16 (Turbopack) **не резолвит** расширение `.js` в импортах `.ts`-файлов внутри `src/` — использовать импорты без расширений (`'./dnd-constants'`, `'../data/compendium/classes'`).
> - `src/app/page.tsx` не должен статически импортировать `DND_COMPENDIUM_CLASSES` / `classes-core.json` (949 КБ) — см. `test/tree-shaking-compendium.test.ts`.
> - Перед правкой хабов проверять зависимости через `graphify-out/GRAPH_REPORT.md` и `graphify affected "<символ>"`.
> - Работа идёт в ветке `dev`; перед `git push` в PowerShell очищать прокси: `$env:HTTPS_PROXY=""; $env:HTTP_PROXY=""`.

---

## Статус этапов

- [x] **Этап 0.** Отвязка `npm test` и CI от `.env.local` — выполнено в `b105c14`.
  - Проверка `.env.local` перенесена в `test/integration/supabase-env.test.ts` (`npm run test:integration`).
  - Убран костыль генерации фейкового `.env.local` из `.github/workflows/ci.yml`.
- [x] **Этап 1 (часть A).** `CLASS_TEMPLATES` переведён на единый источник правды (`dnd-shared`) — выполнено в `b105c14`.
  - Константы вынесены в `src/lib/dnd-constants.ts`.
  - `src/lib/class-templates.ts` строит шаблоны напрямую из `DND_COMPENDIUM_CLASSES` (`dnd-shared/classes-core` + `dnd-shared/homebrew`).
  - `src/lib/dnd-types.ts` сокращён на ~540 строк (оставлен реэкспорт); `src/app/page.tsx` грузит `class-templates` лениво.
  - Добавлен тест-инвариант `test/class-templates-single-source.test.ts`.
- [x] **Этап 1 (часть B — апстрим патчей классов в `dnd-shared`):**
  - Апстрим `DRUID_2014_PROFS` в `dnd-shared` (`137d7f2`) и удаление локального оверрайда из `src/data/compendium/classes.ts`.
  - Обновление pin-хэша `dnd-shared` до `137d7f2` (включает `3b74967` с апгрейдами Плут 6 / Следопыт 6 / Монах 9 / Чародей 10) и удаление `MISSING_UPGRADE_FEATURES` из `src/data/compendium/class-progression.ts`.
- [ ] **Этап 1 (часть C — опционально, вместе с Этапом 2):**
  - Добавить `abilityBonusOptions?: AbilityName[]` в `dnd-shared/feats-core`, оставив текстовый парсер `src/lib/feat-bonus-engine.ts` только как fallback для кастомных черт.
  - Сверить `ARMOR_AC_MAP` (`src/lib/dnd-types.ts`) и `src/data/dnd-weapons.ts` с `dnd-shared/items-core` и `dnd-shared/weapons-core.json`.
- [x] **Этап 2.** Переход с текстовых проверок на канонические `id` — выполнено.
  - В `CharacterData` добавлены опциональные `classId`, `subclassId`, `raceId`, `subraceId`, `backgroundId`; в `TraitItem` — `canonicalId`, `kind`; в `LevelUpEntry` — `selectedFeatId`, `newSubclassId`, `selectedFightingStyleId`.
  - Создан легковесный резолвер `src/lib/canonical-ids.ts` (без импорта тяжёлых JSON-компендиумов) + ленивый backfill в `normalizeCharacterData()`.
  - Переведены точки записи (`applyClassTemplate`, `applyRaceTemplate`, `page.tsx`, `CharacterCreationWizardModal`, `LevelUpModal`, `feat-choices-engine`) и движки правил (`character/stats`, `character/armor`, `character/rest`, `ac-calculator`, `feat-prerequisites`, `auto-spells-engine`).
  - Добавлены тесты `test/canonical-ids.test.ts` (миграция старых русских листов и устойчивость к переименованию display-строк).
- [x] **Этап 3.** Декомпозиция монолитов (`dnd-types.ts`, `LevelUpModal.tsx`, `page.tsx`) — выполнено.
  - [x] **Шаг 3.1.** `src/lib/dnd-types.ts` (1 862 строк → 11-строчный barrel) разбит на `src/lib/character/{types,stats,attacks,armor,rest,lifecycle}.ts`.
  - [x] **Шаг 3.2.** `src/components/levelup/LevelUpModal.tsx` (5 798 → 464 строк): вынесен чистый движок в `src/lib/levelup/{context,spells,build-entry,apply-entry,rollback-entry}.ts` (+ `test/levelup-engine.test.ts`), состояние собрано в `useLevelUpDraft.ts` (`useReducer`), JSX вынесен в `src/components/levelup/sections/`.
  - [x] **Шаг 3.3.** `src/app/page.tsx` (2 728 → 1 395 строк): вынесены `handleLevelUp`/`handleLevelDown` и 5 доменных хуков в `src/hooks/{useCloudSync,useAuthActions,useCombatRolls,useCharacterIO,useModalState}.ts`.

---

## Этап 2. Канонические `id` вместо текстовых проверок

Сейчас в `src/` более 550 мест с проверками по подстрокам/регуляркам на русском (`includes('живучий')`, `.toLowerCase()`, `/орк/i`). Главные очаги:
- `src/components/wizard/wizard-helpers.ts` (~90), `src/components/wizard/CharacterCreationWizardModal.tsx` (~70)
- `src/lib/dnd-types.ts` (~74), `src/data/dnd-weapons.ts` (~73)
- `src/components/levelup/level-up-choices.ts` (~73), `src/components/levelup/LevelUpModal.tsx` (~45)
- `src/data/compendium/feat-prerequisites.ts` (~60), `src/data/compendium/class-spells.ts` (~40), `src/data/compendium/auto-spells-engine.ts` (~35)

### Шаг 2.1. Обратно-совместимая схема
1. В `CharacterData` (`src/lib/dnd-types.ts`): добавить опциональные `classId?: string`, `subclassId?: string`, `raceId?: string`, `subraceId?: string`, `backgroundId?: string`.
2. В `TraitItem` (`src/lib/dnd-types.ts`): добавить `canonicalId?: string` (например, `'tough'`, `'fey-touched'`, `'fighting-style-defense'`) и `kind?: 'feat' | 'class-feature' | 'subclass-feature' | 'racial-trait' | 'fighting-style' | 'invocation' | 'maneuver' | 'metamagic' | 'custom'`. Поле `TraitItem.id` оставить уникальным идентификатором экземпляра (для React-ключей и отката уровня).
3. В `LevelUpEntry`: добавить `selectedFeatId?: string`, `newSubclassId?: string`, `selectedFightingStyleId?: string` (старые поля оставить для отката старой истории).

### Шаг 2.2. Центральный резолвер и ленивая миграция
Создать `src/lib/canonical-ids.ts`:
- `resolveClassId`, `resolveSubclassId`, `resolveRaceId`, `resolveSubraceId`, `resolveFeatId`, `resolveTraitCanonicalId` (с нормализацией `ё → е` и таблицей известных алиасов старых переводов).
- Единые предикаты: `hasFeat(char, 'tough')`, `hasTrait(char, 'powerful-build')`, `isClass(char, 'warlock')`, `isSubclass(char, 'eldritch-knight')`, `isRace(char, 'half-orc')`.
- Вызывать backfill-нормализацию в `normalizeCharacterData()` (`src/lib/dnd-types.ts`), чтобы старые персонажи из Supabase получали канонические `id` автоматически при загрузке.

### Шаг 2.3. Поэтапная замена
1. **Точки записи:** `applyClassTemplate`, `applyRaceTemplate`, `ClassSelectorModal`, `RaceSelectorModal`, `SubclassSelectorModal`, `CharacterCreationWizardModal`, `LevelUpModal` (в `LevelUpModal` сохранять `canonicalId: feat.id` вместо случайных `feat-${newLevel}-${Math.random()}`).
2. **Движки правил:** `dnd-types.ts` (HP/Tough, КД, скорость, Мощное сложение, ASI-уровни, подготовленные заклинания), `feat-prerequisites.ts`, `feat-bonus-engine.ts`, `feat-choices-engine.ts`, `ac-calculator.ts`.
3. **Level-Up и визард:** `level-up-choices.ts`, `LevelUpModal.tsx`, `auto-spells-engine.ts`, `class-spells.ts`, `wizard-helpers.ts`, `CharacterCreationWizardModal.tsx`.
4. **Тесты:** загрузить «старого» персонажа только с русскими строками (включая варианты без `ё`) и проверить, что `normalizeCharacterData` восстанавливает `id`, а переименование display-строки `name` не ломает правила.

---

## Этап 3. Декомпозиция монолитов

### Шаг 3.1. `src/lib/dnd-types.ts` (~1 860 строк → `src/lib/character/` + barrel)
Разбить по доменам, оставив `src/lib/dnd-types.ts` тонким реэкспортом (`export * from './character/...'`):
- `src/lib/character/types.ts` — интерфейсы (`CharacterData`, `TraitItem`, `LevelUpEntry`, `Attack`, `DND_CONDITIONS`).
- `src/lib/character/stats.ts` — расчёты характеристик, спасбросков, навыков, инициативы, пассивной внимательности, грузоподъёмности, прыжков, HP, Сл/атаки заклинаний.
- `src/lib/character/attacks.ts` — `resolveAttackAbility`, `recalculateSingleAttack`, `setAttackProficiency`, `recalculateAttacksOnStatsChange`.
- `src/lib/character/armor.ts` — `ARMOR_AC_MAP`, `resolveArmorByName`, `getCalculatedAC`, `getAC`, `getEffectiveSpeed`, `getAvailableArmorModes` (объединить с `src/lib/ac-calculator.ts`).
- `src/lib/character/rest.ts` — `applyShortRest`, `applyLongRest`.
- `src/lib/character/lifecycle.ts` — `createDefaultCharacter`, `normalizeCharacterData`, `serializeCharacterForExport`, `applyRaceTemplate`, примеры персонажей.

### Шаг 3.2. `src/components/levelup/LevelUpModal.tsx` (~5 783 строки)
1. **Вынести чистый движок в `src/lib/levelup/`** (и покрыть юнит-тестами):
   - `context.ts` — `computeLevelUpContext(char, newLevel, selectedSubclassId)` (ASI, третьекастеры, `spellcastingAbility`, слоты, бонусы HP).
   - `spells.ts` — `getAvailableSpellsForLevel`, `getSelectableCantrips`, `getSelectableSpells`.
   - `build-entry.ts` — чистая `buildLevelUpEntry(char, draft)` (сейчас `buildEntry` внутри JSX-компонента).
   - `apply-entry.ts` и `rollback-entry.ts` — перенести `handleLevelUp` и `handleLevelDown` из `src/app/page.tsx` сюда же, чтобы тестировать `build → apply → rollback` как чистый цикл.
2. **Собрать состояние модалки** в `src/components/levelup/useLevelUpDraft.ts` (`useReducer` вместо 40+ `useState`).
3. **Разбить JSX на секции** в `src/components/levelup/sections/`:
   - `HpSection.tsx`, `SubclassSection.tsx`, `AsiFeatSection.tsx`, `SpellSelectionSection.tsx`, `WarlockChoicesSection.tsx`, `ClassFeatureChoicesSection.tsx` (унифицированный селектор опций вместо ~15 копипастных блоков).

### Шаг 3.3. `src/app/page.tsx` (~2 700 строк → ~350–500 строк + хуки)
После выноса `handleLevelUp` / `handleLevelDown` (-390 строк) вынести домены в `src/hooks/`:
- `useCloudSync.ts` — `saveToCloud`, ретраи конфликтов, загрузка/сохранение/шаринг в Supabase, загрузка портрета (~500 строк).
- `useAuthActions.ts` — вход, Google OAuth, выход, смена аккаунта.
- `useCombatRolls.ts` — броски атак/урона/активного оружия и история бросков (~220 строк).
- `useCharacterIO.ts` — JSON save/load, экспорт PDF/DOCX, шаблоны, примеры, сброс (~180 строк).
- `useModalState.ts` — состояние открытых модалок.

---

## Проверка после каждого шага

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

Для Этапов 2–3 дополнительно: `npm run test:e2e` и проверка, что обновлённый JSON `CharacterData` корректно читается в `../ai_master_n_battle`.
