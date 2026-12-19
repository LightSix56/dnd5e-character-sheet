'use client';

import { useState, useCallback } from 'react';
import { Attack, formatModifier } from '@/lib/dnd-types';
import type { ActiveAttackOption } from '@/lib/equipment-types';
import { rollD20, type RollResult } from '@/components/sheet/SheetUIPrimitives';

interface UseCombatRollsOptions {
  showToast: (title: string, description: string) => void;
}

export function useCombatRolls({ showToast }: UseCombatRollsOptions) {
  const [rollResult, setRollResult] = useState<RollResult | null>(null);

  const handleRoll = useCallback((result: RollResult) => {
    setRollResult(result);
  }, []);

  const handleRollAttack = useCallback(
    (atk: Attack) => {
      const match = (atk.attackBonus || '').trim().match(/^([+-]?\d+)$/);
      const modifier = match ? parseInt(match[1], 10) : 0;
      const dieResult = rollD20();
      const total = dieResult + modifier;
      handleRoll({
        dieResult,
        modifier,
        total,
        label: `Атака: ${atk.name || 'Оружие'}`,
      });
    },
    [handleRoll]
  );

  const parseAndRollDamageFormula = useCallback(
    (
      text: string
    ): {
      success: boolean;
      total: number;
      sumDice: number;
      modifier: number;
      typeLabel: string;
      breakdown: string;
    } => {
      const trimmed = (text || '').trim();
      if (!trimmed) {
        return {
          success: false,
          total: 0,
          sumDice: 0,
          modifier: 0,
          typeLabel: '',
          breakdown: '',
        };
      }

      // Flat damage (e.g. "3 дроб." or "1 дроб.")
      const flatMatch = trimmed.match(/^(\d+)(?:\s+([а-яёa-z\.]+))?$/i);
      if (flatMatch) {
        const val = parseInt(flatMatch[1], 10);
        const type = flatMatch[2] ? ` (${flatMatch[2]})` : '';
        return {
          success: true,
          total: val,
          sumDice: val,
          modifier: 0,
          typeLabel: type,
          breakdown: `${val}`,
        };
      }

      const diceMatch = trimmed.match(/(\d+)\s*[dкDК]\s*(\d+)(?:\s*([+-])\s*(\d+))?/i);
      if (!diceMatch) {
        return {
          success: false,
          total: 0,
          sumDice: 0,
          modifier: 0,
          typeLabel: '',
          breakdown: '',
        };
      }

      const numDice = Math.min(50, Math.max(1, parseInt(diceMatch[1], 10)));
      const dieSides = Math.min(100, Math.max(2, parseInt(diceMatch[2], 10)));
      const sign = diceMatch[3] || '+';
      const modVal = diceMatch[4] ? parseInt(diceMatch[4], 10) : 0;
      const modifier = sign === '-' ? -modVal : modVal;

      const rolls: number[] = [];
      let sumDice = 0;
      for (let d = 0; d < numDice; d++) {
        const arr = new Uint32Array(1);
        const maxSafe = Math.floor(0xffffffff / dieSides) * dieSides;
        let val: number;
        do {
          crypto.getRandomValues(arr);
          val = arr[0];
        } while (val >= maxSafe);
        const r = (val % dieSides) + 1;
        rolls.push(r);
        sumDice += r;
      }

      const total = Math.max(0, sumDice + modifier);
      const remaining = trimmed.replace(diceMatch[0], '').replace(/[,\.]/g, '').trim();
      const typeLabel = remaining ? ` (${remaining})` : '';
      const breakdown = `${numDice}d${dieSides} [${rolls.join(', ')}]${modifier !== 0 ? ` ${modifier > 0 ? '+' : ''}${modifier}` : ''}`;

      return {
        success: true,
        total,
        sumDice,
        modifier,
        typeLabel,
        breakdown,
      };
    },
    []
  );

  const handleRollActiveAttack = useCallback(
    (atk: ActiveAttackOption) => {
      if (atk.source === 'dual') {
        const mainBonusStr =
          atk.dualDetails?.mainAtkBonus || atk.attackBonus.split('/')[0] || '+0';
        const offBonusStr =
          atk.dualDetails?.offAtkBonus || atk.attackBonus.split('/')[1] || '+0';
        const mainMod = parseInt(mainBonusStr.trim(), 10) || 0;
        const offMod = parseInt(offBonusStr.trim(), 10) || 0;

        const dieMain = rollD20();
        const dieOff = rollD20();
        const totalMain = dieMain + mainMod;
        const totalOff = dieOff + offMod;

        handleRoll({
          dieResult: Math.max(dieMain, dieOff),
          modifier: 0,
          total: totalMain,
          customTotal: `${totalMain} / ${totalOff}`,
          label: `⚔️ Парная атака`,
          breakdown: `[${atk.dualDetails?.mainWeapon || 'Осн. рука'}]: d20 (${dieMain}) ${formatModifier(mainMod)} = ${totalMain} | [${atk.dualDetails?.offWeapon || 'Доп. рука'}]: d20 (${dieOff}) ${formatModifier(offMod)} = ${totalOff}`,
        });
        return;
      }

      const match = (atk.attackBonus || '').trim().match(/^([+-]?\d+)$/);
      const modifier = match ? parseInt(match[1], 10) : 0;
      const dieResult = rollD20();
      const total = dieResult + modifier;
      handleRoll({
        dieResult,
        modifier,
        total,
        label: `Атака: ${atk.weaponName || 'Оружие'}`,
      });
    },
    [handleRoll]
  );

  const handleRollActiveDamage = useCallback(
    (atk: ActiveAttackOption) => {
      if (atk.source === 'dual') {
        const mainFormula = atk.dualDetails?.mainDmg || '';
        const offFormula = atk.dualDetails?.offDmg || '';

        const mainRes = parseAndRollDamageFormula(mainFormula);
        const offRes = parseAndRollDamageFormula(offFormula);

        if (!mainRes.success || !offRes.success) {
          showToast('Бросок урона', 'Не удалось рассчитать урон для парной атаки');
          return;
        }

        const totalCombined = mainRes.total + offRes.total;
        handleRoll({
          dieResult: totalCombined,
          modifier: 0,
          total: totalCombined,
          label: `🎲 Парный урон: ${atk.dualDetails?.mainWeapon || 'Осн.'} + ${atk.dualDetails?.offWeapon || 'Доп.'}`,
          breakdown: `[${atk.dualDetails?.mainWeapon || 'Осн.'}]: ${mainRes.breakdown}${mainRes.typeLabel} = ${mainRes.total} | [${atk.dualDetails?.offWeapon || 'Доп.'}]: ${offRes.breakdown}${offRes.typeLabel} = ${offRes.total} ➔ Всего: ${totalCombined}`,
        });
        return;
      }

      const res = parseAndRollDamageFormula(atk.damageAndType);
      if (!res.success) {
        showToast('Бросок урона', 'Не удалось распознать формулу урона');
        return;
      }

      handleRoll({
        dieResult: res.sumDice,
        modifier: res.modifier,
        total: res.total,
        label: `Урон: ${atk.weaponName || 'Оружие'}${res.typeLabel}`,
        breakdown: res.breakdown,
      });
    },
    [handleRoll, parseAndRollDamageFormula, showToast]
  );

  const handleRollDamage = useCallback(
    (atk: Attack) => {
      const res = parseAndRollDamageFormula(atk.damageAndType || '');
      if (!res.success) {
        showToast(
          'Бросок урона',
          'Не удалось распознать формулу урона (например, 1d8+3)'
        );
        return;
      }

      handleRoll({
        dieResult: res.sumDice,
        modifier: res.modifier,
        total: res.total,
        label: `Урон: ${atk.name || 'Оружие'}${res.typeLabel}`,
        breakdown: res.breakdown,
      });
    },
    [handleRoll, parseAndRollDamageFormula, showToast]
  );

  return {
    rollResult,
    setRollResult,
    handleRoll,
    handleRollAttack,
    handleRollActiveAttack,
    handleRollActiveDamage,
    handleRollDamage,
  };
}
